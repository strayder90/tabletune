import type {CustomerAction} from '@modules/administration/types';

export const ACTION_LABELS: Record<CustomerAction, string> = {
    activate: 'Activate plan',
    extend: 'Extend trial',
    pause: 'Pause',
    resume: 'Turn on',
    declinePlan: 'Decline plan',
    sendPasswordEmail: 'Send password email again',
};
