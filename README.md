# Lost Locker
A lost and found portal styled as a cartoon locker room, backed by a Node.js/Express REST API and PostgreSQL.

## Run with Docker Compose (full stack)
```sh
docker compose up --build
```
- Frontend: http://localhost:8080 (proxies `/api/` to the backend)
- Backend API: http://localhost:3000
- Database: PostgreSQL 16 (persisted in the `pgdata` volume)

## Run standalone frontend image
```sh
docker build -t lost-locker .
docker run -p 8080:80 lost-locker
```

## Run backend locally
```sh
cd backend
cp .env.example .env   # update DATABASE_URL if needed
npm install
npm start
```
Run backend tests:
```sh
cd backend
npm test
```

## API Endpoints
- `GET /health` — check backend and PostgreSQL connectivity
- `GET /items` — list all items (optional `?category=Keys&q=bike`)
- `GET /items/:id` — get a single item
- `GET /items/:id/photo` — fetch an item's uploaded photo
- `POST /items` — create a new item (`name`, `category`, `place`, `contact`, optional base64 data URL `photo`)
- `DELETE /items/:id` — mark an item as claimed and remove it (plus its photo)

## Database Schema
Defined in `database/init.sql` (and ensured automatically on backend startup):
- `items`: `id`, `name`, `category`, `place`, `contact`, `created_at`
- `item_photos`: `item_id` (FK to `items.id` with `ON DELETE CASCADE`), `mime_type`, `data` (`BYTEA`), `created_at`

## Code Map
- `frontend/index.html`: the 4 scenes
- `frontend/style.css`: transitions, lockers, animations
- `frontend/app.js`: navigation, search, upload
- `frontend/store.js`: API client calling the backend via `fetch()`
- `frontend/nginx.conf`: reverse proxy routing `/api/` to `backend:3000`
- `backend/server.js`, `app.js`, `db.js`, `validation.js`, `routes/items.js`: Express REST API
- `database/init.sql`: PostgreSQL schema and initial sample data
- `docker-compose.yml`: runs PostgreSQL, backend, and frontend together

## Flow
push to main -> GitHub Actions -> log in to Docker Hub -> build image -> push image
