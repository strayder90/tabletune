import {useEffect, useMemo, useRef, useState, type DragEvent} from 'react';
import {Alert, Box, useMediaQuery} from '@mui/material';
import type Konva from 'konva';

import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import type {FloorMap, Table} from '@/types/firestore';
import {useFloorEditorHistory} from '@modules/floorEditor/hooks/useFloorEditorHistory';
import {useSelection} from '@modules/floorEditor/hooks/useSelection';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {snapToGrid, getViewportCenter, DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {getTableDimensions, getPositionedTables, LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import {boundTable, findPlacement, nextTableLabel} from '@modules/floorEditor/utils/editorGeometry';
import type {CanvasViewportRef, CursorPosition, PlaceTableParams} from '@modules/floorEditor/types';

import StatusBar from './StatusBar';
import FloorEditorTopBar from './FloorEditorTopBar';
import PropertiesPanel from './PropertiesPanel';
import LibrarySidebar, {FLOOR_DRAG_TYPE} from './LibrarySidebar';
import FloorCanvas from './FloorCanvas';

interface FloorEditorShellProps {
    floorMapId: string;
    activeMap: FloorMap | null;
    eventId?: string;
    onExit?: () => void;
    onImported?: (id: string) => void;
}

function FloorEditorShell({floorMapId, activeMap, eventId = '', onExit, onImported}: FloorEditorShellProps) {
    const {can} = usePermissionGate();
    const canCreateTable = can('tables', PermissionAction.CREATE);
    const canUpdateTable = can('tables', PermissionAction.UPDATE);
    const canDeleteTable = can('tables', PermissionAction.DELETE);
    const canUpdateFloor = can('floors', PermissionAction.UPDATE);
    const canCreateFloor = can('floors', PermissionAction.CREATE);
    const readOnly = !canCreateTable && !canUpdateTable && !canDeleteTable;
    const venueId = activeMap?.venueId ?? '';
    const {data: tables, isError, isLoading} = useTablesByFloorMap(venueId, floorMapId);
    const edits = useFloorEditorHistory({floorMapId, venueId, organizationId: activeMap?.organizationId ?? '',
        floor: activeMap, tables, canCreateTable, canUpdateTable, canDeleteTable, canUpdateFloor, canCreateFloor, onImported});
    const {undo: undoEdit, redo: redoEdit} = edits;
    const {selectedTableId, selectTable, deselect, handleCanvasClick} = useSelection();
    const selected = tables?.find((table) => table.id === selectedTableId);
    const [preview, setPreview] = useState(false);
    const [pan, setPan] = useState(false);
    const [grid, setGrid] = useState(true);
    const [snap, setSnap] = useState(true);
    const showCursor = useMediaQuery('(min-width: 1536px)');
    const [cursor, setCursor] = useState<CursorPosition | null>(null);
    const [error, setError] = useState<string | null>(null);
    const compact = useMediaQuery('(max-width: 979px)');
    const [library, setLibrary] = useState(!compact);
    const [inspector, setInspector] = useState(!compact);
    const showLibrary = library && !preview && !readOnly;
    const showInspector = inspector && !preview;
    const step = activeMap?.gridStep ?? DEFAULT_GRID_STEP;
    const snapStep = snap ? step : 1;
    const roomWidth = activeMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = activeMap?.canvasHeight ?? ROOM_HEIGHT;
    const backgroundColor = activeMap?.backgroundColor ?? '#161D29';
    const bounds = useMemo(() => ({roomWidth, roomHeight, padding: ROOM_BOUNDARY_PADDING}), [roomWidth, roomHeight]);
    const viewport = useRef<CanvasViewportRef>({scale: 1, position: {x: 0, y: 0}, containerSize: {width: 0, height: 0}});
    const stage = useRef<Konva.Stage | null>(null);
    const size = useContainerSize();
    const zoom = useCanvasZoom(stage, bounds, size, roomWidth, roomHeight, preview);
    const percent = 100 + zoom.relativeZoom;
    const usedLabels = useRef(new Set<string>());

    useEffect(() => {
        if (compact) {
            setInspector(false);
            setLibrary(false);
        }
    }, [compact]);

    useEffect(() => {
        if (!isLoading && tables && selectedTableId && !selected && !edits.busy) deselect();
    }, [isLoading, tables, selectedTableId, selected, edits.busy, deselect]);

    useEffect(() => {
        function keydown(event: KeyboardEvent) {
            if (event.defaultPrevented || (event.target instanceof HTMLElement &&
                event.target.closest('input,textarea,[contenteditable=true],[role=dialog],[role=menu]'))) return;

            if (event.key === 'Escape') {
                if (preview) setPreview(false);
                else deselect();
            }

            if (preview || !(event.ctrlKey || event.metaKey)) return;
            const key = event.key.toLowerCase();

            if (key !== 'z' && key !== 'y') return;
            event.preventDefault();

            if (key === 'y' || event.shiftKey) redoEdit();
            else undoEdit();
        }

        window.addEventListener('keydown', keydown);

        return () => window.removeEventListener('keydown', keydown);
    }, [preview, deselect, undoEdit, redoEdit]);

    function select(id: string) {
        selectTable(id);
        setInspector(true);

        if (compact) setLibrary(false);
    }

    function place(params: PlaceTableParams, center?: CursorPosition, source?: Table) {
        if (!floorMapId || !canCreateTable || preview || !tables || !venueId || isError) return;
        const {shape, capacity, width, height} = params;
        const dims = getTableDimensions(shape, capacity, width, height, source?.diameter);
        const point = center ?? getViewportCenter({containerWidth: size.width, containerHeight: size.height,
            position: zoom.position, scale: zoom.scale});
        const round = shape === 'round';
        const rotation = source?.rotation ?? 0;
        const desired = {
            x: snapToGrid(point.x - (round ? 0 : dims.width / 2), snapStep),
            y: snapToGrid(point.y - (round ? 0 : dims.height / 2), snapStep),
            ...dims, rotation, round, roomWidth, roomHeight,
        };
        const position = center && !source ? boundTable(desired) : findPlacement(desired, tables, snapStep);

        if (!position) {
            setError('No space nearby. Drag a table from the library to choose its position.');

            return;
        }
        setError(null);
        const label = nextTableLabel(tables, usedLabels.current);

        usedLabels.current.add(label);
        setPan(false);
        edits.create({floorMapId, venueId, label, shape, capacity, width, height, rotation,
            ...(source?.diameter ? {diameter: source.diameter} : {}), positionX: position.x, positionY: position.y}, select);
    }

    function duplicate() {
        if (!selected) return;
        const {shape, capacity, width, height, positionX, positionY, diameter} = selected;
        const dims = getTableDimensions(shape, capacity, width, height, diameter);

        place({shape, capacity, width: dims.width, height: dims.height}, {
            x: (positionX ?? 0) + (shape === 'round' ? 0 : dims.width / 2),
            y: (positionY ?? 0) + (shape === 'round' ? 0 : dims.height / 2),
        }, selected);
    }

    function drop(event: DragEvent<HTMLDivElement>) {
        event.preventDefault();
        const shape = event.dataTransfer.getData(FLOOR_DRAG_TYPE);
        const template = LIBRARY_TABLE_TEMPLATES.find((t) => t.shape === shape);

        if (!template) return;
        const rect = event.currentTarget.getBoundingClientRect();

        place({shape: template.shape, capacity: template.defaultCapacity, width: template.defaultWidth, height: template.defaultHeight},
            {x: (event.clientX - rect.left - zoom.position.x) / zoom.scale, y: (event.clientY - rect.top - zoom.position.y) / zoom.scale});
    }

    const undo = edits.canUndo ? edits.undo : undefined;
    const redo = edits.canRedo ? edits.redo : undefined;

    return <Box sx={{display: 'grid', height: '100dvh', overflow: 'hidden', bgcolor: 'background.default',
        gridTemplateAreas: '"header header header" "notice notice notice" "library tools inspector" "library canvas inspector" "library footer inspector"',
        gridTemplateRows: 'auto auto auto minmax(0,1fr) auto',
        gridTemplateColumns: `${showLibrary ? 'clamp(195px,18vw,315px)' : '0px'} minmax(0,1fr) ${showInspector ? 'clamp(250px,21vw,350px)' : '0px'}`,
    }}>
        <FloorEditorTopBar floorMapId={floorMapId} floorName={activeMap?.name ?? ''} isGridVisible={grid}
            isPreviewMode={preview} zoomLevel={zoom.scale} zoomPercent={percent} saveState={edits.saveState}
            canRenameFloor={canUpdateFloor} onFloorNameChange={(name) => {if (canUpdateFloor) edits.updateFloor({name});}}
            onGridToggle={() => setGrid(!grid)} onPreviewToggle={() => setPreview(!preview)}
            onZoomIn={zoom.zoomIn} onZoomOut={zoom.zoomOut} onFitToScreen={zoom.fitToScreen}
            onExit={onExit ?? (() => window.location.assign('/floor-maps'))}
            onExport={tables && !isError && !isLoading ? edits.exportFile : undefined}
            onImport={canCreateFloor && canCreateTable && onImported ? edits.importFile : undefined}
            panMode={pan} onPanMode={setPan} onUndo={undo} onRedo={redo}
            onLibraryToggle={!showLibrary && !readOnly ? () => {
                setLibrary(true);

                if (compact) setInspector(false);
            } : undefined}
            onInspectorToggle={() => {
                setInspector(!inspector);

                if (compact) setLibrary(false);
            }} />
        <Box sx={{gridArea: 'notice'}}>
            {readOnly && <Alert severity='info' data-testid='floor-editor-read-only'>You are viewing this floor plan in read-only mode. Ask an administrator if you need to add, move or remove tables.</Alert>}
            {isError && <Alert severity='error'>Unable to load tables. Reopen this floor before editing.</Alert>}
            {error && <Alert severity='error' onClose={() => setError(null)}>{error}</Alert>}
            {edits.error && <Alert severity='error' onClose={edits.clearError}>{edits.error}</Alert>}
        </Box>
        {showLibrary && <Box sx={{gridArea: 'library', minHeight: 0}}>
            <LibrarySidebar floorMapId={floorMapId} onPlaceTable={place} canCreateTable={canCreateTable}
                onCollapse={() => setLibrary(false)} />
        </Box>}
        <Box sx={{gridArea: 'canvas', minWidth: 0, minHeight: 0, overflow: 'hidden', position: 'relative'}}
            onDragOver={(event) => {if (event.dataTransfer.types.includes(FLOOR_DRAG_TYPE)) event.preventDefault();}} onDrop={drop}>
            <FloorCanvas editor eventId={eventId} floorMapId={floorMapId} venueId={venueId}
                canvasViewportRef={viewport} gridStep={step} snapStep={snapStep} stageRef={stage}
                canvasContainerRef={size.ref} containerWidth={size.width} containerHeight={size.height}
                scale={zoom.scale} position={zoom.position} handleWheel={zoom.handleWheel}
                handleDragEnd={zoom.handleDragEnd} handleDragStart={zoom.handleDragStart} isDragging={zoom.isDragging}
                selectedTableId={selectedTableId ?? undefined} onTableClick={pan ? undefined : select}
                onCanvasClick={handleCanvasClick} panBoundsConfig={bounds} showGrid={grid} previewMode={preview}
                backgroundColor={backgroundColor} onMouseMove={showCursor ? setCursor : undefined} onTableWriteError={(cause) => setError(getErrorMessage(cause))}
                interactive={canUpdateTable && !pan && !isError} panMode={pan} onEditTable={edits.update}
                roomWidth={roomWidth} roomHeight={roomHeight} transformRef={zoom.transformRef} commitTransform={zoom.commitTransform}/>
        </Box>
        <StatusBar cursorPosition={cursor} zoomPercent={percent} floorName={activeMap?.name}
            tableCount={getPositionedTables(tables ?? []).length} snap={snap} onSnapChange={preview ? undefined : setSnap}/>
        {showInspector && <Box sx={{gridArea: 'inspector', minHeight: 0}}>
            <PropertiesPanel tableId={selectedTableId ?? undefined} floorMapId={floorMapId} gridStep={snapStep}
                roomWidth={roomWidth} roomHeight={roomHeight} backgroundColor={backgroundColor} onClose={deselect}
                canUpdateFloor={canUpdateFloor} canUpdateTable={canUpdateTable && !isError} canDeleteTable={canDeleteTable && !isError}
                onUpdateTable={edits.update} onDeleteTable={edits.remove} onUpdateFloor={edits.updateFloor}
                onDuplicate={duplicate} canDuplicate={canCreateTable && !!selected} history={edits.history}
                busy={edits.busy} onUndo={undo} onRedo={redo}/>
        </Box>}
    </Box>;
}

export default FloorEditorShell;
