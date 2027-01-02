import type {CustomerChange} from '@/hooks/administration.hooks';
import type {AppUser, Organization, Payment} from '@/types/firestore';
import type {OrganizationAccess} from '@/utils/organizationAccess';
import type {ShownError} from '@utils/errors/types';

export type AdministrationTab = 'overview' | 'requests' | 'customers' | 'support';

/** What the admin can do with a customer. */
export type CustomerAction = CustomerChange['kind'] | 'welcome';

export interface WelcomeRecipient {
    organizationId: string;
    firstName: string;
    organization: string;
    email: string;
    /** Only right after the approval: whether the password email went out. */
    emailSent?: boolean;
}

export type PaymentStatus = 'paid' | 'pending' | 'overdue';

export interface Customer {
    organization: Organization;
    owner: AppUser | undefined;
    ownerName: string;
    access: OrganizationAccess;
    /** How long the access lasts, such as "24 days left". */
    accessLabel: string;
    /** The plan, or the one that was asked for, such as "Pro requested". */
    planLabel: string;
    /** Each of them, `undefined` while they are not read. The list needs only `paidUntil`. */
    payments: readonly Payment[] | undefined;
    /** The end of the time they paid for, `null` without a payment and `undefined` while that is not known. */
    paidUntil: string | null | undefined;
    paymentStatus: PaymentStatus | null;
}

/** Opens the window in which an action is confirmed. */
export type AskForAction = (customer: Customer, action: CustomerAction, payment?: Payment) => void;

/** What the window of every action gets. */
export interface CustomerActionProps {
    open: boolean;
    customer: Customer;
    busy: boolean;
    error: ShownError | null;
    onClose: () => void;
    onConfirm: (change: CustomerChange) => void;
}
