# Manual Chrome QA

Tested build target: Chrome 114+; the installed Chrome version has not yet been used for an interactive load test.

1. Run `npm run build`, then load `apps/extension/dist` from `chrome://extensions` using Developer mode and Load unpacked.
2. Check that the extension reports no manifest or service-worker errors and requests only `sidePanel` and `storage`.
3. Click the toolbar action on two ordinary sites. Confirm the panel opens without page-access prompts.
4. Enter the reference fixture from the planner spec. Confirm quantity 5 and cumulative R of 1, 2.5, and 4.75.
5. Close and reopen the panel, then restart Chrome; confirm the draft remains.
6. Enter an invalid stop and target order; confirm readable errors and no invalid result.

Named plan management and JSON transfer are future slices and are not covered by this baseline.
7. Switch between English and Persian in the panel. Confirm labels, errors, and results translate; Persian flows right to left. Close and reopen the panel to confirm the language choice remains.
