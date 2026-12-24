/** Round button with one icon, on cards and in table rows. */
export const roundIconButtonSx = {
    width: 44,
    height: 44,
    flexShrink: 0,
    color: 'text.primary',
    bgcolor: 'glassBackground',
    border: 1,
    borderColor: 'glassBorder',
    '&:hover': {bgcolor: 'backgroundSurfaceLight'},
} as const;
