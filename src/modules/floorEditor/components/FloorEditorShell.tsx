import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent} from 'react';
import {Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Typography, useMediaQuery} from '@mui/material';
import Close from '@mui/icons-material/Close';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';

import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {floorOrder} from '@/utils/floorOrder';
import {expandGroups} from '@/utils/objectGroups';
import {floorAreaStyle, isAreaType} from '@/utils/floorAreas';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
import {DECOR_TYPES, type DecorElement, type DecorType, type FloorMap, type StructureElement, type StructureType, type Table} from '@/types/firestore';
import {useFloorPersistence} from '@modules/floorEditor/hooks/useFloorPersistence';
import {DraftTablesContext, useFloorDraft} from '@modules/floorEditor/hooks/useFloorDraft';
import {useSelection} from '@modules/floorEditor/hooks/useSelection';
import {useSelectionActions} from '@modules/floorEditor/hooks/useSelectionActions';
import {useEditorShortcuts} from '@modules/floorEditor/hooks/useEditorShortcuts';
import {downloadFloorPlan} from '@modules/floorEditor/utils/floorPlanFile';
import {boxesOverlap} from '@modules/floorEditor/utils/smartGuides';
import {findCollisions, solidObjects} from '@modules/floorEditor/utils/collisions';
import {createLiveValue} from '@modules/floorEditor/hooks/useLiveValue';
import {useStableHandlers} from '@modules/floorEditor/hooks/useStableHandlers';
import {snapToGrid, DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {MAX_DECOR, MAX_TABLES, ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {getTableDimensions, getPositionedTables, LIBRARY_TABLE_TEMPLATES,tableFootprint} from '@modules/floorEditor/utils/tableUtils';
import {boundTable, findPlacement, nextTableLabel} from '@modules/floorEditor/utils/editorGeometry';
import {applyStructureChange, attachToWall, drawWall, dropPosition, makeStructure, MAX_STRUCTURES} from '@modules/floorEditor/utils/structureGeometry';
import type {CursorPosition, FloorExportFormat, FloorImageFormat, PlaceTableParams} from '@modules/floorEditor/types';
import {DECOR_CATALOG} from '@modules/floorEditor/utils/decorArtwork';
import {inspectZoneRectangle, toggleZoneTable, zoneBounds, zoneData, type ZoneRect} from '@modules/floorEditor/utils/zoneGeometry';
import type {LayoutPreview} from '@modules/floorEditor/utils/tableLayout';
import {canvasObjects, type CanvasKey, type ToolMode} from '@modules/floorEditor/utils/canvasTools';
import {toAppError, toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

import {LiveStatusBar, ZoomPercent} from './LiveReadouts';
import {ZoneInspector} from './ZoneInspector';
import FloorEditorTopBar from './FloorEditorTopBar';
import PropertiesPanel from './PropertiesPanel';
import LibrarySidebar, {DECOR_DRAG_TYPE, FLOOR_DRAG_TYPE} from './LibrarySidebar';
import {STRUCTURE_DRAG_TYPE, STRUCTURE_TYPES} from './StructureLibrary';
import {StructureInspector} from './StructureInspector';
import EditorCanvas, {type EditorCanvasHandle} from './EditorCanvas';
import {LayerOrderControls} from './LayerOrderControls';
import {FloorSettings} from './FloorSettings';
import {InspectorSection} from './InspectorSection';
import {DecorInspector} from './DecorInspector';
import {TableLayoutPanel} from './TableLayoutPanel';
import {SelectionPanel} from './SelectionPanel';
import {LayersPanel} from './LayersPanel';
import {FloorImageExport} from './FloorImageExport';

interface FloorEditorShellProps {
    floorMapId: string;
    activeMap: FloorMap | null;
    eventId?: string;
    onExit?: () => void;
    onImported?: (id: string) => void;
}

const EMPTY_TABLES: Table[] = [];
const EMPTY_DECOR: DecorElement[] = [];
const EMPTY_STRUCTURES: StructureElement[] = [];

const LIBRARY_WIDTH = 'clamp(195px,18vw,315px)';
const INSPECTOR_WIDTH = 'clamp(250px,21vw,350px)';
const PANEL_MS = 220;
const NO_OP = () => {};

function FloorEditorShell({floorMapId, activeMap, eventId = '', onExit, onImported}: FloorEditorShellProps) {
    const {can} = usePermissionGate();
    const canCreateTable = can('tables', PermissionAction.CREATE);
    const canUpdateTable = can('tables', PermissionAction.UPDATE);
    const canDeleteTable = can('tables', PermissionAction.DELETE);
    const canUpdateFloor = can('floors', PermissionAction.UPDATE);
    const canCreateFloor = can('floors', PermissionAction.CREATE);
    const readOnly = !canCreateTable && !canUpdateTable && !canDeleteTable && !canUpdateFloor;
    const venueId = activeMap?.venueId ?? '';
    const {data: serverTables, error: tablesError, isError, isLoading} = useTablesByFloorMap(venueId, floorMapId);
    const persistence = useFloorPersistence({floorMapId, venueId, organizationId: activeMap?.organizationId ?? '',
        tables: serverTables, canCreateTable, canUpdateTable, canDeleteTable, canUpdateFloor, canCreateFloor, onImported});
    const [selectedLevel, setSelectedLevel] = useState<FloorLevel>(1);
    const level = activeMap?.secondLevel ? selectedLevel : 1;
    const edits = useFloorDraft(persistence, activeMap, serverTables, level, switchLevel);
    const tables = useMemo(() => edits.tables && tablesAtLevel(edits.tables, level), [edits.tables, level]);
    const workingMap = useMemo(() => edits.floor && floorAtLevel(edits.floor, level), [edits.floor, level]);
    const {selectedTableId, selectTable, deselect, handleCanvasClick} = useSelection();
    const selected = tables?.find((table) => table.id === selectedTableId);
    const [preview, setPreview] = useState(false);
    const [pan, setPan] = useState(false);
    const [spaceHeld, setSpaceHeld] = useState(false);
    const additive = useRef(false);
    const [grid, setGrid] = useState(true);
    const [snap, setSnap] = useState(true);
    const [toolMode, setToolMode] = useState<ToolMode>('select');
    const [toolSelection, setToolSelection] = useState<CanvasKey[]>([]);
    const [measurePoints, setMeasurePoints] = useState<CursorPosition[]>([]);
    const structures = workingMap?.structureElements ?? EMPTY_STRUCTURES;
    // Ahead of `structures` between an edit and the render that follows it.
    const structuresRef = useRef(structures);
    const [selectedStructureId, setSelectedStructureId] = useState<string | null>(null);
    const [selectedDecorId, setSelectedDecorId] = useState<string | null>(null);
    const [zoneAssignId, setZoneAssignId] = useState<string | null>(null);
    const decor = workingMap?.decorElements ?? EMPTY_DECOR;
    const selectedDecor = decor.find((item) => item.id === selectedDecorId);
    const zones = useMemo(() => decor.filter((item) => isAreaType(item.type)), [decor]);
    const [drawStructureType, setDrawStructureType] = useState<StructureType | null>(null);
    const selectedStructure = structures.find((item) => item.id === selectedStructureId);
    const showCursor = useMediaQuery('(min-width: 1536px)');
    const [cursor] = useState(() => createLiveValue<CursorPosition | null>(null));
    const [zoomPercent] = useState(() => createLiveValue(100));
    const [error, setError] = useState<ShownError | null>(null);
    const compact = useMediaQuery('(max-width: 979px)');
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const [library, setLibrary] = useState(!compact);
    const [inspector, setInspector] = useState(!compact);
    const [propertiesOpen, setPropertiesOpen] = useState(false);
    const [lastInspected, setLastInspected] = useState(',');
    const [historyOpen, setHistoryOpen] = useState(false);
    const [layersOpen, setLayersOpen] = useState(false);
    const [layoutPreview, setLayoutPreview] = useState<LayoutPreview | null>(null);
    const [leaveDialog, setLeaveDialog] = useState(false);
    const [exportFormat, setExportFormat] = useState<FloorImageFormat | null>(null);
    const showLibrary = library && !preview && !readOnly;
    const showInspector = inspector && !preview;
    const step = workingMap?.gridStep ?? DEFAULT_GRID_STEP;
    const snapStep = snap ? step : 1;
    const roomWidth = workingMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = workingMap?.canvasHeight ?? ROOM_HEIGHT;
    const backgroundColor = workingMap?.backgroundColor ?? '#161D29';
    const bounds = useMemo(() => ({roomWidth, roomHeight, padding: ROOM_BOUNDARY_PADDING}), [roomWidth, roomHeight]);
    const canvas = useRef<EditorCanvasHandle>(null);
    const root = useRef<HTMLDivElement>(null);
    const libraryPanel = useRef<HTMLDivElement>(null);
    const inspectorPanel = useRef<HTMLDivElement>(null);
    const usedLabels = useRef(new Set<string>());
    const lockedTableIds = workingMap?.lockedTableIds;
    const toolObjects = useMemo(() => canvasObjects(
        canUpdateTable && !isError ? tables?.filter(({id}) => !lockedTableIds?.includes(id)) ?? [] : [],
        canUpdateFloor ? structures : [], canUpdateFloor ? decor : []),
    [canUpdateTable, isError, tables, lockedTableIds, canUpdateFloor, structures, decor]);
    const placed = useMemo(() => getPositionedTables(tables ?? []), [tables]);
    const objectOrder = workingMap?.objectOrder;
    const order = useMemo(() => floorOrder(structures, placed.map(({id}) => id), objectOrder, decor), [structures, placed, objectOrder, decor]);
    const singleKey: CanvasKey | null = selectedDecorId ? `decor:${selectedDecorId}` :
        selectedStructureId ? `structure:${selectedStructureId}` : selectedTableId ? `table:${selectedTableId}` : null;
    const toolKeys = useMemo(() => new Set(toolObjects.map(({key}) => key)), [toolObjects]);
    // Undo can remove an object that is still in the list.
    const multiSelection = useMemo(() => toolSelection.filter((key) => toolKeys.has(key)), [toolSelection, toolKeys]);
    const multiple = toolMode === 'multi' || multiSelection.length > 0;
    const objectGroups = workingMap?.objectGroups;
    const groupedKeys = useMemo(() => new Set(objectGroups?.flatMap(({keys}) => keys)), [objectGroups]);
    const panning = pan || spaceHeld;
    const actions = useSelectionActions({edits, level, floor: workingMap, tables: tables ?? EMPTY_TABLES, structures, decor, order,
        selection: multiple ? multiSelection : singleKey ? [singleKey] : [], movable: toolObjects, step: snapStep, roomWidth, roomHeight,
        can: {createTable: canCreateTable && !isError, deleteTable: canDeleteTable && !isError, updateFloor: canUpdateFloor},
        nextLabel: takeLabel, onSelect: selectKeys, onError: setError});
    const guideObjects = useMemo(() => canvasObjects(tables ?? [], structures, decor.filter(({type}) => !isAreaType(type)), true),
        [tables, structures, decor]);
    const collisions = useMemo(() => preview ? [] : findCollisions(solidObjects(layoutPreview?.tables ?? tables ?? [], structures, decor)),
        [preview, layoutPreview, tables, structures, decor]);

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
        cursor.set(null);
        setSelectedLevel(next);
    }


    function takeLabel() {
        const label = nextTableLabel(edits.tables ?? [], usedLabels.current);

        usedLabels.current.add(label);

        return label;
    }

    function clearSelection() {
        setToolSelection([]);
        setZoneAssignId(null);
        setSelectedStructureId(null);
        setSelectedDecorId(null);
        deselect();
    }

    function selectKeys(keys: CanvasKey[]) {
        clearSelection();

        if (keys.length !== 1 || toolMode === 'multi') setToolSelection(keys);
        else if (keys[0].startsWith('decor:')) setSelectedDecorId(keys[0].slice(6));
        else if (keys[0].startsWith('structure:')) setSelectedStructureId(keys[0].slice(10));
        else selectTable(keys[0].slice(6));

        if (!keys.length || toolMode === 'multi') return;
        setInspector(true);

        if (compact) setLibrary(false);
    }

    /** Clicking selects an object with its group. Shift, Ctrl and the Multi-select tool add to the selection or take away from it. */
    function pick(key: CanvasKey, adding: boolean = additive.current) {
        const together = expandGroups([key], objectGroups).filter((item) => toolKeys.has(item));

        if ((toolMode === 'multi' || adding) && !zoneAssignId) {
            if (!together.length) return;
            const current = multiple ? multiSelection : singleKey && toolKeys.has(singleKey) ? [singleKey] : [];

            selectKeys(current.includes(key) ? current.filter((item) => !together.includes(item)) : [...new Set([...current, ...together])]);
        } else if (together.length > 1 && !zoneAssignId) selectKeys(together);
        else if (key.startsWith('decor:')) selectDecor(key.slice(6));
        else if (key.startsWith('structure:')) selectStructure(key.slice(10));
        else if (tables?.some(({id}) => id === key.slice(6))) select(key.slice(6));
    }

    function selectArea({x, y, width, height}: ZoneRect) {
        const inside = toolObjects.filter((item) => boxesOverlap(item, {left: x, top: y, width, height})).map(({key}) => key);
        const adding = additive.current || toolMode === 'multi';
        const current = !adding ? [] : multiple ? multiSelection : singleKey ? [singleKey] : [];

        selectKeys([...new Set([...current, ...expandGroups(inside, objectGroups)])].filter((key) => toolKeys.has(key)));
    }

    const dragObjects = (key: CanvasKey) => multiSelection.includes(key) ? actions.selected :
        groupedKeys.has(key) ? actions.movingWith([key]) : [];

    useLayoutEffect(() => {
        structuresRef.current = structures;
    }, [structures]);

    // Selecting opens the properties and deselecting closes them. Set while rendering, so the panel is drawn once.
    const inspected = [singleKey, toolSelection.length || null].join();

    if (inspected !== lastInspected) {
        setLastInspected(inspected);
        setPropertiesOpen(!!singleKey || !!toolSelection.length);
    }

    // Redrawing the floor on every frame of the panel animation would make it stutter, so it is drawn once at its new size.
    const panels = useRef({library: showLibrary, inspector: showInspector});

    useLayoutEffect(() => {
        const previous = panels.current;

        panels.current = {library: showLibrary, inspector: showInspector};

        if (reducedMotion || !root.current?.clientWidth ||
            (previous.library === showLibrary && previous.inspector === showInspector)) return;
        canvas.current?.holdWidth(root.current.clientWidth - (showLibrary ? libraryPanel.current?.offsetWidth ?? 0 : 0) -
            (showInspector ? inspectorPanel.current?.offsetWidth ?? 0 : 0), PANEL_MS);
    }, [showLibrary, showInspector, reducedMotion]);

    function saveStructures(next: StructureElement[]) {
        structuresRef.current = next;
        edits.updateFloor({structureElements: next});
    }

    function selectStructure(id: string) {
        if (toolMode !== 'select') changeToolMode('select');
        clearSelection();
        setSelectedStructureId(id);
        setPan(false);
        setDrawStructureType(null);
        setInspector(true);

        if (compact) setLibrary(false);
    }

    function selectDecor(id: string) {
        if (toolMode !== 'select') changeToolMode('select');
        clearSelection();
        setSelectedDecorId(id);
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
        if (!canUpdateFloor || preview || decor.length >= MAX_DECOR) return;
        const {width, height} = DECOR_CATALOG[type];

        if (width > roomWidth || height > roomHeight) {
            setError('This object is too large for the floor.');

            return;
        }
        const center = point ?? canvas.current!.center();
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

    function placeStructure(type: StructureType, point?: CursorPosition) {
        if (!canUpdateFloor || preview || structuresRef.current.length >= MAX_STRUCTURES) return;
        const center = point ?? canvas.current!.center();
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

    useEditorShortcuts({
        enabled: !preview && !edits.busy && !layoutPreview && !zoneAssignId && !drawStructureType && toolMode !== 'measure',
        onEscape: () => {
            if (preview) setPreview(false);
            else if (zoneAssignId) setZoneAssignId(null);
            else if (toolMode !== 'select') changeToolMode('select');
            else if (drawStructureType) setDrawStructureType(null);
            else clearSelection();
        },
        onUndo: edits.undo, onRedo: edits.redo, onCopy: actions.copy, onPaste: actions.paste, onDuplicate: actions.duplicate,
        onSelectAll: () => selectKeys(toolObjects.map(({key}) => key)),
        onGroup: actions.group, onUngroup: actions.ungroup, onDelete: () => actions.remove(),
        onNudge: (x, y, fine) => actions.nudge(x * (fine ? 1 : snapStep), y * (fine ? 1 : snapStep)),
        onSpace: setSpaceHeld,
    });

    /** Also takes a table that was only just placed, which is not in `tables` until the next render. */
    function select(id: string) {
        if (zoneAssignId) {
            toggleTableInZone(zoneAssignId, id);

            return;
        }
        selectTable(id);
        setToolSelection([]);
        setSelectedStructureId(null);
        setSelectedDecorId(null);
        setInspector(true);

        if (compact) setLibrary(false);
    }

    function place(params: PlaceTableParams, center?: CursorPosition) {
        if (!floorMapId || !canCreateTable || preview || !tables || !venueId || isError) return;

        if ((edits.tables?.length ?? 0) >= MAX_TABLES) {
            setError(`A floor plan can contain at most ${MAX_TABLES} tables.`);

            return;
        }

        if (toolMode !== 'select') changeToolMode('select');
        const {shape, capacity, width, height} = params;
        const dims = getTableDimensions(shape, capacity, width, height);
        const point = center ?? canvas.current!.center();
        const round = shape === 'round';
        const desired = {
            x: snapToGrid(point.x - (round ? 0 : dims.width / 2), snapStep),
            y: snapToGrid(point.y - (round ? 0 : dims.height / 2), snapStep),
            ...dims, rotation: 0, round, roomWidth, roomHeight,
        };
        const obstacles = solidObjects([], structures, decor).map(({box}) => box);
        const position = center ? boundTable(desired) :
            findPlacement(desired, tables, snapStep, obstacles) ?? findPlacement(desired, tables, snapStep);

        if (!position) {
            setError('No space nearby. Drag a table from the library to choose its position.');

            return;
        }
        setError(null);
        setDrawStructureType(null);
        setPan(false);
        edits.create({floorMapId, venueId, label: takeLabel(), shape, capacity, width, height, rotation: 0, positionX: position.x, positionY: position.y}, select);
    }

    function drop(event: DragEvent<HTMLDivElement>) {
        event.preventDefault();
        const structure = event.dataTransfer.getData(STRUCTURE_DRAG_TYPE) as StructureType;
        const point = canvas.current!.toFloor(event.clientX, event.clientY);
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

    function exportFloor(format: FloorExportFormat) {
        setError(null);

        if (format !== 'json') setExportFormat(format);
        else if (edits.floor && edits.tables) {
            try {
                downloadFloorPlan(edits.floor, edits.tables);
            } catch (cause: unknown) {
                setError(toShownError(cause, 'export-floor'));
            }
        }
    }

    const currentKey = singleKey ?? '';
    const tableLocked = !!selectedTableId && !!lockedTableIds?.includes(selectedTableId);
    const index = order.indexOf(currentKey);
    const last = order.length - 1;

    function leave() {
        setLeaveDialog(false);

        if (onExit) onExit();
        else window.location.assign('/floor-maps');
    }

    function discard() {
        edits.discard();
        persistence.setError(null);
    }

    function exit() {
        if (edits.dirty) setLeaveDialog(true);
        else leave();
    }

    /** Everything the memoized panels and the canvas call. A plain function here would render all of them on each click. */
    const on = useStableHandlers({
        placeTable: place, placeDecor, placeStructure, selectDecor, setZoneVisibility, changeDecor, updateStructure,
        finishDrawing, finishZoneDraw, inspectDraw, selectArea, dragObjects, exit, exportFloor, discard,
        save: edits.save, undo: edits.undo, redo: edits.redo, updateTable: edits.update, updateFloor: edits.updateFloor,
        applyTableLayout: edits.applyTableLayout, importFile: persistence.importFile, arrange: actions.arrange, duplicate: actions.duplicate,
        changeLevel: (next: FloorLevel) => switchLevel(next),
        createZone: () => placeDecor('zone'),
        lockSelection: () => {actions.setLocked(actions.selected.map(({key}) => key), true); clearSelection();},
        clearMeasure: () => setMeasurePoints([]),
        drawStructure: (type: StructureType) => {
            if (toolMode !== 'select') changeToolMode('select');
            setDrawStructureType(drawStructureType ? null : type);
            setPan(false);
            setSelectedStructureId(null);
            setSelectedDecorId(null);
            deselect();

            if (compact) setLibrary(false);
        },
        toggleGrid: () => setGrid(!grid),
        togglePreview: () => {changeToolMode('select'); setPreview(!preview);},
        toggleLibrary: () => {
            setLibrary(!library);

            if (compact && !library) setInspector(false);
        },
        toggleInspector: () => {
            if (inspector) setZoneAssignId(null);
            setInspector(!inspector);

            if (compact && !inspector) setLibrary(false);
        },
        changePan: (mode: boolean) => {
            if (!mode && !pan && !drawStructureType && toolMode === 'select') return;
            changeToolMode('select');
            setPan(mode);
        },
        zoomIn: () => canvas.current?.zoomIn(),
        zoomOut: () => canvas.current?.zoomOut(),
        fitToScreen: () => canvas.current?.fitToScreen(),
        pickTable: (id: string) => pick(`table:${id}`),
        pickDecor: (id: string) => pick(`decor:${id}`),
        pickStructure: (id: string) => pick(`structure:${id}`),
        moveGroup: (key: CanvasKey, x: number, y: number) => actions.moveFrom(dragObjects(key), key, x, y),
        moveLayer: (destination: number) => actions.moveLayer(currentKey, destination),
        measure: (point: CursorPosition) => {
            const next = {x: Math.max(0, Math.min(roomWidth, snapToGrid(point.x, snapStep))),
                y: Math.max(0, Math.min(roomHeight, snapToGrid(point.y, snapStep)))};

            setMeasurePoints((previous) => previous.length === 2 ? [next] : [...previous, next]);
        },
        clickCanvas: (event: Parameters<typeof handleCanvasClick>[0]) => {
            if (zoneAssignId || (additive.current && toolMode === 'select')) return;
            handleCanvasClick(event);
            setSelectedStructureId(null);
            setSelectedDecorId(null);

            if (toolMode === 'select') setToolSelection([]);
        },
        writeFailed: (cause: unknown) => setError(toShownError(cause, 'save-floor')),
        deleteTable: (id: string) => actions.remove([`table:${id}`]),
        toggleTableLock: () => actions.setLocked([currentKey], !tableLocked),
        deselect,
    });
    const undo = edits.canUndo ? on.undo : undefined;
    const redo = edits.canRedo ? on.redo : undefined;
    const hasLevels = !!activeMap?.secondLevel;
    const levels = useMemo(() => hasLevels ? {level, onChange: on.changeLevel} : undefined, [hasLevels, level, on]);
    const zoomLabel = useMemo(() => <ZoomPercent value={zoomPercent}/>, [zoomPercent]);
    const canReorder = canUpdateFloor && !!(selectedDecor || selectedStructure || canUpdateTable) && index >= 0;
    const orderLocked = edits.busy || isError || isLoading || !!selectedStructure?.locked || !!selectedDecor?.locked || tableLocked;
    const layerControls = useMemo(() => canReorder &&
        <LayerOrderControls index={index} last={last} disabled={orderLocked} onMove={on.moveLayer}/>, [canReorder, index, last, orderLocked, on]);

    return <DraftTablesContext.Provider value={tables}><Box ref={root} sx={{display: 'grid', height: '100dvh', overflow: 'hidden', bgcolor: 'background.default',
        gridTemplateAreas: '"header header header" "notice notice notice" "library tools inspector" "library canvas inspector" "library footer inspector"',
        gridTemplateRows: 'auto auto auto minmax(0,1fr) auto',
        gridTemplateColumns: `${showLibrary ? LIBRARY_WIDTH : '0px'} minmax(0,1fr) ${showInspector ? INSPECTOR_WIDTH : '0px'}`,
        transition: `grid-template-columns ${PANEL_MS}ms ease`,
        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
    }}>
        <FloorEditorTopBar levels={levels} floorMapId={floorMapId} floorName={workingMap?.name ?? ''} isGridVisible={grid}
            isPreviewMode={preview} zoomPercent={zoomLabel} saveState={edits.busy || persistence.busy ? 'saving' : edits.dirty ? 'unsaved' : 'saved'}
            onSave={on.save} onDiscard={on.discard} dirty={edits.dirty} canRenameFloor={false} onFloorNameChange={NO_OP}
            onGridToggle={on.toggleGrid} onPreviewToggle={on.togglePreview}
            onZoomIn={on.zoomIn} onZoomOut={on.zoomOut} onFitToScreen={on.fitToScreen} onExit={on.exit}
            canExportFile={!edits.dirty} onExport={tables && !isError && !isLoading && !exportFormat ? on.exportFloor : undefined}
            onImport={!edits.dirty && canCreateFloor && canCreateTable && onImported ? on.importFile : undefined}
            panMode={pan} drawing={!!drawStructureType || toolMode !== 'select'} onPanMode={on.changePan}
            onUndo={undo} onRedo={redo} libraryOpen={showLibrary} inspectorOpen={showInspector}
            onLibraryToggle={!preview && !readOnly ? on.toggleLibrary : undefined} onInspectorToggle={on.toggleInspector}/>
        <Box sx={{gridArea: 'notice'}}>
            {readOnly && <Box data-testid='floor-editor-read-only'><PageInfoBanner>
                You are viewing this floor plan in read-only mode. Ask an administrator if you need to add, move or remove tables.
            </PageInfoBanner></Box>}
            {tablesError && <ErrorBanner error={toAppError(tablesError, 'load-tables')}/>}
            {error && <ErrorBanner error={error} onClose={() => setError(null)}/>}
            {edits.error && <ErrorBanner error={edits.error}/>}
            {persistence.error && !edits.dirty && <ErrorBanner error={persistence.error} onClose={() => persistence.setError(null)}/>}
        </Box>
        {!preview && !readOnly && <Box inert={!library || edits.busy} aria-hidden={!library}
            sx={{gridArea: 'library', minWidth: 0, minHeight: 0, overflow: 'hidden'}}>
          <Box ref={libraryPanel} sx={{width: LIBRARY_WIDTH, height: '100%'}}>
                <LibrarySidebar floorMapId={floorMapId} onPlaceTable={on.placeTable} canCreateTable={canCreateTable} onPlaceDecor={on.placeDecor}
                zones={zones} zoneTables={tables ?? EMPTY_TABLES} selectedZoneId={selectedDecorId}
                onCreateZone={on.createZone} onSelectZone={on.selectDecor} onZoneVisibility={on.setZoneVisibility}
                canUpdateFloor={canUpdateFloor} onPlaceStructure={on.placeStructure}
                toolMode={toolMode} selectedToolCount={actions.selected.length} onToolMode={changeToolMode}
                onLayoutAction={on.arrange} onLockSelection={on.lockSelection} canLockSelection={canUpdateFloor && !!actions.selected.length}
                onClearMeasure={on.clearMeasure} measureActive={!!measurePoints.length} snap={snap} onSnapChange={setSnap}
                activeStructureTool={drawStructureType ? 'draw' : pan ? undefined : selectedStructure?.type} onDrawStructure={on.drawStructure}/>
          </Box>
        </Box>}
        <Box inert={edits.busy} sx={{gridArea: 'canvas', minWidth: 0, minHeight: 0, overflow: 'hidden', position: 'relative'}}
            onPointerDownCapture={(event) => {additive.current = event.shiftKey || event.ctrlKey || event.metaKey;}}
            onDragOver={(event) => {if (event.dataTransfer.types.includes(FLOOR_DRAG_TYPE) || event.dataTransfer.types.includes(DECOR_DRAG_TYPE) ||
                event.dataTransfer.types.includes(STRUCTURE_DRAG_TYPE)) event.preventDefault();}} onDrop={drop}>
            <EditorCanvas ref={canvas} level={level} zoomPercent={zoomPercent} editor eventId={eventId} floorMapId={floorMapId} venueId={venueId}
                multiSelectedKeys={multiple ? multiSelection : undefined} dragObjects={on.dragObjects} groupedKeys={groupedKeys}
                onGroupMove={on.moveGroup} lockedTableIds={lockedTableIds} guideObjects={guideObjects}
                collisions={collisions} onMarquee={toolObjects.length && !layoutPreview ? on.selectArea : undefined}
                measureMode={toolMode === 'measure'} measurePoints={measurePoints} onMeasurePoint={on.measure}
                layoutTables={layoutPreview?.tables}
                zoneDrawing={!!zoneAssignId} inspectZoneDraw={on.inspectDraw} onZoneDraw={on.finishZoneDraw}
                structureElements={structures} decorElements={decor} selectedDecorId={selectedDecorId}
                onDecorSelect={canUpdateFloor ? on.pickDecor : undefined} onDecorChange={canUpdateFloor ? on.changeDecor : undefined}
                objectOrder={objectOrder} selectedStructureId={selectedStructureId}
                onStructureSelect={canUpdateFloor ? on.pickStructure : undefined}
                onStructureChange={canUpdateFloor ? on.updateStructure : undefined} drawStructureType={drawStructureType} onDrawStructure={on.finishDrawing}
                gridStep={step} snapStep={snapStep} selectedTableId={pan ? undefined : selectedTableId ?? undefined}
                highlightedTableIds={zoneAssignId && selectedDecor ? zoneData(selectedDecor).tableIds : layoutPreview?.highlightedIds}
                onTableClick={pan ? undefined : on.pickTable} onCanvasClick={on.clickCanvas}
                panBoundsConfig={bounds} showGrid={grid} previewMode={preview}
                backgroundColor={backgroundColor} onMouseMove={showCursor ? cursor.set : undefined} onTableWriteError={on.writeFailed}
                interactive={canUpdateTable && !isError && !zoneAssignId && !layoutPreview} panMode={panning} onEditTable={on.updateTable}
                roomWidth={roomWidth} roomHeight={roomHeight}/>
        </Box>
        <LiveStatusBar overlapCount={collisions.filter(({key}) => key.startsWith('table:')).length} cursor={cursor} zoomPercent={zoomPercent}
            floorName={activeMap?.name} tableCount={placed.length} snap={snap} onSnapChange={preview ? undefined : setSnap}/>
        {!preview && <Box inert={!inspector || edits.busy} aria-hidden={!inspector}
            sx={{gridArea: 'inspector', minWidth: 0, minHeight: 0, overflow: 'hidden'}}>
          <Box ref={inspectorPanel} sx={{width: INSPECTOR_WIDTH, height: '100%', overflowX: 'hidden', overflowY: 'auto', scrollbarWidth: 'none',
            '&::-webkit-scrollbar': {display: 'none'}, bgcolor: 'background.paper', borderLeft: 1, borderColor: 'borderPrimary'}}>
            {workingMap && <FloorSettings floor={workingMap} selected={!!selectedStructure || !!selectedTableId || !!selectedDecor}
                canEdit={canUpdateFloor} onChange={on.updateFloor}/>}
            <InspectorSection title='Properties' open={propertiesOpen} onToggle={() => setPropertiesOpen(!propertiesOpen)}>
            {multiple && multiSelection.length > 0 ?
                <SelectionPanel count={multiSelection.length} canEditFloor={canUpdateFloor} canDuplicate={canCreateTable || canUpdateFloor}
                    canDelete={canDeleteTable || canUpdateFloor} canGroup={actions.canGroup} canUngroup={actions.canUngroup}
                    onGroup={actions.group} onUngroup={actions.ungroup} onDuplicate={actions.duplicate} onDelete={() => actions.remove()}
                    onLock={() => {actions.setLocked(multiSelection, true); clearSelection();}} onReorder={actions.reorder}/> :
            selectedDecor && canUpdateFloor ?
                <DecorInspector key={selectedDecor.id} element={selectedDecor} layerControls={layerControls}
                    zoneControls={isAreaType(selectedDecor.type) ? <ZoneInspector element={selectedDecor} zones={zones}
                        tables={tables ?? []} assigning={zoneAssignId === selectedDecor.id} onChange={changeDecor}
                        onToggleTable={toggleTableInZone} onAssignMode={setZoneAssignId}/> : undefined}
                    roomWidth={roomWidth} roomHeight={roomHeight} onChange={changeDecor} onDuplicate={actions.duplicate}
                    onDelete={() => actions.remove()} onClose={() => {setZoneAssignId(null); setSelectedDecorId(null);}}/> :
            selectedStructure && canUpdateFloor ?
                <StructureInspector key={selectedStructureId} selected={selectedStructure} layerControls={layerControls}
                    elements={structures} onChange={updateStructure} onDelete={() => actions.remove()} onDuplicate={actions.duplicate}
                    onClose={() => setSelectedStructureId(null)} roomWidth={roomWidth} roomHeight={roomHeight}/> :
            <><PropertiesPanel contentOnly hideFloorSettings tableId={selectedTableId ?? undefined} floorMapId={floorMapId} gridStep={snapStep} layerControls={layerControls}
                roomWidth={roomWidth} roomHeight={roomHeight} backgroundColor={backgroundColor} onClose={on.deselect}
                canUpdateFloor={canUpdateFloor} canUpdateTable={canUpdateTable && !isError && !tableLocked} canDeleteTable={canDeleteTable && !isError && !tableLocked}
                onUpdateTable={on.updateTable} onDeleteTable={on.deleteTable} onUpdateFloor={on.updateFloor}
                onDuplicate={on.duplicate} canDuplicate={canCreateTable && !!selected} locked={tableLocked}
                onToggleLock={canUpdateFloor && canUpdateTable && !isError ? on.toggleTableLock : undefined}
                busy={edits.busy} onUndo={undo} onRedo={redo}/>
                {!selectedTableId && <Typography variant='body2' color='text.secondary' sx={{px: 2}}>Select an element to view its properties.</Typography>}</>}
            </InspectorSection>
            {(canCreateTable || canUpdateTable) && <TableLayoutPanel key={level} allTables={edits.tables} tables={tables ?? EMPTY_TABLES} selectedId={selectedTableId}
                roomWidth={roomWidth} roomHeight={roomHeight} canCreate={canCreateTable && !isError && !isLoading}
                canUpdate={canUpdateTable && !isError && !isLoading} onPreview={setLayoutPreview} onApply={on.applyTableLayout}/>}
            <InspectorSection title='Layers' open={layersOpen} onToggle={() => setLayersOpen(!layersOpen)}>
                {layersOpen && <LayersPanel order={order} tables={tables ?? EMPTY_TABLES} structures={structures} decor={decor}
                    selection={multiple ? multiSelection : [currentKey]} groupedKeys={groupedKeys} isLocked={actions.isLocked}
                    canEdit={canUpdateFloor && !isError} canSelect={(key) => canUpdateFloor || key.startsWith('table:')}
                    onSelect={(key, adding) => adding ? pick(key, true) : selectKeys([key])}
                    onLock={(key, locked) => actions.setLocked([key], locked)} onMove={actions.moveLayer}/>}
            </InspectorSection>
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
        {exportFormat && edits.floor && edits.tables && <FloorImageExport format={exportFormat} floor={edits.floor} tables={edits.tables}
            level={level} onDone={(cause) => {
                setExportFormat(null);
                setError(cause ?? null);
            }}/>}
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
                    Leave the floor editor? Your unsaved changes will be lost.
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
