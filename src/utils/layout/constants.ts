/**
 * Clearance consumers must reserve for the bottom nav bar. The bar is a flat
 * 64px (BottomNavigation height:64 border-box + 14px inner padding); the
 * reserve has an 80px floor (=16px breathing room above the bar) and grows to
 * cover the safe-area inset on iOS: max(80px, calc(64px + env(...))). Use for
 * height subtractions and bottom padding reserves, e.g.
 * `calc(100dvh - ${MOBILE_NAV_LIFT})` or `paddingBottom: MOBILE_NAV_LIFT`.
 */
export const MOBILE_NAV_LIFT: string = 'max(80px, calc(64px + env(safe-area-inset-bottom)))';

/**
 * Plain 80px clearance for legacy Safari (<11.2, no env()/max() support).
 * Emit before MOBILE_NAV_LIFT in a fallback pair — last valid declaration wins.
 */
export const MOBILE_NAV_LIFT_FALLBACK: string = '80px';

/** Height of the fixed bottom nav bar in px. Its inner padding covers the iOS home indicator. */
export const MOBILE_NAV_HEIGHT = 64;

/**
 * xs content height for full-bleed floor pages, which end exactly where the
 * bottom nav starts. The breathing room in MOBILE_NAV_LIFT would show here as an
 * empty strip. The vh value is a fallback for browsers without dvh support.
 */
export const NAV_CONTENT_HEIGHT_XS: string[] = [
    `calc(100vh - ${MOBILE_NAV_HEIGHT}px)`,
    `calc(100dvh - ${MOBILE_NAV_HEIGHT}px)`,
];

/**
 * sm+ content height: plain 100vh (bottom nav is hidden from sm up).
 */
export const NAV_CONTENT_HEIGHT_SM: string = '100vh';
