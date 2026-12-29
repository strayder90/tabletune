---
name: ui
description: Table Tune UI conventions. Use when building or changing a page, component, dialog, table, card or styling, or when fixing responsive layout or accessibility.
---

# UI

Support both the default dark theme and Cloud & Cobalt light mode. Check contrast in each. Find a neighbouring page that already does something similar
and match it.

## Reuse first

| Need | Use |
|---|---|
| Page frame | `PageShell` + `PageHeader` + `PageScrollArea`. `DashboardLayout` adds the menu and the bottom bar |
| Loading, failed page | `LoadingSpinner` (middle of the screen; `inline` for a part of a page), `PageLoadError` (with retry) |
| Error, success, info message | `ErrorBanner`, `SuccessBanner`, `PageInfoBanner`, or `AppBanner` for a warning, an action or a `Snackbar`; `ErrorDialog`. **Never MUI's `Alert`** (ESLint rejects it) |
| Empty list | `EmptyListMessage` |
| Confirm dialog | `ConfirmDialogShell` |
| Form dialog | `FormDialog`, `FormField`, `FormSection`, `EntityFormActions` (see the `forms` skill) |
| Data | `DataTable` on larger screens, cards on mobile; `StatusBadge`, `MetricCard` |
| Search and filters | `SearchInput`, `MobileFilterButton` with `FilterSheet`; what goes in the sheet: skill `replicating-native-mobile-filters` |

They live in `src/modules/app/components/`; `dialogSlotProps` is in `src/modules/app/constants`.

## Page skeleton

```tsx
<PageShell>
    <PageHeader title='Events' onToggleDrawer={toggleDrawer} tools={tools} />
    <PageScrollArea>{/* loading | error with retry | empty | content */}</PageScrollArea>
</PageShell>
```

- `PageScrollArea` already reserves space for the bottom nav. Elsewhere use `MOBILE_NAV_LIFT` with its fallback from
  `src/utils/layout/constants.ts`. Never both.
- Page loading keeps the same header and shows a spinner. No skeletons. Submitting dialogs show a top `LinearProgress`.

## Styling

- `sx` for local styles; `styled()` in the module's `styles/*.styles.ts` when reused. There is no SASS.
- Colours come from `src/utils/mui/theme.ts` through palette tokens (`text.secondary`, `background.paper`,
  `primary.main`). No new hardcoded colours, even where older files have them.
- MUI 9: `<Grid size={{xs: 12, md: 6}}>`, not `<Grid item>`; `slotProps`, not `PaperProps`.

## Responsive

- Mobile first: `{xs: …, md: …}`. Match the neighbouring page's switch point (`sm` or `md`).
- Tables on larger screens, **cards on mobile**. Touch targets at least 44px. No horizontal scroll from 320px.
- Prefer `minHeight` to a fixed `height`, and give truncating flex children `minWidth: 0`.
- Mobile and desktop copies can both be in the DOM; tests must scope their queries.

## Dialogs are routes

For a new dialog: add its route in `routes.tsx`, add the path to `DIALOG_PATHS` in `RouteHistoryProvider.tsx`, and close
it with `useCloseRouteDialog(fallback)`. Otherwise the back arrow returns to a closed dialog.

## Accessibility

- Icon-only buttons need `aria-label`; fields need `label`, not only a placeholder; dialogs need a title.
- Never show state by colour alone. Keep focus outlines. Everything works with Tab, Enter, Space and Escape.
- MUI supplies most ARIA attributes. Don't duplicate or override them.

## Performance

Memoise only when there is a measured or obvious cost: large lists, canvas, context values, collections used as hook
dependencies. Copy arrays before sorting.

## More detail

`.ai/context/component-architecture.md` (patterns with code), `.ai/context/responsive-strategy.md`,
`.ai/context/design-tokens.md`. Past mistakes: search `.ai/memory/lessons/ui-layout.md`.

Check the result at mobile and desktop widths when a browser is available.
