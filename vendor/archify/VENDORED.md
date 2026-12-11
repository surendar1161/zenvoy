# Vendored: Archify

- Source: https://github.com/tt-a1i/archify, folder `archify/`, commit `0533457` (Archify 3.3.5).
- License: Apache-2.0 (`LICENSE`, `NOTICE`), with MIT parts (`LICENSE-MIT`) and third-party notices (`THIRD_PARTY_NOTICES.md`). Keep these files.
- Used by: `lib/proposal-plan-render.ts`, which calls `renderers/shared/svg-export.mjs` to draw the visual project plan in proposals.
- Copied: only what a workflow SVG export loads (traced with a file-access hook): `renderers/shared`, `renderers/workflow`, `explainer`, `locales`, `schemas`, `story/output.mjs`, `story/vendor`, `scripts/check-render-output.mjs`, `assets/template.html`, plus the license files and `package.json`.
- Not modified. To update: copy the same paths from a newer commit, then run `npx vitest run tests/21-proposal-plan.test.ts`.
