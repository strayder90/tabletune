import {useCallback, useEffect, useMemo, useRef, useState, type DragEvent} from 'react';
import {Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Tooltip, Typography, useMediaQuery} from '@mui/material';
import {Close, WarningAmberRounded} from '@mui/icons-material';
import {ArrowDownToLine, ArrowUpToLine} from 'lucide-react';
import type Konva from 'konva';

import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {floorOrder, moveInStack} from '@/utils/floorOrder';
import {floorAreaStyle, isAreaType} from '@/utils/floorAreas';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
import {DECOR_TYPES, type DecorElement, type DecorType, type FloorMap, type StructureElement, type StructureType, type Table} from '@/types/firestore';
import {useFloorEditorHistory} from '@modules/floorEditor/hooks/useFloorEditorHistory';
import {DraftTablesContext, useFloorDraft} from '@modules/floorEditor/hooks/useFloorDraft';
import {useSelection} from '@modules/floorEditor/hooks/useSelection';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {snapToGrid, getViewportCenter, DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {getTableDimensions, getPositionedTables, LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import {boundTable, findPlacement, nextTableLabel} from '@modules/floorEditor/utils/editorGeometry';
import {applyStructureChange, attachToWall, detachOpenings, drawWall, dropPosition, makeStructure, MAX_STRUCTURES} from '@modules/floorEditor/utils/structureGeometry';
import type {CanvasViewportRef, CursorPosition, PlaceTableParams} from '@modules/floorEditor/types';
import {DECOR_CATALOG} from '@modules/floorEditor/utils/decorArtwork';
import {inspectZoneRectangle, toggleZoneTable, zoneBounds, zoneData, type ZoneRect} from '@modules/floorEditor/utils/zoneGeometry';
import {tableFootprint} from '@modules/floorEditor/utils/tableUtils';
import type {LayoutPreview} from '@modules/floorEditor/utils/tableLayout';
import {canvasObjects, groupTranslation, layoutPositions, type CanvasKey, type LayoutAction, type ToolMode} from '@modules/floorEditor/utils/canvasTools';

import StatusBar from './StatusBar';
import {ZoneInspector} from './ZoneInspector';
import FloorEditorTopBar from './FloorEditorTopBar';
import PropertiesPanel from './PropertiesPanel';
import LibrarySidebar, {DECOR_DRAG_TYPE, FLOOR_DRAG_TYPE} from './LibrarySidebar';
import {STRUCTURE_DRAG_TYPE, STRUCTURE_TYPES} from './StructureLibrary';
import {StructureInspector} from './StructureInspector';
import FloorCanvas from './FloorCanvas';
import {FloorSettings} from './FloorSettings';
import {InspectorSection} from './InspectorSection';
import {DecorInspector} from './DecorInspector';
import {TableLayoutPanel} from './TableLayoutPanel';

interface FloorEditorShellProps {
    floorMapId: string;
    activeMap: FloorMap | null;
    eventId?: string;
    onExit?: () => void;
    onImported?: (id: string) => void;
}

const EMPTY_TABLES: Table[] = [];

function FloorEditorShell({floorMapId, activeMap, eventId = '', onExit, onImported}: FloorEditorShellProps) {
    const {can} = usePermissionGate();
    const canCreateTable = can('tables', PermissionAction.CREATE);
    const canUpdateTable = can('tables', PermissionAction.UPDATE);
    const canDeleteTable = can('tables', PermissionAction.DELETE);
    const canUpdateFloor = can('floors', PermissionAction.UPDATE);
    const canCreateFloor = can('floors', PermissionAction.CREATE);
    const readOnly = !canCreateTable && !canUpdateTable && !canDeleteTable && !canUpdateFloor;
    const venueId = activeMap?.venueId ?? '';
    const {data: serverTables, isError, isLoading} = useTablesByFloorMap(venueId, floorMapId);
    const persistence = useFloorEditorHistory({floorMapId, venueId, organizationId: activeMap?.organizationId ?? '',
        floor: activeMap, tables: serverTables, canCreateTable, canUpdateTable, canDeleteTable, canUpdateFloor, canCreateFloor, onImported});
    const [selectedLevel, setSelectedLevel] = useState<FloorLevel>(1);
    const level = activeMap?.secondLevel ? selectedLevel : 1;
    const edits = useFloorDraft(persistence, activeMap, serverTables, level, switchLevel);
    const tables = useMemo(() => edits.tables && tablesAtLevel(edits.tables, level), [edits.tables, level]);
    const workingMap = edits.floor && floorAtLevel(edits.floor, level);
    const {undo: undoEdit, redo: redoEdit} = edits;
    const {selectedTableId, selectTable, deselect, handleCanvasClick} = useSelection();
    const selected = tables?.find((table) => table.id === selectedTableId);
    const [preview, setPreview] = useState(false);
    const [pan, setPan] = useState(false);
    const [grid, setGrid] = useState(true);
    const [snap, setSnap] = useState(true);
    const [toolMode, setToolMode] = useState<ToolMode>('select');
    const [toolSelection, setToolSelection] = useState<CanvasKey[]>([]);
    const [measurePoints, setMeasurePoints] = useState<CursorPosition[]>([]);
    const [structures, setStructures] = useState<StructureElement[]>(workingMap?.structureElements ?? []);
    const structuresRef = useRef(structures);
    const [selectedStructureId, setSelectedStructureId] = useState<string | null>(null);
    const [selectedDecorId, setSelectedDecorId] = useState<string | null>(null);
    const [zoneAssignId, setZoneAssignId] = useState<string | null>(null);
    const decor = workingMap?.decorElements ?? [];
    const selectedDecor = decor.find((item) => item.id === selectedDecorId);
    const zones = decor.filter((item) => isAreaType(item.type));
    const [drawStructureType, setDrawStructureType] = useState<StructureType | null>(null);
    const selectedStructure = structures.find((item) => item.id === selectedStructureId);
    const showCursor = useMediaQuery('(min-width: 1536px)');
    const [cursor, setCursor] = useState<CursorPosition | null>(null);
    const [error, setError] = useState<string | null>(null);
    const compact = useMediaQuery('(max-width: 979px)');
    const [library, setLibrary] = useState(!compact);
    const [inspector, setInspector] = useState(!compact);
    const [propertiesOpen, setPropertiesOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [layoutPreview, setLayoutPreview] = useState<LayoutPreview | null>(null);
    const [leaveDialog, setLeaveDialog] = useState(false);
    const showLibrary = library && !preview && !readOnly;
    const showInspector = inspector && !preview;
    const step = workingMap?.gridStep ?? DEFAULT_GRID_STEP;
    const snapStep = snap ? step : 1;
    const roomWidth = workingMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = workingMap?.canvasHeight ?? ROOM_HEIGHT;
    const backgroundColor = workingMap?.backgroundColor ?? '#161D29';
    const bounds = useMemo(() => ({roomWidth, roomHeight, padding: ROOM_BOUNDARY_PADDING}), [roomWidth, roomHeight]);
    const viewport = useRef<CanvasViewportRef>({scale: 1, position: {x: 0, y: 0}, containerSize: {width: 0, height: 0}});
    const stage = useRef<Konva.Stage | null>(null);
    const size = useContainerSize();
    const zoom = useCanvasZoom(stage, bounds, size, roomWidth, roomHeight, preview, level);
    const percent = 100 + zoom.relativeZoom;
    const usedLabels = useRef(new Set<string>());
    const toolObjects = canvasObjects(canUpdateTable && !isError ? tables ?? [] : [],
        canUpdateFloor ? structures : [], canUpdateFloor ? decor : []);
    const selectedObjects = toolObjects.filter(({key}) => toolSelection.includes(key));

    const changeToolMode = useCallback((mode: ToolMode) => {
        setToolMode(mode);
        setToolSelection([]);
        setMeasurePoints([]);
        setPan(false);
        setDrawStructureType(null);
        setZoneAssignId(null);
        setSelectedStructureId(null);
        setSelectedDecorId(null);
        deselect();
    }, [deselect]);

    // Undo and redo pass the floor they restored, so a change is never reverted out of sight.
    function switchLevel(next: FloorLevel, map: FloorMap | null = edits.floor) {
        if (next === level || !map?.secondLevel || edits.busy) return;
        changeToolMode('select');
        setLayoutPreview(null);
        setError(null);
        setCursor(null);
        structuresRef.current = floorAtLevel(map, next).structureElements ?? [];
        setStructures(structuresRef.current);
        setSelectedLevel(next);
    }

    const levels = activeMap?.secondLevel ? {level, onChange: (next: FloorLevel) => switchLevel(next)} : undefined;

    function toggleToolObject(key: CanvasKey) {
        if (!toolObjects.some((item) => item.key === key)) return;
        setToolSelection((previous) => previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]);
    }

    function moveToolGroup(key: CanvasKey, x: number, y: number) {
        const anchor = selectedObjects.find((item) => item.key === key);

        if (!anchor) return;
        const {dx, dy} = groupTranslation(selectedObjects, x - anchor.x, y - anchor.y, roomWidth, roomHeight);

        if (!dx && !dy) return;
        edits.applyCanvasPositions(selectedObjects.map((item) => ({key: item.key, x: item.x + dx, y: item.y + dy})), 'Moved selection');
    }

    function applyLayoutAction(action: LayoutAction) {
        const positions = layoutPositions(selectedObjects, action, roomWidth, roomHeight);

        if (!positions.length) {
            setError('There is not enough space to arrange the selected objects.');

            return;
        }
        const changed = positions.filter((item) => {
            const original = selectedObjects.find(({key}) => key === item.key);

            return original && (Math.abs(original.x - item.x) > 0.01 || Math.abs(original.y - item.y) > 0.01);
        });

        if (changed.length) edits.applyCanvasPositions(changed, action === 'horizontal' || action === 'vertical' ? 'Distributed selection' : 'Aligned selection');
        setError(null);
    }

    function lockToolSelection() {
        if (!canUpdateFloor || !selectedObjects.length || selectedObjects.some(({key}) => key.startsWith('table:'))) return;
        const keys = new Set(selectedObjects.map(({key}) => key));

        edits.updateFloor({
            structureElements: structures.map((item) => keys.has(('structure:' + item.id) as CanvasKey) ? {...item, locked: true} : item),
            decorElements: decor.map((item) => keys.has(('decor:' + item.id) as CanvasKey) ? {...item, locked: true} : item),
        });
        setToolSelection([]);
    }

    useEffect(() => {
        if (edits.busy) return;
        const server = workingMap?.structureElements ?? [];

        structuresRef.current = server;
        setStructures(server);
    }, [workingMap?.structureElements, edits.busy, edits.error]);

    useEffect(() => {
        setPropertiesOpen(!!selectedStructureId || !!selectedTableId || !!selectedDecorId);
    }, [selectedStructureId, selectedTableId, selectedDecorId]);

    function saveStructures(next: StructureElement[]) {
        structuresRef.current = next;
        setStructures(next);
        edits.updateFloor({structureElements: next});
    }

    function selectStructure(id: string) {
        if (toolMode !== 'select') changeToolMode('select');
        setZoneAssignId(null);
        setSelectedDecorId(null);
        setSelectedStructureId(id);
        deselect();
        setPan(false);
        setDrawStructureType(null);
        setInspector(true);

        if (compact) setLibrary(false);
    }

    function selectDecor(id: string) {
        if (toolMode !== 'select') changeToolMode('select');
        setZoneAssignId(null);
        setSelectedDecorId(id);
        setSelectedStructureId(null);
        deselect();
        setPan(false);
        setDrawStructureType(null);
        setInspector(true);

        if (compact) setLibrary(false);
    }

    function changeDecor(id: string, changes: Partial<DecorElement>) {
        const element = decor.find((item) => item.id === id);

        if (!canUpdateFloor || !element || (element.locked && changes.locked !== false)) return;
        const next = {...element, ...changes};

        if (element.type === 'shapeCircle') {
            if (changes.width !== undefined) next.height = changes.width;
            else if (changes.height !== undefined) next.width = changes.height;
        }
        const footprint = tableFootprint({...next, round: false});

        if (footprint.width > roomWidth || footprint.height > roomHeight) {
            setError('This object is too large for the floor.');

            return;
        }
        setError(null);
        const position = boundTable({...next, roomWidth, roomHeight, round: false});

        edits.updateFloor({decorElements: decor.map((item) => item.id === id ? {...next, ...position} : item)});
    }

    function placeDecor(type: DecorType, point?: CursorPosition) {
        if (!canUpdateFloor || preview || decor.length >= 300) return;
        const {width, height} = DECOR_CATALOG[type];

        if (width > roomWidth || height > roomHeight) {
            setError('This object is too large for the floor.');

            return;
        }
        const center = point ?? getViewportCenter({containerWidth: size.width, containerHeight: size.height,
            position: zoom.position, scale: zoom.scale});
        const position = boundTable({width, height, rotation: 0, round: false, roomWidth, roomHeight,
            x: snapToGrid(center.x - width / 2, snapStep), y: snapToGrid(center.y - height / 2, snapStep)});
        const element: DecorElement = {id: crypto.randomUUID(), type, ...position, width, height, rotation: 0, locked: false,
            ...(isAreaType(type) ? {name: floorAreaStyle(type).name} : type === 'shapeText' ? {name: 'Text label'} :
                type === 'shapeDirection' ? {name: 'N'} : {})};

        if (type === 'zone') element.zone = {...zoneData(element)};

        setError(null);
        edits.updateFloor({decorElements: [...decor, element]});
        selectDecor(element.id);

        if (type === 'zone') setZoneAssignId(element.id);
    }

    function duplicateDecor(id: string) {
        const element = decor.find((item) => item.id === id);

        if (!canUpdateFloor || !element || element.locked || decor.length >= 300) return;
        const position = boundTable({...element, roomWidth, roomHeight, round: false, x: element.x + snapStep, y: element.y + snapStep});
        const copy = {...element, ...position, id: crypto.randomUUID(),
            ...(isAreaType(element.type) ? {zone: {...zoneData(element), tableIds: []}} : {})};

        edits.updateFloor({decorElements: [...decor, copy]});
        selectDecor(copy.id);
    }

    function deleteDecor(id: string) {
        const element = decor.find((item) => item.id === id);

        if (!canUpdateFloor || !element || element.locked) return;
        edits.updateFloor({decorElements: decor.filter((item) => item.id !== id)});
        setZoneAssignId(null);
        setSelectedDecorId(null);
    }

    function toggleTableInZone(zoneId: string, tableId: string) {
        if (!canUpdateFloor || !tables?.some(({id}) => id === tableId)) return;

        const zone = zones.find(({id}) => id === zoneId);

        if (zone?.zone?.boundsMode === 'drawn' && !zone.zone.tableIds.includes(tableId)) {
            const tableBounds = zoneBounds({...zone, zone: {...zone.zone, boundsMode: undefined, tableIds: [tableId]}}, tables, roomWidth, roomHeight);

            if (tableBounds) {
                const x = Math.min(zone.x, tableBounds.x), y = Math.min(zone.y, tableBounds.y);
                const rect = {x, y, width: Math.max(zone.x + zone.width, tableBounds.x + tableBounds.width) - x,
                    height: Math.max(zone.y + zone.height, tableBounds.y + tableBounds.height) - y};
                const result = inspectZoneRectangle(rect, zoneId, zones, tables, roomWidth, roomHeight);

                if (result.invalid) {
                    setError('Zones cannot overlap or include tables assigned to another zone.');

                    return;
                }

                if (rect.x !== zone.x || rect.y !== zone.y || rect.width !== zone.width || rect.height !== zone.height) {
                    edits.updateFloor({decorElements: decor.map((item) => item.id === zoneId ? {...item, ...rect,
                        zone: {...zone.zone!, tableIds: result.tableIds}} : item)});

                    return;
                }
            }
        }
        const next = toggleZoneTable(decor, zoneId, tableId);

        if (next !== decor) edits.updateFloor({decorElements: next});
    }

    function inspectDraw(rect: ZoneRect) {
        return !!zoneAssignId && inspectZoneRectangle(rect, zoneAssignId, zones, tables ?? [], roomWidth, roomHeight).invalid;
    }

    function finishZoneDraw(rect: ZoneRect) {
        const zone = zones.find(({id}) => id === zoneAssignId);

        if (!zone || zone.locked || !canUpdateFloor) return;
        const result = inspectZoneRectangle(rect, zone.id, zones, tables ?? [], roomWidth, roomHeight);

        if (result.invalid) {
            setError('Zones cannot overlap or include tables assigned to another zone.');

            return;
        }
        setError(null);
        edits.updateFloor({decorElements: decor.map((item) => item.id === zone.id ? {...item, ...rect, rotation: 0,
            zone: {...zoneData(item), tableIds: result.tableIds, boundsMode: 'drawn'}} : item)});
    }

    function setZoneVisibility(id: string, visible: boolean) {
        const zone = zones.find((item) => item.id === id);

        if (zone) changeDecor(id, {zone: {...zoneData(zone), visible}});
    }

    function removeTable(id: string) {
        edits.remove(id);

        if (decor.some((item) => item.zone?.tableIds.includes(id))) {
            edits.updateFloor({decorElements: decor.map((item) => item.zone
                ? {...item, zone: {...item.zone, tableIds: item.zone.tableIds.filter((tableId) => tableId !== id)}} : item)});
        }
    }

    function placeStructure(type: StructureType, point?: CursorPosition) {
        if (!canUpdateFloor || preview || structuresRef.current.length >= MAX_STRUCTURES) return;
        const center = point ?? getViewportCenter({containerWidth: size.width, containerHeight: size.height,
            position: zoom.position, scale: zoom.scale});
        let element = makeStructure(type, center.x, center.y, snapStep);

        element = {...element, ...dropPosition(element, center, structuresRef.current, snapStep, {roomWidth, roomHeight}),
            layer: Math.max(0, ...structuresRef.current.map((item) => item.layer)) + 1};
        element = attachToWall(element, structuresRef.current);
        saveStructures([...structuresRef.current, element]);
        selectStructure(element.id);
    }

    function updateStructure(id: string, changes: Partial<StructureElement>) {
        const existing = structuresRef.current.find((item) => item.id === id);

        if (!canUpdateFloor || !existing || (existing.locked && changes.locked !== false)) return;
        saveStructures(applyStructureChange(structuresRef.current, id, changes));
    }

    function deleteStructure(id: string) {
        const existing = structuresRef.current.find((item) => item.id === id);

        if (!canUpdateFloor || !existing || existing.locked) return;
        saveStructures(detachOpenings(structuresRef.current.filter((item) => item.id !== id), id));
        setSelectedStructureId(null);
    }

    function duplicateStructure(id: string) {
        const existing = structuresRef.current.find((item) => item.id === id);

        if (!canUpdateFloor || !existing || existing.locked || structuresRef.current.length >= MAX_STRUCTURES) return;
        const copy = existing;
        const position = boundTable({...copy, roomWidth, roomHeight, round: false, x: copy.x + snapStep, y: copy.y + snapStep});
        const duplicate = {...copy, ...position, id: crypto.randomUUID(), layer: copy.layer + 1};

        saveStructures([...structuresRef.current, duplicate]);
        setSelectedStructureId(duplicate.id);
    }

    function finishDrawing(start: CursorPosition, end: CursorPosition) {
        if (!drawStructureType || !canUpdateFloor || structuresRef.current.length >= MAX_STRUCTURES) return;
        const wall = drawWall(start, end, {step: snapStep, existing: structuresRef.current, room: {roomWidth, roomHeight}});

        if (wall) {
            const element = {...makeStructure('wall', wall.x, wall.y, snapStep), ...wall};

            saveStructures([...structuresRef.current, {...element, layer: Math.max(0, ...structuresRef.current.map((item) => item.layer)) + 1}]);
            selectStructure(element.id);
        }
        setDrawStructureType(null);
    }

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
                else if (zoneAssignId) setZoneAssignId(null);
                else if (toolMode !== 'select') changeToolMode('select');
                else if (drawStructureType) setDrawStructureType(null);
                else {
                    setSelectedStructureId(null);
                    setSelectedDecorId(null);
                    deselect();
                }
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
    }, [preview, zoneAssignId, drawStructureType, toolMode, changeToolMode, deselect, undoEdit, redoEdit]);

    function select(id: string) {
        if (!tables?.some((table) => table.id === id)) return;

        if (zoneAssignId) {
            toggleTableInZone(zoneAssignId, id);

            return;
        }
        selectTable(id);
        setSelectedStructureId(null);
        setSelectedDecorId(null);
        setInspector(true);

        if (compact) setLibrary(false);
    }

    function place(params: PlaceTableParams, center?: CursorPosition, source?: Table) {
        if (!floorMapId || !canCreateTable || preview || !tables || !venueId || isError) return;

        if ((edits.tables?.length ?? 0) >= 200) {
            setError('A floor plan can contain at most 200 tables.');

            return;
        }

        if (toolMode !== 'select') changeToolMode('select');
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
        const label = nextTableLabel(edits.tables ?? tables, usedLabels.current);

        usedLabels.current.add(label);
        setDrawStructureType(null);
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
        const structure = event.dataTransfer.getData(STRUCTURE_DRAG_TYPE) as StructureType;
        const rect = event.currentTarget.getBoundingClientRect();
        const point = {x: (event.clientX - rect.left - zoom.position.x) / zoom.scale,
            y: (event.clientY - rect.top - zoom.position.y) / zoom.scale};

        const decorType = event.dataTransfer.getData(DECOR_DRAG_TYPE) as DecorType;

        if (DECOR_TYPES.includes(decorType)) {
            placeDecor(decorType, point);

            return;
        }

        if (STRUCTURE_TYPES.includes(structure)) {
            placeStructure(structure, point);

            return;
        }
        const shape = event.dataTransfer.getData(FLOOR_DRAG_TYPE);
        const template = LIBRARY_TABLE_TEMPLATES.find((t) => t.shape === shape);

        if (!template) return;
        place({shape: template.shape, capacity: template.defaultCapacity, width: template.defaultWidth, height: template.defaultHeight},
            point);
    }

    const undo = edits.canUndo ? edits.undo : undefined;
    const redo = edits.canRedo ? edits.redo : undefined;
    const placed = getPositionedTables(tables ?? []);
    const order = floorOrder(structures, placed.map(({id}) => id), workingMap?.objectOrder, decor);
    const currentKey = selectedDecor ? 'decor:' + selectedDecor.id :
        selectedStructure ? 'structure:' + selectedStructure.id : 'table:' + selectedTableId;
    const index = order.indexOf(currentKey);
    const last = order.length - 1;
    const layerControls = canUpdateFloor && (selectedDecor || selectedStructure || canUpdateTable) && index >= 0 && (
        <Box role='group' aria-label='Layer order'>
            <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Layer order</Typography>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1, mt: 1}}>
                {([
                    ['Send to back', ArrowDownToLine, 0],
                    ['Bring to front', ArrowUpToLine, last],
                ] as const).map(([label, Icon, destination]) => (
                    <Tooltip key={label} title={label} placement='top' arrow>
                        <span><Button variant='outlined' color='inherit' startIcon={<Icon size={16}/>}
                            sx={{textTransform: 'none', minWidth: 0, width: '100%', px: 0.5}}
                            disabled={edits.busy || isError || isLoading || selectedStructure?.locked ||
                                selectedDecor?.locked || destination < 0 || destination > last || destination === index}
                            onClick={() => edits.updateFloor({objectOrder: moveInStack(order, currentKey, destination)})}>
                            {label}
                        </Button></span>
                    </Tooltip>
                ))}
            </Box>
        </Box>
    );

    function leave() {
        setLeaveDialog(false);

        if (onExit) onExit();
        else window.location.assign('/floor-maps');
    }

    function exit() {
        if (edits.dirty) setLeaveDialog(true);
        else leave();
    }

    return <DraftTablesContext.Provider value={tables}><Box sx={{display: 'grid', height: '100dvh', overflow: 'hidden', bgcolor: 'background.default',
        gridTemplateAreas: '"header header header" "notice notice notice" "library tools inspector" "library canvas inspector" "library footer inspector"',
        gridTemplateRows: 'auto auto auto minmax(0,1fr) auto',
        gridTemplateColumns: `${showLibrary ? 'clamp(195px,18vw,315px)' : '0px'} minmax(0,1fr) ${showInspector ? 'clamp(250px,21vw,350px)' : '0px'}`,
        transition: 'grid-template-columns 220ms ease',
        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
    }}>
        <FloorEditorTopBar levels={levels} floorMapId={floorMapId} floorName={workingMap?.name ?? ''} isGridVisible={grid}
            isPreviewMode={preview} zoomLevel={zoom.scale} zoomPercent={percent} saveState={edits.busy ? 'saving' : edits.dirty ? 'unsaved' : 'saved'}
            onSave={edits.save} onDiscard={() => {edits.discard(); persistence.clearError();}} dirty={edits.dirty} partial={edits.partial}
            canRenameFloor={false} onFloorNameChange={() => {}}
            onGridToggle={() => setGrid(!grid)} onPreviewToggle={() => {changeToolMode('select'); setPreview(!preview);}}
            onZoomIn={zoom.zoomIn} onZoomOut={zoom.zoomOut} onFitToScreen={zoom.fitToScreen}
            onExit={exit}
            onExport={!edits.dirty && tables && !isError && !isLoading ? persistence.exportFile : undefined}
            onImport={!edits.dirty && canCreateFloor && canCreateTable && onImported ? persistence.importFile : undefined}
            panMode={pan} drawing={!!drawStructureType || toolMode !== 'select'} onPanMode={(mode) => {
                if (!mode && !pan && !drawStructureType && toolMode === 'select') return;
                changeToolMode('select');
                setPan(mode);
            }}
            onUndo={undo} onRedo={redo}
            libraryOpen={showLibrary} inspectorOpen={showInspector}
            onLibraryToggle={!preview && !readOnly ? () => {
                setLibrary(!library);

                if (compact && !library) setInspector(false);
            } : undefined}
            onInspectorToggle={() => {
                if (inspector) setZoneAssignId(null);
                setInspector(!inspector);

                if (compact && !inspector) setLibrary(false);
            }} />
        <Box sx={{gridArea: 'notice'}}>
            {readOnly && <Box data-testid='floor-editor-read-only'><PageInfoBanner>
                You are viewing this floor plan in read-only mode. Ask an administrator if you need to add, move or remove tables.
            </PageInfoBanner></Box>}
            {isError && <ErrorBanner message='Unable to load tables. Reopen this floor before editing.'/>}
            {error && <ErrorBanner message={error} onClose={() => setError(null)}/>}
            {edits.error && <ErrorBanner message={edits.partial
                ? edits.error + ' Some changes were saved. Retry Save to finish the remaining changes.' : edits.error}/>}
            {persistence.error && !edits.dirty && <ErrorBanner message={persistence.error} onClose={persistence.clearError}/>}
        </Box>
        {!preview && !readOnly && <Box inert={!library || edits.busy || edits.partial} aria-hidden={!library}
            sx={{gridArea: 'library', minWidth: 0, minHeight: 0, overflow: 'hidden'}}>
          <Box sx={{width: 'clamp(195px,18vw,315px)', height: '100%'}}>
                <LibrarySidebar floorMapId={floorMapId} onPlaceTable={place} canCreateTable={canCreateTable} onPlaceDecor={placeDecor}
                zones={zones} zoneTables={tables ?? []} selectedZoneId={selectedDecorId}
                onCreateZone={() => placeDecor('zone')} onSelectZone={selectDecor} onZoneVisibility={setZoneVisibility}
                canUpdateFloor={canUpdateFloor} onPlaceStructure={placeStructure}
                toolMode={toolMode} selectedToolCount={selectedObjects.length} onToolMode={changeToolMode}
                onLayoutAction={applyLayoutAction} onLockSelection={lockToolSelection}
                canLockSelection={!!selectedObjects.length && selectedObjects.every(({key}) => !key.startsWith('table:'))}
                onClearMeasure={() => setMeasurePoints([])} measureActive={!!measurePoints.length} snap={snap} onSnapChange={setSnap}
                activeStructureTool={drawStructureType ? 'draw' : pan ? undefined : selectedStructure?.type}
                onDrawStructure={(type) => {
                    if (toolMode !== 'select') changeToolMode('select');
                    setDrawStructureType(drawStructureType ? null : type);
                    setPan(false);
                    setSelectedStructureId(null);
                    setSelectedDecorId(null);
                    deselect();

                    if (compact) setLibrary(false);
                }} />
          </Box>
        </Box>}
        <Box inert={edits.busy || edits.partial} sx={{gridArea: 'canvas', minWidth: 0, minHeight: 0, overflow: 'hidden', position: 'relative'}}
            onDragOver={(event) => {if (event.dataTransfer.types.includes(FLOOR_DRAG_TYPE) || event.dataTransfer.types.includes(DECOR_DRAG_TYPE) ||
                event.dataTransfer.types.includes(STRUCTURE_DRAG_TYPE)) event.preventDefault();}} onDrop={drop}>
            <FloorCanvas editor eventId={eventId} floorMapId={floorMapId} venueId={venueId}
                multiSelectedKeys={toolMode === 'multi' ? toolSelection : undefined} multiObjects={selectedObjects} onGroupMove={moveToolGroup}
                measureMode={toolMode === 'measure'} measurePoints={measurePoints}
                onMeasurePoint={(point) => {
                    const next = {x: Math.max(0, Math.min(roomWidth, snapToGrid(point.x, snapStep))),
                        y: Math.max(0, Math.min(roomHeight, snapToGrid(point.y, snapStep)))};

                    setMeasurePoints((previous) => previous.length === 2 ? [next] : [...previous, next]);
                }}
                layoutTables={layoutPreview?.tables}
                zoneDrawing={!!zoneAssignId} inspectZoneDraw={inspectDraw} onZoneDraw={finishZoneDraw}
                structureElements={structures} decorElements={decor} selectedDecorId={selectedDecorId}
                onDecorSelect={canUpdateFloor ? (id) => toolMode === 'multi'
                    ? toggleToolObject(('decor:' + id) as CanvasKey) : selectDecor(id) : undefined}
                onDecorChange={canUpdateFloor ? changeDecor : undefined}
                objectOrder={workingMap?.objectOrder} selectedStructureId={selectedStructureId}
                onStructureSelect={canUpdateFloor ? (id) => toolMode === 'multi'
                    ? toggleToolObject(('structure:' + id) as CanvasKey) : selectStructure(id) : undefined}
                onStructureChange={canUpdateFloor ? updateStructure : undefined} drawStructureType={drawStructureType} onDrawStructure={finishDrawing}
                canvasViewportRef={viewport} gridStep={step} snapStep={snapStep} stageRef={stage}
                canvasContainerRef={size.ref} containerWidth={size.width} containerHeight={size.height}
                scale={zoom.scale} position={zoom.position} handleWheel={zoom.handleWheel}
                handleDragEnd={zoom.handleDragEnd} handleDragStart={zoom.handleDragStart} isDragging={zoom.isDragging}
                selectedTableId={pan ? undefined : selectedTableId ?? undefined}
                highlightedTableIds={zoneAssignId && selectedDecor ? zoneData(selectedDecor).tableIds : layoutPreview?.highlightedIds}
                onTableClick={pan ? undefined : (id) => toolMode === 'multi'
                    ? toggleToolObject(('table:' + id) as CanvasKey) : select(id)}
                onCanvasClick={(event) => {if (zoneAssignId) return; handleCanvasClick(event); setSelectedStructureId(null); setSelectedDecorId(null);}} panBoundsConfig={bounds} showGrid={grid} previewMode={preview}
                backgroundColor={backgroundColor} onMouseMove={showCursor ? setCursor : undefined} onTableWriteError={(cause) => setError(getErrorMessage(cause))}
                interactive={canUpdateTable && !isError && !zoneAssignId && !layoutPreview} panMode={pan} onEditTable={edits.update}
                roomWidth={roomWidth} roomHeight={roomHeight} transformRef={zoom.transformRef} commitTransform={zoom.commitTransform}/>
        </Box>
        <StatusBar levels={levels} cursorPosition={cursor} zoomPercent={percent} floorName={activeMap?.name}
            tableCount={placed.length} snap={snap} onSnapChange={preview ? undefined : setSnap}/>
        {!preview && <Box inert={!inspector || edits.busy || edits.partial} aria-hidden={!inspector}
            sx={{gridArea: 'inspector', minWidth: 0, minHeight: 0, overflow: 'hidden'}}>
          <Box sx={{width: 'clamp(250px,21vw,350px)', height: '100%', overflowX: 'hidden', overflowY: 'auto', scrollbarWidth: 'none',
            '&::-webkit-scrollbar': {display: 'none'}, bgcolor: 'background.paper', borderLeft: 1, borderColor: 'borderPrimary'}}>
            {workingMap && <FloorSettings floor={workingMap} selected={!!selectedStructure || !!selectedTableId || !!selectedDecor}
                canEdit={canUpdateFloor} onChange={edits.updateFloor}/>}
            <InspectorSection title='Properties' open={propertiesOpen} onToggle={() => setPropertiesOpen(!propertiesOpen)}>
            {selectedDecor && canUpdateFloor ?
                <DecorInspector key={selectedDecor.id} element={selectedDecor} layerControls={layerControls}
                    zoneControls={isAreaType(selectedDecor.type) ? <ZoneInspector element={selectedDecor} zones={zones}
                        tables={tables ?? []} assigning={zoneAssignId === selectedDecor.id} onChange={changeDecor}
                        onToggleTable={toggleTableInZone} onAssignMode={setZoneAssignId}/> : undefined}
                    roomWidth={roomWidth} roomHeight={roomHeight} onChange={changeDecor} onDuplicate={duplicateDecor}
                    onDelete={deleteDecor} onClose={() => {setZoneAssignId(null); setSelectedDecorId(null);}}/> :
            selectedStructure && canUpdateFloor ?
                <StructureInspector key={selectedStructureId} selected={selectedStructure} layerControls={layerControls}
                    elements={structures} onChange={updateStructure} onDelete={deleteStructure} onDuplicate={duplicateStructure}
                    onClose={() => setSelectedStructureId(null)} roomWidth={roomWidth} roomHeight={roomHeight}/> :
            <><PropertiesPanel contentOnly hideFloorSettings tableId={selectedTableId ?? undefined} floorMapId={floorMapId} gridStep={snapStep} layerControls={layerControls}
                roomWidth={roomWidth} roomHeight={roomHeight} backgroundColor={backgroundColor} onClose={deselect}
                canUpdateFloor={canUpdateFloor} canUpdateTable={canUpdateTable && !isError} canDeleteTable={canDeleteTable && !isError}
                onUpdateTable={edits.update} onDeleteTable={removeTable} onUpdateFloor={edits.updateFloor}
                onDuplicate={duplicate} canDuplicate={canCreateTable && !!selected}
                busy={edits.busy} onUndo={undo} onRedo={redo}/>
                {!selectedTableId && <Typography variant='body2' color='text.secondary' sx={{px: 2}}>Select an element to view its properties.</Typography>}</>}
            </InspectorSection>
            {(canCreateTable || canUpdateTable) && <TableLayoutPanel key={level} allTables={edits.tables} tables={tables ?? EMPTY_TABLES} selectedId={selectedTableId}
                roomWidth={roomWidth} roomHeight={roomHeight} canCreate={canCreateTable && !isError && !isLoading}
                canUpdate={canUpdateTable && !isError && !isLoading} onPreview={setLayoutPreview} onApply={edits.applyTableLayout}/>}
            <InspectorSection title='History' open={historyOpen} onToggle={() => setHistoryOpen(!historyOpen)}>
                <Box sx={{px: 2, display: 'grid', gap: 1}}>
                    <Box sx={{display: 'flex', gap: 1}}>
                        <Button variant='outlined' disabled={!undo} onClick={undo}>Undo</Button>
                        <Button variant='outlined' disabled={!redo} onClick={redo}>Redo</Button>
                    </Box>
                    {edits.history.length ? edits.history.map((entry, index) => <Typography key={index} variant='body2'>{entry}</Typography>) :
                        <Typography variant='body2' color='text.secondary'>No changes yet</Typography>}
                </Box>
            </InspectorSection>
          </Box>
        </Box>}
        <Dialog open={leaveDialog} onClose={() => setLeaveDialog(false)} aria-labelledby='unsaved-floor-title'
            aria-describedby='unsaved-floor-description' maxWidth='xs' fullWidth slotProps={{
                backdrop: {sx: {backgroundColor: 'rgba(5, 8, 15, 0.72)', backdropFilter: 'blur(8px)'}},
                paper: {sx: (theme) => ({
                    borderRadius: 3, overflow: 'hidden', border: `1px solid ${theme.palette.glassBorder}`,
                    background: `linear-gradient(180deg, rgba(255,255,255,0.025), rgba(255,255,255,0)), ${theme.palette.background.paper}`,
                    boxShadow: '0 24px 70px rgba(0,0,0,0.55)',
                })},
            }}>
            <DialogTitle id='unsaved-floor-title' sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <Box component='span' sx={{display: 'inline-flex', alignItems: 'center', gap: 1}}>
                    <WarningAmberRounded color='warning' aria-hidden='true'/>
                    Unsaved changes
                </Box>
                <IconButton size='small' aria-label='Close' onClick={() => setLeaveDialog(false)} sx={{color: 'text.disabled'}}><Close/></IconButton>
            </DialogTitle>
            <Divider/>
            <DialogContent>
                <Typography id='unsaved-floor-description' variant='body2' sx={{mt: 1, color: 'text.secondary', lineHeight: 1.6}}>
                    {edits.partial ? 'Some changes were already saved. Leave and lose the remaining unsaved changes?' :
                        'Leave the floor editor? Your unsaved changes will be lost.'}
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button size='small' variant='outlined' onClick={() => setLeaveDialog(false)}>No</Button>
                <Button size='small' variant='outlined' color='error' onClick={leave}>Yes</Button>
            </DialogActions>
        </Dialog>
    </Box></DraftTablesContext.Provider>;
}

export default FloorEditorShell;
