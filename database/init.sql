-- Lost Locker PostgreSQL schema and initial seed data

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

-- Seed sample items only when the table is empty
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
