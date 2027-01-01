import type React from 'react';
import type Konva from 'konva';

import type {Reservation, TableShape, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';

export interface CanvasPosition {
    x: number;
    y: number;
}

export interface CanvasState {
    scale: number;
    position: CanvasPosition;
}

/** Mutable transform state used for direct Konva manipulation during gestures. */
export interface TransformState {
    x: number;
    y: number;
    scale: number;
}

export interface ContainerSize {
    width: number;
    height: number;
}

export type ContainerSizeWithRef = ContainerSize & {ref: React.RefCallback<HTMLDivElement>};

// ── Pan Bounds Configuration ──
export interface PanBoundsConfig {
    fitInset?: number;
    roomWidth: number;
    roomHeight: number;
    padding: number;
}

// ── Status Color Mapping ──
export interface StatusColors {
    free: {fill: string; stroke: string; text: string};
    reserved: {fill: string; stroke: string; text: string};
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

    onPlaceTable: (params: PlaceTableParams) => void;
    onPlaceDecor?: (type: import('@/types/firestore').DecorType) => void;
    zones?: import('@/types/firestore').DecorElement[];
    zoneTables?: import('@/types/firestore').Table[];
    selectedZoneId?: string | null;
    onCreateZone?: () => void;
    onSelectZone?: (id: string) => void;
    onZoneVisibility?: (id: string, visible: boolean) => void;

    /**
     * Phase 2 RBAC — when false the "Tables & Seating" templates are hidden.
     *
     * Placing a table WRITES one, so it answers to the `tables` CREATE bit,
     * not to the floor's own permission. Without it the sidebar would be a
     * wall of controls that only fail on click.
     */
    canCreateTable?: boolean;
    activeStructureTool?: import('@/types/firestore').StructureType | 'draw';
    canUpdateFloor?: boolean;
    onPlaceStructure?: (type: import('@/types/firestore').StructureType) => void;
    onDrawStructure?: (type: import('@/types/firestore').StructureType) => void;
    toolMode?: import('@modules/floorEditor/utils/canvasTools').ToolMode;
    selectedToolCount?: number;
    onToolMode?: (mode: import('@modules/floorEditor/utils/canvasTools').ToolMode) => void;
    onLayoutAction?: (action: import('@modules/floorEditor/utils/canvasTools').LayoutAction) => void;
    onLockSelection?: () => void;
    canLockSelection?: boolean;
    onClearMeasure?: () => void;
    measureActive?: boolean;
    snap?: boolean;
    onSnapChange?: (snap: boolean) => void;
}

// ── Status Bar ──
export interface CursorPosition {
    x: number;
    y: number;
}

/** `png` is the floor on screen. `pdf` has a page for every floor. */
export type FloorImageFormat = 'png' | 'pdf';
export type FloorExportFormat = 'json' | FloorImageFormat;
export type SaveState = 'saved' | 'saving' | 'unsaved';

export interface PresetColor {
    hex: string;
    label: string;
}

export interface FloorEditorTopBarProps {
    levels?: import('@/components/FloorLevelSwitch').FloorLevelSwitchProps;
    onSave?: () => void;
    onDiscard?: () => void;
    dirty?: boolean;
    drawing?: boolean;
    onExit?: () => void;
    onImport?: (file: File) => void;
    onExport?: (format: FloorExportFormat) => void;
    /** A JSON file describes the saved floor, so it is unavailable while there are unsaved changes. */
    canExportFile?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    panMode?: boolean;
    onPanMode?: (enabled: boolean) => void;
    onLibraryToggle?: () => void;
    onInspectorToggle?: () => void;
    libraryOpen?: boolean;
    inspectorOpen?: boolean;
    floorMapId: string | undefined;
    floorName: string;
    isGridVisible: boolean;
    isPreviewMode: boolean;
    /** The number, or an element that keeps itself up to date. */
    zoomPercent: React.ReactNode;
    saveState: SaveState;

    /**
     * Phase 2 RBAC — the floor name is a `floors` UPDATE. When false the
     * field renders as static text instead of an input, so the title stays
     * readable without offering a save the viewer may not make.
     */
    canRenameFloor?: boolean;

    onFloorNameChange: (name: string) => void;
    onGridToggle: () => void;
    onPreviewToggle: () => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onFitToScreen: () => void;
}

export interface StatusBarProps {
    overlapCount?: number;
    tableCount?: number;
    floorName?: string;
    snap?: boolean;
    onSnapChange?: (snap: boolean) => void;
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
    viewRotation?: number;
    /** Objects that move with the given one: the selection it belongs to, or its group. Empty when it moves alone. */
    dragObjects?: (key: import('@modules/floorEditor/utils/canvasTools').CanvasKey) => import('@modules/floorEditor/utils/canvasTools').CanvasObject[];
    /** Members of saved groups. Dragging one moves its whole group. */
    groupedKeys?: ReadonlySet<string>;
    /** Everything a dragged object can line up with, including locked objects. */
    guideObjects?: import('@modules/floorEditor/utils/canvasTools').CanvasObject[];
    collisions?: import('@modules/floorEditor/utils/collisions').Solid[];
    lockedTableIds?: string[];
    /** Enables drag-selection on the empty canvas with the mouse. */
    onMarquee?: (rect: import('@modules/floorEditor/utils/zoneGeometry').ZoneRect) => void;
    multiSelectedKeys?: import('@modules/floorEditor/utils/canvasTools').CanvasKey[];
    onGroupMove?: (key: import('@modules/floorEditor/utils/canvasTools').CanvasKey, x: number, y: number) => void;
    measureMode?: boolean;
    measurePoints?: CursorPosition[];
    onMeasurePoint?: (point: CursorPosition) => void;
    zoneDrawing?: boolean;
    inspectZoneDraw?: (rect: import('@modules/floorEditor/utils/zoneGeometry').ZoneRect) => boolean;
    onZoneDraw?: (rect: import('@modules/floorEditor/utils/zoneGeometry').ZoneRect) => void;
    layoutTables?: import('@/types/firestore').Table[];
    decorElements?: import('@/types/firestore').DecorElement[];
    selectedDecorId?: string | null;
    onDecorSelect?: (id: string) => void;
    onDecorChange?: (id: string, changes: Partial<import('@/types/firestore').DecorElement>) => void;
    objectOrder?: string[];
    structureElements?: import('@/types/firestore').StructureElement[];
    selectedStructureId?: string | null;
    onStructureSelect?: (id: string) => void;
    onStructureChange?: (id: string, changes: Partial<import('@/types/firestore').StructureElement>) => void;
    drawStructureType?: import('@/types/firestore').StructureType | null;
    onDrawStructure?: (start: CursorPosition, end: CursorPosition) => void;
    snapStep?: number;
    editor?: boolean;
    panMode?: boolean;
    onEditTable?: (id: string, changes: UpdateTableInput) => void;
    eventId?: string;
    floorMapId?: string | null;
    /** Venue owning the floor map — MANDATORY: table queries must constrain
     *  venueId (security rules gate tables on venue → org lookup). */
    venueId: string;
    showGrid?: boolean;
    previewMode?: boolean;
    tableClickable?: boolean;
    /**
     * Whether table DRAG gestures may move a table. Defaults to `true`.
     *
     * Phase 2 RBAC: the floor editor degrades to a viewer for a role with no
     * `tables` write bit. `previewMode` is a deliberate user toggle (the
     * Escape-exitable presentation view); read-only is an AUTHORIZATION state,
     * and conflating the two would let a viewer drag a table into a write the
     * rules refuse. Kept separate so the interaction layer can distinguish
     * "you chose to preview" from "you may not edit".
     */
    interactive?: boolean;
    backgroundColor?: string;
    canvasViewportRef: React.RefObject<CanvasViewportRef>;
    gridStep: number;
    /** Map interaction selection; visually overridden by `highlightedTableId` when supplied. */
    selectedTableId?: string;
    /** Explicit visual target, independent of map interaction selection. */
    highlightedTableId?: string;
    highlightedTableIds?: string[];
    /** Whether selection supplies a visual target when no explicit target is set. Defaults to true. */
    highlightSelectedTable?: boolean;
    /** When set, only these table IDs are rendered (used for status filtering in manage page) */
    visibleTableIds?: string[];

    onTableClick?: (tableId: string) => void;

    onCanvasClick?: (e: {target: EventTarget; currentTarget: EventTarget}) => void;

    onMouseMove?: (pos: CursorPosition) => void;
    /** Called when the floor map data changes (triggers unsaved state) */
    onFloorMapChange?: () => void;
    /**
     * Reports a table-position write the rules refused (or the network lost).
     * The layer still restores server truth; this only explains WHY the table
     * snapped back instead of leaving a silent revert.
     */
    onTableWriteError?: (error: unknown) => void;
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

    handleWheel: (e: KonvaWheelEvent) => void;

    handleDragEnd: (e: KonvaDragEvent) => void;

    handleDragStart: (e: KonvaDragEvent) => void;
    isDragging: boolean;

    /** Shared mutable transform state for direct Konva manipulation during gestures. */
    transformRef: React.RefObject<TransformState>;

    /** Sync transformRef to React state (called on gesture boundaries). */
    commitTransform: () => void;

    /**
     * Per-table status override keyed by table ID.
     * When set, overrides table.status for coloring in event context.
     */
    tableStatusOverride?: Record<string, import('@/types/firestore').TableStatus>;
}

export interface GridLayerProps {
    showGrid: boolean;
    previewMode?: boolean;
    roomWidth: number;
    roomHeight: number;
    backgroundColor: string;
    /** Grid step used for the visual grid crosses; falls back to GRID_SPACING when absent */
    gridStep?: number;
}

export interface TableLayerProps {
    groupedKeys?: ReadonlySet<string>;
    lockedTableIds?: string[];
    multiSelectedKeys?: import('@modules/floorEditor/utils/canvasTools').CanvasKey[];
    onGroupMove?: (key: import('@modules/floorEditor/utils/canvasTools').CanvasKey, x: number, y: number) => void;
    layoutTables?: import('@/types/firestore').Table[];
    highlightedTableIds?: string[];
    renderScene?: (tables: Map<string, React.ReactElement>, tableData: import('@/types/firestore').Table[]) => React.ReactNode;
    editor?: boolean;
    panMode?: boolean;
    onEditTable?: (id: string, changes: UpdateTableInput) => void;
    floorMapId: string;
    /** Venue owning the floor map — MANDATORY: tables queries must constrain
     *  venueId (security rules gate tables on venue → org lookup). */
    venueId: string;
    gridStep: number;
    /** Map interaction selection; visually overridden by `highlightedTableId` when supplied. */
    selectedTableId?: string;
    /** Explicit visual target, independent of map interaction selection. */
    highlightedTableId?: string;
    /** Whether selection supplies a visual target when no explicit target is set. Defaults to true. */
    highlightSelectedTable?: boolean;
    /** When set, only these table IDs are rendered */
    visibleTableIds?: string[];
    previewMode?: boolean;
    tableClickable?: boolean;
    /** When `false`, a drag end never reaches `useUpdateTable`. See `FloorCanvasProps`. */
    interactive?: boolean;

    onTableClick?: (tableId: string) => void;

    onTableDragStart?: (tableId: string) => void;

    onTableDragEnd?: (tableId: string) => void;
    /** Called when the floor map data changes (triggers unsaved state) */
    onFloorMapChange?: () => void;
    /**
     * Reports a table-position write the rules refused (or the network lost).
     * The layer still restores server truth; this only explains WHY the table
     * snapped back instead of leaving a silent revert.
     */
    onTableWriteError?: (error: unknown) => void;
    panBoundsConfig: PanBoundsConfig;

    /** Per-table status override — when set, overrides table.status for coloring */
    tableStatusOverride?: Record<string, import('@/types/firestore').TableStatus>;
}

export interface TableShapeProps {
    multiSelection?: boolean;
    editor?: boolean;
    panMode?: boolean;
    onEditTable?: (id: string, changes: UpdateTableInput) => void;
    table: Pick<
        import('@/types/firestore').Table,
        'id' | 'diameter' | 'label' | 'shape' | 'positionX' | 'positionY' | 'width' | 'height' | 'rotation' | 'capacity'
    >;
    gridStep: number;
    isSelected?: boolean;
    previewMode?: boolean;
    tableClickable?: boolean;
    /**
     * When `false` the Group is not draggable and a drag start is ignored.
     * See `FloorCanvasProps.interactive` for why this is not folded into
     * `previewMode`.
     */
    interactive?: boolean;
    /** Callback fired when the table shape is clicked */

    onTableClick?: (tableId: string) => void;

    onDragEnd?: (tableId: string, x: number, y: number) => void;

    onDragStart?: (tableId: string) => void;
    panBoundsConfig: PanBoundsConfig;

    /** Derived status override — when set, used instead of table.status for coloring */
    statusOverride?: import('@/types/firestore').TableStatus;
}

export interface PropertiesPanelProps {
    contentOnly?: boolean;
    hideFloorSettings?: boolean;
    layerControls?: React.ReactNode;
    onUpdateTable?: (id: string, data: UpdateTableInput) => void;
    onUpdateFloor?: (data: UpdateFloorMapInput) => void;
    onDeleteTable?: (id: string) => void;
    onDuplicate?: () => void;
    history?: string[];
    canDuplicate?: boolean;
    locked?: boolean;
    /** Omitted when this user cannot lock tables. */
    onToggleLock?: () => void;
    busy?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    tableId?: string;
    floorMapId: string;
    gridStep: number;
    roomWidth: number;
    roomHeight: number;
    backgroundColor: string;
    onClose: () => void;
    /** Called when the floor map data changes (triggers unsaved state) */
    onFloorMapChange?: () => void;
    /**
     * Phase 2 RBAC. Each answers a different write:
     * - `canUpdateFloor` → the Floor Settings fields (canvas size, background),
     * - `canUpdateTable` → the Element Properties save-on-blur fields,
     * - `canDeleteTable` → the Delete Table button.
     *
     * The panel itself is structural (it is the read-only view of the
     * selection), so it always renders; only the mutating controls go away.
     * Omitted props mean "no permission".
     */
    canUpdateFloor?: boolean;
    canUpdateTable?: boolean;
    canDeleteTable?: boolean;
}

// ── UseCanvasZoom return type ──
export interface UseCanvasZoomReturn {
    scale: number;
    position: CanvasPosition;

    handleWheel: (e: KonvaWheelEvent) => void;

    handleDragEnd: (e: KonvaDragEvent) => void;

    handleDragStart: (e: KonvaDragEvent) => void;
    isDragging: boolean;
    zoomIn: () => void;
    zoomOut: () => void;
    fitToScreen: () => void;

    setZoom: (newScale: number) => void;
    relativeZoom: number;
    /** Direct position update by delta (used by touch pan + right-click drag).
     *  Delta is in screen pixels; position is clamped to panBoundsConfig. */
    updatePanBy: (deltaX: number, deltaY: number) => void;

    /** Shared mutable transform state for direct Konva manipulation during gestures. */
    transformRef: React.RefObject<TransformState>;

    /** Sync transformRef to React state (called on gesture boundaries). */
    commitTransform: () => void;
}

// ── ReservationFormDialog ──
export interface ReservationFormDialogProps {
    open: boolean;
    onClose: () => void;
    tableLabel?: string;
    tableId?: string;
    eventId: string;
    venueId: string;
    organizationId: string;
    existingReservation?: Reservation;
    /**
     * Renders the dialog as a READ-ONLY view: every input is disabled, the
     * Delete action and the submit button are hidden, and `onSubmit` is a no-op.
     *
     * Needed because the dialog is opened from table clicks (a single READ
     * affordance), not from a permission-gated route — a viewer holding only
     * `reservations` READ could otherwise open a form whose every field they
     * may not change and whose Save the rules would refuse. Default `false`
     * keeps every existing caller unchanged.
     */
    readOnly?: boolean;
    /** Enables the required Event select on wait-list create. Default `false`. */
    enableEventSelection?: boolean;
    initialDate?: string;
    initialTime?: string;
    /** Whose DELETE bit offers Delete: the page the dialog is opened from. Default `reservations`. */
    permissionResource?: 'reservations' | 'schedule';
    onSaved?: () => void;
    onDeleted?: () => void;
}
