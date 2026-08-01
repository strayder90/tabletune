import React from 'react';
import {Box, Paper, Stack, Typography} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';

import type {EventFloorPreviewProps, FloorStatusCounts} from '@modules/dashboard/types';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {
    DEFAULT_STATUS_COLORS,
    getCornerRadius,
    getTableDimensions,
} from '@modules/floorEditor/utils/tableUtils';
import {countFloorStatuses, TABLE_STATUS_LABELS} from '@modules/dashboard/utils/dashboardOverview';
import type {TableStatus} from '@/types/firestore';

const LEGEND_STATUSES: TableStatus[] = ['free', 'reserved', 'occupied'];

function EventFloorPreview({floorMap, tables, statusMap}: EventFloorPreviewProps): React.JSX.Element {
    const containerSize = useContainerSize();
    const canvasWidth = floorMap?.canvasWidth ?? 0;
    const canvasHeight = floorMap?.canvasHeight ?? 0;
    const hasValidDimensions = canvasWidth > 0 && canvasHeight > 0;
    const scale = containerSize.width > 0 && hasValidDimensions
        ? Math.min(1, containerSize.width / canvasWidth)
        : 0;
    const counts = countFloorStatuses(tables, statusMap);

    return (
        <Paper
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
                <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600}}>
                    {'Floor Preview'}
                </Typography>

                {!floorMap || !hasValidDimensions ? (
                    <FloorMapNotice />
                ) : (
                    <Box
                        ref={containerSize.ref}
                        role='img'
                        aria-label={`Floor preview: ${floorMap.name}`}
                        sx={{
                            position: 'relative',
                            width: '100%',
                            maxWidth: canvasWidth,
                            mx: 'auto',
                            aspectRatio: `${canvasWidth}/${canvasHeight}`,
                            border: '1px solid',
                            borderColor: 'borderPrimary',
                            borderRadius: 2,
                            overflow: 'hidden',
                            backgroundColor: floorMap.backgroundColor,
                        }}
                    >
                        {tables.length === 0 ? (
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
                            tables.map((table) => {
                                if (table.positionX === null || table.positionY === null || scale <= 0) {
                                    return null;
                                }

                                const status = statusMap[table.id] ?? 'free';
                                const colors = DEFAULT_STATUS_COLORS[status];
                                const dimensions = getTableDimensions(
                                    table.shape,
                                    table.capacity,
                                    table.width,
                                    table.height
                                );
                                const isRound = table.shape === 'round';
                                const borderRadius = isRound
                                    ? '50%'
                                    : `${getCornerRadius(table.shape) * scale}px`;

                                return (
                                    <Box
                                        key={table.id}
                                        aria-hidden='true'
                                        sx={{
                                            position: 'absolute',
                                            left: table.positionX * scale,
                                            top: table.positionY * scale,
                                            width: dimensions.width * scale,
                                            height: dimensions.height * scale,
                                            border: {xs: '2px solid', md: '3px solid'},
                                            borderColor: colors.stroke,
                                            backgroundColor: colors.fill,
                                            borderRadius,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            px: 0.5,
                                        }}
                                    >
                                        <Typography
                                            sx={{
                                                color: colors.text,
                                                fontWeight: 600,
                                                // Clamp(8px, 12*scale px) — scale <= 1, so Math.max is equivalent and
                                                // survives CSS parsers that drop clamp() declarations.
                                                fontSize: `${Math.max(8, 12 * scale)}px`,
                                                lineHeight: 1.2,
                                                textAlign: 'center',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                            }}
                                        >
                                            {table.label}
                                        </Typography>
                                    </Box>
                                );
                            })
                        )}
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
