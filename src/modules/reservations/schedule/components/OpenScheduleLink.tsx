import {IconButton, Tooltip} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import {Link} from 'react-router-dom';

/** From the restaurant floor to the schedule of the same working day. */
function OpenScheduleLink({to, date}: {to: string; date: string}) {
    return (
        <Tooltip title='Open schedule' placement='top-end' arrow describeChild slotProps={{tooltip: {sx: {fontSize: '0.8rem'}}}}>
            <IconButton component={Link} to={to} state={{restaurantScheduleDate: date}} aria-label='Open schedule' sx={{color: 'text.primary'}}>
                <CalendarMonthOutlined sx={{fontSize: 28}} />
            </IconButton>
        </Tooltip>
    );
}

export default OpenScheduleLink;
