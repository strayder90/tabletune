import {createContext} from 'react';

// Only the operational camera rotates. Keep the editor and all saved geometry in floor coordinates.
export const ViewRotation = createContext<number | undefined>(undefined);

export function floorTransform(angle: number, width: number, height: number) {
    return {
        rotation: angle,
        offsetX: angle === 180 || angle === 270 ? width : 0,
        offsetY: angle === 90 || angle === 180 ? height : 0,
    };
}
