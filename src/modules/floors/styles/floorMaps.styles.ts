/**
 * Extracted MUI sx objects for floor maps components.
 * Reused across component files to keep styling consistent.
 */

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
