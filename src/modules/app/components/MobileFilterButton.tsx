import {Box, Button, Typography} from '@mui/material';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import TuneRounded from '@mui/icons-material/TuneRounded';

interface MobileFilterButtonProps {
    testId: string;
    expanded: boolean;
    onClick: () => void;
}

function MobileFilterButton({testId, expanded, onClick}: MobileFilterButtonProps) {
    return (
        <Button
            data-testid={testId}
            variant='outlined'
            onClick={onClick}
            aria-haspopup='dialog'
            aria-expanded={expanded}
            startIcon={<TuneRounded />}
            endIcon={<KeyboardArrowDownRounded />}
            sx={{
                flex: 1,
                minWidth: 0,
                height: 44,
                borderRadius: '16px',
                borderColor: 'borderPrimary',
                bgcolor: 'background.paper',
                color: 'text.primary',
                textTransform: 'none',
                justifyContent: 'space-between',
                px: 2,
                '&:hover': {borderColor: 'borderLight', bgcolor: 'backgroundSurfaceLight'},
            }}
        >
            <Box sx={{textAlign: 'left', flex: 1, minWidth: 0}}>
                <Typography variant='subtitle2' sx={{fontWeight: 700}}>Filters</Typography>
            </Box>
        </Button>
    );
}

export default MobileFilterButton;
