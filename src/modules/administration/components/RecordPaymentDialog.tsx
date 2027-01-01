import {useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {Box, MenuItem, useTheme} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import SyncRounded from '@mui/icons-material/SyncRounded';
import dayjs from 'dayjs';

import ActionNote from '@modules/administration/components/ActionNote';
import {parseAmount, recordPaymentSchema} from '@modules/administration/forms/recordPaymentSchema';
import type {RecordPaymentFormValues} from '@modules/administration/forms/recordPaymentSchema';
import type {CustomerActionProps} from '@modules/administration/types';
import {getPlan} from '@modules/administration/utils/customers';
import {getCurrentPeriod, getNextPaidUntil} from '@modules/administration/utils/payments';
import ActionDialog from '@modules/app/components/ActionDialog';
import FormField from '@modules/app/components/FormField';
import {getPrice} from '@modules/settings/utils/billing';
import {formatDateMedium} from '@/utils/date-utils';
import {zodResolver} from '@utils/zodResolver';

const PERIODS = [{months: '1', label: '1 month'}, {months: '12', label: '12 months'}] as const;

function RecordPaymentDialog({customer: {organization, payments: stored = []}, onConfirm, ...dialog}: CustomerActionProps) {
    const {plan} = organization;
    // One for the whole form, so that a second try after a lost answer does not count the money twice. By then the list can hold the first try.
    const [id] = useState(() => crypto.randomUUID());
    const payments = stored.filter((payment) => payment.id !== id);
    const priceFor = (months: string) => plan ? String(getPrice(getPlan(plan), months === '12' ? 'annual' : 'monthly')) : '';
    const usualMonths = getCurrentPeriod({organization, payments}) === 'annual' ? '12' : '1';
    const {palette} = useTheme();
    const {register, handleSubmit, control, setValue, formState: {errors}} = useForm<RecordPaymentFormValues>({
        resolver: zodResolver(recordPaymentSchema),
        defaultValues: {amount: priceFor(usualMonths), months: usualMonths, paidAt: dayjs().format('YYYY-MM-DDTHH:mm'), note: ''},
    });
    const values = useWatch({control}) as RecordPaymentFormValues;
    const isDateValid = recordPaymentSchema.shape.paidAt.safeParse(values.paidAt).success;

    const changePeriod = (months: RecordPaymentFormValues['months']) => {
        // An amount that was typed by hand stays.
        if (values.amount === priceFor(values.months)) setValue('amount', priceFor(months), {shouldValidate: Boolean(errors.amount)});

        setValue('months', months);
    };

    const submit = ({amount, months, paidAt, note}: RecordPaymentFormValues) => onConfirm({
        kind: 'recordPayment',
        payment: {
            id, plan, amount: parseAmount(amount), months: Number(months), paidAt: dayjs(paidAt).toISOString(),
            paidUntil: getNextPaidUntil(payments, dayjs(paidAt).toISOString(), Number(months)), note: note || null,
        },
    });

    return (
        <ActionDialog
            {...dialog}
            title={`Payment from ${organization.name}`}
            titleIcon={<PaymentsOutlined sx={{color: 'primary.light', fontSize: 30}} />}
            confirmLabel='Mark as paid'
            confirmVariant='outlined'
            confirmIcon={<ChevronRight />}
            onConfirm={handleSubmit(submit)}
        >
            <Box sx={{display: 'grid', gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 7fr)', gap: 1.5}}>
                <FormField
                    label='Amount'
                    Icon={EuroRounded}
                    required
                    disabled={dialog.busy}
                    {...register('amount')}
                    error={Boolean(errors.amount)}
                    helperText={errors.amount?.message}
                    slotProps={{htmlInput: {inputMode: 'decimal'}}}
                />
                <FormField
                    select
                    label='Paid for'
                    Icon={SyncRounded}
                    disabled={dialog.busy}
                    value={values.months}
                    onChange={(event) => changePeriod(event.target.value as RecordPaymentFormValues['months'])}
                >
                    {PERIODS.map(({months, label}) => <MenuItem key={months} value={months}>{label}</MenuItem>)}
                </FormField>
            </Box>
            <FormField
                label='Paid on'
                Icon={CalendarMonthOutlined}
                required
                type='datetime-local'
                disabled={dialog.busy}
                {...register('paidAt')}
                error={Boolean(errors.paidAt)}
                helperText={errors.paidAt?.message}
                slotProps={{htmlInput: {style: {colorScheme: palette.mode}}}}
            />
            <FormField
                label='Note'
                Icon={EditNoteOutlined}
                placeholder='For example: Bank transfer, invoice 12'
                disabled={dialog.busy}
                {...register('note')}
                error={Boolean(errors.note)}
                helperText={errors.note?.message ?? 'Optional. Only you can see it.'}
            />
            {isDateValid && (
                <ActionNote>
                    {`Paid until ${formatDateMedium(getNextPaidUntil(payments, dayjs(values.paidAt).toISOString(), Number(values.months)))}`}
                </ActionNote>
            )}
        </ActionDialog>
    );
}

export default RecordPaymentDialog;
