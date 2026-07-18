import type {StaffStatus} from '../types';

export const STATUS_STYLE: Record<StaffStatus, {dot: string; bg: string; label: string; text: string}> = {
    active: {dot: '#4CAF50', bg: 'rgba(76, 175, 80, 0.12)', label: 'Active', text: '#4CAF50'},
    pending: {dot: '#FFA726', bg: 'rgba(255, 167, 38, 0.12)', label: 'Pending', text: '#FFA726'},
    disabled: {dot: '#9E9E9E', bg: 'rgba(158, 158, 158, 0.10)', label: 'Disabled', text: '#9E9E9E'},
};

export const ROLE_AVATAR_COLORS: Record<string, string> = {
    venue_owner: '#7C5CFC',
    manager: '#5B8CFF',
    hostess: '#FF6B9D',
    staff: '#4CAF50',
};
