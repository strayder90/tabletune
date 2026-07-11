export function getEventRelativeLabel(startDate: string): string {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const diffDays = Math.round(
        (start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) return 'Today';

    if (diffDays === 1) return 'Tomorrow';

    if (diffDays > 1 && diffDays <= 7) return 'This Week';

    return start.toLocaleDateString('en-GB', {day: '2-digit', month: 'short'});
}
