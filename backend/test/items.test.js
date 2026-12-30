const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { validateNewItem, parseItemId } = require("../validation");

// Minimal 1x1 PNG encoded as base64 data URL
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function createMockPool(seedItems = []) {
  let nextId = seedItems.reduce((m, i) => Math.max(m, i.id), 0) + 1;
  const items = seedItems.map((i) => ({ ...i }));
  const photos = new Map();
  let failNextPhotoInsert = false;

  async function runQuery(sql, params = [], state = null) {
    const normalized = sql.replace(/\s+/g, " ").trim();

    if (normalized === "SELECT 1") {
      return { rows: [{ "?column?": 1 }] };
    }

    if (normalized === "BEGIN" || normalized === "COMMIT" || normalized === "ROLLBACK") {
      if (state) {
        if (normalized === "BEGIN") {
          state.snapshotItems = items.map((i) => ({ ...i }));
          state.snapshotPhotos = new Map(photos);
          state.snapshotNextId = nextId;
        } else if (normalized === "ROLLBACK" && state.snapshotItems) {
          items.length = 0;
          items.push(...state.snapshotItems);
          photos.clear();
          for (const [k, v] of state.snapshotPhotos) photos.set(k, v);
          nextId = state.snapshotNextId;
        }
      }
      return { rows: [] };
    }

    if (normalized.startsWith("INSERT INTO items")) {
      const [name, category, place, contact] = params;
      const item = {
        id: nextId++,
        name,
        category,
        place,
        contact,
        created_at: new Date().toISOString(),
      };
      items.push(item);
      return { rows: [item] };
    }

    if (normalized.startsWith("INSERT INTO item_photos")) {
      if (failNextPhotoInsert) {
        failNextPhotoInsert = false;
        throw new Error("Simulated photo insert failure");
      }
      const [item_id, mime_type, data] = params;
      photos.set(item_id, { mime_type, data });
      return { rows: [] };
    }

    if (normalized.startsWith("SELECT mime_type, data FROM item_photos WHERE item_id = $1")) {
      const photo = photos.get(params[0]);
      return { rows: photo ? [photo] : [] };
    }

    if (normalized.startsWith("SELECT i.id, i.name, i.category, i.place, i.contact, i.created_at")) {
      let rows = items.map((i) => ({ ...i, has_photo: photos.has(i.id) }));

      if (normalized.includes("WHERE i.id = $1")) {
        rows = rows.filter((i) => i.id === params[0]);
        return { rows };
      }

      let paramIdx = 0;
      if (normalized.includes("i.category = $")) {
        const category = params[paramIdx++];
        rows = rows.filter((i) => i.category === category);
      }
      if (normalized.includes("ILIKE")) {
        const q = params[paramIdx++].slice(1, -1).toLowerCase();
        rows = rows.filter((i) =>
          `${i.name} ${i.category} ${i.place}`.toLowerCase().includes(q)
        );
      }

      rows.sort((a, b) => b.id - a.id);
      return { rows };
    }

    if (normalized.startsWith("DELETE FROM items WHERE id = $1")) {
      const idx = items.findIndex((i) => i.id === params[0]);
      if (idx === -1) return { rows: [] };
      const [removed] = items.splice(idx, 1);
      photos.delete(removed.id);
      return { rows: [{ id: removed.id }] };
    }

    throw new Error(`Unexpected query in mock pool: ${normalized}`);
  }

  return {
    query: (sql, params) => runQuery(sql, params),
    connect: async () => {
      const state = {};
      return {
        query: (sql, params) => runQuery(sql, params, state),
        release: () => {},
      };
    },
    __failNextPhotoInsert() {
      failNextPhotoInsert = true;
    },
    __countItems: () => items.length,
    __hasPhoto: (id) => photos.has(id),
  };
}

describe("validation helpers", () => {
  it("validates a proper item with no photo", () => {
    const result = validateNewItem({
      name: "  Silver watch ",
      category: "Gadgets",
      place: "Gym",
      contact: "Front desk",
      photo: "",
    });
    assert.equal(result.error, undefined);
    assert.equal(result.value.name, "Silver watch");
    assert.equal(result.value.photo, null);
  });

  it("rejects invalid categories and SVG data URLs", () => {
    assert.match(
      validateNewItem({
        name: "Hat",
        category: "Clothing",
        place: "Hall",
        contact: "Office",
      }).error,
      /category/
    );

    assert.match(
      validateNewItem({
        name: "Sticker",
        category: "Other",
        place: "Hall",
        contact: "Office",
        photo: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
      }).error,
      /JPEG, PNG, WebP, or GIF/
    );
  });

  it("parses positive integer item IDs only", () => {
    assert.equal(parseItemId("42"), 42);
    assert.equal(parseItemId("0"), null);
    assert.equal(parseItemId("-5"), null);
    assert.equal(parseItemId("abc"), null);
    assert.equal(parseItemId("1.5"), null);
  });
});

describe("Lost Locker API", () => {
  let pool;
  let server;
  let baseUrl;

  beforeEach(async () => {
    pool = createMockPool([
      {
        id: 1,
        name: "Bike keys",
        category: "Keys",
        place: "Parking",
        contact: "Security desk",
        created_at: "2026-12-30T10:00:00.000Z",
      },
      {
        id: 2,
        name: "Blue backpack",
        category: "Bags",
        place: "Block A",
        contact: "Office",
        created_at: "2026-12-30T11:00:00.000Z",
      },
    ]);

    const app = createApp(pool);
    server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("GET /health reports database connected", async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok", database: "connected" });
  });

  it("GET /items lists items and filters by category and search query", async () => {
    const allRes = await fetch(`${baseUrl}/items`);
    assert.equal(allRes.status, 200);
    const all = await allRes.json();
    assert.equal(all.length, 2);
    assert.equal(all[0].name, "Blue backpack");

    const catRes = await fetch(`${baseUrl}/items?category=Keys`);
    const catItems = await catRes.json();
    assert.equal(catItems.length, 1);
    assert.equal(catItems[0].name, "Bike keys");

    const qRes = await fetch(`${baseUrl}/items?q=block`);
    const qItems = await qRes.json();
    assert.equal(qItems.length, 1);
    assert.equal(qItems[0].place, "Block A");

    const badCat = await fetch(`${baseUrl}/items?category=Invalid`);
    assert.equal(badCat.status, 400);
  });

  it("POST /items stores item and binary photo, then serves it at /items/:id/photo", async () => {
    const createRes = await fetch(`${baseUrl}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Red earbuds",
        category: "Gadgets",
        place: "Library",
        contact: "Librarian",
        photo: TINY_PNG_DATA_URL,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.name, "Red earbuds");
    assert.equal(created.photo, `/items/${created.id}/photo`);

    const photoRes = await fetch(`${baseUrl}${created.photo}`);
    assert.equal(photoRes.status, 200);
    assert.equal(photoRes.headers.get("content-type"), "image/png");
    assert.equal(photoRes.headers.get("x-content-type-options"), "nosniff");
    const bytes = new Uint8Array(await photoRes.arrayBuffer());
    assert.ok(bytes.length > 0);
  });

  it("POST /items rolls back item creation if photo insert fails", async () => {
    const before = pool.__countItems();
    pool.__failNextPhotoInsert();

    const res = await fetch(`${baseUrl}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Broken upload",
        category: "Other",
        place: "Hall",
        contact: "Desk",
        photo: TINY_PNG_DATA_URL,
      }),
    });

    assert.equal(res.status, 500);
    assert.equal(pool.__countItems(), before);
  });

  it("DELETE /items/:id deletes item and cascades photo removal", async () => {
    const createRes = await fetch(`${baseUrl}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Wallet",
        category: "Other",
        place: "Canteen",
        contact: "Counter",
        photo: TINY_PNG_DATA_URL,
      }),
    });
    const created = await createRes.json();
    assert.equal(pool.__hasPhoto(created.id), true);

    const delRes = await fetch(`${baseUrl}/items/${created.id}`, {
      method: "DELETE",
    });
    assert.equal(delRes.status, 200);
    assert.deepEqual(await delRes.json(), { deleted: true, id: created.id });
    assert.equal(pool.__hasPhoto(created.id), false);

    const secondDel = await fetch(`${baseUrl}/items/${created.id}`, {
      method: "DELETE",
    });
    assert.equal(secondDel.status, 404);

    const badId = await fetch(`${baseUrl}/items/not-a-number`, {
      method: "DELETE",
    });
    assert.equal(badId.status, 400);
  });
});
