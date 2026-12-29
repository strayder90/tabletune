import React, {useMemo} from 'react';
import {Box, Typography} from '@mui/material';
import {alpha, type SxProps, type Theme} from '@mui/material/styles';

import StructurePreview from '@modules/floorEditor/components/StructurePreview';
import {DecorThumbnail} from '@modules/floorEditor/components/DecorThumbnail';
import {ZonePreview} from '@modules/floorEditor/components/ZonePreview';
import {zoneBounds} from '@modules/floorEditor/utils/zoneGeometry';
import {isAreaType} from '@/utils/floorAreas';
import {
    CHAIR_SURFACE,
    DEFAULT_STATUS_COLORS,
    HIGHLIGHT_BLINK,
    TABLE_SURFACE,
    getTableSeats,
    getCornerRadius,
    getOnFloorMapTables,
    getTableDimensions,
    tableFootprint,
} from '@modules/floorEditor/utils/tableUtils';
import type {FloorMap, Table, TableStatus} from '@/types/firestore';
import {floorOrder} from '@/utils/floorOrder';

/** How far the highlight sticks out around a table. */
const HIGHLIGHT_REACH = 5;

interface FloorDrawingProps {
    /** One floor: use `floorAtLevel` and `tablesAtLevel` for a map with two. */
    floorMap: FloorMap;
    tables: Table[];
    statusMap?: Record<string, TableStatus>;
    /** Pixels on screen per pixel of the floor plan. */
    scale: number;
    /** False for a thumbnail, where text would not be readable. */
    showLabels?: boolean;
    /** Tables that blink red, like a found table on the interactive floor. */
    highlightedTableIds?: string[];
    sx?: SxProps<Theme>;
}

/** A still picture of a floor in plain HTML, for places that don't need the interactive canvas. */
function FloorDrawing({floorMap, tables, statusMap, scale, showLabels = true, highlightedTableIds, sx = {}}: FloorDrawingProps) {
    const {canvasWidth, canvasHeight} = floorMap;
    const boxHeight = canvasHeight * scale;
    const structures = floorMap.structureElements;
    const decor = useMemo(() => floorMap.decorElements?.flatMap((element) => {
        if (!isAreaType(element.type)) return [element];

        if (element.zone?.visible === false) return [];
        const bounds = zoneBounds(element, tables, canvasWidth, canvasHeight);

        return [bounds ? {...element, ...bounds, rotation: 0} : element];
    }), [floorMap.decorElements, tables, canvasWidth, canvasHeight]);

    // Canvas-visible tables (anchor-corrected) + content bounding-box centering.
    // Memoized because the dashboard re-renders on its 30s tick.
    const {positionedTables, offsetX, offsetY} = useMemo(() => {
        const empty = {positionedTables: [], offsetX: 0, offsetY: 0};

        if (scale <= 0) return empty;

        const rects: Array<{
            id: string;
            label: string;
            colors: (typeof DEFAULT_STATUS_COLORS)[TableStatus];
            width: number;
            height: number;
            borderRadius: string;
            borderWidth: number;
            seats: ReturnType<typeof getTableSeats>;
            bounds: ReturnType<typeof tableFootprint>;
            round: boolean;
            rotation: number;
            x0: number;
            y0: number;
        }> = [];

        // Draw exactly the set the floor page renders: positioned AND
        // intersecting the canvas rectangle (off-canvas tables excluded).
        const visibleTables = getOnFloorMapTables(tables, canvasWidth, canvasHeight);

        for (const table of visibleTables) {
            const status = statusMap?.[table.id] ?? 'free';
            const colors = DEFAULT_STATUS_COLORS[status];
            const dimensions = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
            const isRound = table.shape === 'round';

            rects.push({
                id: table.id,
                label: table.label,
                colors,
                seats: getTableSeats(table, dimensions.width, dimensions.height),
                width: dimensions.width,
                height: dimensions.height,
                borderRadius: isRound ? '50%' : `${getCornerRadius(table.shape) * scale}px`,
                // Parity with TableShape.tsx:43 — active status 3px, free 2px,
                // scaled by the stage transform (min 1px so borders stay visible).
                borderWidth: Math.max(1, Math.round((status !== 'free' ? 3 : 2) * scale)),
                bounds: tableFootprint({...dimensions, round: isRound, rotation: table.rotation ?? 0}),
                round: isRound,
                rotation: table.rotation ?? 0,
                x0: table.positionX,
                y0: table.positionY,
            });
        }

        // Walls count as content too, otherwise centring the tables can push a wall out of the frame.
        const boxes = [
            ...rects.map((rect) => ({x: rect.x0, y: rect.y0, bounds: rect.bounds})),
            ...(structures ?? []).map((item) => ({x: item.x, y: item.y, bounds: tableFootprint({...item, round: false})})),
            ...(decor ?? []).map((item) => ({x: item.x, y: item.y, bounds: tableFootprint({...item, round: false})})),
        ];

        if (boxes.length === 0) return empty;

        const contentMinX = Math.min(...boxes.map(({x, bounds}) => x + bounds.offsetX));
        const contentMinY = Math.min(...boxes.map(({y, bounds}) => y + bounds.offsetY));
        const contentMaxX = Math.max(...boxes.map(({x, bounds}) => x + bounds.offsetX + bounds.width));
        const contentMaxY = Math.max(...boxes.map(({y, bounds}) => y + bounds.offsetY + bounds.height));
        const contentWidth = contentMaxX - contentMinX;
        const contentHeight = contentMaxY - contentMinY;
        // Center content within the frame (width = canvasWidth × scale), not
        // the full card — containerSize.width only gates scale above.
        const offsetX = ((canvasWidth - contentWidth) / 2 - contentMinX) * scale;
        const offsetY = (boxHeight - contentHeight * scale) / 2 - contentMinY * scale;

        const placed = rects.map((rect) => ({
            id: rect.id,
            label: rect.label,
            colors: rect.colors,
            seats: rect.seats,
            anchorX: rect.x0 * scale + offsetX,
            anchorY: rect.y0 * scale + offsetY,
            width: rect.width * scale,
            height: rect.height * scale,
            left: (rect.x0 - (rect.round ? rect.width / 2 : 0)) * scale + offsetX,
            top: (rect.y0 - (rect.round ? rect.height / 2 : 0)) * scale + offsetY,
            transform: `rotate(${rect.rotation}deg)`,
            transformOrigin: rect.round ? 'center' : 'top left',
            borderRadius: rect.borderRadius,
            borderWidth: rect.borderWidth,
        }));

        return {positionedTables: placed, offsetX, offsetY};
    }, [tables, structures, decor, statusMap, scale, boxHeight, canvasWidth, canvasHeight]);
    const stack = new Map(floorOrder(structures ?? [], positionedTables.map(({id}) => id),
        floorMap.objectOrder, decor).map((key, index) => [key, index]));

    return (
        <Box
            role='img'
            aria-label={`Floor preview: ${floorMap.name}`}
            sx={[{
                isolation: 'isolate',
                position: 'relative',
                width: '100%',
                maxWidth: canvasWidth * scale,
                height: boxHeight,
                border: '1px solid',
                borderColor: 'borderPrimary',
                borderRadius: 2,
                overflow: 'hidden',
                backgroundColor: floorMap.backgroundColor,
            }, ...(Array.isArray(sx) ? sx : [sx])]}
        >
            {(structures ?? []).map((element) => (
                <StructurePreview
                    key={element.id}
                    element={element}
                    scale={scale}
                    left={element.x * scale + offsetX}
                    top={element.y * scale + offsetY}
                    zIndex={stack.get('structure:' + element.id)}
                />
            ))}
            {(decor ?? []).map((element) => <Box key={element.id} sx={{
                position: 'absolute', pointerEvents: 'none',
                left: element.x * scale + offsetX, top: element.y * scale + offsetY,
                width: element.width * scale, height: element.height * scale,
                transform: `rotate(${element.rotation}deg)`, transformOrigin: 'top left',
                zIndex: stack.get('decor:' + element.id),
            }}>{isAreaType(element.type) ? <ZonePreview element={element}/> :
                <DecorThumbnail type={element.type} element={element} stretch/>}</Box>)}
            {/* Empty state gates on the on-floor set, not the raw
                doc count: a map with docs but zero tables intersecting
                the canvas renders the notice instead of a blank frame.
                Render this with labels only after the tables have loaded,
                so the notice never flashes mid-load. */}
            {getOnFloorMapTables(tables, canvasWidth, canvasHeight).length === 0 && !decor?.length && !structures?.length ? (
                <Box
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    {showLabels && <Typography variant='body2' sx={{color: ({palette}) => palette.mode === 'light' ? palette.getContrastText(floorMap.backgroundColor || palette.background.paper) : palette.text.disabled}}>
                        {'No tables on this floor map'}
                    </Typography>}
                </Box>
            ) : (
                positionedTables.map((table) => (
                    <React.Fragment key={table.id}>
                        <div aria-hidden='true' style={{
                            zIndex: stack.get('table:' + table.id),
                            position: 'absolute', pointerEvents: 'none',
                            left: table.anchorX, top: table.anchorY,
                            transformOrigin: 'top left', transform: `${table.transform} scale(${scale})`,
                        }}>
                            {table.seats.map((seat, index) => (
                                <span key={index} data-seat={seat.fill ? 'booth' : 'chair'} style={{
                                    position: 'absolute', boxSizing: 'border-box',
                                    left: seat.x - seat.offsetX, top: seat.y - seat.offsetY,
                                    width: seat.width, height: seat.height,
                                    transform: `rotate(${seat.rotation}deg)`,
                                    border: `${seat.strokeWidth}px solid ${seat.stroke}`,
                                    borderRadius: Array.isArray(seat.cornerRadius)
                                        ? seat.cornerRadius.map((radius) => radius + 'px').join(' ') : seat.cornerRadius,
                                    background: seat.fill ?? `linear-gradient(${CHAIR_SURFACE.top}, ${CHAIR_SURFACE.middle} 18%, ${CHAIR_SURFACE.bottom})`,
                                }}/>
                            ))}
                        </div>
                        <Box
                            aria-hidden='true'
                            sx={{
                                position: 'absolute',
                                left: table.left,
                                zIndex: stack.get('table:' + table.id),
                                transform: table.transform,
                                transformOrigin: table.transformOrigin,
                                top: table.top,
                                width: table.width,
                                height: table.height,
                                borderWidth: ({palette}) => palette.mode === 'light' && !statusMap
                                    ? Math.max(1, TABLE_SURFACE.strokeWidth * scale) : table.borderWidth,
                                borderStyle: 'solid',
                                borderColor: ({palette}) => palette.mode === 'light' && !statusMap
                                    ? TABLE_SURFACE.stroke : table.colors.stroke,
                                backgroundColor: table.colors.fill,
                                backgroundImage: `linear-gradient(${TABLE_SURFACE.top}, ${TABLE_SURFACE.bottom})`,
                                boxShadow: `0 ${3 * scale}px ${5 * scale}px rgba(4,9,18,0.6)`,
                                borderRadius: table.borderRadius,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                px: showLabels ? 0.5 : 0,
                            }}
                        >
                            {highlightedTableIds?.includes(table.id) && <Box
                                data-testid={`highlight-${table.id}`}
                                sx={({palette}) => ({
                                    position: 'absolute',
                                    inset: `${-HIGHLIGHT_REACH - table.borderWidth}px`,
                                    border: '2px solid',
                                    borderColor: 'error.light',
                                    borderRadius: table.borderRadius === '50%' ? '50%' : `calc(${table.borderRadius} + ${HIGHLIGHT_REACH}px)`,
                                    bgcolor: alpha(palette.error.light, 0.5),
                                    boxShadow: `0 0 12px ${palette.error.light}`,
                                    '@keyframes tableBlink': {to: {opacity: HIGHLIGHT_BLINK.lowOpacity}},
                                    animation: `tableBlink ${HIGHLIGHT_BLINK.seconds}s ease-in-out infinite alternate`,
                                    '@media (prefers-reduced-motion: reduce)': {animation: 'none'},
                                })}
                            />}
                            {showLabels && <Typography
                                sx={{
                                    position: 'relative',
                                    color: table.colors.text,
                                    fontWeight: 600,
                                    fontSize: `${Math.max(8, TABLE_SURFACE.labelSize * scale)}px`,
                                    lineHeight: 1.2,
                                    textAlign: 'center',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {table.label}
                            </Typography>}
                        </Box>
                    </React.Fragment>
                ))
            )}
        </Box>
    );
}

export default FloorDrawing;
