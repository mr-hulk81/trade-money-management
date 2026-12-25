# Trade Money Management: Chrome side panel extension

## Purpose

Build a Chrome extension that places the Trade Planner beside a chart as a compact side panel. It is a companion to the Trade Money Management section described in [trade-planner-section.md](trade-planner-section.md). The extension must import the **same pure calculation module and plan schema** as the web app, rather than maintaining a second implementation of the formulas.

## Integration instructions for the implementing agent

1. Inspect the Trade Money Management repository and the completed Trade Planner module first. Use the project's package manager, TypeScript settings, design tokens, and build conventions.
2. Add an extension package/application within that project. Bundle all executable code into the extension output.
3. Keep browser-specific storage and Chrome API calls behind adapters. The shared calculator must remain browser-independent.
4. Produce a loadable unpacked extension, build instructions, and a short manual QA checklist. Do not publish it to the Chrome Web Store unless separately requested.

## Version 1 user experience

- Clicking the toolbar action opens or toggles a **global side panel** available beside any webpage.
- The panel shows direction, capital, risk %, entry, stop, leverage, and up to five target prices/allocations.
- It shows risk budget, quantity, notional, initial margin, target results, cumulative R, and the same validation messages as the web app.
- It remembers the last draft and offers save, reopen, duplicate, delete, JSON export, and JSON import if those features exist in the web planner. Keep the compact layout usable at narrow side-panel widths.
- Include an “Open full planner” link to the project app's configured URL. Do not pass account capital or trade details in URL query parameters by default.
- All prices are entered manually in version 1. Chart reading is a later, separately scoped feature.

## Chrome architecture

Use **Manifest V3** and Chrome's `sidePanel` API. Set `minimum_chrome_version` to at least `114` for the side panel API; verify the final minimum against every API used. The production manifest should contain at least the following concepts, with built asset paths adjusted to the project's bundler:

```json
{
  "manifest_version": 3,
  "name": "Trade Money Management",
  "version": "0.1.0",
  "minimum_chrome_version": "114",
  "permissions": ["sidePanel", "storage"],
  "action": { "default_title": "Open Trade Planner" },
  "side_panel": { "default_path": "sidepanel.html" },
  "background": { "service_worker": "service-worker.js" }
}
```

In the service worker, configure toolbar-click behavior with `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })`. Register any event listeners at module startup. Do not keep the only copy of user state in service-worker globals because the worker may stop and restart. The UI lives in the side-panel page, not the service worker.

Package the shared calculator and UI JavaScript locally in the extension. Manifest V3 does not permit remotely hosted executable code. Do not add host permissions or content scripts in version 1. The initial required permissions are `sidePanel` and `storage` only.

## Storage and relationship to the web app

Use `chrome.storage.local` for extension drafts and saved plans, with the versioned schema in the web planner spec. Validate and migrate stored data when the schema changes. The extension's storage is separate from the website's local storage; neither side should claim that plans automatically sync.

JSON export/import can transfer plans between the two surfaces in version 1. Validate imported JSON, reject unsupported schema versions with a useful message, and never execute imported content. If the Trade Money Management already has account-backed plan storage, synchronization may be designed as a separate feature using that system and its existing authentication model.

## Optional future chart integration

If the user later requests chart data capture, make it an explicit action such as “Use current chart price.” Request the smallest required access, such as temporary `activeTab` access or site-specific optional host permissions. Define supported sites and fields, handle missing/changed page structure, and show the captured value for user confirmation before applying it. Do not inject a content script into all sites by default.

## Accessibility and reliability

- Use explicit labels, keyboard-operable controls, visible focus, and readable error text.
- Persist input edits without interrupting typing; recover the last draft after closing/reopening the panel and restarting Chrome.
- Show units and rounding consistently with the web app. Never store derived values as authoritative data.
- Handle unavailable storage, malformed imported plans, and calculation errors without a blank panel.
- Make the configured full-app URL easy to change for development and production builds.

## Acceptance criteria

- `chrome://extensions` can load the generated unpacked directory with no manifest or runtime errors.
- Clicking the extension icon opens the panel, and the panel works beside ordinary webpages without requesting page access.
- The web planner's reference fixture gives identical results in the extension.
- The last draft persists across panel close/reopen and Chrome restart.
- JSON exported by either surface imports into the other and produces the same inputs and calculated results.
- Wrong-side targets, zero stop distance, invalid allocations, and infeasible margin show the same messages as the web planner.
- The built extension contains its executable assets locally and requests no host permissions in version 1.
- The implementing agent records build/load instructions, the tested Chrome version, and any differences from this spec.

## Chrome references

- [Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)
- [Storage API](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Manifest V3](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
- [Extension service workers](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers)
