// All data lives in the backend PostgreSQL database via the REST API.
const API_BASE =
  window.API_BASE ||
  (location.port === "8080" || location.port === "80" || location.port === ""
    ? "/api"
    : "http://localhost:3000");

function resolvePhoto(photo) {
  if (!photo) return "";
  return photo.startsWith("/") ? `${API_BASE}${photo}` : photo;
}

async function getItems() {
  try {
    const res = await fetch(`${API_BASE}/items`);
    if (!res.ok) throw new Error(`Failed to fetch items (${res.status})`);
    const items = await res.json();
    return items.map((item) => ({ ...item, photo: resolvePhoto(item.photo) }));
  } catch (err) {
    console.error("Could not load items:", err);
    return [];
  }
}

async function addItem(item) {
  const res = await fetch(`${API_BASE}/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Failed to save item (${res.status})`);
  }
  const created = await res.json();
  return { ...created, photo: resolvePhoto(created.photo) };
}

async function claimItem(id) {
  const res = await fetch(`${API_BASE}/items/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const message = data.error || `Failed to claim item (${res.status})`;
    console.error("Could not claim item:", message);
    throw new Error(message);
  }
  return res.json();
}
