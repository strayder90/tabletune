/** Resolves when the browser has nothing better to do, or after a second. Safari can't tell, so there it is a short pause. */
export function whenIdle(): Promise<void> {
    return new Promise((resolve) => {
        if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), {timeout: 1000});
        else setTimeout(resolve, 200);
    });
}
