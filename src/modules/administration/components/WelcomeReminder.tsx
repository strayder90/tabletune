import {useMemo} from 'react';
import {Button, Stack, Typography} from '@mui/material';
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
}

/** Stays until every new customer has got the welcome message, which the admin sends by hand and so can forget. */
function WelcomeReminder({waiting, onAction}: WelcomeReminderProps) {
    // Whoever has waited longest comes first.
    const organizations = useMemo(() => waiting.slice(-MOST_SHOWN).map(({organization}) => organization), [waiting]);
    const {owners} = useCustomerAccounts(organizations);
    const more = waiting.length - organizations.length;

    if (waiting.length === 0) return null;

    return (
        <AppBanner severity='warning' sx={{mb: 2, '& .MuiAlert-message': {flex: 1, minWidth: 0}}}>
            <Typography sx={{fontWeight: 600}}>
                {waiting.length === 1 ? 'You have not sent this customer a welcome message yet' : `${waiting.length} customers still wait for your welcome message`}
            </Typography>
            <Stack spacing={1} sx={{mt: 1}}>
                {toCustomers(organizations, owners, []).reverse().map((customer) => (
                    <Stack key={customer.organization.id} direction='row' spacing={1} sx={{alignItems: 'center', maxWidth: 520}}>
                        <Typography noWrap sx={{flex: 1}}>{customer.organization.name}</Typography>
                        <Button
                            variant='outlined'
                            color='warning'
                            startIcon={<EmailOutlined />}
                            aria-label={`Write to ${customer.organization.name}`}
                            // The message needs the name and email of the owner.
                            disabled={!customer.owner}
                            onClick={() => onAction(customer, 'welcome')}
                            sx={{...formButtonSx, flexShrink: 0}}
                        >
                            Write
                        </Button>
                    </Stack>
                ))}
            </Stack>
            {more > 0 && <Typography variant='body2' sx={{mt: 1}}>{`And ${more} more, marked in the list of customers.`}</Typography>}
        </AppBanner>
    );
}

export default WelcomeReminder;
