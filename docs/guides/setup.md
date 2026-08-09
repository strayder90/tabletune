# Setup Guide

## Prerequisites

- **Node.js** 22+ (the Docker image uses node:22)
- **npm** 10+
- **Firebase CLI** (`npm install -g firebase-tools`) — for deployment only, not required for development
- **Docker** (optional) — for containerized development

## Quick Start (Local)

```bash
# 1. Clone the repo
git clone <repo-url>
cd tabletune

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env   # Create .env from example template

# 4. Start dev server
npm start
# → Vite dev server at http://localhost:5173
```

## Environment Variables

The app requires Firebase config variables at build time. Create a `.env` file in the project root:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_FIREBASE_MEASUREMENT_ID=your-measurement-id
```

These are read at **build time** via `import.meta.env`. If any are missing, the app throws at boot. The environment variable interface is declared in `src/types/env.d.ts` (`ImportMetaEnv` + `ImportMeta`); `src/firebase/types.ts` is a stub (`export {}`).

## Docker Setup

```bash
# Build and run with Docker
docker build -t tabletune .
docker run -p 5173:5173 tabletune
```

The Dockerfile uses `node:22`, copies package files, runs `npm install`, and starts the dev server on port 5173.

```dockerfile
# Dockerfile (project root)
FROM node:22
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 5173
CMD ["npm", "start"]
```

## Firebase Project Setup

To connect to your own Firebase project:

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (or use existing)
3. Enable **Authentication** → Sign-in method → Email/Password
4. Create a **Firestore Database** (start in test mode for development)
5. Register a **Web App** to get Firebase config values
6. Copy the config values into your `.env` file

## Available Commands

| Command                  | Purpose                                        |
|--------------------------|------------------------------------------------|
| `npm start`              | Start Vite dev server (HMR at :5173)           |
| `npm run build`          | TypeScript check + production build to `dist/` |
| `npm run lint`           | ESLint (zero warnings required to pass)        |
| `npm test`               | Vitest (once)                                  |
| `npm run test:coverage`  | Vitest with coverage report                    |
| `npm run test:watch`     | Vitest in watch mode                           |
| `npm run typecheck:prod` | TypeScript type checking only (tsc --noEmit)   |

## Project Structure

```
src/
├── main.tsx                   # Entry point, provider hierarchy
├── App.tsx                    # Root component
├── modules/
│   ├── authorization/         # Login, auth guard, bootstrap
│   │   ├── components/        # AuthStateBootstrap, AuthorizationGuard
│   │   ├── forms/             # loginSchema + useLoginForm
│   │   ├── hooks/             # useLoginActions
│   │   ├── layout/            # AuthorizationLayout
│   │   ├── pages/             # AuthorizationPage
│   │   ├── services/          # authService (Firebase abstraction)
│   │   └── types.ts
│   ├── dashboard/             # Dashboard + Event Floor View
│   │   ├── components/        # Header, stat cards, floor preview, feed header, recent activity
│   │   ├── hooks/             # useDashboardActions
│   │   ├── pages/             # Dashboard, EventFloorView
│   │   └── types.ts
│   └── routes.tsx             # Route configuration
├── redux/                     # Redux store, auth slice, selectors
├── utils/
│   ├── mui/                   # MUI theme + ThemeProvider
│   └── react-query/           # TanStack Query client + QueryProvider
├── firebase/                  # Firebase init + config
├── sass/                      # Global styles
├── assets/                    # CSS reset, images
├── testing/                   # Test utilities
└── types/                     # Global type declarations
DB/                            # Dummy data (events, timeline, content)
docs/                          # Human-readable documentation
.ai/                           # AI agent knowledge base
```

## Troubleshooting

**Blank page on startup:** Check the browser console — Firebase config env vars may be missing. Verify your `.env` file has all 7 `VITE_FIREBASE_*` variables.

**ESLint errors after install:** Run `npm install` — the project uses ESLint 9 flat config with TypeScript resolver. If errors persist, check `eslint.config.*` for import resolver configuration.

**Test failures:** Ensure you're using Node 22+. Run `npm test` alone to verify basic infrastructure. If tests time out, check for `vi.useFakeTimers()` leaks in other test files.

**TypeScript compilation errors:** Run `npm run typecheck:prod` for detailed error output. The project uses `tsc -b` which requires all referenced projects to compile.

**HMR not working:** Vite's hot module replacement should work out of the box. If it doesn't, try clearing the cache with `rm -rf node_modules/.cache` and restarting.
