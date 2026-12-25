import {Box} from '@mui/material';
import ChevronRight from '@mui/icons-material/ChevronRight';

/** Round arrow in the top right corner of a card that opens something. The card itself takes the click. */
function CardArrow() {
    return (
        <Box
            aria-hidden
            sx={{
                position: 'absolute', top: 14, right: 14, width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: '50%',
                border: 1, borderColor: 'glassBorder', bgcolor: 'glassBackground', color: 'text.primary',
            }}
        >
            <ChevronRight sx={{fontSize: 22}} />
        </Box>
    );
}

export default CardArrow;
