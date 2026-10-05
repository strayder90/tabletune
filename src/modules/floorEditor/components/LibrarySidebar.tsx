import React, {useCallback, useState} from 'react';
import {Box, ButtonBase, Stack, Typography} from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LockIcon from '@mui/icons-material/Lock';

import type {TableShape} from '@/types/firestore';
import {LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import type {LibrarySidebarProps} from '@modules/floorEditor/types';

// ── SVG shape preview colors ──
const SHAPE_PREVIEW_COLORS = {
    fill: 'rgba(180, 180, 180, 0.15)',
    stroke: '#9e9e9e',
} as const;

function LibrarySidebar({floorMapId, onPlaceTable, canCreateTable = true}: LibrarySidebarProps): React.JSX.Element {
    const disabled = !floorMapId;

    // Collapsible section states
    const [toolsExpanded, setToolsExpanded] = useState(false);
    const [basicShapesExpanded, setBasicShapesExpanded] = useState(false);
    const [tablesExpanded, setTablesExpanded] = useState(true);
    const [venueExpanded, setVenueExpanded] = useState(false);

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
                height: '100%',
                bgcolor: 'background.paper',
                borderRight: 1,
                borderColor: 'divider',
                display: 'flex',
                flexDirection: 'column',
                p: 2,
                flexShrink: 0,
                overflowY: 'auto',
                ...(disabled && {
                    opacity: 0.4,
                    pointerEvents: 'none',
                }),
            }}
            data-testid='library-sidebar'
        >
            {/* ──── Tools Section ──── */}
            <Box data-testid='sidebar-section-tools'>
                <Box
                    onClick={() => setToolsExpanded((prev) => !prev)}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        py: 0.75,
                        borderRadius: 1,
                        cursor: 'pointer',
                        '&:hover': {bgcolor: 'rgba(255,255,255,0.05)'},
                    }}
                    role='button'
                    aria-expanded={toolsExpanded}
                    aria-label='Tools section'
                >
                    {toolsExpanded ? <ExpandMoreIcon fontSize='small' /> : <ChevronRightIcon fontSize='small' />}
                    <Typography variant='overline' sx={{color: 'text.secondary', letterSpacing: 1}}>
                        Tools
                    </Typography>
                </Box>

                {toolsExpanded && (
                    <Stack spacing={0.5} sx={{pl: 2, mt: 0.5}}>
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                            <Box
                                sx={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    bgcolor: 'beige.main',
                                }}
                            />
                            <Typography variant='body2' color='beige.main'>
                                Select
                            </Typography>
                        </Box>
                        <Typography
                            variant='body2'
                            color='text.disabled'
                            sx={{opacity: 0.5, pl: 1.5}}
                        >
                            Draw
                        </Typography>
                    </Stack>
                )}
            </Box>

            {/* Separator */}
            <Box sx={{height: 2, bgcolor: 'divider', my: 1}} />

            {/* ──── Basic Shapes Section ──── */}
            <Box data-testid='sidebar-section-basic-shapes'>
                <Box
                    onClick={() => setBasicShapesExpanded((prev) => !prev)}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        py: 0.75,
                        borderRadius: 1,
                        cursor: 'pointer',
                        '&:hover': {bgcolor: 'rgba(255,255,255,0.05)'},
                    }}
                    role='button'
                    aria-expanded={basicShapesExpanded}
                    aria-label='Basic Shapes section'
                >
                    {basicShapesExpanded ? <ExpandMoreIcon fontSize='small' /> : <ChevronRightIcon fontSize='small' />}
                    <Typography variant='overline' sx={{color: 'text.secondary', letterSpacing: 1}}>
                        Basic Shapes
                    </Typography>
                </Box>

                {basicShapesExpanded && (
                    <Stack spacing={0.5} sx={{pl: 0.5, mt: 0.5}}>
                        {BASIC_SHAPES.map((shape) => (
                            <Box
                                key={shape}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    px: 1.5,
                                    py: 0.75,
                                    opacity: 0.5,
                                }}
                            >
                                <LockIcon fontSize='small' sx={{color: 'text.disabled', fontSize: 14}} />
                                <Typography variant='body2' color='text.disabled'>
                                    {shape}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    color='text.disabled'
                                    sx={{ml: 'auto'}}
                                >
                                    coming soon
                                </Typography>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Box>

            {/* Separator */}
            <Box sx={{height: 2, bgcolor: 'divider', my: 1}} />

            {/* ──── Tables & Seating Section ──── */}
            <Box data-testid='sidebar-section-tables-and-seating'>
                <Box
                    onClick={() => setTablesExpanded((prev) => !prev)}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        py: 0.75,
                        borderRadius: 1,
                        cursor: 'pointer',
                        '&:hover': {bgcolor: 'rgba(255,255,255,0.05)'},
                    }}
                    role='button'
                    aria-expanded={tablesExpanded}
                    aria-label='Tables and Seating section'
                >
                    {tablesExpanded ? <ExpandMoreIcon fontSize='small' /> : <ChevronRightIcon fontSize='small' />}
                    <Typography variant='overline' sx={{color: 'text.secondary', letterSpacing: 1}}>
                        Tables &amp; Seating
                    </Typography>
                </Box>

                {tablesExpanded && canCreateTable && (
                    <Stack spacing={0.5} sx={{pl: 0.5, mt: 0.5}}>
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
                                    <TablePreviewSvg shape={template.shape} />
                                    <Typography variant='body2' noWrap>
                                        {template.label}
                                    </Typography>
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
                )}

                {tablesExpanded && !canCreateTable && (
                    <Typography
                        variant='caption'
                        color='text.disabled'
                        sx={{pl: 0.5, mt: 0.5, display: 'block'}}
                    >
                        You do not have permission to add tables.
                    </Typography>
                )}
            </Box>

            {/* Separator */}
            <Box sx={{height: 2, bgcolor: 'divider', my: 1}} />

            {/* ──── Venue Features Section ──── */}
            <Box data-testid='sidebar-section-venue-features'>
                <Box
                    onClick={() => setVenueExpanded((prev) => !prev)}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        py: 0.75,
                        borderRadius: 1,
                        cursor: 'pointer',
                        '&:hover': {bgcolor: 'rgba(255,255,255,0.05)'},
                    }}
                    role='button'
                    aria-expanded={venueExpanded}
                    aria-label='Venue Features section'
                >
                    {venueExpanded ? <ExpandMoreIcon fontSize='small' /> : <ChevronRightIcon fontSize='small' />}
                    <Typography variant='overline' sx={{color: 'text.secondary', letterSpacing: 1}}>
                        Venue Features
                    </Typography>
                </Box>

                {venueExpanded && (
                    <Stack spacing={0.5} sx={{pl: 0.5, mt: 0.5}}>
                        {VENUE_FEATURES.map((feature) => (
                            <Box
                                key={feature}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    px: 1.5,
                                    py: 0.75,
                                    opacity: 0.5,
                                }}
                            >
                                <LockIcon fontSize='small' sx={{color: 'text.disabled', fontSize: 14}} />
                                <Typography variant='body2' color='text.disabled'>
                                    {feature}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    color='text.disabled'
                                    sx={{ml: 'auto'}}
                                >
                                    coming soon
                                </Typography>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Box>
        </Box>
    );
}

export default LibrarySidebar;

// ── Basic shapes (disabled placeholder items) ──

const BASIC_SHAPES = [
    'Rectangle',
    'Circle',
    'Line',
    'Arrow',
    'Diamond',
];

// ── Venue features (disabled placeholder items) ──

const VENUE_FEATURES = [
    'Pool',
    'Palm Tree',
    'Stage',
    'DJ Booth',
    'Bar',
    'Fountain',
    'Decoration',
];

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
                        fill={SHAPE_PREVIEW_COLORS.fill}
                        stroke={SHAPE_PREVIEW_COLORS.stroke}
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
                        fill={SHAPE_PREVIEW_COLORS.fill}
                        stroke={SHAPE_PREVIEW_COLORS.stroke}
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
                        fill={SHAPE_PREVIEW_COLORS.fill}
                        stroke={SHAPE_PREVIEW_COLORS.stroke}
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
                        fill={SHAPE_PREVIEW_COLORS.fill}
                        stroke={SHAPE_PREVIEW_COLORS.stroke}
                        strokeWidth='2'
                    />
                </svg>
            );
        default:
            return <Box sx={{width: 24, height: 24}} />;
    }
}
