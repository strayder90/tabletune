import type {SvgIconComponent} from '@mui/icons-material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import PowerSettingsNew from '@mui/icons-material/PowerSettingsNew';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import type {CustomerAction} from '@modules/administration/types';
import {getPlan} from '@modules/administration/utils/customers';
import {formatPayment} from '@modules/administration/utils/payments';
import type {CustomerChange} from '@/hooks/administration.hooks';
import {countDays} from '@/utils/organizationAccess';

export const ACTION_LABELS: Record<CustomerAction, string> = {
    welcome: 'Send welcome message',
    activate: 'Activate plan',
    extend: 'Extend trial',
    pause: 'Pause',
    resume: 'Turn on',
    declinePlan: 'Decline plan',
    sendPasswordEmail: 'Send password email again',
    recordPayment: 'Mark as paid',
    removePayment: 'Remove payment',
    delete: 'Delete',
};

export const ACTION_ICONS: Record<CustomerAction, {Icon: SvgIconComponent; color: string}> = {
    welcome: {Icon: EmailOutlined, color: 'primary.main'},
    activate: {Icon: WorkspacePremiumOutlined, color: 'beige.main'},
    extend: {Icon: EventRepeatOutlined, color: 'primary.main'},
    pause: {Icon: PauseCircleOutlined, color: 'warning.main'},
    resume: {Icon: PowerSettingsNew, color: 'success.main'},
    declinePlan: {Icon: EventBusyOutlined, color: 'error.main'},
    sendPasswordEmail: {Icon: EmailOutlined, color: 'primary.main'},
    recordPayment: {Icon: PaymentsOutlined, color: 'success.main'},
    removePayment: {Icon: DeleteOutlined, color: 'error.main'},
    delete: {Icon: DeleteOutlined, color: 'error.main'},
};

/** What the admin reads once a change is saved. */
export function describeChange(name: string, change: CustomerChange): string {
    switch (change.kind) {
        case 'activate': return `${name} now has the ${getPlan(change.plan).name} plan. The whole team has full access.`;
        case 'extend': return `${name} got ${countDays(change.days)} more.`;
        case 'pause': return `${name} is paused for the whole team.`;
        case 'resume': return `${name} is turned on again.`;
        case 'declinePlan': return `The plan request of ${name} is declined.`;
        case 'recordPayment': return `The payment of ${name} is saved: ${formatPayment(change.payment)}.`;
        case 'removePayment': return `The payment of ${name} is removed.`;
        case 'delete': return `${name} is deleted. To use the email of the owner again, first delete its login in Firebase under Authentication.`;
        case 'sendPasswordEmail': return `The email to ${change.email} is on its way.`;
    }
}
