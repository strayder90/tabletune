# Component Architecture & Styling Standards

> Last verified: 2026-09-02

> The authoritative guide for building consistent components in this project.
> Every component must follow these patterns — agents should reference this file for ALL styling decisions.
> This is a dark-theme dashboard app targeting mobile, tablet, and desktop.

---

## 1. Design Tokens Reference

### Spacing Scale

Use `theme.spacing()` in `sx`/`styled()` or the raw rem values in SASS:

| Token         | Value    | Usage                              |
|---------------|----------|------------------------------------|
| `spacing(1)`  | 8px      | Tight inner padding, small gaps    |
| `spacing(2)`  | 16px     | Standard padding, form field gaps  |
| `spacing(3)`  | 24px     | Section spacing, card padding      |
| `spacing(4)`  | 32px     | Page section spacing, large gaps   |
| `spacing(5)`  | 40px     | Extra page spacing                 |
| `spacing(6)`  | 48px     | Major layout spacing               |

SASS equivalent (use only in `.scss` files):

| Token      | Value    | Usage                     |
|------------|----------|---------------------------|
| `$space-1` | 4px      | Micro spacing, icons      |
| `$space-2` | 8px      | Tight gaps, small padding |
| `$space-3` | 12px     | Comfortable small gaps    |
| `$space-4` | 16px     | Standard spacing          |
| `$space-5` | 24px     | Section spacing           |
| `$space-6` | 32px     | Large layout gaps         |

### Border Radius

| Token                      | Value | Usage                      |
|----------------------------|-------|----------------------------|
| `theme.shape.borderRadius` | 8px   | Default for all components |
| `$radius-sm`               | 4px   | Small elements, badges     |
| `$radius-md`               | 8px   | Cards, inputs, default     |
| `$radius-lg`               | 16px  | Large surfaces, modals     |

### Z-Index Layers

| Token        | Value | Usage                    |
|--------------|-------|--------------------------|
| `$z-header`  | 1000  | Header / top navigation  |
| `$z-modal`   | 2000  | Dialogs, modals          |
| `$z-tooltip` | 3000  | Tooltips, popovers       |

Use these constants in SASS. In MUI `sx`, use `zIndex: theme.zIndex.modal`, `zIndex: theme.zIndex.appBar`, etc. (MUI has built-in z-index tokens).

### Color Tokens

Full reference in `.ai/context/design-tokens.md`. Key MUI palette tokens:

| sx prop                         | Maps to                           |
|---------------------------------|-----------------------------------|
| `bgcolor: 'background.paper'`   | Card/surface backgrounds          |
| `bgcolor: 'background.default'` | Page background                   |
| `color: 'text.primary'`         | Primary text (#F9F9F9)            |
| `color: 'text.secondary'`       | Secondary text (#CBD5E1)          |
| `color: 'text.disabled'`        | Disabled/muted text (#94A3B8)     |
| `borderColor: 'divider'`        | Standard borders (#313949)        |
| `bgcolor: 'backgroundInput'`    | Input field backgrounds (#202736) |

---

## 2. Form Patterns

Forms are the most common component. Every form must follow these standards.

### Field Spacing
- Fields are stacked vertically with `gap: theme.spacing(2)` (16px) between each field
- Wrap fields in a `<Stack spacing={2}>` or `<Box sx={{display: 'flex', flexDirection: 'column', gap: 2}}>`
- Do NOT add extra margin to individual fields — use the container gap

### TextField Styling
Use the existing `StyledTextField` pattern from `AuthorizationPage.styles.ts`:

```tsx
import {TextField} from '@mui/material';
import {styled} from '@mui/material/styles';

const StyledTextField = styled(TextField)(({theme}) => ({
    '& .MuiOutlinedInput-root': {
        backgroundColor: theme.palette.backgroundInput,
        '& input': {
            color: theme.palette.text.primary,
            caretColor: theme.palette.text.primary,
        },
        '& input:-webkit-autofill': {
            WebkitBoxShadow: `0 0 0 100px ${theme.palette.backgroundInput} inset`,
            WebkitTextFillColor: theme.palette.text.primary,
        },
    },
    '& .MuiInputLabel-root': {
        color: theme.palette.text.secondary,
        '&.Mui-focused': {
            color: theme.palette.text.primary,
        },
    },
}));
```

This ensures autofill styling is handled (critical for dark theme). Every new field component should use this pattern or reference it.

### Form Layout (Fields + Buttons)

```tsx
// 1. Wrap all fields in a form element or Box
// 2. Fields stacked with gap: 2
// 3. Buttons at the bottom — right-aligned on desktop, full-width stack on mobile

<form onSubmit={handleSubmit} style={{width: '100%'}}>
    <Stack spacing={2} sx={{width: '100%'}}>
        {/* Fields */}
        <StyledTextField label="Field 1" {...register('field1')} />
        <StyledTextField label="Field 2" {...register('field2')} />
        <StyledTextField label="Field 3" {...register('field3')} />
        <StyledTextField label="Field 4" {...register('field4')} />

        {/* Error display */}
        {formError && (
            <Alert severity="error">{formError}</Alert>
        )}

        {/* Buttons — Stack that flips from column to row */}
        <Stack
            direction={{xs: 'column-reverse', sm: 'row'}}
            spacing={1}
            sx={{mt: 2, justifyContent: 'flex-end'}}
        >
            <Button
                variant="outlined"
                onClick={handleCancel}
                fullWidth={{xs: true, sm: false}}
            >
                Cancel
            </Button>
            <Button
                type="submit"
                variant="contained"
                disabled={isLoading}
                fullWidth={{xs: true, sm: false}}
            >
                {isLoading ? 'Saving...' : 'Submit'}
            </Button>
        </Stack>
    </Stack>
</form>
```

### Button Order & Rules
- Submit / Primary action: **contained** variant, right side
- Cancel / Secondary action: **outlined** variant, left of submit
- Destructive actions (Delete): **error** color, contained or outlined
- On mobile: buttons stack full-width with `column-reverse` so Submit is on top (closer to thumb)
- On desktop: buttons sit inline, right-aligned
- Disable submit button while form is submitting (`disabled={isLoading}`)
- Show loading text on button during submission

### Validation Error Display
- Field-level errors: show using `TextField`'s `error` and `helperText` props
- Form-level errors: show via `<Alert severity="error">` between fields and buttons
- Do not use `alert()` or custom toast for form errors (use Alert or react-toastify for success/info)

---

## 2b. Info Alert / Banner Pattern

Standard pattern for info banners used in ReservationsPage and EventsPage:

```tsx
<Alert
    severity='info'
    icon={<InfoOutlined />}
    sx={(theme) => ({
        borderRadius: 2,
        backgroundColor: theme.palette.backgroundInput,
        border: `1px solid ${theme.palette.borderPrimary}`,
        borderLeft: `4px solid ${theme.palette.primary.main}`,
        '& .MuiAlert-message': {
            color: theme.palette.text.primary,
        },
        '& .MuiAlert-icon': {
            color: theme.palette.primary.main,
        },
        '& .MuiAlertTitle-root': {
            color: theme.palette.text.primary,
            fontWeight: 600,
        },
    })}
>
    <AlertTitle>Title Text</AlertTitle>
    <Typography variant='body2' sx={{color: 'textMuted'}}>
        Body description text.
    </Typography>
</Alert>
```

Rules:
- Always use `AlertTitle` for heading, `Typography variant='body2'` for body
- `borderRadius: 2` (theme shape, not raw px)
- Left accent border: `4px solid theme.palette.primary.main`
- Icon color: `theme.palette.primary.main`
- Message/Title: `theme.palette.text.primary`
- Body: `theme.palette.textMuted`
- Position under tabs with `mt: 2.5` or Container `pt: 2.5`
- Import `AlertTitle` from `@mui/material`
- Import `InfoOutlined` from `@mui/icons-material`

---

## 3. Button Hierarchy

### Variants

| Variant     | Usage                                    |
|-------------|------------------------------------------|
| `contained` | Primary actions (Submit, Save, Confirm)  |
| `outlined`  | Secondary actions (Cancel, Back, Reset)  |
| `text`      | Tertiary / link-style (Learn More, Skip) |

### Colors

- Default (primary): standard actions
- `color="error"`: destructive actions (Delete, Remove)
- `color="inherit"`: toolbar/card actions with less emphasis

### Placement

- Page actions: top-right area or bottom-right
- Form actions: bottom of form, right-aligned on desktop, full-width column on mobile
- Dialog actions: DialogActions component, right-aligned
- Card actions: CardActions component, right-aligned

### Full Width on Mobile

Use `fullWidth={{xs: true, sm: false}}` to make buttons full-width on mobile only.

---

## 4. Page Layout Patterns

### Standard Page Structure

```tsx
<Box sx={{p: {xs: 2, md: 3}}}>
    {/* Page Header */}
    <Stack
        direction={{xs: 'column', sm: 'row'}}
        justifyContent="space-between"
        alignItems={{xs: 'start', sm: 'center'}}
        sx={{mb: 3}}
    >
        <Typography variant="h4" component="h1">Page Title</Typography>
        <Button variant="contained">Action</Button>
    </Stack>

    {/* Page Content — cards, grids, etc. */}
    <Grid container spacing={2}>
        ...
    </Grid>
</Box>
```

### Content Cards
- Primary content goes in MUI `<Card>` or `<Paper>`
- Card has `sx={{p: {xs: 2, md: 3}}}` for padding
- Card uses `bgcolor: 'background.paper'` by default (from MUI theme)
- For elevated cards that need to stand out, use `<Paper elevation={2}>`

### Section Headers Within a Page

```tsx
<Typography variant="h6" sx={{mb: 2, mt: 3}}>Section Title</Typography>
```

### Loading State
- **Use `<LoadingSpinner />`** (from `@appComponents/LoadingSpinner`) for ALL content/page-level loading states — this is the app-wide standard
  - Centered flex Box (flex: 1) + MUI `CircularProgress` size 40, color `primary.main`, `aria-label="Loading"`
  - No props. Import and render — nothing else needed
- **Do NOT reintroduce `<Skeleton>` or skeleton table rows.** All skeleton loading patterns were removed in the loading-pattern unification
- **Form submission loading:** `<LinearProgress>` (absolute top bar, `zIndex: 10`) is the **universal standard** for ALL form and confirmation dialogs. Every dialog that performs an async submission must show this bar while `isSubmitting` is true — including EventFormDialog, ReservationFormDialog, CreateVenueDialog, CreateStaffDialog, RoleFormDialog, DeleteEventDialog, ConfirmActivateDialog, DeleteRoleDialog, ResetRoleDialog, CreateFloorMapDialog, RenameFloorMapDialog, and DeleteFloorMapDialog. Do not use `<LinearProgress>` for new page-level loading
- **Micro-spinner states (≤32px):** keep small inline `CircularProgress` for tight UI areas (FloorEditorTopBar saving, PropertiesPanel, AuthorizationPage button, PermissionCatalogTab)
- **Event floor / canvas loading:** full-page centered `<LoadingSpinner />` (no header chrome needed)
- **Standard page loading pattern (operations pages):**
  - Header + Divider always visible
  - `<LoadingSpinner />` centered in the content area
  - All content (buttons, tables, cards) wrapped in `{!isLoading && (...)}` — completely hidden while loading
  - Do NOT return early with full-page spinner — keep the page chrome visible
  - See `TablesPage.tsx`, `EventAllTablesPage.tsx`, `FloorMapsPage.tsx` for reference
- **Mobile search field:** always `fullWidth`, below the divider/tabs
- **Desktop search field:** `width: 300`, left-aligned below the divider (not full width)

### Empty State
When there's no data, show a centered message:

```tsx
<Box sx={{textAlign: 'center', py: 8}}>
    <Typography variant="h6" color="text.secondary">No items found</Typography>
    <Typography variant="body2" color="text.disabled">Create one to get started</Typography>
</Box>
```

---

## 5. Dialog / Modal Patterns

### Standard Dialog Structure

```tsx
<Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
    <DialogTitle>Dialog Title</DialogTitle>
    <DialogContent>
        {/* Dialog content — form fields, text, etc. */}
        <Stack spacing={2} sx={{mt: 1}}>
            ...
        </Stack>
    </DialogContent>
    <DialogActions>
        <Button onClick={handleClose} variant="outlined">Cancel</Button>
        <Button onClick={handleConfirm} variant="contained">Confirm</Button>
    </DialogActions>
</Dialog>
```

### Loading / Disable Rules (LinearProgress)

- **Form + confirm/check-in dialogs use the `<LinearProgress>` standard** (universal standard per §4) — a top progress bar while an async submission is pending. This includes **check-in/confirm dialogs** (e.g. `ReservationFloorPlanPage` inline check-in and `ReservationDetailModal`), which now render the bar while their check-in mutation is pending and disable their action/close controls during it.
- **Full-form disable only on REQUIRED-dependency loading:** a form is fully disabled (all fields + footer buttons) only when a **required** async dependency gates submission — e.g. `EventFormDialog` disables the entire form (except the CloseIcon escape hatch) while `floorMapsLoading`, because `floorMapId` is required for create.
- **Optional async loads do NOT trigger full-form disable:** optional lookups that resolve to fallback/optional values (see ReservationFormDialog guest/user, CreateStaffDialog venues, RoleFormDialog permission catalog fallback) leave the form interactive while they load. This is an intentional scoping decision — only gate submission on dependencies that block it.

### Rules
- `maxWidth` should be `"sm"` (600px) for most dialogs
- `fullWidth` is almost always true
- DialogActions always right-aligned (MUI default)
- Order: Cancel (outlined, left) → Confirm (contained, right)
- For destructive confirmations: Confirm button gets `color="error"`

---

## 6. Card / List Patterns

### Card Grid

```tsx
<Grid container spacing={2}>
    {items.map(item => (
        <Grid item key={item.id} size={{xs: 12, sm: 6, md: 4, lg: 3}}>
            <Card sx={{height: '100%', display: 'flex', flexDirection: 'column'}}>
                <CardContent sx={{flexGrow: 1}}>
                    <Typography variant="h6">{item.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{item.description}</Typography>
                </CardContent>
                <CardActions>
                    <Button size="small" color="primary">Action</Button>
                </CardActions>
            </Card>
        </Grid>
    ))}
</Grid>
```

### Simple List

```tsx
<List sx={{bgcolor: 'background.paper', borderRadius: 1}}>
    {items.map((item, index) => (
        <ListItem key={item.id} divider={index < items.length - 1}>
            <ListItemText primary={item.name} secondary={item.subtitle} />
            <ListItemSecondaryAction>
                <IconButton aria-label="edit" size="small">
                    <EditIcon />
                </IconButton>
            </ListItemSecondaryAction>
        </ListItem>
    ))}
</List>
```

---

## 7. Data Table Patterns

### Desktop / Tablet — Tables

Use MUI `<Table>`, `<TableHead>`, `<TableBody>`, `<TableRow>`, `<TableCell>`.

```tsx
<TableContainer component={Paper} sx={{bgcolor: 'background.paper'}}>
    <Table>
        <TableHead>
            <TableRow>
                <TableCell sx={{fontWeight: 600}}>Column</TableCell>
                <TableCell sx={{fontWeight: 600}}>Column</TableCell>
                <TableCell align="right" sx={{fontWeight: 600}}>Actions</TableCell>
            </TableRow>
        </TableHead>
        <TableBody>
            {rows.map(row => (
                <TableRow key={row.id} hover>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>{row.value}</TableCell>
                    <TableCell align="right">
                        <IconButton size="small" aria-label="edit"><EditIcon /></IconButton>
                        <IconButton size="small" aria-label="delete" color="error"><DeleteIcon /></IconButton>
                    </TableCell>
                </TableRow>
            ))}
        </TableBody>
    </Table>
</TableContainer>
```

---

### Mobile — Cards

Do **NOT** render tables on mobile (< 600px). Replace with responsive cards.
See `.ai/context/responsive-strategy.md#responsive-data-display-strategy` for full spec.

#### Card Implementation Pattern

```tsx
import {useMediaQuery, useTheme} from '@mui/material';

function MyDataCollection() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    if (isMobile) {
        return <MobileCards />;
    }

    return <DesktopTable />;
}
```

#### Rules
- Cards stack vertically with `gap: 2` spacing
- Each card is full-width (`width: 100%`)
- ChevronRight icon in bottom-right indicates tap-to-detail navigation
- Never render MUI `<Table>` on mobile viewports
- Reuse the same card component across all data collections

---

## 8. Navigation Patterns

### Top App Bar / Header

```tsx
<AppBar position="sticky" sx={{bgcolor: 'background.paper', zIndex: theme => theme.zIndex.appBar}}>
    <Toolbar>
        <Typography variant="h6" sx={{flexGrow: 1}}>App Name</Typography>
        <IconButton aria-label="notifications" color="inherit">
            <NotificationsIcon />
        </IconButton>
        <IconButton aria-label="account" color="inherit">
            <AccountCircleIcon />
        </IconButton>
    </Toolbar>
</AppBar>
```

### Sidebar / Drawer Navigation

```tsx
<Drawer
    variant="permanent"
    sx={{
        width: 240,
        '& .MuiDrawer-paper': {
            width: 240,
            bgcolor: 'background.paper',
            borderRight: 1,
            borderColor: 'divider',
        },
    }}
>
    <Toolbar /> {/* Spacer for app bar */}
    <List>
        {navItems.map(item => (
            <ListItem key={item.path} disablePadding>
                <ListItemButton selected={isActive(item.path)}>
                    <ListItemIcon>{item.icon}</ListItemIcon>
                    <ListItemText primary={item.label} />
                </ListItemButton>
            </ListItem>
        ))}
    </List>
</Drawer>
```

### Tab Navigation

```tsx
<Tabs value={tabValue} onChange={handleTabChange} sx={{borderBottom: 1, borderColor: 'divider', mb: 2}}>
    <Tab label="Tab One" />
    <Tab label="Tab Two" />
    <Tab label="Tab Three" />
</Tabs>
```

---

## 9. Style Decision Guide

This table tells you WHICH styling approach to use for each scenario:

| Scenario                                       | Approach                                      |
|------------------------------------------------|-----------------------------------------------|
| One-off spacing, color, display on a component | `sx` prop                                     |
| Responsive layout (direction, width, grid)     | `sx` with responsive object `{xs, sm, md}`    |
| Repeated styled component across a module      | `styled()` in `styles/<Name>.styles.ts`       |
| Global styles (body, html, resets)             | SASS `.scss` files                            |
| Page-level layout (grid template areas)        | MUI Grid component                            |
| Simple flex layout with consistent gap         | MUI Stack component                           |
| Theming (colors, fonts, shape)                 | `theme.ts` (never hardcode)                   |
| Animations / transitions                       | `theme.transitions` or `sx` transition prop   |
| Responsive breakpoints                         | MUI `theme.breakpoints` in `styled()` or `sx` |

### The Golden Hierarchy (from most to least preferred)

```
sx prop → styled() in .styles.ts → MUI Grid/Stack/Container → SASS .scss
```

### Anti-Patterns
- ❌ Do NOT put component-level responsive styles in SASS — use `sx` responsive objects
- ❌ Do NOT hardcode colors — use theme palette tokens
- ❌ Do NOT use `!important` — use `sx` or higher specificity in `styled()`
- ❌ Prefer MUI Grid component over raw CSS `display: grid`. Exception: `EventsPage.tsx` uses `sx={{display: 'grid', gridTemplateColumns: {...}}}` for the event card grid. Follow the project's existing pattern — if surrounding code uses MUI Grid, use MUI Grid; if it uses raw CSS grid, maintain consistency.
- ❌ Do NOT target `.Mui*` classes in SASS — override via theme or `sx`
- ❌ Do NOT set `overflow: hidden` on `body` — scope to containers

---

## 10. Quick Reference: Common Spacing Values

| Use Case                              | Value                        |
|---------------------------------------|------------------------------|
| Gap between form fields (vertical)    | `gap: 2` (16px)              |
| Form padding to container edges       | `p: {xs: 2, md: 3}`          |
| Space before button row               | `mt: 2` or `mt: 3`           |
| Card inner padding                    | `p: {xs: 2, md: 3}`          |
| Page section bottom margin            | `mb: 3` (24px)               |
| Header bottom margin                  | `mb: 3` (24px)               |
| Section title top margin              | `mt: 3` (24px)               |
| Grid spacing                          | `spacing: 2` or `spacing: 3` |
| Dialog content padding                | MUI default (24px)           |
| Button gap (horizontal)               | `gap: 1` (8px)               |
| Button gap (vertical stack on mobile) | `gap: 1` (8px)               |
| Page padding to viewport edges        | `p: {xs: 2, md: 3}`          |
| List item padding                     | MUI default (16px)           |
| Section margin below a header         | `mb: 2` (16px)               |
