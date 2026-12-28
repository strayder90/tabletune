import BugReportOutlined from '@mui/icons-material/BugReportOutlined';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import type {SvgIconComponent} from '@mui/icons-material';

import type {SupportTopic} from '@/types/firestore';

export const SUPPORT_EMAIL = 'tabletuneio.customercare@outlook.com';

export function supportMailto(subject: string): string {
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}

/** The limit of `supportMessages` in `firestore.rules`. */
export const MAX_SUPPORT_TEXT_LENGTH = 2000;

interface SupportTopicLook {
    label: string;
    /** Asks for the message. */
    question: string;
    /** Shows how much detail helps. */
    example: string;
    Icon: SvgIconComponent;
    color: 'error' | 'primary' | 'warning';
}

export const SUPPORT_TOPICS: Record<SupportTopic, SupportTopicLook> = {
    problem: {
        label: 'Problem',
        question: 'What happened?',
        example: 'For example: I moved a guest to table 12 on my phone, but the table still shows as free. It happens every time since yesterday.',
        Icon: BugReportOutlined,
        color: 'error',
    },
    question: {
        label: 'Question',
        question: 'What would you like to know?',
        example: 'For example: How can I use the same floor plan in my second venue?',
        Icon: HelpOutlineRounded,
        color: 'primary',
    },
    idea: {
        label: 'Idea',
        question: 'What is your idea?',
        example: 'For example: Play a sound when a new reservation comes in. We often miss it on a busy evening.',
        Icon: LightbulbOutlined,
        color: 'warning',
    },
};
