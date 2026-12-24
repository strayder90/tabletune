import type {StaffStatus} from '@modules/staff/types';
import {
    STATUS_ACTIVE,
    STATUS_PENDING,
    STATUS_DISABLED,
    STATUS_ACTIVE_BG,
    STATUS_PENDING_BG,
    STATUS_DISABLED_BG,
} from '@utils/mui/colorTokens';

export const STATUS_STYLE: Record<StaffStatus, {dot: string; bg: string; label: string; text: string}> = {
    active: {dot: STATUS_ACTIVE, bg: STATUS_ACTIVE_BG, label: 'Active', text: STATUS_ACTIVE},
    pending: {dot: STATUS_PENDING, bg: STATUS_PENDING_BG, label: 'Pending', text: STATUS_PENDING},
    disabled: {dot: STATUS_DISABLED, bg: STATUS_DISABLED_BG, label: 'Disabled', text: STATUS_DISABLED},
};
