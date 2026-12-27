import dayjs from 'dayjs';

import {formatDateMedium} from '@/utils/date-utils';

/** "Today, 09:14", "Yesterday, 17:40" or the date. */
export function formatSent(sentAt: string | null, now: Date = new Date()): string {
    const sent = dayjs(sentAt);

    if (sentAt && sent.isSame(now, 'day')) return `Today, ${sent.format('HH:mm')}`;

    if (sentAt && sent.isSame(dayjs(now).subtract(1, 'day'), 'day')) return `Yesterday, ${sent.format('HH:mm')}`;

    return formatDateMedium(sentAt);
}
