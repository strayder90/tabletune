# Deployment

> Last verified: 2026-08-11

## CI/CD Pipeline

A GitHub Actions workflow at `.github/workflows/firebase-hosting-merge.yml` handles automated deployment.

### Trigger

- **Push to `develop` branch:** Automatically deploys to staging
- **Manual dispatch (`workflow_dispatch`):** Supports deploying to either `staging` or `production` via workflow inputs

### Job Steps

1. **Checkout:** `actions/checkout@v4`
2. **Build:**
   - Runs `npm ci && npm run build`
   - Firebase config variables (`VITE_FIREBASE_*`) injected from GitHub Secrets
3. **Environment decision:**
   - `workflow_dispatch`: uses the input environment
   - Push to `develop`: defaults to `staging`
4. **Auth:** `google-github-actions/auth@v2` — authenticates via `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` secret and exports credentials for `firebase-tools`
5. **Deploy:** Direct `npx firebase-tools@latest deploy` or `hosting:channel:deploy` — targets `staging` channel or `live` (production) channel
5. **Git tag:** Creates a version tag: `release-{branch}-v{RUN_NUMBER}-{shortSHA}-{timestamp}` and pushes it

### Firebase Hosting Configuration

`firebase.json` defines two hosting targets:

| Target     | Public Dir | Rewrites                    |
|------------|------------|-----------------------------|
| production | `dist`     | `**` → `/index.html` (SPA)  |
| staging    | `dist`     | `**` → `/index.html` (SPA)  |

Both targets use SPA rewrites — all routes serve `index.html`.

### Required Secrets

The following GitHub secrets must be configured:

| Secret                                 | Env Variable                        |
|----------------------------------------|-------------------------------------|
| `VITE_FIREBASE_API_KEY`                | `VITE_FIREBASE_API_KEY`             |
| `VITE_FIREBASE_AUTH_DOMAIN`            | `VITE_FIREBASE_AUTH_DOMAIN`         |
| `VITE_FIREBASE_PROJECT_ID`             | `VITE_FIREBASE_PROJECT_ID`          |
| `VITE_FIREBASE_STORAGE_BUCKET`         | `VITE_FIREBASE_STORAGE_BUCKET`      |
| `VITE_FIREBASE_MESSAGING_SENDER_ID`    | `VITE_FIREBASE_MESSAGING_SENDER_ID` |
| `VITE_FIREBASE_APP_ID`                 | `VITE_FIREBASE_APP_ID`              |
| `VITE_FIREBASE_MEASUREMENT_ID`         | `VITE_FIREBASE_MEASUREMENT_ID`      |
| `FIREBASE_SERVICE_ACCOUNT_TABLETUNEIO` | Firebase service account key        |

## Docker

A `Dockerfile` is provided at project root:

- **Base image:** `node:22`
- **Working dir:** `/usr/src/app`
- **Steps:** Copy `package*.json` → `npm install` → Copy all files → Expose `5173` → `npm start`
- **Use case:** Local development containerization (not intended for production — Firebase Hosting handles production)

There is no `docker-compose.yml` file in the repository.

## Build Process

```bash
npm run build   # tsc -b && vite build
```

The build runs TypeScript compilation (`tsc -b`) followed by Vite production build. Output goes to `dist/`.

## Environment Variables

All Firebase configuration is read from `import.meta.env` at build time via `VITE_*` variables (defined in `src/firebase/config.ts`). The app throws at boot if any variable is missing.

Variables are declared in `src/firebase/types.ts` under the `ImportMetaEnv` interface.
