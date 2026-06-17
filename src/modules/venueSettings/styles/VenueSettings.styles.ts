/**
 * Extracted MUI sx objects for VenueSettings page layout patterns.
 * Reused across page and component files to keep styling consistent.
 */

export const pageContainerSx = {
    minHeight: '100vh',
    p: {xs: 2, md: 3},
} as const;

export const contentCardSx = {
    maxWidth: 960,
    mx: 'auto',
    p: {xs: 2.5, md: 3.5},
    borderRadius: 3,
    border: '1px solid',
    borderColor: 'borderPrimary',
    backgroundColor: 'backgroundSurface',
} as const;

export const sectionHeaderSx = {
    display: 'flex',
    flexDirection: {xs: 'column', sm: 'row'},
    justifyContent: 'space-between',
    alignItems: {xs: 'flex-start', sm: 'center'},
    gap: {xs: 1.5, sm: 0},
    mb: 2,
} as const;

export const backButtonSx = {
    borderColor: 'borderLight',
    color: 'text.primary',
    '&:hover': {
        borderColor: 'primary.main',
    },
} as const;

export const emptyStateIconSx = {
    fontSize: 48,
    color: 'text.disabled',
    mb: 1,
} as const;

export const activeRowBorderSx = {
    borderLeft: '3px solid',
    borderLeftColor: 'success.main',
} as const;

export const colorSwatchPreviewSx = {
    width: 36,
    height: 36,
    borderRadius: 1,
    border: '1px solid',
    borderColor: 'borderPrimary',
    flexShrink: 0,
} as const;
