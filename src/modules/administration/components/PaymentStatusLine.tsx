import {Stack, Typography, useTheme} from '@mui/material';

import type {Customer} from '@modules/administration/types';
import {describePaymentStatus, PAYMENT_LABELS, PAYMENT_TONES} from '@modules/administration/utils/payments';
import StatusPill from '@modules/app/components/StatusPill';

/** Whether the customer has paid, and until or since when. Shows nothing for a customer who owes nothing. */
function PaymentStatusLine({customer: {payments, paymentStatus}}: {customer: Customer}) {
    const {palette} = useTheme();

    if (!payments || !paymentStatus) return null;

    return (
        <Stack direction='row' sx={{display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'inherit', columnGap: 1, rowGap: 0.25}}>
            <StatusPill label={PAYMENT_LABELS[paymentStatus]} color={palette[PAYMENT_TONES[paymentStatus]].main} />
            <Typography variant='body2' noWrap>{describePaymentStatus(paymentStatus, payments)}</Typography>
        </Stack>
    );
}

export default PaymentStatusLine;
