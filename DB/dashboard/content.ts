export interface DashboardContent {
    clubName: string;
    fallbackOperatorName: string;
    overviewTitle: string;
    overviewDescription: string;
    upcomingEventsTitle: string;
    upcomingEventsDescription: string;
    tabUpcoming: string;
    tabAllEvents: string;
    searchPlaceholder: string;
    liveOpsFeedTitle: string;
    liveOpsFeedDescription: string;
    capacityTitle: string;
    staffFocusTitle: string;
    statusBanner: {
        statusActive: string;
        statusPreparing: string;
        statusClosed: string;
    };
}

export const dashboardContent: DashboardContent = {
    clubName: 'Club Exclusive',
    fallbackOperatorName: 'Operator',
    overviewTitle: 'Overview',
    overviewDescription: 'Tonight\'s operations snapshot — reservations, guest load, and VIP inventory.',
    upcomingEventsTitle: 'Upcoming Events',
    upcomingEventsDescription: 'Select an event to jump directly into floor/table management.',
    tabUpcoming: 'Upcoming',
    tabAllEvents: 'View all Events',
    searchPlaceholder: 'Search events...',
    liveOpsFeedTitle: 'Live Operations Feed',
    liveOpsFeedDescription: 'Real-time club capacity and staff focus points for tonight.',
    capacityTitle: 'Club Capacity Timeline',
    staffFocusTitle: 'Staff Focus Panel',
    statusBanner: {
        statusActive: 'Active',
        statusPreparing: 'Preparing',
        statusClosed: 'Closed',
    },
};
