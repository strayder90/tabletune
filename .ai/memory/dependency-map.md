# Dependency Map

## Runtime Dependency Layers

1. **UI Layer**
   - `react`, `react-dom`
   - `@mui/material`, `@mui/icons-material`, `@emotion/*`

2. **Routing Layer**
   - `react-router-dom`

3. **State Layer**
   - `@reduxjs/toolkit`, `react-redux`, `redux-persist`

4. **Forms + Validation**
   - `react-hook-form`, `zod`

5. **Backend SDK Layer**
   - `firebase`

6. **Build/Tooling Layer**
   - `vite`, `@vitejs/plugin-react`, `vite-tsconfig-paths`, `vite-plugin-pwa`

7. **Testing Layer**
   - `vitest`, `@testing-library/react`, `happy-dom`

## Internal Dependency Direction

`pages -> components -> hooks -> services -> utils`

with cross-cutting access:
- pages/components/hooks -> redux selectors/thunks
- services -> firebase SDK

## Critical Internal Boundaries

- Components/pages must not import `firebase/*`
- Cross-module internal imports are disallowed
- Shared data should flow through Redux or `@utils`

## Alias Map (tsconfig.app.json paths)

- `@*` -> `./src/*` (wildcard — also resolves `@sass/*`, `@firebase/*`, etc.)
- `@assets/*` -> `./src/assets/*`
- `@modules/*` -> `./src/modules/*`
- `@appComponents/*` -> `./src/modules/app/components/*`
- `@constants/*` -> `./src/modules/app/constants/*`
- `@utils/*` -> `./src/utils/*`
- `@redux/*` -> `./src/redux/*`
- (removed — `@db`/`DB/` alias no longer exists in tsconfig)

## Not Present / Explicitly Absent

- Zustand
- Express/NestJS backend runtime in this repo
- SQL/ORM layer in this repo

## Dependency Risk Hotspots

- `react-router-dom` + auth guards (redirect behavior)
- `redux-persist` + auth listener synchronization
- Firebase error handling/mapping in service layer
- MUI + SASS coexistence (avoid class-target drift)

## Upgrade Sensitivity

High-sensitivity upgrades:
- React major
- Redux Toolkit major
- Firebase SDK major
- React Router major
- MUI major

These require deeper reviewer/tester/validator scrutiny.
