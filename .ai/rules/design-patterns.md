# Design Patterns

## SOLID Principles

### Single Responsibility
- Each class/function/module has exactly one reason to change.
- Components render UI; hooks contain logic; services handle Firebase; forms manage field state.
- Separate async orchestration (thunks) from state mutations (slices).

### Open/Closed
- Modules are open for extension, closed for modification.
- Add features by creating new modules, not modifying existing ones.
- Extend behavior through composition, not inheritance.

### Liskov Substitution
- Subtypes must be substitutable for their base types.
- Use interfaces to define contracts; implementations must fulfill them fully.

### Interface Segregation
- Small, focused interfaces over large, monolithic ones.
- Props interfaces should contain only what the component needs.
- Split broad types into role-specific interfaces.

### Dependency Inversion
- Depend on abstractions, not concretions.
- Components depend on hooks; hooks depend on thunks; thunks depend on services.
- High-level modules (pages) should not depend on low-level modules (Firebase SDK).

## Composition Over Inheritance

- Prefer composing small, focused units over deep inheritance hierarchies.
- Extract shared logic into hooks, utilities, or higher-order components.
- React composability: `Page → Component → SubComponent` not `BasePage → ExtendedPage`.

## Creational Patterns

### Factory
- Use factory functions for creating complex objects with configuration.
- Example: `createAppStore()` in `store.ts` — encapsulates store creation logic.

### Builder
- Chain configuration methods for complex object construction.
- Example: Vite config, MUI theme configuration.

## Structural Patterns

### Adapter / Facade (Service Layer)
- The service layer (`authService.ts`) acts as a facade over Firebase SDK.
- Components never call Firebase directly — they call the service, which adapts Firebase types to app types.
- This isolates Firebase SDK changes from the rest of the app.

### Proxy
- Thunks act as proxies between components and services, adding error handling and Redux dispatch.
- Components don't call services directly — they dispatch thunks.

## Behavioral Patterns

### Observer (Pub/Sub)
- Firebase `onAuthStateChanged` is the canonical observer pattern.
- `AuthStateBootstrap` subscribes once; Redux store notifies all subscribers (selectors) when state changes.
- Clean up subscriptions on unmount.

### Strategy
- Extract algorithms behind an interface so they can be swapped.
- Example: validation strategies — Zod schema defines the validation; the component picks which schema to apply.

### Command
- Encapsulate an action as an object (thunk) that can be dispatched, queued, or undone.
- `createAsyncThunk` is the Redux Toolkit Command pattern.
- Each thunk is a self-contained action with success/failure handling.

## Module Pattern

- Each `modules/<feature>/` is a self-contained module with its own components, services, types, and tests.
- Modules communicate only through Redux or shared `@utils/`.
- Internal implementation details are never imported across module boundaries.

## Error Handling Pattern

- Services throw typed errors (`AuthorizationServiceError` with `code` + `message`).
- Thunks catch errors and return them as `rejectWithValue`.
- Hooks expose errors as state (`serverError`).
- Components render errors as `<ErrorBanner>`.

```
Service → throws typed error
  → Thunk → catches, maps to rejectWithValue
    → Hook → exposes error state
      → Component → renders <ErrorBanner>
```

## Dependency Injection Pattern (React Way)

- Dependencies are injected via React context (Redux Provider, BrowserRouter).
- Hooks receive dependencies through closures (dispatch, navigate).

```tsx
function useLoginActions() {
    const dispatch = useAppDispatch();  // injected via context
    const navigate = useNavigate();     // injected via context
    // ...
}
```

## Avoided Anti-Patterns

- **Service Locator**: don't import `auth`/`db` directly in components — always go through service layer.
- **God Object**: keep slices small; one concern per slice.
- **Spaghetti Code**: follow dependency direction (`pages → hooks → services`).
- **Tight Coupling**: modules don't import each other's internals.
- **Magic Strings**: use typed enums or constants, not raw strings.
