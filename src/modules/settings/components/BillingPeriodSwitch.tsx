import {Typography} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import SavingsOutlined from '@mui/icons-material/SavingsOutlined';

import PillTabs from '@modules/app/components/PillTabs';
import {ANNUAL_DISCOUNT, PERIOD_LABELS} from '@modules/settings/constants/billingPlans';
import type {BillingPeriod} from '@/types/firestore';

interface BillingPeriodSwitchProps {
    value: BillingPeriod;
    onChange: (period: BillingPeriod) => void;
}

const detail = (text: string) => <Typography component='span' variant='caption' color='text.secondary' sx={{display: 'block'}}>{text}</Typography>;

/** Changes the prices of all plan cards at once. */
function BillingPeriodSwitch({value, onChange}: BillingPeriodSwitchProps) {
    return (
        <PillTabs<BillingPeriod>
            label='Billing period'
            value={value}
            onChange={onChange}
            tabs={[
                {value: 'monthly', label: PERIOD_LABELS.monthly, Icon: CalendarMonthOutlined, detail: detail('Pay each month')},
                {value: 'annual', label: PERIOD_LABELS.annual, Icon: SavingsOutlined, iconColor: 'success.main', detail: detail(`Save ${ANNUAL_DISCOUNT}`)},
            ]}
        />
    );
}

export default BillingPeriodSwitch;
