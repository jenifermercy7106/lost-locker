const VALID_CATEGORIES = ["Keys", "Gadgets", "Bags", "Cards", "Other"];
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_FIELD_LENGTH = 120;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/;

function parsePhoto(rawPhoto) {
  if (rawPhoto === undefined || rawPhoto === null || rawPhoto === "") {
    return { value: null };
  }
  if (typeof rawPhoto !== "string") {
    return { error: "photo must be a base64 image data URL string" };
  }

  const match = rawPhoto.match(DATA_URL_RE);
  if (!match) {
    return { error: "photo must be a valid base64 image data URL" };
  }

  const mimeType = match[1].toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { error: "photo must be JPEG, PNG, WebP, or GIF" };
  }

  const base64Payload = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Payload, "base64");
  if (!buffer.length) {
    return { error: "photo data is empty or invalid" };
  }
  if (buffer.length > MAX_PHOTO_BYTES) {
    return { error: "photo exceeds the 2 MB size limit" };
  }

  return { value: { mimeType, buffer } };
}

function validateNewItem(body) {
  if (!body || typeof body !== "object") {
    return { error: "Request body must be a JSON object" };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const place = typeof body.place === "string" ? body.place.trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.trim() : "";

  if (!name) return { error: "name is required" };
  if (name.length > MAX_FIELD_LENGTH) {
    return { error: `name must be at most ${MAX_FIELD_LENGTH} characters` };
  }

  if (!VALID_CATEGORIES.includes(category)) {
    return {
      error: `category must be one of: ${VALID_CATEGORIES.join(", ")}`,
    };
  }

  if (!place) return { error: "place is required" };
  if (place.length > MAX_FIELD_LENGTH) {
    return { error: `place must be at most ${MAX_FIELD_LENGTH} characters` };
  }

  if (!contact) return { error: "contact is required" };
  if (contact.length > MAX_FIELD_LENGTH) {
    return { error: `contact must be at most ${MAX_FIELD_LENGTH} characters` };
  }

  const photoResult = parsePhoto(body.photo);
  if (photoResult.error) return { error: photoResult.error };

  return {
    value: {
      name,
      category,
      place,
      contact,
      photo: photoResult.value,
    },
  };
}

function parseItemId(rawId) {
  if (!/^\d+$/.test(String(rawId))) return null;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}

module.exports = {
  VALID_CATEGORIES,
  ALLOWED_MIME_TYPES,
  MAX_FIELD_LENGTH,
  MAX_PHOTO_BYTES,
  parsePhoto,
  validateNewItem,
  parseItemId,
};
