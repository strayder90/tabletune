import {Button} from '@mui/material';
import {Link} from 'react-router-dom';
import type {ReactNode} from 'react';

import Can from '@modules/authorization/components/Can';
import type {CanProps} from '@modules/authorization/types';

interface BannerLinkButtonProps {
    to: string;
    /** What the target route requires; READ unless `action` says otherwise. */
    resource: NonNullable<CanProps['resource']>;
    action?: CanProps['action'];
    children: ReactNode;
}

/** Filled button for an `AppBanner` action that takes the user to another page. */
function BannerLinkButton({to, resource, action, children}: BannerLinkButtonProps) {
    return (
        <Can resource={resource} action={action}>
            <Button component={Link} to={to} variant='contained' sx={(theme) => ({
                minHeight: 44, px: 2.5, mr: 1, borderRadius: 2, whiteSpace: 'nowrap', textTransform: 'none', fontWeight: 600,
                color: 'common.white', background: theme.palette.gradientPrimary,
            })}>
                {children}
            </Button>
        </Can>
    );
}

export default BannerLinkButton;
