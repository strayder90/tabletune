import React, {useMemo} from 'react';
import {Box, Button, Divider, Paper, Stack, Typography} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';

import type {EventFloorPreviewProps, FloorStatusCounts} from '@modules/dashboard/types';
import FloorDrawing from '@modules/floorEditor/components/FloorDrawing';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_STATUS_COLORS} from '@modules/floorEditor/utils/tableUtils';
import {countFloorStatuses, TABLE_STATUS_LABELS} from '@modules/dashboard/utils/dashboardOverview';
import type {TableStatus} from '@/types/firestore';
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
    const counts = countFloorStatuses(tables, statusMap, canvasWidth, canvasHeight);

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
                        <FloorDrawing floorMap={floorMap} tables={tables} statusMap={statusMap} scale={scale}
                            // mb 28px centers the frame in the card: above = header row
                            // (medium button ~36px) + 12px gap + 1px divider + 12px gap = 61px,
                            // below = 12px gap + legend ~20px = 32px → 61 − 32 = 29px ≈ spacing(3.5)
                            // (sub-pixel off, acceptable).
                            sx={{mx: 'auto', mb: 3.5}}/>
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
