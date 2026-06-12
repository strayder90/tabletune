export interface CanvasPosition {
    x: number;
    y: number;
}

export interface CanvasState {
    scale: number;
    position: CanvasPosition;
}

export interface ContainerSize {
    width: number;
    height: number;
}

// ── Status Color Mapping ──
export interface StatusColors {
    free: {fill: string; stroke: string; text: string};
    reserved: {fill: string; stroke: string; text: string};
    confirmed: {fill: string; stroke: string; text: string};
    occupied: {fill: string; stroke: string; text: string};
}

// ── Component Props ──
export interface FloorCanvasProps {
    eventId: string;
    floorMapId?: string | null;
    showGrid?: boolean;
}

export interface TableLayerProps {
    floorMapId: string;
}

export interface TableShapeProps {
    table: Pick<
        import('@/types/firestore').Table,
        'id' | 'label' | 'shape' | 'status' | 'positionX' | 'positionY' | 'width' | 'height' | 'rotation' | 'capacity'
    >;
    /** Callback fired when the table shape is clicked (wired in Step 18 for View Mode reservation popup) */
    // eslint-disable-next-line no-unused-vars
    onClick?: (tableId: string) => void;
}
