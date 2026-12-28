import type {AppUser, Organization, Payment, RegistrationRequest, SupportMessage} from '@/types/firestore';

export const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

export function makeOrganization(id: string, changes: Partial<Organization> = {}): Organization {
    return {
        id, name: id, slug: id.toLowerCase(), status: 'trial', ownerId: id, trialDays: 30, trialStartedAt: daysAgo(6), pausedAt: null, plan: null,
        requestedPlan: null, planRequestedAt: null, requestedAt: daysAgo(9), createdBy: 'admin', createdAt: daysAgo(8), updatedAt: daysAgo(8), ...changes,
    };
}

export function makeOwner(id: string, firstName: string): AppUser {
    return {
        id, organizationId: id, firstName, lastName: 'Owner', email: `${firstName.toLowerCase()}@example.com`, phoneNumber: null, role: 'venue_owner',
        venueIds: [], isActive: true, createdBy: null, updatedBy: null, createdAt: daysAgo(8), updatedAt: daysAgo(8),
    };
}

export function makeRequest(id: string, organization: string, changes: Partial<RegistrationRequest> = {}): RegistrationRequest {
    return {
        id, organization, firstName: 'Elena', lastName: 'Rossi', email: 'elena@example.com', status: 'pending', environment: 'production',
        createdAt: daysAgo(1), ...changes,
    };
}

export function makePayment(id: string, changes: Partial<Payment> = {}): Payment {
    return {id, plan: 'basic', amount: 49, months: 1, paidAt: daysAgo(3), paidUntil: daysAgo(-27), note: null, ...changes};
}

export function makeSupportMessage(id: string, changes: Partial<SupportMessage> = {}): SupportMessage {
    return {
        id, topic: 'problem', text: id, contact: 'mia.private@example.com', senderId: 'mia', senderName: 'Mia Member', account: 'mia@retro.org.invalid',
        role: 'hostess', organizationId: null, venueName: 'Retro Bar', page: '/dashboard', device: 'iPhone · Safari', appVersion: null, status: 'new',
        createdAt: daysAgo(1), ...changes,
    };
}
