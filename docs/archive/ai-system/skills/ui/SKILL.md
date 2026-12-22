# UI / MUI Skill

> Material-UI 9 with Emotion 11 styling conventions for this project.

## When to Use What

| Use MUI (`sx`, `styled()`, theme) | Use SASS             |
|-----------------------------------|----------------------|
| Component-level styles            | Global resets, base  |
| Layout spacing (theme spacing)    | Page-level layout    |
| Theme colors from palette         | Body background      |
| Responsive via `sx` breakpoints   | Global media queries |

## The `sx` Prop

Best for one-off style overrides on any MUI component. Accesses theme tokens directly:

```tsx
<Box
    sx={{
        bgcolor: 'background.paper',
        p: 2,
        minWidth: 300,
        '&:hover': {
            bgcolor: 'primary.main',
            opacity: [0.9, 0.8, 0.7],  // responsive array
        },
    }}
/>
```

## The `styled()` API

Use for reusable styled components with theme access:

```tsx
import {styled} from '@mui/material/styles';

const StyledButton = styled(Button)(({theme}) => ({
    padding: theme.spacing(1, 3),
    borderRadius: 0,
    '&:hover': {
        backgroundColor: theme.palette.primary.dark,
    },
}));
```

## MUI Theme

- ThemeProvider + CssBaseline are **implemented** at `@utils/mui/ThemeProvider.tsx` with theme at `@utils/mui/theme.ts`.
- The theme wraps the entire app in `main.tsx` (outside BrowserRouter).
- Use theme color tokens: `primary.main`, `text.secondary`, `error.main`, `background.paper`.
- Use custom tokens via `theme.palette.beige.main`, `theme.palette.backgroundInput`, etc. (see `theme.ts` for full augmented palette).
- Never hardcode colors — use palette variables.

## MUI Components Usage

- **TextField**: use `label` prop (not `placeholder` alone). Wire with RHF's `register()`.
- **Button**: use `variant="contained"` / `"outlined"` / `"text"`, disable during loading.
- **Alert**: use `severity="error"` for server errors.
- **IconButton**: always pass `aria-label` or `label`.
- **Container**: use `maxWidth` prop for responsive containment.
- **Box**: the generic layout primitive — use `sx` for spacing, display, flex.

## SASS Rules

- Import abstracts via barrel: `@use '../abstracts' as a;`
- **Never** omit `.scss` extension in `@use` — this project uses it (current codebase uses it in `_base.scss` — keep consistent, but prefer omitting it in new files).
- **Never** use `!important`. Use `sx` or `styled()` instead.
- **Never** use `transition: all`. Specify exact properties.
- **Never** use `overflow: hidden` on `body` globally.
- **Never** target `.Mui*` classes in SASS files — use `sx` or `styled()`.
- Colors only in `abstracts/_colors.scss` — never hardcode hex in component SASS.

## What This Project Uses

- MUI 9 (`@mui/material`, `@mui/icons-material`)
- Emotion 11 (`@emotion/react`, `@emotion/styled`)
- SASS for global styles only
- Hardcoded colors in SASS (debt — move to palette)
- Deep MUI class targeting in SASS (debt — use sx instead)

## Responsive Patterns

See `.ai/context/responsive-strategy.md` for the full strategy and `.ai/rules/styling-rules.md` for the rules.

### Page Layout (Two-Column Responsive)
```tsx
<Container maxWidth="xl" sx={{py: {xs: 2, md: 4}}}>
    <Grid container spacing={{xs: 2, md: 3}}>
        <Grid item size={{xs: 12, md: 8, lg: 9}}>
            {/* Main content — full width on mobile, 8/12 on tablet, 9/12 on desktop */}
        </Grid>
        <Grid item size={{xs: 12, md: 4, lg: 3}}>
            {/* Sidebar — full width on mobile, 4/12 on tablet+ */}
        </Grid>
    </Grid>
</Container>
```

### Card Grid
```tsx
<Grid container spacing={2}>
    {items.map(item => (
        <Grid item key={item.id} size={{xs: 12, sm: 6, md: 4, lg: 3}}>
            <Card sx={{height: '100%'}}> {/* equal height cards */}
                ...
            </Card>
        </Grid>
    ))}
</Grid>
```

### Stack Direction Switch
```tsx
<Stack direction={{xs: 'column', sm: 'row'}} spacing={2} alignItems="center">
    <Avatar sx={{width: {xs: 40, md: 56}, height: {xs: 40, md: 56}}} />
    <Box sx={{textAlign: {xs: 'center', sm: 'left'}}}>
        <Typography variant="h6">Name</Typography>
        <Typography variant="body2">Role</Typography>
    </Box>
</Stack>
```

### Full-Width Action Bar (mobile) → Inline (desktop)
```tsx
<Stack
    direction={{xs: 'column', sm: 'row'}}
    spacing={1}
    sx={{
        width: '100%',
        '& > *': {
            flex: {sm: 1},                     // equal width buttons on desktop
            width: {xs: '100%', sm: 'auto'},   // full-width on mobile only
        },
    }}
>
    <Button>Save</Button>
    <Button>Cancel</Button>
</Stack>
```

### SASS Media Query (only for global/app-level)
```scss
// ✅ ACCEPTABLE — app-level layout
@include respond(md) {  // This is min-width md
    .app-layout {
        grid-template-columns: 240px 1fr;
    }
}

// ❌ NEVER DO THIS — component-level responsive in SASS
.component {  // BAD — use sx instead
    @media (max-width: 768px) {
        flex-direction: column;
    }
}
```

## Component Patterns Quick Reference

Full patterns with code examples in `.ai/context/component-architecture.md`. This is a quick lookup for the most common scenarios.

### Form Pattern
```tsx
<Stack spacing={2} sx={{width: '100%'}} component="form" onSubmit={handleSubmit}>
    <StyledTextField label="Name" {...register('name')} error={!!errors.name} helperText={errors.name?.message} />
    <StyledTextField label="Email" {...register('email')} error={!!errors.email} helperText={errors.email?.message} />
    {formError && <Alert severity="error">{formError}</Alert>}
    <Stack direction={{xs: 'column-reverse', sm: 'row'}} spacing={1} sx={{justifyContent: 'flex-end', mt: 2}}>
        <Button variant="outlined" onClick={handleCancel}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isLoading}>Submit</Button>
    </Stack>
</Stack>
```

### Dialog Pattern
```tsx
<Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
    <DialogTitle>Title</DialogTitle>
    <DialogContent>
        <Stack spacing={2} sx={{mt: 1}}>...</Stack>
    </DialogContent>
    <DialogActions>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" onClick={handleConfirm}>Confirm</Button>
    </DialogActions>
</Dialog>
```

### Page Layout Pattern
```tsx
<Box sx={{p: {xs: 2, md: 3}}}>
    <Stack direction={{xs: 'column', sm: 'row'}} justifyContent="space-between" sx={{mb: 3}}>
        <Typography variant="h4">Page Title</Typography>
        <Button variant="contained">Action</Button>
    </Stack>
    <Grid container spacing={2}>
        <Grid item size={{xs: 12, md: 8}}>Main</Grid>
        <Grid item size={{xs: 12, md: 4}}>Sidebar</Grid>
    </Grid>
</Box>
```

### Loading & Empty States
```tsx
// Loading
<Box sx={{display: 'flex', justifyContent: 'center', py: 8}}>
    <CircularProgress />
</Box>

// Empty
<Box sx={{textAlign: 'center', py: 8}}>
    <Typography variant="h6" color="text.secondary">No items found</Typography>
</Box>
```

### Card Grid Pattern
```tsx
<Grid container spacing={2}>
    {items.map(item => (
        <Grid item key={item.id} size={{xs: 12, sm: 6, md: 4}}>
            <Card sx={{height: '100%'}}>
                <CardContent>...</CardContent>
                <CardActions>
                    <Button size="small">Action</Button>
                </CardActions>
            </Card>
        </Grid>
    ))}
</Grid>
```
