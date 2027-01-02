const visitKey = 'tabletune.install.guide';
const week = 7 * 24 * 60 * 60 * 1000;

export function rememberGuide() {
    try { sessionStorage.setItem(visitKey, 'seen'); } catch { /* Optional preference. */ }
}

/** Count impressions even when the operator navigates away without dismissing. */
export function claimReminder(uid: string, now: number = Date.now()) {
    const key = 'tabletune.install.reminder:' + uid;

    try {
        if (sessionStorage.getItem(visitKey)) return false;
        const {count, last} = JSON.parse(localStorage.getItem(key) ?? '{"count":0,"last":0}');

        if (!Number.isInteger(count) || count < 0 || count >= 3 || !Number.isFinite(last) || now - last < week) return false;
        localStorage.setItem(key, JSON.stringify({count: count + 1, last: now}));

        return true;
    } catch {
        // Without reliable history we cannot limit reminders. Manual installation stays available.
        return false;
    }
}
