import type {CustomerAction} from '@modules/administration/types';
import {getPlan} from '@modules/administration/utils/customers';
import type {CustomerChange} from '@/hooks/administration.hooks';
import {countDays} from '@/utils/organizationAccess';

export const ACTION_LABELS: Record<CustomerAction, string> = {
    activate: 'Activate plan',
    extend: 'Extend trial',
    pause: 'Pause',
    resume: 'Turn on',
    declinePlan: 'Decline plan',
    sendPasswordEmail: 'Send password email again',
};

/** What the admin reads once a change is saved. */
export function describeChange(name: string, change: CustomerChange): string {
    switch (change.kind) {
        case 'activate': return `${name} now has the ${getPlan(change.plan).name} plan. The whole team has full access.`;
        case 'extend': return `${name} got ${countDays(change.days)} more.`;
        case 'pause': return `${name} is paused for the whole team.`;
        case 'resume': return `${name} is turned on again.`;
        case 'declinePlan': return `The plan request of ${name} is declined.`;
        case 'sendPasswordEmail': return `The email to ${change.email} is on its way.`;
    }
}
