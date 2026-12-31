# Project Glossary

> Last verified: 2026-08-11

| Term                          | Definition                                                                                                                                                |
|-------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **authInitialized**           | Redux flag set to `true` after Firebase `onAuthStateChanged` fires for the first time. Guards check this to avoid flashing redirect before auth resolves. |
| **AuthorizationGuard**        | Route guard component that checks Redux auth state and conditionally renders `<Outlet/>` or redirects to login.                                           |
| **startSession**              | Starts the Firebase auth listener before React (`src/session.ts`) and reads the profile, venues and tonight's floor once it has answered.                                |
| **AuthorizationServiceError** | Typed error class with `code` and `message` thrown by the auth service layer. Messages are human-readable.                                                |
| **Thunk**                     | `createAsyncThunk` function that dispatches sync actions after async Firebase calls. Lives in `authenticationActions.ts`.                                 |
| **Module**                    | A self-contained feature directory under `src/modules/<feature>/` with its own components, pages, hooks, services, forms, and types.                      |
| **Service Layer**             | Abstraction between React components and Firebase SDK. All Firebase calls go through services; no direct Firebase imports in components.                  |
| **PersistGate**               | `redux-persist` component that delays rendering until persisted state is restored from localStorage.                                                      |
| **TabletuneRouter**           | Component wrapping `useRoutes()` to render the route config.                                                                                              |
| **RHF**                       | React Hook Form — form state management library used with Zod validation.                                                                                 |
| **Zod**                       | Schema validation library used to define form shapes and validate submissions.                                                                            |
