import {useOrganization} from '@/hooks/organizations.hooks';
import {useNow} from '@/hooks/useNow';
import {useUser} from '@/hooks/users.hooks';
import {useVenue} from '@/hooks/venues.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {getOrganizationLock} from '@/utils/organizationAccess';
import {resolveVenueTimeZone} from '@/utils/venue-time';

/** Not while it reads again after an error: that would take the page away each time, with whatever was typed. */
const isUnknown = ({isLoading, isFetched}: {isLoading: boolean; isFetched: boolean}) => isLoading && !isFetched;

/**
 * Whether the organization of this person is locked: its trial is over, or TableTune paused it. `null` is open.
 *
 * Also open when the organization has no record or cannot be read. The security rules are what refuses a write, and one failed
 * read must not close a restaurant in the middle of service.
 */
export function useOrganizationLock(): 'loading' | 'paused' | 'ended' | null {
    const user = useAppSelector(selectUser);
    const profileRead = useUser(user?.uid);
    const organizationRead = useOrganization(profileRead.data?.organizationId);
    const organization = organizationRead.data;
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const venueRead = useVenue(organization?.status === 'trial' ? selectedVenueId : undefined);
    const now = useNow();

    if (isUnknown(profileRead) || isUnknown(organizationRead)) return 'loading';

    if (!organization) return null;

    const lock = getOrganizationLock(organization, resolveVenueTimeZone(venueRead.data?.timeZone).timeZone, new Date(now));

    // Only the clock of the venue tells whether a trial is over.
    return lock === 'ended' && isUnknown(venueRead) ? 'loading' : lock;
}
