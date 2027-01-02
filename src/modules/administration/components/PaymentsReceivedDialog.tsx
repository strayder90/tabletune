import {useMemo, useState} from 'react';
import {Box, Button, Stack, Typography} from '@mui/material';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';

import CustomerAvatar from '@modules/administration/components/CustomerAvatar';
import {OverviewFailure} from '@modules/administration/components/OverviewCard';
import type {PaymentSource} from '@modules/administration/hooks/usePaymentSources';
import {listReceivedPayments, sumPayments} from '@modules/administration/utils/overviewMetrics';
import type {OverviewPeriod} from '@modules/administration/utils/overviewPeriod';
import {formatMonths} from '@modules/administration/utils/payments';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import ListPagination from '@modules/app/components/ListPagination';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {formatEuros} from '@modules/settings/utils/billing';
import type {CustomerPayments} from '@/types/firestore';
import {formatDateMedium} from '@/utils/date-utils';
import {formButtonSx} from '@utils/mui/formButtonSx';

const PAGE_SIZE = 10;

interface PaymentsReceivedDialogProps {
    open: boolean;
    period: OverviewPeriod;
    /** One by one they are read only for this window. */
    source: PaymentSource<CustomerPayments[]>;
    /** Whoever is not among them was deleted. What they paid still counts. */
    customerIds: ReadonlySet<string>;
    onClose: () => void;
}

/** Every payment behind the number on the card, the latest first. */
function PaymentsReceivedDialog({open, period, source: {state, data, error, load}, customerIds, onClose}: PaymentsReceivedDialogProps) {
    const payments = useMemo(() => listReceivedPayments(data ?? [], period.start, period.end), [data, period]);
    const [page, setPage] = useState(1);
    const shownPage = Math.min(page, Math.max(1, Math.ceil(payments.length / PAGE_SIZE)));

    return (
        <DetailsDialog
            open={open}
            title='Payments received'
            detail={data ? `${period.label} · ${formatEuros(sumPayments(payments))}` : period.label}
            avatar={<GradientAvatar><PaymentsOutlined /></GradientAvatar>}
            onClose={onClose}
            maxWidth={520}
            actions={<Button variant='outlined' onClick={onClose} sx={{...formButtonSx, ml: 'auto', color: 'text.primary', borderColor: 'borderLight'}}>Close</Button>}
        >
            {state === 'failed' ? <OverviewFailure error={error} operation='load-payments' onRetry={load} /> : !data ? <LoadingSpinner inline /> : payments.length === 0 ? (
                <Box sx={{py: 4}}>
                    <EmptyListMessage
                        icon={<PaymentsOutlined sx={{fontSize: 44, color: 'textMuted'}} />}
                        title='No payments'
                        description='Nothing was paid in this period. Choose another one on the Overview.'
                    />
                </Box>
            ) : (
                <Stack component='ul' sx={{listStyle: 'none', m: 0, p: 0, '& > li + li': {borderTop: 1, borderColor: 'glassBorder'}}}>
                    {payments.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE).map(({id, organizationId, organizationName, paidAt, months, amount}) => (
                        <Stack component='li' key={`${organizationId} ${id}`} direction='row' spacing={1.5} sx={{alignItems: 'center', py: 1}}>
                            <CustomerAvatar id={organizationId} name={organizationName || '–'} />
                            <Box sx={{flex: 1, minWidth: 0}}>
                                <Typography sx={{fontWeight: 600, overflowWrap: 'anywhere'}}>{organizationName || 'Unnamed customer'}</Typography>
                                <Typography variant='body2' sx={{color: 'textMuted'}}>
                                    {[formatDateMedium(paidAt), `for ${formatMonths(months)}`, ...(customerIds.has(organizationId) ? [] : ['deleted customer'])].join(' · ')}
                                </Typography>
                            </Box>
                            <Typography sx={{fontWeight: 700, fontVariantNumeric: 'tabular-nums'}}>{formatEuros(amount)}</Typography>
                        </Stack>
                    ))}
                </Stack>
            )}
            <ListPagination total={payments.length} noun='payment' paging={{page: shownPage, pageSize: PAGE_SIZE, label: 'Pages of payments', onChange: setPage}} />
        </DetailsDialog>
    );
}

export default PaymentsReceivedDialog;
