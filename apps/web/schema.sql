-- Locare D1 schema (docs/DATABASE.md). Applied with: wrangler d1 execute locare --file schema.sql
-- devices.fiber_pubkey is unverified and informational only (pubkeys are public); never used for authorization.
CREATE TABLE IF NOT EXISTS devices (
  device_id TEXT PRIMARY KEY,
  fiber_pubkey TEXT NOT NULL,
  api_key_hash TEXT NOT NULL UNIQUE,
  ckb_lock_hash TEXT,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS devices_pubkey ON devices(fiber_pubkey);
CREATE TABLE IF NOT EXISTS stalls (
  spore_id TEXT PRIMARY KEY,
  gear_id TEXT NOT NULL,
  rarity TEXT NOT NULL,
  owner_device_id TEXT NOT NULL REFERENCES devices(device_id),
  owner_lock_hash TEXT NOT NULL,
  owner_fiber_pubkey TEXT NOT NULL,
  price_shannons_per_min TEXT NOT NULL,
  asset TEXT NOT NULL DEFAULT 'ckb' CHECK (asset IN ('ckb','cwbtc')),
  status TEXT NOT NULL CHECK (status IN ('open','closed')),
  last_owner_check_at INTEGER NOT NULL,
  last_nonce INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS stalls_owner ON stalls(owner_device_id);
CREATE TABLE IF NOT EXISTS rentals (
  rental_id TEXT PRIMARY KEY,
  renter_device_id TEXT NOT NULL REFERENCES devices(device_id),
  spore_id TEXT NOT NULL REFERENCES stalls(spore_id),
  owner_device_id TEXT NOT NULL,
  price_shannons_per_min TEXT NOT NULL,
  asset TEXT NOT NULL DEFAULT 'ckb' CHECK (asset IN ('ckb','cwbtc')),
  max_minutes INTEGER NOT NULL CHECK (max_minutes BETWEEN 1 AND 10),
  status TEXT NOT NULL CHECK (status IN ('active','ended')),
  created_at INTEGER NOT NULL,
  ended_at INTEGER
);
CREATE INDEX IF NOT EXISTS rentals_owner ON rentals(owner_device_id);
CREATE TABLE IF NOT EXISTS ticks (
  rental_id TEXT NOT NULL REFERENCES rentals(rental_id),
  minute INTEGER NOT NULL,
  request_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('requested','invoiced','paid','failed','not_charged')),
  invoice TEXT,
  last_hop TEXT,
  payment_hash TEXT UNIQUE,
  preimage TEXT,
  requested_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (rental_id, minute)
);
CREATE INDEX IF NOT EXISTS ticks_status ON ticks(status);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
);
