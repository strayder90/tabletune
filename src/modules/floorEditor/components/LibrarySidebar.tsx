import React, {useCallback} from 'react';
import {Box, ButtonBase, Divider, Stack, Typography} from '@mui/material';

import type {TableShape} from '@/types/firestore';

import {LIBRARY_TABLE_TEMPLATES} from '../utils/tableUtils';
import type {LibrarySidebarProps} from '../types';

function LibrarySidebar({floorMapId, onPlaceTable}: LibrarySidebarProps): React.JSX.Element {
    const disabled = !floorMapId;

    const handleClick = useCallback(
        (index: number) => {
            if (disabled) {
                return;
            }

            const template = LIBRARY_TABLE_TEMPLATES[index];

            onPlaceTable({
                shape: template.shape,
                capacity: template.defaultCapacity,
                width: template.defaultWidth,
                height: template.defaultHeight,
            });
        },
        [disabled, onPlaceTable]
    );

    return (
        <Box
            sx={{
                width: 180,
                height: '100vh',
                bgcolor: 'background.paper',
                borderRight: 1,
                borderColor: 'divider',
                display: 'flex',
                flexDirection: 'column',
                p: 2,
                flexShrink: 0,
                ...(disabled && {
                    opacity: 0.4,
                    pointerEvents: 'none',
                }),
            }}
            data-testid='library-sidebar'
        >
            <Typography
                variant='overline'
                sx={{color: 'text.secondary', letterSpacing: 1}}
            >
                Tables
            </Typography>

            <Divider sx={{my: 1.5}} />

            <Stack spacing={0.5}>
                {LIBRARY_TABLE_TEMPLATES.map((template, index) => (
                    <ButtonBase
                        key={template.shape}
                        sx={{
                            borderRadius: 1,
                            width: '100%',
                            justifyContent: 'flex-start',
                            px: 1.5,
                            py: 1,
                        }}
                        aria-label={`Place ${template.label} table`}
                        onClick={() => handleClick(index)}
                    >
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, width: '100%'}}>
                            {/* Shape preview SVG */}
                            <TablePreviewSvg shape={template.shape} />

                            {/* Label */}
                            <Typography variant='body2' noWrap>
                                {template.label}
                            </Typography>

                            {/* Capacity badge */}
                            <Typography
                                variant='caption'
                                color='text.secondary'
                                sx={{ml: 'auto'}}
                            >
                                {template.defaultCapacity}
                            </Typography>
                        </Box>
                    </ButtonBase>
                ))}
            </Stack>
        </Box>
    );
}

export default LibrarySidebar;

// ── Inline SVG shape previews ──

interface TablePreviewSvgProps {
    shape: TableShape;
}

function TablePreviewSvg({shape}: TablePreviewSvgProps): React.JSX.Element {
    switch (shape) {
        case 'round':
            return (
                <svg width='24' height='24' viewBox='0 0 24 24' aria-hidden='true'>
                    <circle
                        cx='12'
                        cy='12'
                        r='10'
                        fill='rgba(34,197,94,.12)'
                        stroke='#22c55e'
                        strokeWidth='2'
                    />
                </svg>
            );
        case 'square':
            return (
                <svg width='24' height='24' viewBox='0 0 24 24' aria-hidden='true'>
                    <rect
                        x='2'
                        y='2'
                        width='20'
                        height='20'
                        fill='rgba(34,197,94,.12)'
                        stroke='#22c55e'
                        strokeWidth='2'
                    />
                </svg>
            );
        case 'rectangle':
            return (
                <svg width='24' height='24' viewBox='0 0 28 20' aria-hidden='true'>
                    <rect
                        x='2'
                        y='2'
                        width='24'
                        height='16'
                        fill='rgba(34,197,94,.12)'
                        stroke='#22c55e'
                        strokeWidth='2'
                    />
                </svg>
            );
        case 'vip_booth':
            return (
                <svg width='24' height='24' viewBox='0 0 24 20' aria-hidden='true'>
                    <rect
                        x='2'
                        y='2'
                        width='20'
                        height='16'
                        rx='3'
                        ry='3'
                        fill='rgba(34,197,94,.12)'
                        stroke='#22c55e'
                        strokeWidth='2'
                    />
                </svg>
            );
        default:
            return <Box sx={{width: 24, height: 24}} />;
    }
}
