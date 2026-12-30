require("dotenv").config();

const { createPool, initDb } = require("./db");
const { createApp } = require("./app");

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  const pool = createPool();
  await initDb(pool);

  const app = createApp(pool);
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Lost Locker backend listening on http://localhost:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err) => {
  console.error("Failed to start backend:", err);
  process.exit(1);
});
