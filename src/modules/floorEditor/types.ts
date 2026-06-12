import type {TableShape} from '@/types/firestore';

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

// ── Canvas Viewport Ref ──
export interface CanvasViewportRef {
    scale: number;
    position: {x: number; y: number};
    containerSize: {width: number; height: number};
}

// ── Library Sidebar ──
export interface PlaceTableParams {
    shape: TableShape;
    capacity: number;
    width: number;
    height: number;
}

export interface LibraryTableTemplate {
    shape: TableShape;
    label: string;
    defaultCapacity: number;
    defaultWidth: number;
    defaultHeight: number;
}

export interface LibrarySidebarProps {
    floorMapId: string | undefined;
    // eslint-disable-next-line no-unused-vars
    onPlaceTable: (params: PlaceTableParams) => void;
}

// ── Component Props ──
export interface FloorCanvasProps {
    eventId: string;
    floorMapId?: string | null;
    showGrid?: boolean;
    canvasViewportRef: React.RefObject<CanvasViewportRef>;
    gridStep: number;
    selectedTableId?: string;
    // eslint-disable-next-line no-unused-vars
    onTableClick?: (tableId: string) => void;
    // eslint-disable-next-line no-unused-vars
    onCanvasClick?: (e: {target: EventTarget; currentTarget: EventTarget}) => void;
}

export interface TableLayerProps {
    floorMapId: string;
    gridStep: number;
    selectedTableId?: string;
    // eslint-disable-next-line no-unused-vars
    onTableClick?: (tableId: string) => void;
}

export interface TableShapeProps {
    table: Pick<
        import('@/types/firestore').Table,
        'id' | 'label' | 'shape' | 'status' | 'positionX' | 'positionY' | 'width' | 'height' | 'rotation' | 'capacity'
    >;
    gridStep: number;
    isSelected?: boolean;
    /** Callback fired when the table shape is clicked */
    // eslint-disable-next-line no-unused-vars
    onTableClick?: (tableId: string) => void;
    // eslint-disable-next-line no-unused-vars
    onDragEnd?: (tableId: string, x: number, y: number) => void;
}

export interface PropertiesPanelProps {
    tableId: string;
    gridStep: number;
    onClose: () => void;
}
