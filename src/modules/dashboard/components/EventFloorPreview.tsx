import React, {useMemo} from 'react';
import {Box, Button, Divider, Paper, Stack, Typography} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';

import type {EventFloorPreviewProps, FloorStatusCounts} from '@modules/dashboard/types';
import StructurePreview from '@modules/floorEditor/components/StructurePreview';
import {DecorThumbnail} from '@modules/floorEditor/components/DecorArtwork';
import {ZonePreview} from '@modules/floorEditor/components/ZonePreview';
import {zoneBounds} from '@modules/floorEditor/utils/zoneGeometry';
import {isAreaType} from '@/utils/floorAreas';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';
import {
    CHAIR_SURFACE,
    DEFAULT_STATUS_COLORS,
    TABLE_SURFACE,
    getTableSeats,
    getCornerRadius,
    getOnFloorMapTables,
    getTableDimensions,
    tableFootprint,
} from '@modules/floorEditor/utils/tableUtils';
import {countFloorStatuses, TABLE_STATUS_LABELS} from '@modules/dashboard/utils/dashboardOverview';
import type {TableStatus} from '@/types/firestore';
import {floorOrder} from '@/utils/floorOrder';
import {floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';

// Preview height cap (px) — bounds tall canvas ratios on wide layouts so the
// dashboard preview stays compact. Exported for tests (single source of truth).
export const PREVIEW_MAX_HEIGHT = 600;

const LEGEND_STATUSES: TableStatus[] = ['free', 'reserved', 'occupied'];

function EventFloorPreview({floorMap: map, tables: allTables, statusMap, onOpenFloor}: EventFloorPreviewProps): React.JSX.Element {
    const [selection, setSelection] = React.useState<{id: string; level: FloorLevel}>();
    const level = map?.secondLevel && selection?.id === map.id ? selection.level : 1;
    const floorMap = map && floorAtLevel(map, level);
    const tables = useMemo(() => tablesAtLevel(allTables, level), [allTables, level]);
    const containerSize = useContainerSize();
    const canvasWidth = floorMap?.canvasWidth ?? 0;
    const canvasHeight = floorMap?.canvasHeight ?? 0;
    const hasValidDimensions = canvasWidth > 0 && canvasHeight > 0;
    const scale = containerSize.width > 0 && hasValidDimensions
        ? Math.min(MAX_ZOOM, containerSize.width / canvasWidth, PREVIEW_MAX_HEIGHT / canvasHeight)
        : 0;
    // Frame box height derived from canvas × scale (scale already caps the
    // height via PREVIEW_MAX_HEIGHT) — NEVER containerSize.height (mock
    // returns height 0; scale-derived height is deterministic).
    const boxHeight = containerSize.width > 0 && hasValidDimensions
        ? canvasHeight * scale
        : 0;
    // Frame hugs the scaled canvas width — 100% capped at canvasWidth × scale
    // (max-width; `min(100%, Npx)` is behaviorally identical but happy-dom
    // drops min() declarations, leaving the frame width untestable). Portrait
    // floor maps therefore don't leave a giant empty band in a wide card.
    // Falls back to 0 before the container is measured (scale 0 → boxHeight
    // 0 → invisible either way).
    const frameWidth = containerSize.width > 0 && hasValidDimensions ? canvasWidth * scale : 0;
    const counts = countFloorStatuses(tables, statusMap, canvasWidth, canvasHeight);

    const structures = floorMap?.structureElements;
    const decor = useMemo(() => floorMap?.decorElements?.flatMap((element) => {
        if (!isAreaType(element.type)) return [element];

        if (element.zone?.visible === false) return [];
        const bounds = zoneBounds(element, tables, canvasWidth, canvasHeight);

        return [bounds ? {...element, ...bounds, rotation: 0} : element];
    }), [floorMap?.decorElements, tables, canvasWidth, canvasHeight]);

    // Canvas-visible tables (anchor-corrected) + content bounding-box centering.
    // Memoized because the component re-renders on the dashboard's 30s tick.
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
            const status = statusMap[table.id] ?? 'free';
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
        floorMap?.objectOrder, decor).map((key, index) => [key, index]));

    return (
        <Paper
            ref={containerSize.ref}
            elevation={0}
            sx={{
                p: 2,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                backgroundColor: 'backgroundSurface',
            }}
        >
            <Stack spacing={1.5}>
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center', gap: 1}}>
                    <Typography
                        variant='subtitle1'
                        sx={{
                            color: 'text.primary',
                            fontWeight: 600,
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {'FLOOR PREVIEW'}
                    </Typography>
                    {onOpenFloor && <Button
                        variant='contained'
                        size='medium'
                        startIcon={<ChevronRight />}
                        onClick={() => onOpenFloor(level)}
                        sx={{
                            whiteSpace: 'nowrap',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            px: 2.5,
                            background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                            boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                            '&:hover': {
                                background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                            },
                            textTransform: 'none' as const,
                            flexShrink: 0,
                        }}
                    >
                        {'Open Floor Map'}
                    </Button>}
                </Stack>
                <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                {map?.secondLevel && <Box sx={{display: 'flex', justifyContent: 'flex-end'}}>
                    <FloorLevelSwitch level={level} onChange={(next) => setSelection({id: map.id, level: next})} fullWidth/>
                </Box>}

                {!floorMap || !hasValidDimensions ? (
                    <FloorMapNotice />
                ) : (
                    <Box
                        // Flex centering wrapper — centers the map frame in the card regardless of the
                        // parent Stack's alignment context. width:'100%' is a definite cross-size (beats
                        // both stretch and any hypothetical center), alignSelf:'stretch' covers auto-size
                        // cases, and justifyContent:'center' centers the maxWidth-capped frame on the
                        // flex main axis. The frame's own mx:'auto' remains as a redundant safeguard.
                        sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignSelf: 'stretch',
                            width: '100%',
                            minWidth: 0,
                        }}
                    >
                        <Box
                            role='img'
                            aria-label={`Floor preview: ${floorMap.name}`}
                            sx={{
                                isolation: 'isolate',
                                position: 'relative',
                                width: '100%',
                                maxWidth: frameWidth,
                                mx: 'auto',
                                // mb 28px centers the frame in the card: above = header row
                                // (medium button ~36px) + 12px gap + 1px divider + 12px gap = 61px,
                                // below = 12px gap + legend ~20px = 32px → 61 − 32 = 29px ≈ spacing(3.5)
                                // (sub-pixel off, acceptable).
                                mb: 3.5,
                                height: boxHeight,
                                border: '1px solid',
                                borderColor: 'borderPrimary',
                                borderRadius: 2,
                                overflow: 'hidden',
                                backgroundColor: floorMap.backgroundColor,
                            }}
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
                                The parent Dashboard only renders this component after
                                loading resolves, so the notice never flashes mid-load. */}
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
                                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                                        {'No tables on this floor map'}
                                    </Typography>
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
                                                borderWidth: table.borderWidth,
                                                borderStyle: 'solid',
                                                borderColor: table.colors.stroke,
                                                backgroundColor: table.colors.fill,
                                                backgroundImage: `linear-gradient(${TABLE_SURFACE.top}, ${TABLE_SURFACE.bottom})`,
                                                boxShadow: `0 ${3 * scale}px ${5 * scale}px rgba(4,9,18,0.6)`,
                                                borderRadius: table.borderRadius,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                px: 0.5,
                                            }}
                                        >
                                            <Typography
                                                sx={{
                                                    color: table.colors.text,
                                                    fontWeight: 600,
                                                    fontSize: `${Math.max(8, TABLE_SURFACE.labelSize * scale)}px`,
                                                    lineHeight: 1.2,
                                                    textAlign: 'center',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {table.label}
                                            </Typography>
                                        </Box>
                                    </React.Fragment>
                                ))
                            )}
                        </Box>
                    </Box>
                )}

                <LegendRow counts={counts} />
            </Stack>
        </Paper>
    );
}

function FloorMapNotice(): React.JSX.Element {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                py: 4,
            }}
        >
            <MapOutlined sx={{fontSize: 24, color: 'text.disabled', opacity: 0.4}}/>
            <Typography variant='body2' sx={{color: 'text.disabled'}}>
                {'Floor map not available'}
            </Typography>
        </Box>
    );
}

function LegendRow({counts}: {counts: FloorStatusCounts}): React.JSX.Element {
    return (
        <Stack
            direction='row'
            spacing={1.5}
            sx={{
                flexWrap: 'wrap',
                justifyContent: 'center',
                alignItems: 'center',
            }}
        >
            {LEGEND_STATUSES.map((status) => {
                const count = counts[status];

                return (
                    <Stack key={status} direction='row' spacing={0.6} sx={{alignItems: 'center'}}>
                        <Box
                            sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                backgroundColor: DEFAULT_STATUS_COLORS[status].stroke,
                            }}
                        />
                        <Typography variant='caption' sx={{color: 'text.secondary'}}>
                            {TABLE_STATUS_LABELS[status]}
                        </Typography>
                        <Typography
                            variant='caption'
                            sx={{
                                fontWeight: 700,
                                color: count > 0 ? 'text.primary' : 'text.disabled',
                            }}
                        >
                            {count}
                        </Typography>
                    </Stack>
                );
            })}
        </Stack>
    );
}

export default EventFloorPreview;
