const { Pool } = require("pg");

const DEFAULT_RETRY_ATTEMPTS = 10;
const DEFAULT_RETRY_DELAY_MS = 2000;

function createPool() {
  const config = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST || "localhost",
        port: Number(process.env.PGPORT) || 5432,
        user: process.env.PGUSER || "locker",
        password: process.env.PGPASSWORD || "locker_pass",
        database: process.env.PGDATABASE || "lost_locker",
      };

  return new Pool({
    ...config,
    max: Number(process.env.PGPOOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

async function initDb(pool, options = {}) {
  const retries = options.retries ?? DEFAULT_RETRY_ATTEMPTS;
  const delayMs = options.delayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query("SELECT 1");
      break;
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(
        `Database not ready (attempt ${attempt}/${retries}): ${err.message}. Retrying in ${delayMs}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      category VARCHAR(20) NOT NULL CHECK (category IN ('Keys', 'Gadgets', 'Bags', 'Cards', 'Other')),
      place VARCHAR(120) NOT NULL,
      contact VARCHAR(120) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS item_photos (
      item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
      mime_type VARCHAR(64) NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
    CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at DESC, id DESC);
  `);

  // Seed initial sample items only when the items table is empty
  await pool.query(`
    INSERT INTO items (name, category, place, contact)
    SELECT seed.name, seed.category, seed.place, seed.contact
    FROM (VALUES
      ('Bike keys', 'Keys', 'Parking', 'Security desk'),
      ('Room key with red tag', 'Keys', 'Library', 'Librarian'),
      ('Black earbuds', 'Gadgets', 'Canteen', 'Canteen counter'),
      ('Blue backpack', 'Bags', 'Block A', 'Office'),
      ('College ID card', 'Cards', 'Bus stop', 'Office')
    ) AS seed(name, category, place, contact)
    WHERE NOT EXISTS (SELECT 1 FROM items);
  `);
}

module.exports = { createPool, initDb };
