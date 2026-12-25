# Architecture

This is one product with two presentation surfaces: `apps/web` and `apps/extension`. The Trade Planning domain lives in `packages/planner-core` and has no browser dependencies. `packages/planner-ui` renders the first shared form. Each app owns its draft storage adapter (`localStorage` for web, `chrome.storage.local` for extension). The extension service worker only sets toolbar behavior; the panel owns the UI.

The initial vertical slice calculates gross risk, quantity, margin, and remaining-position target exits. No backend or account authentication is needed yet. The web app is containerized for local serving; the Chrome extension must be loaded unpacked. The two storage areas do not synchronize.

The supplied Pine Script is the source idea for the inputs and chart levels. Its position-sizing and RR-goal exit calculations are intentionally not ported: the companion specification defines corrected gross sizing and percentages of the remaining position. Chart overlays are outside this first version.

The product name is Trade Money Management. The web and extension adapters read legacy `trading-project.*` draft and theme keys, then write new `trade-money-management.*` keys on the next change.

The shared planner UI owns English and Persian translations and sets document language and direction. The calculator returns language-neutral validation codes. Each app stores its language preference in its own browser storage area.
