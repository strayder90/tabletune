# TypeScript Rules

## Strictness
- Strict mode is enforced by `tsconfig.app.json` — do not disable it.
- `noUnusedParameters: true` — prefix unused params with underscore if intentional.
- `noUncheckedSideEffectImports: true` — side-effect imports must be explicit.

## Types
- NEVER use `any`. Use `unknown` when type is genuinely unknowable.
- NEVER use `object` as a type. Define a proper interface.
- Named exports only for types and interfaces.
- Prefer `interface` for extendable object types, `type` for unions and mapped types.
- Type function return types and complex values explicitly.

## Selectors
- Always use `RootState` from `@redux/store` to type selectors.
- Always use `createSelector` for memoized selectors.
- Return concrete types (`User | null`, `boolean`), never `object`.

## State
- Use `RootState` and `AppDispatch` from `@redux/store` — never infer inline.
- Use `useAppDispatch` and `useAppSelector` from `@redux/hooks` — never raw `useDispatch`/`useSelector`.
