const LOCKED = 'maximum-scale=1.0, user-scalable=no';

let locks = 0;
let unlocked = '';

/**
 * Shows the page at its normal size and keeps it there until the returned function is called.
 *
 * A floor map takes every touch to move and zoom the floor. On an enlarged page it could fill the whole screen, and nothing
 * would be left to touch to make the page smaller again.
 */
export function lockPageZoom(): () => void {
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');

    if (!viewport) return () => undefined;

    if (locks === 0) {
        unlocked = viewport.content;
        viewport.content = `${unlocked}, ${LOCKED}`;
    }

    locks += 1;

    return () => {
        locks -= 1;

        if (locks === 0) viewport.content = unlocked;
    };
}

/**
 * Whether Safari is the browser engine: always so on an iPhone or iPad. It enlarges the page by itself when somebody taps a
 * field with small text, unless zoom is locked. The lock doesn't stop two fingers there, because Safari ignores that part.
 */
export function zoomsIntoFields({userAgent, maxTouchPoints}: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean {
    // An iPad introduces itself as a Mac, but no Mac has a touch screen.
    return /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}
