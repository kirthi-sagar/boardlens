# Release gates

- [ ] Verify a clean install and exact package APIs. Review lockfile and generated notices, embedded fonts, model weights, NNUE and GPL corresponding source. Preserve a redistributable source bundle for each release.
- [ ] Review v0 changes for runtime edits and external resources. Remove production mock wiring. Verify input, keyboard and focus behavior on the integrated pages.
- [ ] Verify real network traces show only required local assets, single-threaded runtime, fresh tab home without ML, engine or PDF chunks, correct MIME types and no COOP/COEP.
- [ ] Measure independently labeled digital screenshots, hatched scans, highlighted boards, compressed frames and negative controls. Target at least 98% clean, 90% highlighted, 85% book exact placement and no more than 5% negative false positives. Record unreliable routing and per-category metrics. The current six generated examples are insufficient.
- [ ] Test scan, edit, invalid metadata, Black-to-move signs, promotion, rapid drags and cancellation. Check the actual Lichess and Chess.com URL formats with public test data. Intercept test navigation before it reaches a third party.
- [ ] Test display sharing on a paused YouTube tab and immediate track stop, DPI 2 crop, a 400-page book, rotated pages, seeking, video replacement, storage denial, corrupt backups, merge conflicts, and confirmed replacement.
- [ ] Verify offline direct reloads, scanner, engine, media and study after caching. Simulate interruption, eviction, upgrade and clear. Confirm the old working version remains usable until update.
- [ ] Run Chromium, Firefox and WebKit E2E plus Chrome, Edge, Firefox, macOS Safari and iOS Safari device QA. Check keyboard, small screens, private browsing and fallback states.
- [ ] Review the Vercel Preview with toolbar disabled. Check CSP, caching and generated URLs. Merge reviewed code to main only after gates pass.
