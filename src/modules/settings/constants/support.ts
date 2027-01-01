import BugReportOutlined from '@mui/icons-material/BugReportOutlined';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import type {SvgIconComponent} from '@mui/icons-material';

import type {Notice} from '@modules/app/types';
import type {SupportTopic} from '@/types/firestore';

export const SUPPORT_EMAIL = 'tabletuneio.customercare@outlook.com';
/** In two parts, so that a narrow screen can break the address before the @. */
export const [SUPPORT_MAILBOX, SUPPORT_DOMAIN] = SUPPORT_EMAIL.split('@');

export function supportMailto(subject: string): string {
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}

export const MESSAGE_SENT: Notice = {severity: 'success', text: 'Your message was sent. We will get back to you.'};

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
