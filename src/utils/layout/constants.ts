/**
 * Bottom nav bar Paper padding — lifts the bar content above the iOS home
 * indicator / Android gesture navigation area. Computed bar total height is
 * 56px + max(env(safe-area-inset-bottom), 8px).
 */
export const PAPER_LIFT: string = 'max(env(safe-area-inset-bottom), 8px)';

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

/**
 * xs content height reserving the fixed bottom nav: 'calc(100vh - 80px)'
 * fallback for browsers without dvh support, then the dvh variant with the
 * full safe-area-aware clearance — last valid declaration wins.
 */
export const NAV_CONTENT_HEIGHT_XS: string[] = [
    `calc(100vh - ${MOBILE_NAV_LIFT_FALLBACK})`,
    `calc(100dvh - ${MOBILE_NAV_LIFT})`,
];

/**
 * sm+ content height: plain 100vh (bottom nav is hidden from sm up).
 */
export const NAV_CONTENT_HEIGHT_SM: string = '100vh';
