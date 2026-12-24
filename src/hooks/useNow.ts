import {useEffect, useState} from 'react';

/**
 * The current time, for views that switch by the clock. It ticks on whole multiples of `intervalMs`,
 * so something that starts at 20:15 shows at 20:15:00, and catches up at once when a sleeping phone wakes.
 */
export function useNow(intervalMs: number = 30_000): number {
    const [now, setNow] = useState(Date.now);

    useEffect(() => {
        let timer: number;

        function tick() {
            window.clearTimeout(timer);
            setNow(Date.now());
            timer = window.setTimeout(tick, intervalMs - Date.now() % intervalMs);
        }

        function catchUp() {
            if (!document.hidden) tick();
        }

        timer = window.setTimeout(tick, intervalMs - Date.now() % intervalMs);
        document.addEventListener('visibilitychange', catchUp);

        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', catchUp);
        };
    }, [intervalMs]);

    return now;
}
