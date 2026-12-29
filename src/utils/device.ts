type Browser = Pick<Navigator, 'userAgent' | 'maxTouchPoints'>;

/** Installation hints only. Browser names inside embedded views are not reliable. */
export function installationDevice({userAgent, maxTouchPoints}: Browser) {
    const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
    const android = /Android/.test(userAgent);
    const embedded = /FBAN|FBAV|Instagram|Gmail|GSA\/|Outlook|; wv\)|\bwv\b/i.test(userAgent);

    return {ios, mobile: ios || android, embedded, browser: ios ? 'Safari' : android ? 'Chrome' : 'your browser'};
}

function describeSystem({userAgent, maxTouchPoints}: Browser): string {
    if (/iPhone|iPod/.test(userAgent)) return 'iPhone';

    // An iPad says it is a Mac, but no Mac has a touch screen.
    if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iPad';

    if (/Android/.test(userAgent)) return /Mobile/.test(userAgent) ? 'Android phone' : 'Android tablet';

    if (/Windows/.test(userAgent)) return 'Windows';

    if (/Macintosh/.test(userAgent)) return 'Mac';

    if (/CrOS/.test(userAgent)) return 'Chromebook';

    return /Linux/.test(userAgent) ? 'Linux' : 'Unknown device';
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
