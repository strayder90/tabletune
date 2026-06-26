// ── Tab types ──

export type EventTab = 'upcoming' | 'all' | 'past';

// ── Display accent colors ──

export type EventAccentColor = 'blue' | 'orange' | 'green' | 'purple';

// ── Display category ──

export type EventDisplayCategory = 'entertainment' | 'business' | 'food_drink' | 'special_event';

// ── Display status ──

export type EventDisplayStatus = 'confirmed' | 'planning' | 'cancelled' | 'completed';

// ── Display data model ──

export interface EventDateBlock {
    month: string;
    day: string;
    accent: EventAccentColor;
}

export interface EventDisplayData {
    id: string;
    name: string;
    category: EventDisplayCategory;
    dateIso: string;
    startTime: string;
    endTime: string;
    date: EventDateBlock;
    dateTime: string;
    venue: string;
    status: EventDisplayStatus;
    guestsConfirmed: number;
    guestsTotal: number;
    hasFloorMap: boolean;
}

// ── Filter state ──

export interface FilterState {
    statusFilters: EventDisplayStatus[];
    categoryFilters: EventDisplayCategory[];
}

// ── Component props ──

export interface SegmentedTabsProps {
    tabs: {value: string; label: string}[];
    value: string;
    onChange: (value: string) => void;
}

export interface FilterButtonProps {
    activeFilterCount: number;
    onClick: () => void;
}

export interface EventCardProps {
    event: EventDisplayData;
    onClick?: () => void;
}

export interface LoadMoreButtonProps {
    onClick: () => void;
}
