type Browser = Pick<Navigator, 'userAgent' | 'maxTouchPoints'>;

/** Installation hints only. Browser names inside embedded views are not reliable. */
export function installationDevice({userAgent, maxTouchPoints}: Browser) {
    const ios = /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
    const android = userAgent.includes('Android');
    const embedded = /FBAN|FBAV|Instagram|Gmail|GSA\/|Outlook|; wv\)|\bwv\b/i.test(userAgent);

    return {ios, mobile: ios || android, embedded, browser: ios ? 'Safari' : android ? 'Chrome' : 'your browser'};
}

function describeSystem({userAgent, maxTouchPoints}: Browser): string {
    if (/iPhone|iPod/.test(userAgent)) return 'iPhone';

    // An iPad says it is a Mac, but no Mac has a touch screen.
    if (userAgent.includes('iPad') || (userAgent.includes('Macintosh') && maxTouchPoints > 1)) return 'iPad';

    if (userAgent.includes('Android')) return userAgent.includes('Mobile') ? 'Android phone' : 'Android tablet';

    if (userAgent.includes('Windows')) return 'Windows';

    if (userAgent.includes('Macintosh')) return 'Mac';

    if (userAgent.includes('CrOS')) return 'Chromebook';

    return userAgent.includes('Linux') ? 'Linux' : 'Unknown device';
}

/** Most browsers also claim to be Chrome or Safari, so those two come last. */
const BROWSERS: [RegExp, string][] = [
    [/Edg(e|A|iOS)?\//, 'Edge'],
    [/OPR\/|OPiOS\//, 'Opera'],
    [/SamsungBrowser\//, 'Samsung Internet'],
    [/Firefox\/|FxiOS\//, 'Firefox'],
    [/Chrome\/|CriOS\//, 'Chrome'],
    [/Safari\//, 'Safari'],
];

/** What somebody uses the app on, such as "Android phone · Chrome". */
export function describeDevice(browser: Browser = navigator): string {
    const name = BROWSERS.find(([pattern]) => pattern.test(browser.userAgent))?.[1];

    return [describeSystem(browser), name].filter(Boolean).join(' · ');
}
