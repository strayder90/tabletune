import {useEffect, useRef} from 'react';
import type Konva from 'konva';
import {Box} from '@mui/material';

import type {FloorMap, Table} from '@/types/firestore';
import {downloadFile} from '@/utils/download';
import {floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import type {CanvasViewportRef, FloorImageFormat} from '@modules/floorEditor/types';
import {floorPdf, floorPng, type FloorPicture} from '@modules/floorEditor/utils/floorImage';
import {getPositionedTables} from '@modules/floorEditor/utils/tableUtils';
import {useStableCallback} from '@/hooks/useStableCallback';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {FirestoreServiceError} from '@/services/errors';

import FloorCanvas from './FloorCanvas';

interface Props {
    format: FloorImageFormat;
    floor: FloorMap;
    tables: Table[];
    /** The floor on screen. */
    level: FloorLevel;
    onDone: (error?: ShownError | null) => void;
}

const READY_CHECK_MS = 30;
const READY_TIMEOUT_MS = 5000;
const NO_OP = () => {};
const ORIGIN = {x: 0, y: 0};
const IDENTITY = {x: 0, y: 0, scale: 1};

/**
 * Draws the floor once out of sight, downloads it and reports back.
 *
 * It uses the editor's own canvas in preview mode, so a picture never shows the grid, a selection or the current zoom.
 */
export function FloorImageExport({format, floor, tables, level, onDone}: Props) {
    const levels: FloorLevel[] = format === 'pdf' && floor.secondLevel ? [1, 2] : [level];
    const stages = useRef(new Map<FloorLevel, Konva.Stage | null>());

    const isReady = useStableCallback(() => levels.every((item) => {
        const drawn = stages.current.get(item)?.find((node: Konva.Node) => node.id().startsWith('canvas-table:')).length;

        return drawn === getPositionedTables(tablesAtLevel(tables, item)).length;
    }));

    const download = useStableCallback(async () => {
        try {
            const pictures: FloorPicture[] = levels.map((item) => ({
                stage: stages.current.get(item)!, layout: floorAtLevel(floor, item),
                title: floor.secondLevel ? `${floor.name} – Floor ${item}` : floor.name,
            }));

            downloadFile(await (format === 'pdf' ? floorPdf(pictures) : floorPng(pictures[0])),
                format === 'pdf' ? floor.name : pictures[0].title, format);
            onDone();
        } catch (cause: unknown) {
            onDone(toShownError(cause, 'export-floor'));
        }
    });

    useEffect(() => {
        const started = Date.now();
        const timer = setInterval(() => {
            if (isReady()) {
                clearInterval(timer);
                void download();
            } else if (Date.now() - started > READY_TIMEOUT_MS) {
                clearInterval(timer);
                onDone(toShownError(new FirestoreServiceError('floor/image-failed', 'The floor was not drawn in time.'), 'export-floor'));
            }
        }, READY_CHECK_MS);

        return () => clearInterval(timer);
    // One export per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return <Box aria-hidden inert sx={{position: 'fixed', left: -10, top: 0, width: 1, height: 1, overflow: 'hidden'}}>
        {levels.map((item) => <LevelCanvas key={item} floor={floorAtLevel(floor, item)} tables={tablesAtLevel(tables, item)}
            onStage={(stage) => {stages.current.set(item, stage);}}/>)}
    </Box>;
}

function LevelCanvas({floor, tables, onStage}: {floor: FloorMap; tables: Table[]; onStage: (stage: Konva.Stage | null) => void}) {
    const stage = useRef<Konva.Stage | null>(null);
    const viewport = useRef<CanvasViewportRef>({scale: 1, position: ORIGIN, containerSize: {width: 1, height: 1}});
    const transform = useRef(IDENTITY);
    const {canvasWidth, canvasHeight} = floor;

    useEffect(() => {
        onStage(stage.current);
    });

    return <FloorCanvas editor previewMode showGrid={false} interactive={false} floorMapId={floor.id} venueId={floor.venueId} eventId=''
        layoutTables={tables} structureElements={floor.structureElements} decorElements={floor.decorElements} objectOrder={floor.objectOrder}
        backgroundColor={floor.backgroundColor} gridStep={floor.gridStep} roomWidth={canvasWidth} roomHeight={canvasHeight}
        panBoundsConfig={{roomWidth: canvasWidth, roomHeight: canvasHeight, padding: 0}}
        canvasViewportRef={viewport} stageRef={stage} canvasContainerRef={NO_OP} containerWidth={1} containerHeight={1}
        scale={1} position={ORIGIN} handleWheel={NO_OP} handleDragEnd={NO_OP} handleDragStart={NO_OP} isDragging={false}
        transformRef={transform} commitTransform={NO_OP}/>;
}
