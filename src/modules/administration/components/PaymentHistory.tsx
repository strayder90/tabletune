import {Fragment} from 'react';
import {IconButton, Stack, useTheme} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import SyncRounded from '@mui/icons-material/SyncRounded';

import type {Customer} from '@modules/administration/types';
import {formatMonths, PAYMENT_LABELS, PAYMENT_TONES} from '@modules/administration/utils/payments';
import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import StatusPill from '@modules/app/components/StatusPill';
import {formatEuros} from '@modules/settings/utils/billing';
import type {Payment} from '@/types/firestore';
import {formatDateMedium, formatDateTime} from '@/utils/date-utils';

interface PaymentHistoryProps {
    customer: Customer;
    onRemove: (payment: Payment) => void;
}

/** Every payment of a customer, the latest first. Shows nothing for a customer who never had to pay. */
function PaymentHistory({customer: {payments, paymentStatus}, onRemove}: PaymentHistoryProps) {
    const {palette} = useTheme();

    if (!payments || !paymentStatus) return null;

    return (
        <DetailSection divided title='Payments' Icon={PaymentsOutlined}>
            <DetailRow label='Status' Icon={CheckCircleOutlined}>
                <StatusPill label={PAYMENT_LABELS[paymentStatus]} color={palette[PAYMENT_TONES[paymentStatus]].main} />
            </DetailRow>
            {payments.toSorted((a, b) => b.paidAt.localeCompare(a.paidAt)).map((payment) => (
                <Fragment key={payment.id}>
                    <DetailRow label='Amount' Icon={EuroRounded}>
                        <Stack direction='row' spacing={0.5} sx={{alignItems: 'center', fontWeight: 700}}>
                            <IconButton
                                aria-label={`Remove the payment of ${formatDateTime(payment.paidAt)}`}
                                onClick={() => onRemove(payment)}
                                sx={{width: 44, height: 44, color: 'error.main'}}
                            >
                                <DeleteOutlined sx={{fontSize: 18}} />
                            </IconButton>
                            <span>{formatEuros(payment.amount)}</span>
                        </Stack>
                    </DetailRow>
                    <DetailRow label='Paid on' Icon={CalendarMonthOutlined}>{formatDateTime(payment.paidAt)}</DetailRow>
                    <DetailRow label='Paid for' Icon={SyncRounded}>{formatMonths(payment.months)}</DetailRow>
                    <DetailRow label='Paid until' Icon={EventAvailableOutlined}>{formatDateMedium(payment.paidUntil)}</DetailRow>
                    {payment.note && <DetailRow label='Note' Icon={EditNoteOutlined}>{payment.note}</DetailRow>}
                </Fragment>
            ))}
        </DetailSection>
    );
}

export default PaymentHistory;
