import type {SvgIconComponent} from '@mui/icons-material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import {getCustomersPath, TRIAL_ENDING_DAYS} from '@modules/administration/utils/customerFilters';
import type {AttentionCounts, AttentionKey} from '@modules/administration/utils/overviewMetrics';

/** What the Requests page can be opened on. */
export type RequestSection = 'registrations' | 'plans' | 'deletions';

const requestsPath = (section: RequestSection) => `/administration/requests?show=${section}`;

interface AttentionLook {
    key: AttentionKey;
    label: string;
    Icon: SvgIconComponent;
    color: 'error' | 'info' | 'primary' | 'secondary' | 'success' | 'warning';
    /** Shows exactly what was counted. */
    path: string;
}

const ATTENTION: readonly AttentionLook[] = [
    {key: 'registrations', label: 'New registrations', Icon: PersonAddAlt1Outlined, color: 'primary', path: requestsPath('registrations')},
    {key: 'plans', label: 'Plan requests', Icon: WorkspacePremiumOutlined, color: 'secondary', path: requestsPath('plans')},
    {key: 'deletions', label: 'Deletion requests', Icon: DeleteOutlined, color: 'error', path: requestsPath('deletions')},
    {key: 'welcome', label: 'Welcome emails pending', Icon: EmailOutlined, color: 'info', path: getCustomersPath({welcome: 'pending'})},
    {key: 'trials', label: 'Trials ending soon', Icon: HourglassBottomRounded, color: 'warning', path: getCustomersPath({trialEnding: TRIAL_ENDING_DAYS})},
    {key: 'support', label: 'New support messages', Icon: SupportAgentOutlined, color: 'success', path: '/administration/support?status=new'},
    {key: 'overdue', label: 'Overdue payments', Icon: EuroRounded, color: 'error', path: getCustomersPath({access: 'active', payment: 'overdue'})},
];

export interface AttentionItem extends AttentionLook {
    count: number;
}

/** What waits for the admin now. Whatever has nothing waiting, or is not known, has no line. */
export function getAttentionItems(counts: AttentionCounts): AttentionItem[] {
    return ATTENTION.flatMap((look) => {
        const count = counts[look.key];

        return count ? [{...look, count}] : [];
    });
}
