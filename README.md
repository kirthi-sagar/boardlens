# BoardLens

Browser-local chess diagram recognition, analysis and study. GPL-3.0-only.

**Runtime-first development snapshot.** This repository is ready for the v0 visual pass. It does not include Next.js pages yet. No hosted service, backend or account is required by the application. Read [the v0 brief](docs/V0_UI_CONTRACT.md) before generating the frontend.

## Current verification boundary

Node-only tests cover source-pixel crops, capture cleanup, UCI parsing and search barriers, review scheduling, temporary handoff, synthetic build assets, and a simulated offline cache. These checks use Node 22.18+ and no downloaded packages.

    npm run test:core

This checkout was prepared without npm registry access. Dependency ranges are provisional. No lockfile, production build, browser benchmark or browser compatibility result is claimed. Never ship unreviewed binaries.

## First connected installation

1. Run `npm install --ignore-scripts` in a clean checkout. Review the dependency tree, package lifecycle scripts, engine requirements, actual declarations and licenses. Commit the reviewed npm lockfile. Update incompatible selections before continuing.
2. Check Fenshot's recognizer, orientation and confidence fields, the model license, ONNX Runtime glue and the exact Stockfish lite-single filenames. Check PDF.js worker and auxiliary paths. Inspect the v5 chessboard options declarations. Confirm single-thread WASM without isolation.
3. Run `npm ci`, `npm run build:runtime`, and `npm test`. The runtime build checks TypeScript and bundles browser entry points with external packages for integration diagnostics. Next.js owns the final browser bundle and worker URLs.
4. Run `npx playwright install chromium firefox webkit` and `npm run bench:scanner`. The benchmark uses a temporary loopback static fixture server. The six synthetic examples are smoke checks. Expand the dataset with redistributable real-world fixtures before making accuracy claims.
5. After the v0 screens and Codex adapters are integrated, run `npm run dev` for local development and `npm run build` for the static export. Run `npm run test:e2e` against that export. The Playwright server is test-only.

## Data and network

Load only static resources on this origin. Do not put FENs in request URLs. Temporary analysis state stays in the current tab. Library data stays in IndexedDB. Export a local backup before clearing browser storage. Original PDFs and videos are transient. A user may disclose an exact FEN or search query after reviewing a fresh destination-specific confirmation. Never share other metadata. No analytics, telemetry, API routes, COOP or COEP.

## Delivery

Generate UI on a v0/* branch, review its PR and Vercel Preview, then integrate controllers on a separate branch. Disable the Vercel Toolbar, analytics and build telemetry. Use static output from out/. Verify the deployed CSP, clean routes, HTTP MIME types and immutable asset hashes. See [release checks](docs/RELEASE.md) and [notices](THIRD_PARTY_NOTICES.md).
