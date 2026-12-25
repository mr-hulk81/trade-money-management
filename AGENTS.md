# Trade Money Management agent guide

Read `docs/architecture.md` and the two project specifications before changing the planner. Keep financial formulas and validation in `packages/planner-core`, browser storage in app adapters, and shared rendering in `packages/planner-ui`. Run `npm test`, `npm run typecheck`, and `npm run build` after behavior changes. Build output for Chrome is `apps/extension/dist`; never add remote executable code or host permissions for version 1.
