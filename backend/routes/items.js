const express = require("express");
const {
  VALID_CATEGORIES,
  validateNewItem,
  parseItemId,
} = require("../validation");

function formatItem(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    place: row.place,
    contact: row.contact,
    photo: row.has_photo ? `/items/${row.id}/photo` : "",
    created_at: row.created_at,
  };
}

function createItemsRouter(pool) {
  const router = express.Router();

  // GET /items?category=Keys&q=bike
  router.get("/", async (req, res, next) => {
    try {
      const conditions = [];
      const params = [];

      const category =
        typeof req.query.category === "string"
          ? req.query.category.trim()
          : "";
      if (category) {
        if (!VALID_CATEGORIES.includes(category)) {
          return res.status(400).json({
            error: `category must be one of: ${VALID_CATEGORIES.join(", ")}`,
          });
        }
        params.push(category);
        conditions.push(`i.category = $${params.length}`);
      }

      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q) {
        params.push(`%${q}%`);
        const p = `$${params.length}`;
        conditions.push(
          `(i.name ILIKE ${p} OR i.category ILIKE ${p} OR i.place ILIKE ${p})`
        );
      }

      const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

      const result = await pool.query(
        `SELECT i.id, i.name, i.category, i.place, i.contact, i.created_at,
                (p.item_id IS NOT NULL) AS has_photo
         FROM items i
         LEFT JOIN item_photos p ON p.item_id = i.id
         ${whereClause}
         ORDER BY i.created_at DESC, i.id DESC`,
        params
      );

      res.json(result.rows.map(formatItem));
    } catch (err) {
      next(err);
    }
  });

  // GET /items/:id
  router.get("/:id", async (req, res, next) => {
    try {
      const id = parseItemId(req.params.id);
      if (!id) {
        return res.status(400).json({ error: "Invalid item id" });
      }

      const result = await pool.query(
        `SELECT i.id, i.name, i.category, i.place, i.contact, i.created_at,
                (p.item_id IS NOT NULL) AS has_photo
         FROM items i
         LEFT JOIN item_photos p ON p.item_id = i.id
         WHERE i.id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Item not found" });
      }

      res.json(formatItem(result.rows[0]));
    } catch (err) {
      next(err);
    }
  });

  // GET /items/:id/photo
  router.get("/:id/photo", async (req, res, next) => {
    try {
      const id = parseItemId(req.params.id);
      if (!id) {
        return res.status(400).json({ error: "Invalid item id" });
      }

      const result = await pool.query(
        `SELECT mime_type, data FROM item_photos WHERE item_id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Photo not found" });
      }

      const { mime_type: mimeType, data } = result.rows[0];
      res.setHeader("Content-Type", mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(data);
    } catch (err) {
      next(err);
    }
  });

  // POST /items
  router.post("/", async (req, res, next) => {
    const validation = validateNewItem(req.body);
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }

    const { name, category, place, contact, photo } = validation.value;
    let client;

    try {
      client = await pool.connect();
      await client.query("BEGIN");

      const itemResult = await client.query(
        `INSERT INTO items (name, category, place, contact)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, category, place, contact, created_at`,
        [name, category, place, contact]
      );
      const item = itemResult.rows[0];

      if (photo) {
        await client.query(
          `INSERT INTO item_photos (item_id, mime_type, data)
           VALUES ($1, $2, $3)`,
          [item.id, photo.mimeType, photo.buffer]
        );
      }

      await client.query("COMMIT");

      res.status(201).json(
        formatItem({
          ...item,
          has_photo: Boolean(photo),
        })
      );
    } catch (err) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackErr) {
          console.error("Failed to rollback transaction:", rollbackErr.message);
        }
      }
      next(err);
    } finally {
      if (client) client.release();
    }
  });

  // DELETE /items/:id
  router.delete("/:id", async (req, res, next) => {
    try {
      const id = parseItemId(req.params.id);
      if (!id) {
        return res.status(400).json({ error: "Invalid item id" });
      }

      const result = await pool.query(
        `DELETE FROM items WHERE id = $1 RETURNING id`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Item not found" });
      }

      res.json({ deleted: true, id: result.rows[0].id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createItemsRouter };
