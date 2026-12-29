import type {Theme} from '@mui/material/styles';

export const panelPaperSx = {
    width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
    background: 'none', bgcolor: 'background.paper', color: 'text.primary', borderRadius: 0, borderLeft: ({palette}: Theme) => '1px solid ' + (palette.mode === 'light' ? palette.divider : '#343d4b'),
    overflow: 'hidden', boxShadow: 'none',
    '& .MuiOutlinedInput-root': {bgcolor: 'background.default', borderRadius: 1.25},
    '& .MuiOutlinedInput-notchedOutline': {borderColor: ({palette}: Theme) => palette.mode === 'light' ? palette.borderLight : '#495363'},
    '& .MuiInputLabel-root': {color: ({palette}: Theme) => palette.mode === 'light' ? palette.text.secondary : '#aeb8c7'},
} as const;

export const panelHeaderSx = {
    display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5,
    borderBottom: ({palette}: Theme) => '1px solid ' + (palette.mode === 'light' ? palette.divider : '#343d4b'),
    '& .MuiTabs-root': {width: '100%', minHeight: 44},
    '& .MuiTab-root': {minHeight: 44, textTransform: 'none', fontWeight: 600, color: ({palette}: Theme) => palette.mode === 'light' ? palette.text.secondary : '#aeb8c7'},
    '& .Mui-selected': {color: ({palette}: Theme) => palette.mode === 'light' ? palette.primary.dark + ' !important' : '#f3f5fa !important'},
    '& .MuiTabs-indicator': {backgroundColor: '#5974ff', height: 3},
} as const;

export const panelContentSx = {
    flex: 1, overflowY: 'auto', px: 2, py: 2, display: 'flex',
    flexDirection: 'column', gap: 2, minHeight: 0, scrollbarWidth: 'none',
    '&::-webkit-scrollbar': {display: 'none'},
    '& .MuiButton-root': {textTransform: 'none'},
} as const;

export const sectionLabelSx = {
    fontWeight: 700, fontSize: '0.95rem', color: ({palette}: Theme) => palette.mode === 'light' ? palette.text.primary : '#eef2f8', display: 'block', mb: 1.5,
} as const;

export const deleteButtonSx = {flexBasis: '100%', minWidth: 0} as const;
export const floorSettingsSectionSx = {display: 'flex', flexDirection: 'column', gap: 2} as const;
export const presetColorGridSx = {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1} as const;
export const colorSwatchSx = (hex: string, selected: boolean) => ({
    width: 28, height: 28, borderRadius: '50%', bgcolor: hex, cursor: 'pointer',
    border: selected ? '2px solid #5974ff' : '2px solid transparent',
    '&:hover': {opacity: 0.8},
});
