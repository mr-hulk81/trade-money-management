# Trading Project

TypeScript monorepo for a web Trade Planner and Chrome side panel. Both surfaces import the same pure calculator from `packages/planner-core`. `packages/planner-ui` is a small shared first slice. Browser storage stays in each app adapter.

## Requirements

Node 22, npm 10, Chrome 114+ for the extension. Docker is optional for the web app.

## Run

From this directory:

```sh
npm install
npm run dev
```

Open `http://localhost:5173`. Run `npm test`, `npm run typecheck`, and `npm run build` for checks. Load `apps/extension/dist` through Chrome's `chrome://extensions` > Developer mode > Load unpacked. To point the extension at another web URL, set `VITE_FULL_PLANNER_URL` during its build; the default is `http://localhost:5173`.

For the containerized web app: `make up`, then open `http://localhost:8080`. `make down` stops it.

## Current scope

This foundation supports manual inputs, up to five targets, shared gross calculations, validation, and separate draft persistence. Named saved plans, JSON transfer, richer target results, schema migrations, and full manual Chrome QA remain for later slices. No order placement or chart access is included.
