import type {AppUser, Organization, RegistrationRequest} from '@/types/firestore';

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
