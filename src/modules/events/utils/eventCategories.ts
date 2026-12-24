const EVENT_CATEGORIES = [
    'Anniversary',
    'Birthday Party',
    'Charity Gala',
    'Club Night',
    'Conference',
    'Corporate Event',
    'DJ Night',
    'Holiday Celebration',
    'Live Music',
    'Private Dinner',
    'Special Event',
    'Themed Night',
    'Wedding',
    'Wine Tasting',
];

export const NO_CATEGORY_LABEL = 'No category';

/** Categories to choose from. An older event keeps its own typed category as an extra choice. */
export function eventCategoryOptions(current?: string): string[] {
    return !current || EVENT_CATEGORIES.includes(current) ? EVENT_CATEGORIES : [current, ...EVENT_CATEGORIES];
}
