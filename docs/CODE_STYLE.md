# Code Style

## Languages and conventions
- Language/version: TypeScript (strict) for `apps/web` (incl. `functions/api`), `packages/shared`, `tools/mint`. Node.js 24 (local machine has v26.13.1; pin 24 in `.nvmrc`). API runs on Cloudflare Workers runtime (Pages Functions).
- Naming: files `kebab-case.ts`; React components `PascalCase.tsx`; Phaser scenes `PascalCaseScene.ts`; functions and variables `camelCase`; constants `SCREAMING_SNAKE_CASE`; SQL tables and columns `snake_case`.
- Formatting/linting: Not configured yet. Proposal - needs approval: Prettier defaults + `typescript-eslint` recommended. Commands will be recorded below only after they exist and run.
- Type safety: `strict: true`, no `any` in shared contracts; amounts are `bigint` in code and decimal strings on the wire; hex values typed as `` `0x${string}` ``.

## Organization
- Directory responsibilities: as in ARCHITECTURE.md "Project structure".
- Shared components/utilities: React UI pieces in `apps/web/src/ui/components/`; API contract types in `packages/shared/`.
- Business logic placement: rental and proof rules in `apps/web/functions/api/rentals/`; payment client logic in `apps/web/src/fiber/`; game rules and tuning numbers in `apps/web/src/game/` (`tuning.ts` holds every tunable number from the GDD).
- Import/dependency boundaries: `game/` never imports `fiber/` directly; it reads rental state through one small `rentalState` interface. UI and API communicate only through `packages/shared` types.

## Coding rules
- Keep functions focused; follow established repository patterns.
- Validate external inputs at the trust boundary.
- Handle loading, empty, error, and success states explicitly.
- Avoid silent failures and undocumented magic values (game numbers live in `tuning.ts`).
- Reuse existing components before introducing new abstractions.
- Never block the game loop on network calls; all payment work is async and outside Phaser `update()`.

## Errors and logging
- Error shape (API): `{ "error": { "code": "UPPER_SNAKE", "message": "..." } }`, HTTP 4xx for caller errors, 5xx for server/chain errors.
- Client: map error codes to the copy rules in DESIGN_SYSTEM.md (what happened + what to do).
- Logging: `info` for request lines and tick state changes; `warn` for retries; `error` for failures. Redact per SECURITY.md (no API keys or private keys; preimages only after a tick is final).

## Dependencies
- New packages: need a reason recorded in the PR/commit message; prefer platform features (Web Crypto, D1 bindings) over new packages.
- Versioning/lockfile: exact versions for Fiber/CCC/SDK packages; `pnpm-lock.yaml` committed.

## Review checklist
- Implementation matches the approved feature acceptance criteria.
- Types, format, and lint checks use confirmed repository commands.
- No credentials or unrelated files in the diff.
- Tests cover meaningful changed behavior.

## Verified commands
- Format: Not configured
- Lint: Not configured
- Type check: `pnpm -r typecheck` (tsc in each package; verified 2026-12-13); full build `pnpm -F web build`
Never invent commands or claim checks passed without running them.
