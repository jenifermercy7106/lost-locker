const express = require("express");
const cors = require("cors");
const { createItemsRouter } = require("./routes/items");

function createApp(pool) {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN || "*";
  const maxJsonSize = process.env.MAX_JSON_SIZE || "5mb";

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((s) => s.trim()),
    })
  );
  app.use(express.json({ limit: maxJsonSize }));

  app.get("/health", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ status: "ok", database: "connected" });
    } catch (err) {
      console.error("Health check failed:", err.message);
      res.status(503).json({ status: "error", database: "disconnected" });
    }
  });

  app.use("/items", createItemsRouter(pool));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, _req, res, _next) => {
    if (err.type === "entity.too.large") {
      return res.status(413).json({ error: "Payload too large" });
    }
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON body" });
    }
    console.error("Unhandled error:", err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}

module.exports = { createApp };
