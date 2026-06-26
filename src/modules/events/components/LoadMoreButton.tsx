import React from 'react';
import {Button} from '@mui/material';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';

import type {LoadMoreButtonProps} from '@modules/events/types';

function LoadMoreButton({onClick}: LoadMoreButtonProps): React.JSX.Element {
    return (
        <Button
            onClick={onClick}
            variant='outlined'
            fullWidth
            endIcon={<KeyboardArrowDownRoundedIcon sx={{fontSize: '18px'}} />}
            sx={(theme) => ({
                height: '52px',
                borderRadius: '14px',
                borderColor: theme.palette.borderPrimary,
                color: theme.palette.text.secondary,
                textTransform: 'none',
                fontWeight: 500,
                fontSize: '14px',
                backgroundColor: 'transparent',
                '&:hover': {
                    borderColor: theme.palette.primary.main,
                    backgroundColor: theme.palette.backgroundSurfaceLight,
                },
            })}
        >
            Load More Events
        </Button>
    );
}

export default LoadMoreButton;
