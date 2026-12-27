import type {CustomerChange} from '@/hooks/administration.hooks';
import type {AppUser, Organization} from '@/types/firestore';
import type {OrganizationAccess} from '@/utils/organizationAccess';

export type AdministrationTab = 'requests' | 'customers';

/** What the admin can do with a customer. */
export type CustomerAction = CustomerChange['kind'];

export interface Notice {
    severity: 'success' | 'warning';
    text: string;
}

export interface Customer {
    organization: Organization;
    owner: AppUser | undefined;
    ownerName: string;
    access: OrganizationAccess;
    /** How long the access lasts, such as "24 days left". */
    accessLabel: string;
    /** The plan, or the one that was asked for, such as "Pro requested". */
    planLabel: string;
}

/** Opens the window in which an action is confirmed. */
export type AskForAction = (customer: Customer, action: CustomerAction) => void;
