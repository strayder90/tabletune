/**
 * Height in px of the strip that holds the floating bottom nav bar. The bar is 56px; the rest is the space below it,
 * which keeps it clear of the rounded corners and the home indicator of a phone.
 */
export const MOBILE_NAV_HEIGHT = 76;

/**
 * Plain clearance for legacy Safari (<11.2, no env()/max() support): the strip and 16px breathing room.
 * Emit before MOBILE_NAV_LIFT in a fallback pair — last valid declaration wins.
 */
export const MOBILE_NAV_LIFT_FALLBACK: string = `${MOBILE_NAV_HEIGHT + 16}px`;

/**
 * Clearance that scrolling pages reserve for the bottom nav, e.g. `paddingBottom: MOBILE_NAV_LIFT`. It grows with
 * a safe-area inset larger than the breathing room.
 */
export const MOBILE_NAV_LIFT: string =
    `max(${MOBILE_NAV_LIFT_FALLBACK}, calc(${MOBILE_NAV_HEIGHT}px + env(safe-area-inset-bottom)))`;

/** Where a `Snackbar` at the bottom of the screen goes, so that the bottom nav does not cover it. */
export const SNACKBAR_ABOVE_NAV_SX = {bottom: {xs: MOBILE_NAV_LIFT, sm: 24}};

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
