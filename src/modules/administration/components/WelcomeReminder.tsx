import {useMemo} from 'react';
import {Box, Button, Stack, Typography} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';

import type {AskForAction, Customer} from '@modules/administration/types';
import {toCustomers} from '@modules/administration/utils/customers';
import AppBanner from '@modules/app/components/AppBanner';
import {useCustomerAccounts} from '@/hooks/administration.hooks';
import {formButtonSx} from '@utils/mui/formButtonSx';

/** Each one needs its owner from the database, and a longer list would push the page down. */
const MOST_SHOWN = 3;

interface WelcomeReminderProps {
    /** Without their owners, the newest first. */
    waiting: readonly Customer[];
    onAction: AskForAction;
    onClose: () => void;
}

/** Stays until every new customer has got the welcome message, which the admin sends by hand and so can forget. */
function WelcomeReminder({waiting, onAction, onClose}: WelcomeReminderProps) {
    // Whoever has waited longest comes first.
    const organizations = useMemo(() => waiting.slice(-MOST_SHOWN).map(({organization}) => organization), [waiting]);
    const {owners} = useCustomerAccounts(organizations);
    const more = waiting.length - organizations.length;
    const isSingle = waiting.length === 1;

    if (waiting.length === 0) return null;

    return (
        <AppBanner
            severity='warning'
            closeText='Close reminder'
            onClose={onClose}
            sx={{
                mb: 2, position: 'relative', '& .MuiAlert-message': {flex: 1, minWidth: 0},
                // Out of the flow, so that the X takes no room from the buttons in the middle.
                '& .MuiAlert-action': {position: 'absolute', top: 0, right: 0, p: 0, m: 0, '& .MuiIconButton-root': {width: 44, height: 44}},
            }}
        >
            <Typography sx={{fontWeight: 600, overflowWrap: 'anywhere', pr: 4}}>
                {isSingle ? (
                    <>
                        You have not sent a welcome message yet to this organization:{' '}
                        <Box component='span' sx={{color: 'warning.main'}}>{waiting[0].organization.name}</Box>
                    </>
                ) : `${waiting.length} customers still wait for your welcome message`}
            </Typography>
            {/* The text starts after the icon (22px and 12px of space), but the buttons stand in the middle of the whole banner. */}
            <Stack direction={{xs: 'column', sm: 'row'}} useFlexGap spacing={1.5} sx={{mt: 1.5, ml: '-34px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center'}}>
                {toCustomers(organizations, owners, []).reverse().map((customer) => (
                    <Stack key={customer.organization.id} spacing={0.5} sx={{alignItems: 'center', width: 240, maxWidth: '100%'}}>
                        {!isSingle && <Typography noWrap sx={{maxWidth: '100%', fontWeight: 600, color: 'warning.main'}}>{customer.organization.name}</Typography>}
                        <Button
                            fullWidth
                            variant='outlined'
                            color='warning'
                            startIcon={<EmailOutlined />}
                            aria-label={`Write the email to ${customer.organization.name}`}
                            // The message needs the name and email of the owner.
                            disabled={!customer.owner}
                            onClick={() => onAction(customer, 'welcome')}
                            sx={formButtonSx}
                        >
                            Write the email
                        </Button>
                    </Stack>
                ))}
            </Stack>
            {more > 0 && <Typography variant='body2' sx={{mt: 1}}>{`And ${more} more, marked in the list of customers.`}</Typography>}
        </AppBanner>
    );
}

export default WelcomeReminder;
