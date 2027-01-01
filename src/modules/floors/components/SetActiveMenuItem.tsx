import {useState} from 'react';
import {MenuItem} from '@mui/material';
import StarBorder from '@mui/icons-material/StarBorder';

interface SetActiveMenuItemProps {
    isActive: boolean;
    onSelect: (isActive: boolean) => void;
    /** Space after the icon, as in the rest of its menu. */
    gap: number;
}

/**
 * Puts a floor in use or takes it out of use. It keeps what it offered when the menu opened: with the live list it would turn into its
 * opposite under the finger of somebody whose colleague was faster, and undo what both wanted.
 */
function SetActiveMenuItem({isActive, onSelect, gap}: SetActiveMenuItemProps) {
    // A menu creates its items anew each time it opens.
    const [wasActive] = useState(isActive);

    return (
        <MenuItem onClick={() => onSelect(!wasActive)}>
            <StarBorder sx={{fontSize: 18, mr: gap, color: 'goldAccent'}} />
            {wasActive ? 'Deactivate' : 'Activate'}
        </MenuItem>
    );
}

export default SetActiveMenuItem;
