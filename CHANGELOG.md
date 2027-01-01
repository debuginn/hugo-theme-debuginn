# Changelog

## v1.6.10

- Refresh the copyright year on page load, retaining the Hugo build year without JavaScript.

## v1.6.7

- Standardize the Hugo footer credit, with linked theme and designer names, without changing the layout.

## v1.6.6

- Open Xianyu listings directly on mobile. On desktop, decode posters before opening the lightbox and fade in without changing their width.

## v1.6.4

### Fixed
- Keep diagonal card swipes in the mobile Xianyu gallery from triggering vertical portal navigation.

## v1.6.3

### Fixed
- Honor the configured Google tag on portal homepages.

## v1.6.2

### Added
- Open Xianyu posters in an accessible lightbox with a separate link to the listing.

### Changed
- Soften the portal’s resting diagonal separators in light and dark modes without changing the reveal.

## v1.6.1

### Fixed
- Align loaded Xianyu posters to a common height with intrinsic widths, without stretching, cropping, or adding side padding. Keep loading and unavailable placeholders at the default size.
- Navigate the desktop gallery by actual card offsets when cards have different widths.

## v1.6.0

### Added
- Opt-in three-project homepage, with same-document reveals, per-appearance snapshots and an optional logo-wall closing screen.
- Configurable Xianyu gallery as a standard section, project module or standalone page.

### Fixed
- Keep the address fragment synchronized with the section reached by ordinary scrolling without adding history entries.

## v1.5.9

### Changed
- Keep the final service card clear of the fixed desktop section rail.
- Raise service cards on phones and use a briefcase outline with a distinct violet service accent.

### Verification
- CN/COM Hugo builds and CN desktop/phone previews checked. Native Safari and physical devices were not tested.

## v1.5.8

### Changed
- Support a locale-specific masthead title independent of page and search titles.

### Verification
- CN and COM Hugo builds checked. Native Safari and physical devices were not tested.

## v1.5.7

### Changed
- Render CN compliance links as compact icon-and-label pills beside the llms.txt pill.

### Verification
- CN Hugo build and desktop/phone footer previews checked. Native Safari and physical devices were not tested.

## v1.5.6

### Changed
- Hide the social ending wordmark when `social.footer.wordmark` is explicitly empty. A missing key still defaults to DEBUGINN.

### Verification
- COM Hugo preview showed the social page without the large wordmark on desktop and phone. Native Safari and physical devices were not tested.

## v1.5.5

### Changed
- Render the service page from the profile `services` config: heading, background, cards, colors, watermarks, and dialogs. COM and CN can now differ without a theme edit.

### Verification
- COM/CN Hugo builds render the existing copy, four watermarks, and dialogs from config. Native Safari and physical devices were not tested.

## v1.5.4

### Added
- Add a pure-white Heroicons watermark to each service card: microphone, people, academic cap, and megaphone. Geometry matches Plural's flame mark.
- Add Plural's pointer hover light sweep on service cards. It stays off for coarse pointers and reduced motion.

### Verification
- COM/CN Hugo builds. The approved desktop preview used the same marks and sweep. Native Safari and physical devices were not tested.

## v1.5.3

### Fixed
- Align the service heading and carousel with Plural's responsive desktop inset instead of a fixed 176px offset. Both begin at 96px on a 1280px viewport, 176px at 1440px, and 416px at 1920px; phone alignment remains 22px.

### Verification
- COM/CN Hugo builds and Chromium desktop/phone geometry checked. Native Safari and physical devices were not tested.

## v1.5.2

### Added
- Add the service page before the social ending, with four swipeable cards, matching detail dialogs, and a service navigation item on both COM and CN.

### Fixed
- Match Plural's rendered card geometry: border-box sizing and a 1.53:1 ratio on desktop and phone.
- Preserve the carousel's leading inset when scroll snapping so the first card does not slide flush to the viewport edge.

### Verification
- COM/CN Hugo builds and Chromium desktop/phone card dimensions checked against Plural. Native Safari and physical-device rendering are not covered by these checks.

## v1.5.1

### Removed
- Stop publishing the unused standalone `static/cover.css`; its active Bootstrap Cover-derived layout rules remain in `assets/css/main.css`.

### Verification
- COM/CN Hugo builds retain their homepages and active styles while omitting `/static/cover.css` from generated output.

## v1.5.0

### Changed
- Redesign the social ending footer as two centered rows: a compact llms.txt pill and optional compliance links, followed by copyright and subdued builder/theme/version credits.
- Restore the existing sparkle icon in the 22px pill, with an expanded touch target and visible keyboard focus.
- Add optional `social.footer.complianceLinks` entries (`label`, `href`); omit empty entries and never render placeholder filing information.
- Fit credits within narrow mobile screens without changing the existing navigation or ending wordmark.

### Verification
- COM/CN Hugo builds and local Chromium desktop/mobile layouts verified. Native Safari and physical-device checks are not part of this release validation.

## v1.4.0

### Added
- Opt-in iPhone Safari full-bleed section backgrounds via `?safariBleed=1`.
- Continuous photo, gradient and animated-mosaic backgrounds, including the mounted Plural hero's decorative paint.

### Fixed
- Plural's mobile preview now budgets space for artwork, captions and the bottom dock.
- Remove the clipped outer-dock shadow seam on the pale Plural preview while retaining theme-appropriate inset highlights.
- Keep the social ending wordmark and credit above the mobile dock in both normal and Safari-preview modes.
- Reserve a separate footer band for social links and subscriber counts; reduce wordmark height on short mobile landscape screens.

### Release notes
- Retains the desktop-style mobile dock and explicit cross-browser section navigation from the commits since v1.3.1.
- Safari background extension remains opt-in; default browsing and standalone/PWA behavior are unchanged.
- Native browser-bar previews were exercised in iOS 27 Simulator Safari. Physical-device verification remains separate.