/**
 * Bottom nav bar Paper padding — lifts the bar content above the iOS home
 * indicator / Android gesture navigation area. Computed bar total height is
 * 56px + max(env(safe-area-inset-bottom), 8px).
 */
export const PAPER_LIFT: string = 'max(env(safe-area-inset-bottom), 8px)';

/**
 * Clearance consumers must reserve for the bottom nav bar (56px bar + safe-area
 * inset, min 64px). Use for height subtractions and bottom padding reserves,
 * e.g. `calc(100dvh - ${MOBILE_NAV_LIFT})` or `paddingBottom: MOBILE_NAV_LIFT`.
 */
export const MOBILE_NAV_LIFT: string = 'max(64px, calc(56px + env(safe-area-inset-bottom)))';

/**
 * Plain 64px clearance for legacy Safari (<11.2, no env()/max() support).
 * Emit before MOBILE_NAV_LIFT in a fallback pair — last valid declaration wins.
 */
export const MOBILE_NAV_LIFT_FALLBACK: string = '64px';

/**
 * xs content height reserving the fixed bottom nav: 'calc(100vh - 64px)'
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
