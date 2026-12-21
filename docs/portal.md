# Full-screen project portal

Use the built-in `project-home` type in `data/site.json`: put `{ "id": "home", "type": "project-home" }` first in `sections`, followed by exactly three project entries in display order. Set `projectHome.title` and the homepage image path in `projectHome.logo`. Optional fields include `titleLang`, `logoAlt`, `favicon` (a separate browser tab icon path), and `styles`. A project entry may use the built-in `type: "xianyu"` gallery or point to an existing Hugo partial. The older `data/portal.json` (`enabled`, `title`, `logo`, `modules`) continues to work for existing hosts. Without either opt-in, the standard theme homepage renders unchanged.

Optionally set `projectHome.closing.logos` to local logo paths (six in the reference layout) to append the `/#closing` screen and its icon-only navigation item. This is a separate screen, not a fourth homepage pane or a snapshot job.

Each module takes a unique `id` (the fragment identifier), `name`, `image` (a still frame of the module), `icon` (a theme navigation icon key), optional `background` and `accent`, and optional source-image focal coordinates `focusX`, `focusY` and `focusMobileY` (in the reference 1440×840 image coordinate space). Optional `previewScale` and `previewMobileScale` let text-led scenes fit inside their diagonal region instead of being enlarged and cropped. Use `layout: "xianyu"` for the gallery, or set `partial` to a host-owned Hugo section partial. Optional `styles` lists host stylesheets required by those partials. All modules are mounted in the root document's snap stack; navigation changes the fragment and scroll position without leaving the root page. Preview images are only used at rest on the portal. During the transition, the actual target section is revealed at its final geometry, without replacing an enlarged still at the end.

The desktop grid is a 28% / 44% / 28% diagonal split. Portrait is an equal three-part split with shallower cuts. The two inner edges reveal the center module outward. Desktop pointer hover brightens only the pane under the pointer, without navigating. The central avatar and title remain visible but pass pointer events to the pane underneath. Clicking, tapping, or activating a link from the keyboard starts the reveal. For reduced motion the navigation skips the reveal. The portal’s color preference follows the system on first load and can be overridden with the rail toggle.

## Refresh portal images in a daily background job

From a runner that has Python 3 and Playwright Chromium (`python3 -m pip install playwright` and `python3 -m playwright install chromium`), call:

```sh
python3 scripts/refresh-portal-snapshots.py --site /path/to/host --url http://127.0.0.1:1314/
```

Set `imageDark` alongside `image` to give a module a separate dark snapshot. The worker opens each configured light and dark variant in a fresh browser context and confirms the rendered theme before shooting. The homepage switches assets alongside the active theme without a reload and does not apply a brightness filter to a dedicated dark image. Omit `imageDark` for legacy one-image hosts.

A module may also set `snapshot.appearance` with `selector` and serialized `light`/`dark` background colors to fail the batch if the target section has not applied its expected palette, even when the document reports the right theme.

In each module record add a `snapshot` object with `ready` (a selector for visible rendered content), optional `requiredText` (selectors for nonempty visible text that must fit in the capture, such as a heading and description), optional `images` and `minImages` (visible images that must load), and optional `hide` (source chrome to hide only during capture). The worker reads all three modules from the rendered host, captures at 1440×840, and replaces the configured image files only after successful capture of the entire batch. Use `--dry-run` to test selectors without writing. Run the command before the host's normal build/deploy step; the theme does not schedule work in the browser or publish any assets. The runner can use a job at `0 4 * * *` in `Asia/Shanghai` for a daily 04:00 refresh. Its source should be the host's latest built real modules, not the portal's existing screenshots; for a development Hugo server the images become available after its static-file watcher copies them.
