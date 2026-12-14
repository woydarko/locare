# Security

Testnet-only hackathon product. No real funds. Even so, keys and tokens are handled as if they were real so the design survives a move to mainnet.

## Assets and trust boundaries
- Protected data:
  - Users' burner keys (Fiber key + CKB key) in their own browser; channel funds in their own browser node.
  - Device API keys (identify a device to the API).
  - Admin mint key (creates gear in the Locare cluster; builder's machine only).
- Trusted inputs: CKB chain data from the testnet RPC; payment proofs that verify cryptographically (preimage hashes to the payment hash of an invoice signed by the listed owner).
- Untrusted inputs: everything from browsers (API requests, invoices posted by owners, proofs posted by renters), listing prices.
- External dependency: Bottle (public Fiber node run by the Fiber team) routes every payment; it cannot take funds without the preimage but can refuse to route (availability risk).
- Threats relevant to this product:
  - Fake gear listed as authentic (Spore outside the cluster, or item no longer owned).
  - Renter uses gear without paying (modified client).
  - Owner lists gear they do not own, changes price mid-rental, or posts an invoice for the wrong amount or another payee.
  - Abuse: device registration spam, tick spam, inbox polling floods.
  - Private keys leaking into the repo, logs or client bundle.

## Authentication and authorization
- Identity: no accounts. A device registers its Fiber pubkey and receives a random API key (`Authorization: Bearer <apiKey>`); the API stores only its SHA-256.
- Owner proof: the owner signs a challenge with the CKB key that holds the gear; the API verifies the signature against the lock and the on-chain Spore cell before accepting a listing change.
- Roles and permissions:

| Action | Anonymous | Renter device | Owner device (proven lock) |
| --- | --- | --- | --- |
| View Armory, health | yes | yes | yes |
| Register device | yes (rate-limited) | - | - |
| Create rental, request ticks, post proofs | no | own rentals only | own rentals only |
| Update stall, read inbox, post invoices | no | no | own gear only |
| View earnings | no | no | own stalls only |

- Ownership checks: every stall update and rental start re-reads the Spore cell from CKB and compares lock hash and cluster ID.
- Recovery and revocation: lost browser profile = lost burner keys and testnet funds (documented). Every registration creates a new device row and key; the Fiber pubkey sent at registration is public and unverified, so it is never used for authorization (payee identity comes from the CKB-signed stall listing). The API fails closed with `SERVER_MISCONFIGURED` if `API_KEY_PEPPER` is missing or shorter than 32 characters. A device key can be revoked by deleting its row.

### Trust assumptions (stated honestly to judges)
- The API never holds money, keys or preimages before payment; it only relays invoice requests and stores proofs. A malicious API could deny service or hide listings, not steal funds.
- Payments depend on Bottle being online and having liquidity.
- The game is single-player. A modified client can keep using rented gear without paying; the owner loses only unpaid rent for that session and never the item. Proofs make honest play the default, not a guarantee.
- Owners must keep their tab open to earn; this is by design (no custodian, no LSP).

## Secrets and configuration
- Secret names only (values never in chat, docs, logs or the repo):
  - `ADMIN_MINT_PRIVATE_KEY` (only in the builder's local `.env` for `tools/mint`)
  - `API_KEY_PEPPER` (Cloudflare secret, mixed into API key hashes)
- Public configuration (safe in the client): `VITE_CKB_RPC_URL`, `VITE_BOTTLE_ADDRESS`, `VITE_BOTTLE_PUBKEY`, `VITE_LOCARE_CLUSTER_ID`.
- Storage and rotation: Cloudflare secrets via `wrangler secret put`; rotate after the hackathon (retro checklist).
- Client exposure: the browser holds only the user's own burner keys (testnet, generated locally); no operator or admin key ever reaches the bundle; Phase 5 greps the built bundle for key patterns.

## Input and output handling
- Validation: every API body validated with explicit schemas (hex lengths, integer ranges, enums) before use; reject unknown fields.
- Invoices from owner clients: the renter's node runs `parseInvoice` before paying and rejects any invoice whose amount, currency (`Fibt`) or payee pubkey differs from the listing. The API does not decode invoices: it checks the invoice format, that the route hint goes through Bottle, and that the payment hash is unique.
- Injection/XSS: SQL only through prepared statements; React escapes text by default; no `dangerouslySetInnerHTML`; DOB content parsed as JSON and only known fields rendered.
- Upload restrictions: no file uploads.
- Rate limits/abuse: per IP and per API key: device registration 5/hour. Tick requests have no separate rate limit: they are bounded by in-order minutes and the 10-minute budget per rental. Inbox polls are not rate-limited (a `rate_limits` write per poll would cost more D1 writes than it saves); heartbeats write one `devices` row at most every 5 s. Exceeding returns `429` with `RATE_LIMITED`.
- Headers: `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, plus a Content-Security-Policy: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://testnet.ckbapp.dev https://testnet.ckb.dev wss://bottle.fiber.channel; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'` (fiber-js needs WASM compilation and blob workers; verified in Task 1/2).

## Privacy
- Data collected: Fiber pubkeys, CKB lock hashes, rental and payment metadata, prices. Purpose: running rentals and receipts.
- Not collected: names, emails, IP addresses in the database (Cloudflare may log IPs per its own policy).
- Retention: rentals/ticks 30 days; all data wiped after the hackathon unless the project continues.
- Logging redaction: never log API keys or private keys; payment hashes may be logged; preimages only after the tick is final.

## Dependencies and deployment
- Dependency policy: pin exact versions for `@fiber-pay/sdk` (0.3.1), `@nervosnetwork/fiber-js` (0.10.1) and CCC packages; commit `pnpm-lock.yaml`; read release notes before any upgrade.
- Environment separation: local (`wrangler pages dev`, testnet, throwaway keys) and demo (Cloudflare Pages, testnet). No mainnet.
- Security-sensitive change review: any change touching keys, proofs, ownership checks or headers gets a dedicated review pass (`requesting-code-review`) before deploy.

## Verification
Tests listed in TESTING.md: permission denial (non-owner stall update, renter reading other rentals), signature checks, proof tampering, invoice mismatch, rate limits, bundle secret scan. Residual risks and owners:
- Bottle availability and liquidity: accepted for hackathon (recorded fallback video); owner: builder; roadmap: own routing node or Hosted LSP.
- Client-side enforcement of rentals: accepted (single-player, no item custody risk); owner: builder.
- Burner keys in browser storage: accepted for testnet; owner: builder; roadmap: wallet connector (CCC/JoyID).
This document does not establish regulatory compliance.
