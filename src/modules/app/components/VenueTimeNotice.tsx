import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useNow} from '@/hooks/useNow';
import {PermissionAction} from '@/utils/permission';
import {getVenueTimeGap} from '@/utils/venue-time';

/**
 * Says so when the venue's clock differs from the one on this device. Events and working hours follow the venue,
 * so with a wrong timezone an event seems to start hours too early or too late.
 */
function VenueTimeNotice({withLink = false}: {withLink?: boolean}) {
    const {id, timeZone} = useActiveVenue();
    const gap = getVenueTimeGap(timeZone, useNow());

    if (!id || !gap) return null;

    return (
        <AppBanner
            severity='warning'
            // On a phone the button goes under the text, which would otherwise be squeezed into a narrow column.
            sx={{
                flexWrap: {xs: 'wrap', sm: 'nowrap'},
                '& .MuiAlert-message': {flex: {xs: '1 1 0', sm: '0 1 auto'}, minWidth: {xs: 'calc(100% - 40px)', sm: 0}, overflowWrap: 'anywhere'},
            }}
            action={withLink ? <BannerLinkButton to={`/venues/${id}/edit`} resource='venues' action={PermissionAction.UPDATE}>Timezone</BannerLinkButton> : undefined}
        >
            It is {gap.venueTime} at the venue ({gap.timeZone.replaceAll('_', ' ')}) and {gap.deviceTime} here. Events and working hours follow the venue time.
        </AppBanner>
    );
}

export default VenueTimeNotice;
