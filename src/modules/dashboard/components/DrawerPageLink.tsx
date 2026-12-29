import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import type {SvgIconComponent} from '@mui/icons-material';

import {DrawerSection, DrawerSectionHeader} from '@modules/dashboard/styles/NavigationDrawer.styles';

interface DrawerPageLinkProps {
    label: string;
    Icon: SvgIconComponent;
    isOpen: boolean;
    onClick: () => void;
}

/** A row of the sidebar that opens its page at once, without a list under it. */
function DrawerPageLink({label, Icon, isOpen, onClick}: DrawerPageLinkProps) {
    return (
        <DrawerSection>
            <DrawerSectionHeader aria-current={isOpen ? 'page' : undefined} onClick={onClick} sx={{bgcolor: isOpen ? 'action.selected' : undefined}}>
                <Icon sx={{color: 'primary.light'}} />
                {label}
                <ChevronRightRounded sx={{ml: 'auto', color: 'text.secondary'}} />
            </DrawerSectionHeader>
        </DrawerSection>
    );
}

export default DrawerPageLink;
