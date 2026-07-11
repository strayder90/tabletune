import {Tab, Tabs} from '@mui/material';

import type {TabType} from '@modules/reservations/types';

interface ReservationTabsProps {
    value: TabType;
    onChange: (value: TabType) => void;
}

const TAB_OPTIONS: {value: TabType; label: string}[] = [
    {value: 'upcoming', label: 'Upcoming'},
    {value: 'checked_in', label: 'Checked In'},
    {value: 'history', label: 'History'},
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
            }}
        >
            {TAB_OPTIONS.map((tab) => (
                <Tab key={tab.value} label={tab.label} />
            ))}
        </Tabs>
    );
}

export default ReservationTabs;
