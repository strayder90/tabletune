import {useState} from 'react';
import {ButtonBase, CircularProgress, Menu, MenuItem} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import SellOutlined from '@mui/icons-material/SellOutlined';

import EventCardDetail from '@modules/events/components/EventCardDetail';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';
import {eventCategoryOptions, NO_CATEGORY_LABEL} from '@modules/events/utils/eventCategories';

interface EventCategoryPickerProps {
    /** Empty when the event has no category. */
    value: string;
    saving: boolean;
    onChange: (_category: string) => void;
}

/** Category of an event card, changed on the spot. */
function EventCategoryPicker({value, saving, onChange}: EventCategoryPickerProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const shownValue = value || NO_CATEGORY_LABEL;

    const pick = (category: string) => {
        setAnchor(null);

        if (category !== value) onChange(category);
    };

    return (
        <>
            <ButtonBase
                aria-label={`Category: ${shownValue}. Change category`}
                aria-haspopup='menu'
                aria-expanded={Boolean(anchor)}
                disabled={saving}
                onClick={(e) => {
                    // The card itself opens the event floor.
                    e.stopPropagation();
                    setAnchor(e.currentTarget);
                }}
                sx={{
                    width: '100%', textAlign: 'left', borderRadius: '10px',
                    '&:hover': {bgcolor: 'action.hover'},
                    '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.main'},
                }}
            >
                <EventCardDetail
                    Icon={SellOutlined}
                    label='Category'
                    value={shownValue}
                    end={saving ? <CircularProgress size={16} /> : <ExpandMore sx={{fontSize: 18, color: 'text.secondary'}} />}
                />
            </ButtonBase>
            <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                onClick={(e) => e.stopPropagation()}
                anchorOrigin={{vertical: 'bottom', horizontal: 'left'}}
                // Above the phone bottom bar (1400), which would otherwise cover the end of the list.
                sx={{zIndex: 1401}}
                slotProps={{paper: {sx: scrollableMenuPaper}}}
            >
                <MenuItem selected={!value} onClick={() => pick('')}>{NO_CATEGORY_LABEL}</MenuItem>
                {eventCategoryOptions(value).map((category) => (
                    <MenuItem key={category} selected={category === value} onClick={() => pick(category)}>{category}</MenuItem>
                ))}
            </Menu>
        </>
    );
}

export default EventCategoryPicker;
