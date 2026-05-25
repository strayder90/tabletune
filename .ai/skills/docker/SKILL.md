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
