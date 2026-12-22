# TypeScript Skill

> TypeScript 5.9 strict mode conventions for this project.

## Strict Mode

Enforced by `tsconfig.app.json`. Never disable it. Key implications:

- `strict: true` enables all strict checks.
- `noImplicitAny` — all parameters and variables must be typed.
- `noUnusedParameters: true` — prefix unused params with `_`.
- `noUncheckedSideEffectImports: true` — **ENABLED and working** (tsconfig.app.json, TypeScript 5.9). Side-effect imports must resolve to a real module — e.g. `import '@sass/style.scss'` and `import '@assets/css/reset.css'` type-check against the on-disk files.

## Type vs Interface

| Use `interface`                    | Use `type`                          |
|------------------------------------|-------------------------------------|
| Object shapes that may be extended | Unions, intersections, mapped types |
| Props interfaces                   | Callback signatures                 |
| Public API contracts               | Utility types                       |

## Banned Types

- `any` → use `unknown` with proper narrowing.
- `object` → define a proper interface.
- `Function` → define a call signature.

## Function Return Types

Always type return types explicitly for functions and complex values:

```ts
export function selectUser(state: RootState): User | null {
    return selectUserMemoized(state);
}
```

## Selectors

- Use `RootState` from `@redux/store` — never inline.
- Return concrete types (`User | null`, `boolean`), never `object`.

## Typed Hooks

Always use these from `@redux/hooks`:

```ts
export function useAppDispatch(): AppDispatch {
    return useDispatch<AppDispatch>();
}

export function useAppSelector<TSelected>(
    selector: (state: RootState) => TSelected
): TSelected {
    return useSelector(selector);
}
```

## Path Aliases

Always use aliases, never relative paths:

```ts
import {auth} from '@/firebase/firebase';           // @ → src/
import {store} from '@redux/store';                  // @redux → src/redux/
import {authService} from '@modules/authorization/services/authService';
```

Available: `@`, `@modules/`, `@redux/`, `@utils/`, `@assets/`, `@appComponents/`, `@constants/`.

## Export Rules

- Named exports for types and interfaces. Never `export default` for types.
- Named exports for utility functions.
- `export default` for components and slices.
