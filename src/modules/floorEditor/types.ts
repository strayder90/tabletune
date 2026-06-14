import type Konva from 'konva';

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

// ── Pan Bounds Configuration ──
export interface PanBoundsConfig {
    roomWidth: number;
    roomHeight: number;
    padding: number;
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

// ── Status Bar ──
export interface CursorPosition {
    x: number;
    y: number;
}

export type SaveState = 'saved' | 'saving' | 'unsaved';

export interface PresetColor {
    hex: string;
    label: string;
}

export interface FloorEditorTopBarProps {
    floorMapId: string | undefined;
    floorName: string;
    isGridVisible: boolean;
    isPreviewMode: boolean;
    zoomLevel: number;
    zoomPercent: number;
    saveState: SaveState;
    // eslint-disable-next-line no-unused-vars
    onFloorNameChange: (name: string) => void;
    onGridToggle: () => void;
    onPreviewToggle: () => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onFitToScreen: () => void;
    onSave: () => void;
}

export interface StatusBarProps {
    cursorPosition: CursorPosition | null;
    zoomPercent: number;
}

export interface FloorSettingsProps {
    floorMapId: string;
    roomWidth: number;
    roomHeight: number;
    backgroundColor: string;
}

// ── Konva Event Types ──
export interface KonvaWheelEvent {
    evt: WheelEvent;
    target: Konva.Node;
    currentTarget: Konva.Node;
}

export interface KonvaDragEvent {
    target: Konva.Node;
    currentTarget: Konva.Node;
}

// ── Component Props ──
export interface FloorCanvasProps {
    eventId: string;
    floorMapId?: string | null;
    showGrid?: boolean;
    previewMode?: boolean;
    backgroundColor?: string;
    canvasViewportRef: React.RefObject<CanvasViewportRef>;
    gridStep: number;
    selectedTableId?: string;
    // eslint-disable-next-line no-unused-vars
    onTableClick?: (tableId: string) => void;
    // eslint-disable-next-line no-unused-vars
    onCanvasClick?: (e: {target: EventTarget; currentTarget: EventTarget}) => void;
    // eslint-disable-next-line no-unused-vars
    onMouseMove?: (pos: CursorPosition) => void;
    /** Called when the floor map data changes (triggers unsaved state) */
    onFloorMapChange?: () => void;
    panBoundsConfig: PanBoundsConfig;
    roomWidth: number;
    roomHeight: number;
    /** External stage ref (provided by parent for zoom control) */
    stageRef: React.RefObject<Konva.Stage | null>;
    /** External container ref (callback ref from parent's useContainerSize) */
    canvasContainerRef: React.RefCallback<HTMLDivElement>;
    /** Container dimensions (from parent's useContainerSize) */
    containerWidth: number;
    containerHeight: number;
    /** Zoom/pan state and handlers (from useCanvasZoom in parent) */
    scale: number;
    position: CanvasPosition;
    // eslint-disable-next-line no-unused-vars
    handleWheel: (e: KonvaWheelEvent) => void;
    // eslint-disable-next-line no-unused-vars
    handleDragEnd: (e: KonvaDragEvent) => void;
    // eslint-disable-next-line no-unused-vars
    handleDragStart: (e: KonvaDragEvent) => void;
    isDragging: boolean;
}

export interface GridLayerProps {
    showGrid: boolean;
    previewMode?: boolean;
    roomWidth: number;
    roomHeight: number;
    backgroundColor: string;
}

export interface TableLayerProps {
    floorMapId: string;
    gridStep: number;
    selectedTableId?: string;
    previewMode?: boolean;
    // eslint-disable-next-line no-unused-vars
    onTableClick?: (tableId: string) => void;
    // eslint-disable-next-line no-unused-vars
    onTableDragStart?: (tableId: string) => void;
    // eslint-disable-next-line no-unused-vars
    onTableDragEnd?: (tableId: string) => void;
    /** Called when the floor map data changes (triggers unsaved state) */
    onFloorMapChange?: () => void;
    panBoundsConfig: PanBoundsConfig;
}

export interface TableShapeProps {
    table: Pick<
        import('@/types/firestore').Table,
        'id' | 'label' | 'shape' | 'status' | 'positionX' | 'positionY' | 'width' | 'height' | 'rotation' | 'capacity'
    >;
    gridStep: number;
    isSelected?: boolean;
    previewMode?: boolean;
    /** Callback fired when the table shape is clicked */
    // eslint-disable-next-line no-unused-vars
    onTableClick?: (tableId: string) => void;
    // eslint-disable-next-line no-unused-vars
    onDragEnd?: (tableId: string, x: number, y: number) => void;
    // eslint-disable-next-line no-unused-vars
    onDragStart?: (tableId: string) => void;
    panBoundsConfig: PanBoundsConfig;
}

export interface PropertiesPanelProps {
    tableId?: string;
    floorMapId: string;
    gridStep: number;
    roomWidth: number;
    roomHeight: number;
    backgroundColor: string;
    onClose: () => void;
    /** Called when the floor map data changes (triggers unsaved state) */
    onFloorMapChange?: () => void;
}

// ── UseCanvasZoom return type ──
export interface UseCanvasZoomReturn {
    scale: number;
    position: CanvasPosition;
    // eslint-disable-next-line no-unused-vars
    handleWheel: (e: KonvaWheelEvent) => void;
    // eslint-disable-next-line no-unused-vars
    handleDragEnd: (e: KonvaDragEvent) => void;
    // eslint-disable-next-line no-unused-vars
    handleDragStart: (e: KonvaDragEvent) => void;
    isDragging: boolean;
    zoomIn: () => void;
    zoomOut: () => void;
    fitToScreen: () => void;
    // eslint-disable-next-line no-unused-vars
    setZoom: (newScale: number) => void;
    relativeZoom: number;
}
