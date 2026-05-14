# Context7 Library IDs

Use this file as the default library-ID map for Context7 lookups in this project.

## Critical libraries (pinned to current project versions)

- `react@19.1.1`, `react-dom@19.1.1` -> `/facebook/react/v19_1_1`
- `vite@7.3.2` -> `/vitejs/vite/v7.3.1` (closest available v7.x in Context7 versions)
- `typescript@6.0.3` -> `/microsoft/typescript`
- `firebase@12.1.0` -> `/firebase/firebase-js-sdk`
- `@reduxjs/toolkit@2.8.2` -> `/reduxjs/redux-toolkit`
- `react-redux@9.2.0` -> `/reduxjs/react-redux`
- `react-router-dom@7.8.1` -> `/remix-run/react-router`
- `@mui/material@9.0.0`, `@mui/icons-material@9.0.0` -> `/mui/material-ui`
- `react-hook-form@7.62.0` -> `/react-hook-form/react-hook-form`
- `zod@4.0.17` -> `/colinhacks/zod`
- `vitest@4.0.6` -> `/vitest-dev/vitest`

## Verified in Context7 resolver

- `react` -> `/reactjs/react.dev` (official React docs; repo uses React 19)
- `vite` -> `/vitejs/vite` (official Vite docs; repo uses Vite 7)
- `firebase` -> `/firebase/firebase-js-sdk` (best match for JS SDK usage in this app)

## Project stack mappings (recommended defaults)

- `typescript` -> `/microsoft/typescript`
- `@mui/material`, `@mui/icons-material` -> `/mui/material-ui`
- `@emotion/react`, `@emotion/styled` -> `/emotion-js/emotion`
- `@reduxjs/toolkit` -> `/reduxjs/redux-toolkit`
- `react-redux` -> `/reduxjs/react-redux`
- `react-router-dom` -> `/remix-run/react-router`
- `react-hook-form` -> `/react-hook-form/react-hook-form`
- `zod` -> `/colinhacks/zod`
- `sass` -> `/sass/sass`
- `vitest`, `@vitest/coverage-v8` -> `/vitest-dev/vitest`
- `@testing-library/react`, `@testing-library/dom` -> `/testing-library/react-testing-library`
- `eslint` -> `/eslint/eslint`
- `@typescript-eslint/*`, `typescript-eslint` -> `/typescript-eslint/typescript-eslint`
- `@vitejs/plugin-react` -> `/vitejs/vite-plugin-react`
- `vite-plugin-pwa`, `@vite-pwa/assets-generator` -> `/vite-pwa/vite-plugin-pwa`
- `redux-persist` -> `/rt2zz/redux-persist`
- `react-datepicker` -> `/hacker0x01/react-datepicker`
- `react-toastify` -> `/fkhadra/react-toastify`

## Notes

- For version-specific lookups, prefer a versioned ID when Context7 offers one (for example, `/vitejs/vite/v7.3.1`).
- If a package above fails to resolve in Context7, rerun the resolver with the package name and this project's use case.
- Keep this file aligned with `package.json` when dependency majors change.
