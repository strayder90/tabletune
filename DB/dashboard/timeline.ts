import type {CapacityPoint, StaffFocusItem} from '@modules/dashboard/types';

export const capacityDummyData: CapacityPoint[] = [
    {id: 'cap-2200', time: '22:00', occupancyPercentage: 35, tone: 'low'},
    {id: 'cap-2300', time: '23:00', occupancyPercentage: 72, tone: 'medium'},
    {id: 'cap-0000', time: '00:00', occupancyPercentage: 95, tone: 'high'},
    {id: 'cap-0100', time: '01:00', occupancyPercentage: 100, label: 'Peak', tone: 'peak'},
];

export const staffFocusDummyData: StaffFocusItem[] = [
    {id: 'focus-pending-reservations', label: '4 pending reservations', severity: 'high'},
    {id: 'focus-vip-unassigned', label: '2 VIP tables unassigned', severity: 'high'},
    {id: 'focus-terrace-capacity', label: 'Terrace nearing capacity', severity: 'medium'},
    {id: 'focus-staff-shortage', label: 'Bartender shift gap at 23:00', severity: 'low'},
];
