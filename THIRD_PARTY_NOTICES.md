# BoardLens third-party notices

This source checkout contains no installed npm packages or redistributed engine or model binaries. The table records expected upstream licenses for review. A release requires checking the resolved versions and the rights for each bundled asset. The build generates /licenses/notices.txt from the lockfile, package license files and asset hashes.

| Component | Upstream attribution | Expected license |
|---|---|---|
| Next.js | Vercel and contributors | MIT |
| React and React DOM | Meta Platforms and contributors | MIT |
| Tailwind CSS | Tailwind Labs | MIT |
| Lucide | Lucide and Feather contributors | ISC and MIT notices |
| react-chessboard | react-chessboard contributors | MIT |
| chess.js | Jeff Hlywa and contributors | BSD-2-Clause |
| @scoriiu/fenshot | scoriiu and contributors | MIT |
| chess-tiles-v2.onnx | Fenshot | Verify model-specific rights before distribution |
| onnxruntime-web, WASM and module glue | Microsoft and contributors | MIT plus bundled notices |
| stockfish and lite-single JS/WASM | Stockfish developers and Nathan Rugg | GPL-3.0, verify exact designation and NNUE provenance |
| pdfjs-dist and worker | Mozilla and contributors | Apache-2.0 plus notices for fonts, CMaps and decoders |
| Dexie | David Fahlander and contributors | Apache-2.0 |
| Zod | Colin McDonnell and contributors | MIT |
| Sample image glyphs | Noto Sans Symbols 2, The Noto Project Authors | SIL OFL 1.1, rendered glyphs only |

Before distributing a build, retain the complete generated inventory, review transitive and embedded components, and provide equivalent access to the exact corresponding source for GPL binaries including patches and build scripts alongside the binaries. Do not use restricted Fenshot models or assume package metadata covers model weights.
