# Lost Locker
A lost and found portal styled as a cartoon locker room.

## Run
    docker build -t lost-locker .
    docker run -p 8080:80 lost-locker
Open http://localhost:8080

## Push (commit 1)
1. Create an empty GitHub repo.
2. Repo Settings > Secrets and variables > Actions: add DOCKERHUB_USERNAME and DOCKERHUB_TOKEN.
3. Run:

       git init -b main
       git add .
       git commit -m "Add frontend, Dockerfile and CI"
       git remote add origin <your-repo-url>
       git push -u origin main

## Flow
push to main -> GitHub Actions -> log in to Docker Hub -> build image -> push image

## Code map
- index.html: the 4 scenes
- style.css: transitions, lockers, animations
- app.js: navigation, search, upload
- store.js: data (saved in this browser only, for now)

## Next commits
- Backend: add backend/ with GET, POST and DELETE /items; call them from store.js
- Database: store the items and photos; connect it to the backend
(Both will need a docker-compose.yml to run together.)
