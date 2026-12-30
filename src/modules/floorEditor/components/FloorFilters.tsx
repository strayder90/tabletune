import {useState} from 'react';
import type {ReactNode} from 'react';
import {Box, Popover, Typography, useMediaQuery, useTheme} from '@mui/material';

import {FloorLevelSwitch, type FloorLevelSwitchProps} from '@/components/FloorLevelSwitch';
import FilterSheet from '@modules/app/components/FilterSheet';
import MobileFilterButton from '@modules/app/components/MobileFilterButton';
import SearchInput from '@modules/app/components/SearchInput';

interface FloorFiltersProps {
    search: string;
    onSearch: (search: string) => void;
    /** The search matches neither a guest nor a table. */
    nothingFound: boolean;
    /** Only for a map with two floors. */
    levels?: Pick<FloorLevelSwitchProps, 'level' | 'onChange'>;
    /** Controls of one page, between the search and the floors. */
    children?: ReactNode;
}

const TITLE = 'Floor Filters';

/** What is shown on a floor map. Phones get the sheet of the other pages; on wider screens the popup leaves the map in view. */
function FloorFilters({search, onSearch, nothingFound, levels, children}: FloorFiltersProps) {
    // Kept here, so that opening it does not draw the page with its map again.
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
    const close = () => setOpen(false);

    const fields = (
        <>
            <Box>
                <SearchInput fullWidth value={search} onChange={onSearch} placeholder='Search for guests...' />
                {/* Always there, so that a screen reader hears it. */}
                <Typography role='status' variant='body2' sx={{color: 'text.secondary', '&:not(:empty)': {pt: 1}}}>
                    {nothingFound && 'No table found'}
                </Typography>
            </Box>
            {children}
            {levels && <FloorLevelSwitch {...levels} fullWidth large />}
        </>
    );

    return (
        <Box ref={setAnchor} sx={{display: 'flex', flex: {xs: 1, sm: 'none'}, width: {sm: 180}, minWidth: 0}}>
            <MobileFilterButton testId='floor-filters-open' expanded={open} onClick={() => setOpen(true)} />
            {isPhone ? (
                <FilterSheet title={TITLE} testId='floor-filters-sheet' open={open} onClose={close}>{fields}</FilterSheet>
            ) : (
                <Popover open={open} anchorEl={anchor} onClose={close}
                    anchorOrigin={{vertical: 'bottom', horizontal: 'right'}} transformOrigin={{vertical: 'top', horizontal: 'right'}}
                    slotProps={{paper: {role: 'dialog', 'aria-label': TITLE, sx: {
                        display: 'flex', flexDirection: 'column', gap: 1.5, width: 340, mt: 1, p: 2,
                        borderRadius: 2.5, border: 1, borderColor: 'borderPrimary', bgcolor: 'backgroundSurface', backgroundImage: 'none',
                    }}}}>
                    {fields}
                </Popover>
            )}
        </Box>
    );
}

export default FloorFilters;
