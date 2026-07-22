# Snackbar & Confirmation Dialog Pattern

> Canonical pattern for all snackbar/toast and confirmation dialogs.  
> Do NOT deviate without explicit approval.

## 1. Snackbar / Toast

Two renderings — mobile Alert floats over canvas, desktop Snackbar wraps Alert at page level.

### Mobile (`isMobile && snackbarMessage`)

```tsx
{isMobile && snackbarMessage && (
    <Alert
        severity='info'
        icon={<InfoOutlined />}
        sx={(theme) => ({
            position: 'absolute',
            top: 8,
            left: 0,
            right: 0,
            mx: 1,
            maxWidth: 'none',
            borderRadius: 2,
            backgroundColor: theme.palette.backgroundInput,
            border: `1px solid ${theme.palette.borderPrimary}`,
            '& .MuiAlert-message': {
                color: theme.palette.text.primary,
                fontSize: '0.8rem',
                textAlign: 'center',
                width: '100%',
            },
            '& .MuiAlert-icon': {
                color: theme.palette.primary.main,
            },
        })}
    >
        {snackbarMessage}
    </Alert>
)}
```

- Inside the canvas container `<Box>` (which has `position: 'relative'`)
- Absolute positioned at top, spans full width

### Desktop (`!isMobile`)

```tsx
{!isMobile && (
    <Snackbar
        open={!!snackbarMessage}
        autoHideDuration={3000}
        onClose={() => setSnackbarMessage(null)}
        anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
    >
        <Alert
            severity='info'
            icon={<InfoOutlined />}
            onClose={() => setSnackbarMessage(null)}
            sx={(theme) => ({
                borderRadius: 2,
                borderLeft: `4px solid ${theme.palette.primary.main}`,
                backgroundColor: theme.palette.backgroundInput,
                color: theme.palette.text.primary,
                '& .MuiAlert-icon': {color: theme.palette.primary.main},
            })}
        >
            {snackbarMessage}
        </Alert>
    </Snackbar>
)}
```

- At page level (sibling to canvas section, not inside)
- `autoHideDuration={3000}`, anchored `bottom center`

### State + Auto-Dismiss

```tsx
const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

useEffect(() => {
    if (!snackbarMessage) return;
    const timer = setTimeout(() => setSnackbarMessage(null), 3000);
    return () => clearTimeout(timer);
}, [snackbarMessage]);
```

### Clear on new click

```tsx
setSnackbarMessage(null); // inside table click handler before showing new message
```

### Required imports

```tsx
import {Alert, Snackbar} from '@mui/material';
import {InfoOutlined} from '@mui/icons-material';
```

---

## 2. Confirmation Dialog (Assign / Check In)

Used for single-action confirmations on floor plan pages.

```tsx
<Dialog
    open={!!targetState}
    onClose={() => setTargetState(null)}
    maxWidth='xs'
    fullWidth
    sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
>
    <DialogTitle>
        <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
            <Typography variant='subtitle1' sx={{fontWeight: 600}}>
                Dialog Title
            </Typography>
            <IconButton onClick={() => setTargetState(null)} size='small' sx={{color: 'text.disabled'}}>
                <CloseIcon />
            </IconButton>
        </Box>
    </DialogTitle>
    <DialogContent>
        <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
            Main message with <strong>bold name</strong> and <strong>bold table</strong>?
        </Typography>
        <Typography variant='caption' sx={{color: 'text.disabled'}}>
            Secondary explanation text.
        </Typography>
    </DialogContent>
    <DialogActions sx={{px: 3, pb: 2}}>
        <Button onClick={() => setTargetState(null)} variant='outlined' size='small' disabled={mutation.isPending}>
            Cancel
        </Button>
        <Button
            onClick={handleConfirm}
            variant='contained'
            size='small'
            color='success'   // use 'success' for check-in, omit (primary default) for assign
            disabled={mutation.isPending}
            startIcon={<CheckCircleOutlined />}
        >
            {mutation.isPending ? 'Processing...' : 'Confirm'}
        </Button>
    </DialogActions>
</Dialog>
```

### Key rules
- `maxWidth='xs' fullWidth` on `<Dialog>`
- `borderRadius: '16px'` on Paper via `sx={{'& .MuiPaper-root': ...}}`
- Custom `<DialogTitle>` with flex row, close IconButton
- Content uses `<Typography>` **not** raw text nodes (for consistent theming)
- `size='small'` on both buttons
- Both buttons `disabled` while mutation is pending
- Confirm button shows loading text when pending
- Primary action button: `color='success'` for check-in, default primary for assign

### Required imports

```tsx
import {
    Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography,
} from '@mui/material';
import {CheckCircleOutlined, Close as CloseIcon} from '@mui/icons-material';
```

---

## 3. Reference Files

| File | Purpose |
|------|---------|
| `src/modules/reservations/pages/AssignTablePage.tsx` | Assign confirmation dialog + snackbar |
| `src/modules/reservations/pages/ReservationFloorPlanPage.tsx` | Check-in confirmation dialog + snackbar |
