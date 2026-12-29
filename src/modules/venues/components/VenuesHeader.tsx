import {Box, Button} from '@mui/material';
import Add from '@mui/icons-material/Add';

import {raisedActionSx} from '@utils/mui/formButtonSx';
import PageHeader from '@modules/app/components/PageHeader';
import Can from '@modules/authorization/components/Can';
import {PermissionAction} from '@/utils/permission';
import type {VenuesHeaderProps} from '@modules/venues/types';

function VenuesHeader({onCreateClick, venueCount}: VenuesHeaderProps) {
    return (
        <PageHeader
            title='Venues'
            helper={`${venueCount} ${venueCount === 1 ? 'venue' : 'venues'} — select one to manage`}
            tools={(
                <Box sx={{display: 'flex', justifyContent: 'flex-end', mb: 2}}>
                    {/* Hidden, not disabled: a read-only operator is not offered an
                        action they may not perform, and the empty tools row collapses. */}
                    <Can resource='venues' action={PermissionAction.CREATE}>
                        <Button
                            variant='contained'
                            size='medium'
                            startIcon={<Add />}
                            onClick={onCreateClick}
                            sx={{
                                alignSelf: {xs: 'flex-end', md: 'auto'},
                                whiteSpace: 'nowrap',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                px: 2.5,
                                ...raisedActionSx,
                                textTransform: 'none' as const,
                            }}
                        >
                            Add Venue
                        </Button>
                    </Can>
                </Box>
            )}
        />
    );
}

export default VenuesHeader;
