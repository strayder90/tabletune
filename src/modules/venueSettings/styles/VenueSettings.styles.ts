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

export const backButtonSx = {
    borderColor: 'borderLight',
    color: 'text.primary',
    '&:hover': {
        borderColor: 'primary.main',
    },
} as const;
