import React from 'react';
import {Badge, Button} from '@mui/material';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';

import type {FilterButtonProps} from '@modules/events/types';

function FilterButton({activeFilterCount, onClick}: FilterButtonProps): React.JSX.Element {
    return (
        <Badge
            badgeContent={activeFilterCount}
            color='primary'
            sx={{
                '& .MuiBadge-badge': {
                    backgroundColor: 'primary.main',
                    color: 'inherit',
                    fontWeight: 600,
                    fontSize: '11px',
                    minWidth: '20px',
                    height: '20px',
                    borderRadius: '10px',
                    top: '4px',
                    right: '4px',
                },
            }}
        >
            <Button
                onClick={onClick}
                variant='outlined'
                startIcon={<TuneRoundedIcon sx={{fontSize: '18px'}} />}
                sx={(theme) => ({
                    height: '42px',
                    borderRadius: '14px',
                    borderColor: theme.palette.borderPrimary,
                    color: theme.palette.text.secondary,
                    textTransform: 'none',
                    fontWeight: 500,
                    fontSize: '14px',
                    padding: '0 20px',
                    backgroundColor: 'transparent',
                    '&:hover': {
                        borderColor: theme.palette.primary.main,
                        backgroundColor: theme.palette.backgroundSurfaceLight,
                    },
                    '& .MuiButton-startIcon': {
                        marginRight: '8px',
                    },
                })}
            >
                Filter
            </Button>
        </Badge>
    );
}

// Button was used in a Events Page to show more filtrs but for now since there will be no filters we can keep it here
export default FilterButton;
