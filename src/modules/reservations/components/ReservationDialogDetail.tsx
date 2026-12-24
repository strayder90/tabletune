import {Typography} from '@mui/material';

interface ReservationDialogDetailProps {
    waitList: boolean;
    tableLabel?: string;
}

/** Line under a reservation form's title that says where the party will sit. */
function ReservationDialogDetail({waitList, tableLabel}: ReservationDialogDetailProps) {
    const strong = {color: 'primary.main', fontWeight: 600};

    if (waitList) return <Typography variant='body2' sx={strong}>Wait List — No table assigned</Typography>;

    if (!tableLabel) return null;

    return (
        <Typography variant='body2'>
            <Typography component='span' variant='body2' color='text.secondary'>Table{' — '}</Typography>
            <Typography component='span' variant='body2' sx={strong}>{tableLabel}</Typography>
        </Typography>
    );
}

export default ReservationDialogDetail;
