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
