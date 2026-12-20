import type {ReservationTag} from '@/types/firestore';

export const RESERVATION_TAG_OPTIONS = [
    {value: 'VIP', label: 'VIP'},
    {value: 'Birthday', label: 'Birthday'},
    {value: 'Bachelor Party', label: 'Bachelor Party'},
    {value: 'Celebration', label: 'Celebration'},
    {value: 'Special Request', label: 'Special Request'},
    {value: 'Walk-in', label: 'Walk-in'},
    {value: 'High Spender', label: 'High Spender'},
    {value: 'Regular', label: 'Regular'},
    {value: 'Influencer', label: 'Influencer'},
    {value: 'Blacklisted', label: 'Blacklisted'},
] as const satisfies readonly {value: ReservationTag; label: string}[];
