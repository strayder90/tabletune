import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {Box, Button, Menu, MenuItem, useTheme} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';

import {periodSchema} from '@modules/administration/forms/periodSchema';
import type {PeriodFormValues} from '@modules/administration/forms/periodSchema';
import {PERIOD_OPTIONS, toPeriodSearch} from '@modules/administration/utils/overviewPeriod';
import type {OverviewPeriod} from '@modules/administration/utils/overviewPeriod';
import ActionDialog from '@modules/app/components/ActionDialog';
import FormField from '@modules/app/components/FormField';
import {formButtonSx} from '@utils/mui/formButtonSx';
import {zodResolver} from '@utils/zodResolver';

interface OverviewPeriodSelectProps {
    period: OverviewPeriod;
    /** Takes the part of the address that names the period. */
    onChange: (search: string) => void;
}

function CustomPeriodDialog({open, period: {firstDay, lastDay}, onClose, onChange}: OverviewPeriodSelectProps & {open: boolean; onClose: () => void}) {
    const {palette} = useTheme();
    const {register, handleSubmit, formState: {errors}} = useForm<PeriodFormValues>({resolver: zodResolver(periodSchema), defaultValues: {from: firstDay, to: lastDay}});
    const error = errors.to?.message;
    const field = {required: true, type: 'date', Icon: CalendarMonthOutlined, error: Boolean(error), slotProps: {htmlInput: {style: {colorScheme: palette.mode}}}} as const;

    return (
        <ActionDialog
            open={open}
            title='Custom range'
            confirmLabel='Show'
            busy={false}
            error={null}
            onClose={onClose}
            onConfirm={handleSubmit(({from, to}) => {
                onClose();
                onChange(toPeriodSearch({key: 'custom', firstDay: from, lastDay: to}));
            })}
        >
            <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))'}, gap: 1.5}}>
                <FormField {...field} {...register('from')} label='First day' />
                <FormField {...field} {...register('to')} label='Last day' helperText={error} />
            </Box>
        </ActionDialog>
    );
}

/** The days that the payments, the chart and everything else "in the last …" are about. What is open now does not depend on it. */
function OverviewPeriodSelect({period, onChange}: OverviewPeriodSelectProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [isCustom, setCustom] = useState(false);
    // Starts with the days that are shown, each time it opens.
    const [opening, setOpening] = useState(0);

    return (
        <>
            <Button
                variant='outlined'
                aria-label={`Period: ${period.label}`}
                aria-haspopup='menu'
                aria-expanded={Boolean(anchor)}
                startIcon={<CalendarMonthOutlined />}
                endIcon={<KeyboardArrowDownRounded />}
                onClick={(event) => setAnchor(event.currentTarget)}
                sx={{...formButtonSx, flexShrink: 0, px: 1.5, color: 'text.primary', borderColor: 'borderPrimary', bgcolor: 'backgroundSurface', whiteSpace: 'nowrap', fontSize: {xs: '0.8125rem', sm: '0.9rem'}}}
            >
                {period.label}
            </Button>
            <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
                slotProps={{paper: {sx: {borderRadius: '12px', mt: 0.5}}}}
            >
                {PERIOD_OPTIONS.map((option) => (
                    <MenuItem key={option.key} selected={option.key === period.key} sx={{minHeight: 44}} onClick={() => {
                        setAnchor(null);
                        onChange(toPeriodSearch(option));
                    }}>
                        {option.label}
                    </MenuItem>
                ))}
                <MenuItem selected={period.key === 'custom'} sx={{minHeight: 44}} onClick={() => {
                    setAnchor(null);
                    setOpening(opening + 1);
                    setCustom(true);
                }}>
                    Custom range…
                </MenuItem>
            </Menu>
            {opening > 0 && <CustomPeriodDialog key={opening} open={isCustom} period={period} onClose={() => setCustom(false)} onChange={onChange} />}
        </>
    );
}

export default OverviewPeriodSelect;
