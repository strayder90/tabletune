# Deployment

> Last verified: 2026-12-19

## CI/CD Pipeline

A GitHub Actions workflow at `.github/workflows/firebase-hosting-merge.yml` handles automated deployment.

### Trigger

- **Push to `develop` branch:** Automatically deploys to staging
- **Manual dispatch (`workflow_dispatch`):** Staging from `develop`, production from `master`

### Job Steps

1. Validate the branch and target, then run package consistency, build, lint, Docker build, full tests, migration and emulator tests, and duplication checks.
2. Select the corresponding GitHub environment and build with the target's `VITE_FIREBASE_*` configuration.
3. Use the locked Firebase CLI to deploy Firestore indexes to `tabletuneio`. Production dispatch also deploys the reviewed rules in the same step. Deploy the selected Hosting target afterward. Temporary credentials are removed when the step exits.
4. Record the deployed commit SHA in the workflow summary. The workflow does not push a release tag.

### Firebase Hosting Configuration

`firebase.json` defines two hosting targets:

| Target     | Public Dir | Rewrites                    |
|------------|------------|-----------------------------|
| production | `dist`     | `**` → `/index.html` (SPA)  |
| staging    | `dist`     | `**` → `/index.html` (SPA)  |

Both targets use SPA rewrites — all routes serve `index.html`.

The workflow uses the same Firestore project for both Hosting targets. Staging does not deploy rules because doing so would also affect production. Changes requiring new rules need a reviewed production dispatch from `master` before the corresponding client can work against the shared project. The workflow deploys rules and indexes before production Hosting.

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

- **Base image:** `node:24`
- **Working dir:** `/usr/src/app`
- **Stages:** Install locked dependencies with `npm ci`, copy source, then build `dist` in the `build` target or run Vite in the default `development` target.
- **Use case:** Local development and CI build validation. Firebase Hosting serves production.

There is no `docker-compose.yml` file in the repository.

## Build Process

```bash
npm run build   # tsc -b && vite build
```

The build runs TypeScript compilation (`tsc -b`) followed by Vite production build. Output goes to `dist/`.

## Environment Variables

All Firebase configuration is read from `import.meta.env` at build time via `VITE_*` variables (defined in `src/firebase/config.ts`). The app throws at boot if any variable is missing.

Variables are declared in `src/firebase/types.ts` under the `ImportMetaEnv` interface.
