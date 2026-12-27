import {Button} from '@mui/material';
import {Link} from 'react-router-dom';
import type {ReactNode} from 'react';

import Can from '@modules/authorization/components/Can';
import type {CanProps} from '@modules/authorization/types';

/** `resource` (READ unless `action` says otherwise) or `capability`: what the target route requires. */
interface BannerLinkButtonProps extends Pick<CanProps, 'resource' | 'action' | 'capability'> {
    to: string;
    children: ReactNode;
}

/** Filled button for an `AppBanner` action that takes the user to another page. */
function BannerLinkButton({to, resource, action, capability, children}: BannerLinkButtonProps) {
    return (
        <Can resource={resource} action={action} capability={capability}>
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
