#!/usr/bin/env python3
"""Build the bundled example and exercise site config and extension compatibility.

Pass explicit Hugo binaries (one or more) to avoid changing system Hugo.
Only the public theme is copied; the optional FlyBay submodule is not required.
"""
import base64
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from copy import deepcopy
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

REPO = Path(__file__).resolve().parents[1]
SECTIONS = ("home", "iassets", "flybay", "blog", "social")
MISSING_EXTENSION = 'Extension module "flybay" is enabled but its Hugo partial is not mounted.'
FIXTURE_EXTENSION = "<section id=\"flybay\" data-fixture-extension>Adapter fixture</section>"
DATA_TITLE = "Data config fixture"
PARAMS_TITLE = "Params fallback fixture"


class FingerprintedAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("integrity") and (attrs.get("href") or attrs.get("src")):
            self.assets.append((attrs.get("href") or attrs["src"], attrs["integrity"]))


def build(hugo, source, themes, destination, cache):
    subprocess.run(
        [hugo, "--source", str(source), "--themesDir", str(themes),
         "--theme", "hugo-theme-debuginn", "--destination", str(destination),
         "--cacheDir", str(cache), "--panicOnWarning"],
        check=True,
    )
    html = (destination / "index.html").read_text(encoding="utf-8")
    assert "data-debuginn-site" in html, "Missing homepage shell"
    for section in SECTIONS:
        assert f'id="{section}"' in html, f"Missing section: {section}"
    parser = FingerprintedAssets()
    parser.feed(html)
    assert parser.assets, "Missing fingerprinted assets"
    for url, integrity in parser.assets:
        parts = urlsplit(url)
        assert not parts.netloc, f"Expected local asset: {url}"
        file = destination / unquote(parts.path).lstrip("/")
        algorithm, digest = integrity.split("-", 1)
        expected = base64.b64encode(hashlib.new(algorithm, file.read_bytes()).digest()).decode("ascii")
        assert expected == digest, f"Asset integrity mismatch: {url}"
    return html


def fixture(parent, sample, case):
    source = parent / case
    (source / "content").mkdir(parents=True)
    shutil.copy(REPO / "exampleSite/content/_index.md", source / "content/_index.md")
    config = {
        "baseURL": "https://example.org/",
        "title": "Fallback title",
        "disableKinds": ["taxonomy", "term"],
        "params": {"description": "Fixture"},
    }
    if case in ("params", "precedence"):
        params = deepcopy(sample)
        params["site"]["title"] = PARAMS_TITLE
        config["params"]["debuginn"] = params
    if case in ("data", "precedence"):
        data = deepcopy(sample)
        data["site"]["title"] = DATA_TITLE
        (source / "data").mkdir()
        (source / "data/site.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    (source / "hugo.json").write_text(json.dumps(config, ensure_ascii=False), encoding="utf-8")
    adapter = source / "layouts/partials/debuginn/extensions/flybay.html"
    adapter.parent.mkdir(parents=True)
    adapter.write_text(FIXTURE_EXTENSION, encoding="utf-8")
    return source


def main():
    if len(sys.argv) < 2:
        raise SystemExit(f"Usage: {sys.argv[0]} HUGO_BINARY [HUGO_BINARY ...]")
    hugos = [str(Path(arg).resolve()) if "/" in arg else shutil.which(arg) for arg in sys.argv[1:]]
    if not all(hugos):
        raise SystemExit("A Hugo binary was not found")
    with tempfile.TemporaryDirectory(prefix="debuginn-hugo-check-") as tmp:
        parent = Path(tmp)
        themes = parent / "themes"
        theme = themes / "hugo-theme-debuginn"
        theme.mkdir(parents=True)
        for name in ("layouts", "assets", "archetypes", "static", "exampleSite"):
            shutil.copytree(REPO / name, theme / name, ignore=shutil.ignore_patterns("public", "resources", ".hugo_build.lock"))
        for name in ("hugo.toml", "theme.toml"):
            shutil.copy(REPO / name, theme / name)
        sample = json.loads((theme / "exampleSite/data/site.json").read_text(encoding="utf-8"))
        fixtures = {case: fixture(parent, sample, case) for case in ("data", "params", "precedence")}
        for i, hugo in enumerate(hugos):
            print(subprocess.check_output([hugo, "version"], text=True).strip(), flush=True)
            html = build(hugo, theme / "exampleSite", themes, parent / f"{i}-example", parent / f"{i}-cache-example")
            assert MISSING_EXTENSION in html, "Public example should show the missing adapter fallback"
            for case, source in fixtures.items():
                html = build(hugo, source, themes, parent / f"{i}-{case}", parent / f"{i}-cache-{case}")
                expected = PARAMS_TITLE if case == "params" else DATA_TITLE
                other = DATA_TITLE if case == "params" else PARAMS_TITLE
                assert expected in html and other not in html, f"Incorrect config source: {case}"
                assert FIXTURE_EXTENSION in html and MISSING_EXTENSION not in html, "Extension fixture was not rendered"
            print("PASS: bundled example, config source/precedence, optional adapter hook, local asset integrity", flush=True)


if __name__ == "__main__":
    main()
