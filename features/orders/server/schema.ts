// Additive DDL shared by the local SQLite migration and the hosted PostgreSQL migration.
export const commerceSchema = `
CREATE TABLE IF NOT EXISTS dn_addresses (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  label TEXT NOT NULL, destination TEXT NOT NULL, preferred INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS dn_default_address ON dn_addresses(owner) WHERE preferred = 1;
CREATE TABLE IF NOT EXISTS dn_carts (
  owner TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE, revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS dn_cart_items (
  owner TEXT NOT NULL REFERENCES dn_carts(owner) ON DELETE CASCADE, sku TEXT NOT NULL,
  position INTEGER NOT NULL, item TEXT NOT NULL, PRIMARY KEY(owner, sku)
);
CREATE TABLE IF NOT EXISTS dn_cart_pet_allocations (
  owner TEXT NOT NULL, sku TEXT NOT NULL, pet TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0),
  PRIMARY KEY(owner, sku, pet), FOREIGN KEY(owner, sku) REFERENCES dn_cart_items(owner, sku) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS dn_orders (
  id TEXT PRIMARY KEY, mode TEXT NOT NULL, reference TEXT UNIQUE NOT NULL, owner TEXT, guest TEXT,
  request_key TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL, created TEXT NOT NULL,
  customer TEXT NOT NULL, totals TEXT NOT NULL, status TEXT NOT NULL, payment TEXT NOT NULL,
  fulfillment TEXT NOT NULL, sync TEXT NOT NULL, avify_id TEXT, CHECK ((owner IS NULL) <> (guest IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS dn_external_order ON dn_orders(mode,avify_id) WHERE avify_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS dn_owner_orders ON dn_orders(owner, mode, created);
CREATE TABLE IF NOT EXISTS dn_checkout_claims (
  order_id TEXT PRIMARY KEY REFERENCES dn_orders(id), mode TEXT NOT NULL,
  owner TEXT NOT NULL, revision INTEGER NOT NULL, UNIQUE(mode, owner, revision)
);
CREATE TABLE IF NOT EXISTS dn_order_items (
  order_id TEXT NOT NULL REFERENCES dn_orders(id), sku TEXT NOT NULL, position INTEGER NOT NULL,
  item TEXT NOT NULL, PRIMARY KEY(order_id, sku)
);
CREATE TABLE IF NOT EXISTS dn_order_pet_allocations (
  order_id TEXT NOT NULL, sku TEXT NOT NULL, pet TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0),
  PRIMARY KEY(order_id, sku, pet), FOREIGN KEY(order_id, sku) REFERENCES dn_order_items(order_id, sku)
);
CREATE TABLE IF NOT EXISTS dn_payment_attempts (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES dn_orders(id), created TEXT NOT NULL,
  state TEXT NOT NULL, operation TEXT NOT NULL, scenario TEXT, token TEXT, callback_hash TEXT UNIQUE,
  updated TEXT NOT NULL, reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS dn_active_payment ON dn_payment_attempts(order_id)
  WHERE state IN ('starting','challenge','completing','unknown','paid','authorized','refunded','voided');
CREATE TABLE IF NOT EXISTS dn_avify_deliveries (
  id TEXT PRIMARY KEY, received TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS dn_order_events (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES dn_orders(id),
  created TEXT NOT NULL, event TEXT NOT NULL, actor TEXT
);
CREATE TABLE IF NOT EXISTS dn_integration_jobs (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES dn_orders(id),
  kind TEXT NOT NULL, state TEXT NOT NULL, updated TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
  detail TEXT, UNIQUE(order_id, kind)
);
CREATE INDEX IF NOT EXISTS dn_job_queue ON dn_integration_jobs(state, updated);
`;
