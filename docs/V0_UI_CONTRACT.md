# v0.app frontend brief

Create a pull request from v0/initial-ui targeting main in BoardLens. Implement the **visual UI only** using Next.js 16 App Router, React 19, strict TypeScript, Tailwind 4, shadcn/ui and Lucide. Use the existing src directory, npm package, path aliases and PostCSS configuration. Keep the codebase intact. Add src/app, src/components and src/mocks. Preserve scripts, existing dependencies, public assets, controllers, src/lib, tests and configuration. Add only presentation dependencies. Use npm. Do not create a second lockfile format.

Import types from @/lib/ports. Views receive plain display models and callback props. Supply mock adapters under src/mocks for preview. Use the typed ScanResult, EngineLine, SavedPosition, Folder, Sm2Rating and AppSettings fields exactly. Keep binary data out of serializable UI props. Expose slots or refs for board, crop canvas, PDF canvas and local video. Codex will supply browser adapters after review. Do not import runtime controllers, fetch data, load models, implement chess logic, workers, storage, media capture, PDF parsing, service workers, API routes, actions, analytics or network links. Do not regenerate the project. Use the local app icons and /samples/clean-green.png. Reference /manifest.webmanifest in layout metadata. Use system fonts.

Design a focused chess workspace with a warm paper background, deep forest-green accents, strong typography, restrained borders and generous board space. Use accessible light and dark themes. The board is the dominant element. On phones stack controls below the board and use tabs for panels. Keep touch targets large, support keyboard navigation, screen reader labels, reduced motion and visible focus. Represent warnings with text and icons. Include empty, busy, success and recoverable-error states with mock toggles.

## Screens

- / — Scan Hub with “100% Local · Zero Uploads”, compact privacy and offline indicators, dropzone, image input, Ctrl+V hint, Capture Tab/Window, upload and sample actions. Include navigation to PDF, video and study. Show a shared crop dialog with preview canvas, rotation, zoom, region resize handles, reset, Scan Full Image, Scan Selection, Enter, Esc and R hints. Include unsupported capture and retry states.
- /analyze — Split workspace with board slot, move list, navigation, promotion, flip, source, eval bar and up to five engine lines. Show candidate castling, en passant, counters, White/Black to move, spare pieces and delete. Require explicit confirmation before analysis. Show uncertainty at board level when lowConfidenceSquares is null. Include an unreliable-scan warning, editing and legality states, depth, pause, resume, MultiPV and arrows. Provide save, create card, PGN and FEN exports. Use callback buttons for external actions. Each disclosure needs fresh confirmation from the runtime. Never store consent.
- /pdf — Local file input, page jump, visible thumbnail window, main page canvas slot, zoom and region/full-page scan buttons. Include password, cancellation and error states.
- /video — Local video element ref, seek timeline, play/pause, ±5s, ±1s, approximate ±1 frame, and Capture Frame. Reuse the crop dialog.
- /library — Search, sort, tag filters, folders, position cards, notes, thumbnails, multi-select, edit, delete, JSON backup preview, merge and confirmed replace, PGN/FEN import and export. Include a temporary storage warning.
- /flashcards — Due count, board, move attempt, reveal, Again/Hard/Good/Easy, upcoming reviews and completion state.
- /settings — Theme, coordinates, orientation, engine defaults, storage usage, offline status, progress, Cache Offline Pack Now, Clear Offline Cache and separate confirmed Clear Personal Data. Show licenses and privacy details.

## Stable test IDs

Set data-testid on the actual interactive elements or regions. See tests/e2e/privacy.spec.ts.

- Scan uses scan-hub, image-input, scan-full.
- Analysis uses position-editor, confirm-position, engine-line-1, save-position, position-title, save-confirm, create-card, solution-uci, card-confirm.
- Study uses reveal, grade-good, study-complete.
- Settings uses cache-pack, offline-ready.
- PDF uses pdf-input, pdf-page and scan-page. Video uses video-input, video-player and capture-frame.

## Codex integration after the PR

Codex will replace mock composition at page boundaries. Bind useScan and renderCrop on image views, book and localVideo for media, restore and useAnalysis on analysis, and openLibrary for study. Mount react-chessboard with its options prop and the controller's options. Register offline caching only in a production client effect. Keep Next navigation prefetch disabled for feature routes. Never put source names, queries or FENs in internal URLs.
