import type {Theme} from '@mui/material/styles';

/**
 * sx styles for the PropertiesPanel layout.
 * Extracted here to keep the component file focused on logic.
 */
export const panelPaperSx = {
    width: 280,
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    bgcolor: 'background.paper',
    borderLeft: 1,
    borderColor: 'divider',
    flexShrink: 0,
    overflow: 'hidden',
} as const;

export const panelHeaderSx = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    px: 2,
    py: 1.5,
    borderBottom: 1,
    borderColor: 'divider',
} as const;

export const panelContentSx = {
    flex: 1,
    overflowY: 'auto',
    px: 2,
    py: 1.5,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
} as const;

export const sectionLabelSx = {
    typography: 'overline',
    color: 'text.secondary',
    letterSpacing: 1,
    display: 'block',
    mb: 1,
} as const;

export const fieldRowSx = (theme: Theme) => ({
    display: 'flex',
    gap: theme.spacing(1),
    alignItems: 'center',
}) as const;

export const deleteButtonSx = {
    mt: 'auto',
    mb: 0,
} as const;
