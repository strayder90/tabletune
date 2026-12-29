# Deployment

> Last verified: 2026-12-25

## CI/CD Pipeline

A GitHub Actions workflow at `.github/workflows/firebase-hosting-merge.yml` handles automated deployment.

### Trigger

- **Push to `develop` branch:** Automatically deploys to staging
- **Manual dispatch (`workflow_dispatch`):** Staging from `develop`, production from `master`

### Job Steps

1. Validate the branch and target, then run package consistency, build, lint, Docker build, full tests, migration and emulator tests, and the checks of duplication, docs, dead code and AI setup.
2. Select the corresponding GitHub environment and build with the target's `VITE_FIREBASE_*` configuration.
3. Use the locked Firebase CLI to deploy Firestore indexes to `tabletuneio`. Production dispatch also deploys the reviewed rules in the same step. Deploy the selected Hosting target afterward. Temporary credentials are removed when the step exits.
4. Record the version, target and commit in the workflow summary.
5. After a successful production deployment of a new version, tag the commit and publish a GitHub Release.

### Versions

`scripts/ci/version.mjs` decides the version from the `vX.Y.Z` tags in git. Nobody edits a version by hand, and the `0.0.0` in
`package.json` is not used by deployments. The older `release-*` tags are ignored.

| Deployment | Version | Tag and GitHub Release |
|---|---|---|
| Staging | Newest release, commits since then, commit: `v1.2.0-12-g82982eb`. `v0.0.0-…` before the first release. | No |
| Production | The next version: `patch` for fixes, `minor` for new features, `major` for a big change. The first one is `v1.0.0`, whatever is chosen. | Yes, after the deployment succeeded |
| Production, commit already released | The same version again | No |

To see what is live, open the Settings page, `/build-info.json` (also has the commit), or the Deployments list on GitHub.

### Releasing to production

1. Check the change on staging.
2. Merge `develop` into `master` with a pull request and **Create a merge commit**. Squash and rebase create new commits, so the
   two branches would drift apart.
3. On GitHub open **Actions → CI and Firebase Deploy → Run workflow**. Choose branch `master`, environment `production`, and
   patch, minor or major.
4. When the run is green, the new version is on the Releases page, with the commit messages since the previous release.

- **The deployment succeeded, but `GitHub release` failed:** choose *Re-run failed jobs* on that run. The app is not deployed again.
- **The new version is broken:** in the Firebase console, open Hosting for the production site and roll back to the previous
  release. That restores the app only, not Firestore rules, indexes or data. Then fix it on `develop` and release a patch.
- **Only one production run at a time:** wait for the release to appear before starting the next one.
- The workflow refuses a commit that is older than the newest release.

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
