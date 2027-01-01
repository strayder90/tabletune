import React, {useMemo} from 'react';
import {Box, Divider, IconButton, Paper, Stack, Typography, useTheme} from '@mui/material';
import RotateRightRounded from '@mui/icons-material/RotateRightRounded';
import MapOutlined from '@mui/icons-material/MapOutlined';

import type {EventFloorPreviewProps, FloorStatusCounts} from '@modules/dashboard/types';
import FloorPreviewHeader from '@modules/dashboard/components/FloorPreviewHeader';
import FloorDrawing from '@modules/floorEditor/components/FloorDrawing';
import {useFloorRotation} from '@modules/floorEditor/hooks/useFloorRotation';
import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_STATUS_COLORS} from '@modules/floorEditor/utils/tableUtils';
import {findTablesBySearch} from '@modules/floorEditor/utils/tableSearch';
import {countFloorStatuses, TABLE_STATUS_LABELS, visibleAcrossLevels} from '@modules/dashboard/utils/dashboardOverview';
import {describeFoundTables} from '@modules/dashboard/utils/describeFoundTables';
import type {BookingGuest, TableStatus} from '@/types/firestore';
import {floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';

// Preview height cap (px) — bounds tall canvas ratios on wide layouts so the
// dashboard preview stays compact. Exported for tests (single source of truth).
export const PREVIEW_MAX_HEIGHT = 600;

/** From this width of the card on, its title, search, floor switch and button fit in one row. */
const WIDE_HEADER_MIN_WIDTH = 740;

const NO_GUESTS: BookingGuest[] = [];

const LEGEND_STATUSES: TableStatus[] = ['free', 'reserved', 'occupied'];

function EventFloorPreview({floorMap: map, tables: allTables, statusMap, bookings, guests, onOpenFloor}: EventFloorPreviewProps): React.JSX.Element {
    const [selection, setSelection] = React.useState<{id: string; level: FloorLevel}>();
    const level = map?.secondLevel && selection?.id === map.id ? selection.level : 1;
    const floorMap = map && floorAtLevel(map, level);
    const tables = useMemo(() => tablesAtLevel(allTables, level), [allTables, level]);
    const containerSize = useContainerSize();
    const canvasWidth = floorMap?.canvasWidth ?? 0;
    const canvasHeight = floorMap?.canvasHeight ?? 0;
    const hasValidDimensions = canvasWidth > 0 && canvasHeight > 0;
    const {rotation, rotate, mobile} = useFloorRotation(floorMap?.id ?? '', level, canvasWidth, canvasHeight, containerSize.width, PREVIEW_MAX_HEIGHT);
    const sideways = rotation % 180 !== 0;
    const scale = containerSize.width > 0 && hasValidDimensions
        ? Math.min(MAX_ZOOM, containerSize.width / (sideways ? canvasHeight : canvasWidth), PREVIEW_MAX_HEIGHT / (sideways ? canvasWidth : canvasHeight))
        : 0;
    const light = useTheme().palette.mode === 'light';
    const counts = countFloorStatuses(tables, statusMap, canvasWidth, canvasHeight);

    const [search, setSearch] = React.useState('');
    const drawnTables = map ? visibleAcrossLevels(allTables, map.canvasWidth, map.canvasHeight, map.secondLevel) : [];
    const findTables = (query: string) => findTablesBySearch(drawnTables, bookings, guests ?? NO_GUESTS, query);
    const foundTables = findTables(search);
    const isSearching = Boolean(search.trim());

    function showLevel(next: FloorLevel) {
        if (map) setSelection({id: map.id, level: next});
    }

    function handleSearch(query: string) {
        setSearch(query);
        const found = findTables(query);

        if (map?.secondLevel && found.length && !tablesAtLevel(found, level).length) showLevel(level === 1 ? 2 : 1);
    }

    const levelSwitch = map?.secondLevel && <FloorLevelSwitch large level={level} onChange={showLevel}
        fullWidth={containerSize.width < WIDE_HEADER_MIN_WIDTH} />;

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
                <FloorPreviewHeader
                    isWide={containerSize.width >= WIDE_HEADER_MIN_WIDTH}
                    search={drawnTables.length ? {value: search, onChange: handleSearch, placeholder: guests ? 'Search for guests or tables' : 'Search for tables'} : undefined}
                    floorSwitch={rotate && hasValidDimensions ? (
                        <Stack direction='row' spacing={1} sx={{alignItems: 'center', justifyContent: 'flex-end'}}>
                            {levelSwitch}
                            <IconButton aria-label='Rotate floor clockwise' onClick={rotate} sx={roundIconButtonSx}>
                                <RotateRightRounded />
                            </IconButton>
                        </Stack>
                    ) : levelSwitch}
                    onOpenFloor={onOpenFloor && (() => onOpenFloor(level))}
                />
                <Divider sx={{borderColor: 'glassBorder'}} />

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
                        <FloorDrawing floorMap={floorMap} tables={tables} statusMap={light ? undefined : statusMap} scale={scale} rotation={mobile ? rotation : undefined}
                            highlightedTableIds={foundTables.map(({id}) => id)}
                            sx={{mx: 'auto'}}/>
                    </Box>
                )}

                <Box sx={{minHeight: 22, textAlign: 'center'}}>
                    {/* Always there, so that a screen reader hears what the search finds. */}
                    <Typography role='status' variant='body2' sx={{color: 'text.primary', fontWeight: 600, overflowWrap: 'anywhere'}}>
                        {isSearching && describeFoundTables(foundTables,
                            {statusMap, bookings, guests: guests ?? NO_GUESTS, level: map?.secondLevel && level})}
                    </Typography>
                    {!isSearching && <LegendRow counts={counts} />}
                </Box>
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
                Floor map not available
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
