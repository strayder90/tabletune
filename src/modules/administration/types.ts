import type {CustomerChange} from '@/hooks/administration.hooks';
import type {AppUser, Organization, Payment} from '@/types/firestore';
import type {OrganizationAccess} from '@/utils/organizationAccess';

export type AdministrationTab = 'requests' | 'customers' | 'support';

/** What the admin can do with a customer. */
export type CustomerAction = CustomerChange['kind'] | 'welcome';

export interface WelcomeRecipient {
    organizationId: string;
    firstName: string;
    organization: string;
    email: string;
    /** Only right after the approval: whether the password email went out. */
    emailSent?: boolean;
    /** The welcome message is already marked as sent. */
    isWelcomed?: boolean;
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
    /** `undefined` while the payments are not known. */
    payments: readonly Payment[] | undefined;
    paymentStatus: PaymentStatus | null;
}

/** Opens the window in which an action is confirmed. */
export type AskForAction = (customer: Customer, action: CustomerAction, payment?: Payment) => void;

/** What the window of every action gets. */
export interface CustomerActionProps {
    open: boolean;
    customer: Customer;
    busy: boolean;
    error: string | null;
    onClose: () => void;
    onConfirm: (change: CustomerChange) => void;
}
