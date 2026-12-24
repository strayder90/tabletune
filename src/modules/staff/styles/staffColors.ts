import type {StaffStatus} from '@modules/staff/types';
import {
    STATUS_ACTIVE,
    STATUS_PENDING,
    STATUS_DISABLED,
} from '@utils/mui/colorTokens';

export const STATUS_STYLE: Record<StaffStatus, {dot: string; label: string}> = {
    active: {dot: STATUS_ACTIVE, label: 'Active'},
    pending: {dot: STATUS_PENDING, label: 'Pending'},
    disabled: {dot: STATUS_DISABLED, label: 'Disabled'},
};
