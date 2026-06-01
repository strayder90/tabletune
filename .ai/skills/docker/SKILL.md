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
npm test             # Run tests
npm run lint         # Lint code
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
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
EXPOSE 5173
CMD ["npm", "start"]
```

Key points:
- `npm ci` (not `npm install`) ensures lockfile integrity and deterministic installs
- `--ignore-scripts` prevents postinstall scripts from running in container (avoids permission issues)
- Node 22 provides native support for the project's dependencies

### Docker Compose

See `docker-compose.yaml` (or `docker-compose.yml`) at project root for the full development environment:

- Maps port 5173 (Vite dev server) to the host
- Mounts source as a volume for hot-reload
- Sets `NODE_ENV=development`

Common commands:
```bash
docker compose up          # Start dev environment
docker compose down        # Stop containers
docker compose build       # Rebuild without cache
```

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
