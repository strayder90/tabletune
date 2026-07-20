import {Tab, Tabs} from '@mui/material';
import {
    BoltOutlined,
    CheckCircleOutlined,
    GridViewOutlined,
    HourglassEmptyOutlined,
} from '@mui/icons-material';

import type {TabType} from '@modules/reservations/types';

interface ReservationTabsProps {
    value: TabType;
    onChange: (value: TabType) => void;
}

const TAB_OPTIONS: {value: TabType; label: string; icon: React.JSX.Element}[] = [
    {value: 'upcoming', label: 'Upcoming', icon: <BoltOutlined sx={{fontSize: 16}} />},
    {value: 'checked_in', label: 'Checked In', icon: <CheckCircleOutlined sx={{fontSize: 16}} />},
    {value: 'wait_list', label: 'Wait List', icon: <HourglassEmptyOutlined sx={{fontSize: 16}} />},
    {value: 'history', label: 'All', icon: <GridViewOutlined sx={{fontSize: 16}} />},
];

function ReservationTabs({value, onChange}: ReservationTabsProps): React.JSX.Element {
    const handleChange = (_event: React.SyntheticEvent, newValue: number) => {
        onChange(TAB_OPTIONS[newValue].value);
    };

    const currentIndex = TAB_OPTIONS.findIndex((t) => t.value === value);

    return (
        <Tabs
            value={currentIndex}
            onChange={handleChange}
            variant='scrollable'
            scrollButtons='auto'
            allowScrollButtonsMobile
            textColor='primary'
            indicatorColor='primary'
            sx={{
                minHeight: 36,
                '& .MuiTab-root': {
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    minHeight: 36,
                    py: 0.5,
                    px: 2,
                },
                '& .MuiTabs-scrollButtons': {
                    width: 24,
                    color: 'rgba(255,255,255,0.3)',
                    '&.Mui-disabled': {
                        opacity: 0,
                        width: 0,
                        overflow: 'hidden',
                    },
                },
            }}
        >
            {TAB_OPTIONS.map((tab) => (
                <Tab key={tab.value} label={tab.label} icon={tab.icon} iconPosition='start' />
            ))}
        </Tabs>
    );
}

export default ReservationTabs;
