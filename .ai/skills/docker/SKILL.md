# Docker Skill

> Docker usage for this project.

## Development Container

The project runs inside a Docker-based development environment. The webroot is at `/home/strayder/workspace/table-tune-docker/webroot/tabletune`.

## Running the App

```bash
npm start
```

Starts Vite dev server with HMR at `http://localhost:5173`. The server binds to `0.0.0.0` (configured in `vite.config.ts`).

## Common Commands

```bash
npm install          # Install dependencies
npm run build        # Production build
npm run lint         # Lint code
docker exec -w /usr/src/app react_app npx vitest run   # Run tests (see below)
```

## Node Package Manager

- `npm` is the package manager (no yarn/pnpm).
- Lockfile: `package-lock.json`.
- All dependencies in `package.json`.

## SASS Watch

```bash
npm run watch-css    # Watch and compile SASS automatically
```

### Dockerfile Structure

The project uses a simple development-focused Dockerfile (see `Dockerfile` at project root):

```dockerfile
FROM node:22
ENV TZ=Europe/Berlin
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 5173
CMD ["npm", "start"]
```

Key points:
- `node:22` (not alpine), `WORKDIR /usr/src/app`, `RUN npm install` (not `npm ci`), `CMD npm start`
- `ENV TZ=Europe/Berlin` matches the host timezone
- Dev-oriented — no multi-stage production image (acceptable for MVP)

### Docker Compose

The compose file lives in the **parent directory** `/home/strayder/workspace/table-tune-docker/docker-compose.yaml` (outside the webroot — NOT at the project root):

```yaml
services:
  react-app:
    hostname: react-app
    image: node:22
    container_name: react_app
    working_dir: /usr/src/app
    ports:
      - "5173:5173"
    volumes:
      - ${FE_APP_PATH}:/usr/src/app
    command: bash -c "npm ci && npm run start"
    env_file:
      - .env
    environment:
      - NODE_ENV=development
```

- Service `react-app`, `container_name react_app`, `working_dir /usr/src/app`, `image node:22`
- Host webroot mounted over `/usr/src/app` via `${FE_APP_PATH}` (hot reload)
- Entry command runs `npm ci` (lockfile install) then `npm run start`
- Port 5173 mapped to the host; `NODE_ENV=development` set

Common commands:
```bash
docker compose up          # Start dev environment
docker compose down        # Stop containers
docker compose build       # Rebuild without cache
```

### Running Tests (docker exec)

Host `npm test` fails when `node_modules/.cache` is root-owned (Docker volume permissions). Run tests inside the container instead:

```bash
docker exec -w /usr/src/app react_app npx vitest run <path>   # targeted (e.g. src/services, src/modules/events)
docker exec -w /usr/src/app react_app npx vitest run          # all tests
```

`npm run lint` and `npm run typecheck:prod` work on the host.

### Production Build

For production:
1. Run `npm run build` to generate the `dist/` directory
2. The output can be served via Firebase Hosting (CI/CD) or any static file server
3. No Docker multi-stage build is currently configured — this is acceptable for MVP

### Container Best Practices

- Never run `npm install` in a running container — use `docker compose build`
- Lockfile (`package-lock.json`) must be committed and kept in sync with `package.json`
- Use `docker compose logs` to debug container issues
```
