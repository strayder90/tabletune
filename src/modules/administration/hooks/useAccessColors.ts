import {useTheme} from '@mui/material';

import type {OrganizationAccess} from '@/utils/organizationAccess';

export function useAccessColors(): Record<OrganizationAccess, string> {
    const {palette} = useTheme();

    return {trial: palette.primary.main, active: palette.success.main, ended: palette.error.main, paused: palette.warning.main};
}
