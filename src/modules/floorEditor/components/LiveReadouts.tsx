import {useLiveValue, type LiveValue} from '@modules/floorEditor/hooks/useLiveValue';
import type {CursorPosition, StatusBarProps} from '@modules/floorEditor/types';

import StatusBar from './StatusBar';

export function ZoomPercent({value}: {value: LiveValue<number>}) {
    return useLiveValue(value);
}

/** The status bar follows the mouse and the zoom without the rest of the editor rendering along. */
export function LiveStatusBar({cursor, zoomPercent, ...props}: Omit<StatusBarProps, 'cursorPosition' | 'zoomPercent'> & {
    cursor: LiveValue<CursorPosition | null>;
    zoomPercent: LiveValue<number>;
}) {
    return <StatusBar {...props} cursorPosition={useLiveValue(cursor)} zoomPercent={useLiveValue(zoomPercent)}/>;
}
