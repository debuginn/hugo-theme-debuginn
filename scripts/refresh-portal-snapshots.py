#!/usr/bin/env python3
"""Refresh host-owned portal images from the site's real rendered sections."""
import argparse
import asyncio
import fcntl
import json
import os
import re
import shutil
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright

WIDTH, HEIGHT = 1440, 840  # Same focal-coordinate space as portal.js.


def config_path(site):
    site_config = site / 'data/site.json'
    if site_config.is_file():
        sections = json.loads(site_config.read_text()).get('sections', [])
        if any(section.get('type') == 'project-home' for section in sections):
            return site_config
    return site / 'data/portal.json'


def jobs_for(site):
    path = config_path(site)
    config = json.loads(path.read_text())
    if path.name == 'site.json':
        sections = config['sections']
        if sections[0].get('type') != 'project-home' or sections[0].get('id') != 'home' or any(s.get('type') == 'project-home' for s in sections[1:]):
            raise ValueError('project-home must appear once, first in sections, with id home')
        config = {'enabled': True, 'modules': sections[1:]}
    if not config.get('enabled') or len(config.get('modules', [])) != 3:
        raise ValueError('project home requires exactly three configured projects')
    static = (site / 'static').resolve()
    jobs, seen_ids, seen_paths = [], set(), set()
    for module in config['modules']:
        key = module['id']
        if not re.fullmatch(r'[a-z][a-z0-9-]*', key) or key in seen_ids or key == 'home':
            raise ValueError(f'invalid or duplicate section: {key}')
        spec = module.get('snapshot', {})
        if not spec.get('ready'):
            raise ValueError(f'{key}: configure snapshot.ready (visible content, not a section wrapper)')
        if spec.get('images') and int(spec.get('minImages', 1)) < 1:
            raise ValueError(f'{key}: minImages must be positive')
        seen_ids.add(key)
        variants = [('light', module['image'])]
        if module.get('imageDark'):
            variants.append(('dark', module['imageDark']))
        for scheme, path in variants:
            image = (static / path).resolve()
            if static not in image.parents or image.suffix.lower() not in {'.jpg', '.jpeg', '.png'} or image in seen_paths:
                raise ValueError(f'invalid or duplicate output for {key}/{scheme}: {image}')
            if not image.parent.is_dir() or image.exists() and not image.is_file():
                raise ValueError(f'invalid snapshot destination: {image}')
            seen_paths.add(image)
            jobs.append((key, image, spec, scheme))
    return jobs


async def render(browser, url, job, scratch, timeout):
    key, target, spec, scheme = job
    page = await browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT},
                                  device_scale_factor=1, color_scheme=scheme, reduced_motion='no-preference')
    try:
        page.set_default_timeout(timeout)
        page.set_default_navigation_timeout(timeout)
        response = await page.goto(f'{url}#{key}', wait_until='domcontentloaded')
        if not response or not response.ok:
            raise RuntimeError(f'source HTTP {response.status if response else "unavailable"}')
        await page.wait_for_function('scheme=>document.documentElement.dataset.theme===scheme', arg=scheme)
        section = page.locator(f'.portal-screen[id="{key}"]')
        await section.wait_for()
        await page.add_style_tag(content='.portal-stack{scroll-snap-type:none!important} .portal-page .section-rail,.portal-page .portal-next{visibility:hidden!important}')
        await section.evaluate("e=>{const s=e.closest('.portal-stack');s.scrollTop+=e.getBoundingClientRect().top-s.getBoundingClientRect().top}")
        await page.wait_for_function("id=>Math.abs(document.getElementById(id).getBoundingClientRect().top)<2", arg=key)
        await section.locator(spec['ready']).first.wait_for(state='visible')
        for selector in spec.get('requiredText', []):
            await page.wait_for_function("""([id,sel])=>[...document.getElementById(id).querySelectorAll(sel)].some(e=>{
                const r=e.getBoundingClientRect(),style=getComputedStyle(e);
                return e.innerText.trim()&&r.height&&r.width&&r.top>=0&&r.bottom<=innerHeight&&
                    style.visibility==='visible'&&Number(style.opacity)>.9;
            })""", arg=[key, selector])
        if spec.get('images'):
            await page.wait_for_function("""([id,sel,n])=>[...document.getElementById(id).querySelectorAll(sel)]
                .filter(i=>{const r=i.getBoundingClientRect();if(r.right<=0||r.left>=innerWidth||r.bottom<=0||r.top>=innerHeight||!r.width||!r.height)return false;
                    i.loading='eager';return i.complete&&i.naturalWidth>0&&getComputedStyle(i).visibility==='visible'&&Number(getComputedStyle(i).opacity)>.1}).length>=n""",
                arg=[key, spec['images'], int(spec.get('minImages', 1))])
            decoded = await asyncio.wait_for(section.locator(spec['images']).evaluate_all("""async es=>{
                const visible=es.filter(i=>{const r=i.getBoundingClientRect();return r.width&&r.height&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(i).visibility==='visible'});
                visible.forEach(i=>i.loading='eager');
                await Promise.all(visible.map(i=>i.decode()));
                return visible.length;
            }"""), timeout=timeout/1000)
            if decoded < int(spec.get('minImages', 1)):
                raise RuntimeError('too few decoded images visible at capture time')
        if spec.get('hide'):
            await section.locator(spec['hide']).evaluate_all("es=>es.forEach(e=>e.style.setProperty('visibility','hidden','important'))")
        await asyncio.wait_for(page.evaluate('()=>document.fonts.ready.then(()=>true)'),timeout=timeout/1000)
        await section.evaluate("e=>e.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===Infinity).forEach(a=>a.pause())")
        await page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        probe = spec.get('appearance', {})
        if probe:
            expected = probe[scheme]
            rendered = await section.locator(probe['selector']).evaluate('e=>getComputedStyle(e).backgroundColor')
            if rendered != expected:
                raise RuntimeError(f'rendered section background {rendered!r}, expected {expected!r}')
        if await page.locator('html').get_attribute('data-theme') != scheme:
            raise RuntimeError('rendered theme changed before capture')
        output = scratch / f'{key}-{scheme}{target.suffix}'
        options = {'type': 'png'} if target.suffix.lower() == '.png' else {'type': 'jpeg', 'quality': 92}
        await page.screenshot(path=output, timeout=timeout, **options)
        if output.stat().st_size < 4096:
            raise RuntimeError('screenshot is unexpectedly small')
        return output
    except Exception as exc:
        raise RuntimeError(f'{key}/{scheme}: {exc}') from exc
    finally:
        await page.close()


def publish(jobs, results, scratch):
    backups, staged, applied = {}, {}, []
    try:
        for (key, target, _, scheme), output in zip(jobs, results):
            backups[target] = scratch / f'{key}-{scheme}.backup' if target.exists() else None
            if backups[target]:
                shutil.copy2(target, backups[target])
            with tempfile.NamedTemporaryFile(prefix='.snapshot-', suffix='.tmp', dir=target.parent, delete=False) as stream:
                staged[target] = Path(stream.name)
                stream.write(output.read_bytes())
            staged[target].chmod(target.stat().st_mode & 0o777 if backups[target] else 0o644)
        for target, temporary in staged.items():
            os.replace(temporary, target)
            applied.append(target)
    except OSError:
        for target in reversed(applied):
            if backups[target] is None:
                target.unlink()
                continue
            with tempfile.NamedTemporaryFile(prefix='.snapshot-', suffix='.tmp', dir=target.parent, delete=False) as stream:
                rollback = Path(stream.name)
                stream.write(backups[target].read_bytes())
            shutil.copystat(backups[target], rollback)
            os.replace(rollback, target)
        raise
    finally:
        for temporary in staged.values():
            temporary.unlink(missing_ok=True)


async def capture(url, jobs, scratch, timeout):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        try:
            results = await asyncio.gather(*(render(browser, url, job, scratch, timeout) for job in jobs), return_exceptions=True)
            errors = [str(x) or type(x).__name__ for x in results if isinstance(x, BaseException)]
            if errors:
                raise RuntimeError(' | '.join(errors))
            return [x for x in results if isinstance(x, Path)]
        finally:
            await browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', type=Path, required=True)
    parser.add_argument('--url', required=True, help='URL of the rendered portal root')
    parser.add_argument('--timeout', type=float, default=20, help='Seconds per browser step')
    parser.add_argument('--dry-run', action='store_true', help='Validate/render without replacing any image')
    args = parser.parse_args()
    site = args.site.resolve()
    url = urlsplit(args.url)
    if url.scheme not in {'http', 'https'} or not url.hostname or url.username or url.password or url.fragment or args.timeout <= 0:
        parser.error('require a valid portal root URL and positive timeout')
    try:
        with config_path(site).open('rb') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            jobs = jobs_for(site)
            with tempfile.TemporaryDirectory(prefix='portal-snapshots-') as tmp:
                scratch = Path(tmp)
                results = asyncio.run(capture(args.url, jobs, scratch, args.timeout * 1000))
                if not args.dry_run:
                    publish(jobs, results, scratch)
                print(('Dry run verified' if args.dry_run else 'Refreshed') + ': ' + ', '.join(f'{key}/{scheme} ({output.stat().st_size} bytes)' for (key, _, _, scheme), output in zip(jobs, results)))
    except Exception as exc:
        parser.exit(1, f'Portal snapshot refresh failed: {exc}\n')


if __name__ == '__main__':
    main()
