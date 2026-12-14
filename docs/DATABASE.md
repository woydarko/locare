# Database

## Storage model
- Database/provider: Cloudflare D1 (SQLite) bound to the Pages Functions (ARCHITECTURE.md). Gear identity and ownership are **not** stored here: they live on CKB and are re-read from chain.
- Ownership model: anonymous devices identified by their Fiber node public key and a device API key; owners additionally identified by the lock hash of the CKB address that holds the gear.
- Data classification: public (listings, prices, owner Fiber pubkeys), internal (rentals, invoice requests, payment hashes and preimages after payment), sensitive (API key hashes). No personal data (no names, emails; IPs are not stored).

## Entities
| Entity | Purpose | Owner | Retention |
| --- | --- | --- | --- |
| devices | Device API keys mapped to Fiber pubkeys | system | Until the hackathon demo ends; wiped on retro cleanup |
| stalls | Owner listing per gear item (price, status, heartbeat) | owner device | Until owner closes or the item leaves the owner's wallet |
| rentals | One rental session (renter, gear, budget, price at start) | renter device | 30 days, then deleted |
| ticks | One minute inside a rental: invoice request, invoice, payment proof | renter + owner | 30 days, then deleted |

## Schema
- `devices`
  - `device_id TEXT PRIMARY KEY` (random UUID)
  - `fiber_pubkey TEXT NOT NULL` (33-byte compressed secp256k1, hex; unverified and informational only, never used for authorization; indexed, not unique)
  - `api_key_hash TEXT NOT NULL UNIQUE` (SHA-256 of the API key; raw key never stored)
  - `ckb_lock_hash TEXT NULL` (set after the device proves control of a CKB address)
  - `created_at INTEGER NOT NULL`
  - `last_seen_at INTEGER NOT NULL DEFAULT 0` (owner heartbeat; written at most every 5 s per device)
- `stalls`
  - `spore_id TEXT PRIMARY KEY` (32-byte hex)
  - `gear_id TEXT NOT NULL` (e.g. `storm-spear`), `rarity TEXT NOT NULL`
  - `owner_device_id TEXT NOT NULL REFERENCES devices(device_id)`
  - `owner_lock_hash TEXT NOT NULL`
  - `owner_fiber_pubkey TEXT NOT NULL`
  - `price_shannons_per_min TEXT NOT NULL` (base units of `asset`: shannons for CKB, 1e-8 for cWBTC)
  - `asset TEXT NOT NULL DEFAULT 'ckb'` (`ckb` or `cwbtc`; signed into the listing and copied into the rental) (decimal string, 10,000,000 to 1,000,000,000)
  - `status TEXT NOT NULL CHECK (status IN ('open','closed'))`
  - (Open status = `status = 'open'` and the owner device's `last_seen_at` within 15,000 ms)
  - `last_owner_check_at INTEGER NOT NULL`, `last_nonce INTEGER NOT NULL DEFAULT 0`
  - `updated_at INTEGER NOT NULL`
- `rentals`
  - `rental_id TEXT PRIMARY KEY` (random UUID)
  - `renter_device_id TEXT NOT NULL REFERENCES devices(device_id)`
  - `spore_id TEXT NOT NULL REFERENCES stalls(spore_id)`
  - `owner_device_id TEXT NOT NULL`
  - `price_shannons_per_min TEXT NOT NULL` (copied at start; later price changes do not affect a running rental)
  - `max_minutes INTEGER NOT NULL CHECK (max_minutes BETWEEN 1 AND 10)`
  - `status TEXT NOT NULL CHECK (status IN ('active','ended'))`
  - `created_at INTEGER NOT NULL`, `ended_at INTEGER NULL`
- `ticks`
  - `rental_id TEXT NOT NULL REFERENCES rentals(rental_id)`
  - `minute INTEGER NOT NULL` (1-based)
  - `request_id TEXT NOT NULL UNIQUE`
  - `status TEXT NOT NULL CHECK (status IN ('requested','invoiced','paid','failed','not_charged'))` (the API sets requested, invoiced, paid, not_charged; `failed` exists only in the client receipt: an invoiced tick without a proof stays `invoiced` = unpaid)
  - `invoice TEXT NULL`, `last_hop TEXT NULL` (JSON), `payment_hash TEXT NULL UNIQUE`
  - `preimage TEXT NULL` (stored only after payment; it is the public proof of payment)
  - `requested_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL`
  - `PRIMARY KEY (rental_id, minute)`

- `rate_limits` (abuse control, SECURITY.md)
  - `key TEXT NOT NULL` (e.g. `register:<ip>`), `window_start INTEGER NOT NULL`, `count INTEGER NOT NULL`, `PRIMARY KEY (key, window_start)`

## Relationships
- One device has many stalls (as owner) and many rentals (as renter).
- One stall has many rentals; one rental has 1 to `max_minutes` ticks.
- Delete/update behavior: no cascades. Rentals and ticks are kept for receipts; stalls are set to `closed` rather than deleted when the item leaves the owner's wallet.

## Access rules
- Devices: created by `POST /api/devices` (rate-limited). A caller is identified by the API key; the server resolves `device_id` from `api_key_hash`. Clients never pass a device ID to act as someone else.
- Stalls: read by anyone (public fields only). Create/update only by the device whose verified `ckb_lock_hash` equals the on-chain lock of the Spore, with a valid CKB signature over `{sporeId, price, status, fiberPubkey, nonce}` and `nonce > last_nonce`.
- Rentals and ticks: renter reads/writes own rentals; owner reads invoice requests for own stalls and writes invoices for those requests only; owner reads paid ticks for own stalls (earnings).
- Enforced in Functions handlers with one `requireDevice()` check plus ownership predicates in SQL `WHERE` clauses.

## Queries and indexes
- Armory: stalls joined to devices on `owner_device_id`; status computed from `devices.last_seen_at`. Index `stalls(owner_device_id)`.
- D1 write budget (free tier ~100k rows/day, to re-check on Cloudflare's pricing page): one open owner tab = at most 1 heartbeat row per 5 s (about 17k/day); one rental minute = about 3 row writes (tick request, owner invoice, proof).
- Owner inbox: `SELECT ... FROM ticks JOIN rentals USING (rental_id) WHERE rentals.owner_device_id=? AND ticks.status='requested'`. Index `rentals(owner_device_id)`, `ticks(status)`.
- Renter poll: by primary key `(rental_id, minute)`.
- Earnings: ticks with `status='paid'` joined to rentals by `owner_device_id`.

## Migrations and seed data
- Migration tool: `apps/web/schema.sql` applied with `wrangler d1 execute`; schema changes during the hackathon reset the demo DB (no production data).
- Seed data: none in the DB. Demo gear is minted on-chain by `tools/mint`; demo owners create stalls through the UI.
- Backups: `wrangler d1 export` before each schema change; restore check = `/api/health` OK and Armory loads.

## Data validation
- Hex fields: `^0x[0-9a-f]{64}$` for spore IDs, payment hashes and preimages; Fiber pubkey `^0x0[23][0-9a-f]{64}$`.
- Price: integer shannons between 10,000,000 (0.1 CKB) and 1,000,000,000 (10 CKB), multiple of 10,000,000.
- `max_minutes` 1-10; a new tick's `minute` must equal last minute + 1 and be <= `max_minutes`.
- Proof: `sha256(preimage) == payment_hash` and the tick's invoice payment hash equals `payment_hash`.
- Failure responses use the error shape in ARCHITECTURE.md (`INVALID_PRICE`, `BAD_PROOF`, `BUDGET_REACHED`, `OWNER_OFFLINE`).
