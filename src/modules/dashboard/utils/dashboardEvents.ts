export function getTodaysDayName(now: Date): string {
    return new Intl.DateTimeFormat('en-US', {weekday: 'long'}).format(now);
}

export function formatOperationsDate(now: Date): string {
    return new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
    }).format(now);
}

export function getGreeting(now: Date): string {
    const hour = now.getHours();

    if (hour < 12) {
        return 'Good morning';
    }

    if (hour < 18) {
        return 'Good afternoon';
    }

    return 'Good evening';
}
