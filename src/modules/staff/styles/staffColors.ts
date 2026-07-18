import type {StaffStatus} from '@modules/staff/types';
import {
    STATUS_ACTIVE,
    STATUS_PENDING,
    STATUS_DISABLED,
    STATUS_ACTIVE_BG,
    STATUS_PENDING_BG,
    STATUS_DISABLED_BG,
    ROLE_VENUE_OWNER,
    ROLE_MANAGER,
    ROLE_HOSTESS,
    ROLE_STAFF,
} from '@utils/mui/colorTokens';

export const STATUS_STYLE: Record<StaffStatus, {dot: string; bg: string; label: string; text: string}> = {
    active: {dot: STATUS_ACTIVE, bg: STATUS_ACTIVE_BG, label: 'Active', text: STATUS_ACTIVE},
    pending: {dot: STATUS_PENDING, bg: STATUS_PENDING_BG, label: 'Pending', text: STATUS_PENDING},
    disabled: {dot: STATUS_DISABLED, bg: STATUS_DISABLED_BG, label: 'Disabled', text: STATUS_DISABLED},
};

export const ROLE_AVATAR_COLORS: Record<string, string> = {
    venue_owner: ROLE_VENUE_OWNER,
    manager: ROLE_MANAGER,
    hostess: ROLE_HOSTESS,
    staff: ROLE_STAFF,
};

export {ROLE_FALLBACK} from '@utils/mui/colorTokens';
