import {useCallback, useMemo, useState} from 'react';
import {useMediaQuery} from '@mui/material';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';

export const FLOOR_INSET = 8;

function readAngle(key: string) {
    try {
        const value = localStorage.getItem(key);

        return value !== null && ['0', '90', '180', '270'].includes(value) ? Number(value) : undefined;
    } catch {return undefined;}
}

export function useFloorRotation(floorId: string | undefined, level: number, width: number, height: number, viewWidth: number, viewHeight: number) {
    // Large tablets can be wider than the desktop breakpoint when held sideways.
    const mobile = useMediaQuery('(max-width: 1199.95px), (pointer: coarse) and (max-width: 1366px)');
    const uid = useAppSelector(selectUser)?.uid;
    const key = mobile && uid && floorId ? 'tabletune.floor.rotation:' + JSON.stringify([uid, floorId, level]) : '';
    const [choices, setChoices] = useState<Record<string, number>>({});
    const saved = useMemo(() => key ? choices[key] ?? readAngle(key) : undefined, [key, choices]);
    const availableWidth = viewWidth - FLOOR_INSET * 2;
    const availableHeight = viewHeight - FLOOR_INSET * 2;
    const fit = Math.min(MAX_ZOOM, availableWidth / width, availableHeight / height);
    const turned = Math.min(MAX_ZOOM, availableWidth / height, availableHeight / width);
    const automatic = fit > 0 && turned >= fit * 1.15 ? 90 : 0;
    const rotation = mobile ? saved ?? automatic : 0;
    const rotate = useCallback(() => {
        if (!key) return;
        const next = (rotation + 90) % 360;

        setChoices((current) => ({...current, [key]: next}));

        try {localStorage.setItem(key, String(next));} catch { /* Keep the choice in this view when storage is blocked. */ }
    }, [key, rotation]);

    return {mobile, rotation, rotate: key && viewWidth && viewHeight ? rotate : undefined};
}
