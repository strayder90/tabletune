# Add a New Module

Steps to create a new feature module under `src/modules/<feature>/`.

## 1. Create Directory Structure

```bash
mkdir -p src/modules/<feature>/{__tests__,components,pages,layout,forms,services,hooks,utils}
touch src/modules/<feature>/types.ts
```

## 2. Define Types

In `types.ts`, define named exports only — no `export default`.

```ts
export interface MyFeatureProps {
    // ...
}
```

## 3. Add Services (if Firebase interaction needed)

Create `services/<name>Service.ts`:

- Import Firebase SDK here, not in components.
- Map Firebase types to app types before returning.
- Throw typed errors on failure.

## 4. Add Forms (if form needed)

- Create `forms/<name>Schema.ts` with Zod schema + inferred type.
- Create `forms/use<Name>Form.ts` with React Hook Form setup.

## 5. Add Hooks

Create `hooks/use<Feature>Actions.ts` for business logic (dispatch thunks, navigate).

## 6. Add Components

- Presentational components in `components/`.
- Container/page components in `pages/`.
- Layout wrappers in `layout/`.

## 7. Add Routes

Register routes in `src/modules/routes.tsx` as `RouteObject[]`.

## 8. Add Redux (if new state needed)

- Create slice in `@redux/<feature>/<FeatureName>Slice.ts`.
- Create thunks in `@redux/<feature>/<featureName>Actions.ts`.
- Create selectors in `@redux/<feature>/<featureName>Selectors.ts`.
- Register reducer in `src/redux/rootReducer.ts`.

## 9. Add Tests

Mirror source structure in `__tests__/`.

## 10. Run Verification

```bash
npm run lint && npm run typecheck:prod && npm test
```
