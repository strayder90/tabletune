import type {Theme} from '@mui/material/styles';

/** Shape and text of every button in a form's button row. */
export const formButtonSx = {
    minHeight: 44,
    borderRadius: '12px',
    textTransform: 'none',
    fontWeight: 600,
    fontSize: '0.9rem',
} as const;

/** For a long label beside other buttons: the smallest phones have room for the words only. */
export const wordsOnlyWhenTightSx = {
    whiteSpace: 'nowrap',
    '@media (max-width: 359.95px)': {'& .MuiButton-startIcon': {display: 'none'}},
} as const;

/** Brand fill of the button that submits the form. */
export const formSubmitButtonSx = {
    '&:not(.Mui-disabled)': {background: ({palette}: Theme) => palette.gradientPrimary},
} as const;

/** Shared raised action style for page headers and cards. */
export const raisedActionSx = {
    background: ({palette}: Theme) => palette.mode === 'light' ? palette.gradientPrimary : 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
    boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
    '&:hover': {
        background: ({palette}: Theme) => palette.mode === 'light' ? palette.primaryHover : 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
        boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
    },
};
