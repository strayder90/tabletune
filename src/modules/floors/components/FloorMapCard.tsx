import React from 'react';
import {Box, Card, CardContent, Divider, Stack, Typography} from '@mui/material';
import CalendarMonth from '@mui/icons-material/CalendarMonth';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditOutlined from '@mui/icons-material/EditOutlined';

import type {OnboardingFloorMap} from '@/types/firestore';

interface FloorMapCardProps {
    floorMap: OnboardingFloorMap;
    onClick: (floorMap: OnboardingFloorMap) => void;
    onEdit?: (floorMap: OnboardingFloorMap) => void;
    createdByName?: string;
    updatedByName?: string;
}

function InfoRow({icon, label}: {icon: React.ReactNode; label: string}): React.JSX.Element {
    return (
        <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    color: 'text.secondary',
                    width: 20,
                    justifyContent: 'center',
                    flexShrink: 0,
                }}
            >
                {icon}
            </Box>
            <Typography variant='body2' color='text.secondary'>
                {label}
            </Typography>
        </Box>
    );
}

function FloorMapCard({floorMap, onClick, onEdit, createdByName, updatedByName}: FloorMapCardProps): React.JSX.Element {
    const hasUpdated = floorMap.hasBeenUpdated;

    return (
        <Card
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
                cursor: 'pointer',
                '&:hover': {borderColor: 'primary.main'},
            }}
            onClick={() => onClick(floorMap)}
        >
            <CardContent sx={{p: 2, '&:last-child': {pb: 2}}}>
                {/* Header */}
                <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5}}>
                    <Typography variant='h5' sx={{fontWeight: 700, color: 'text.primary'}}>
                        {floorMap.name}
                    </Typography>
                    <ChevronRight sx={{color: 'text.disabled', fontSize: 20, flexShrink: 0}} />
                </Box>

                <Divider sx={{mb: 1.5}} />

                {/* Content */}
                <Stack spacing={1} sx={{mb: 1.5}}>
                    <InfoRow icon={<CalendarMonth sx={{fontSize: 18}} />} label={`Created: ${floorMap.createdAt}`} />
                    <InfoRow icon={<CalendarMonth sx={{fontSize: 18}} />} label={`Created by: ${createdByName || '—'}`} />
                </Stack>

                <Divider sx={{mb: 1.5}} />

                {/* Footer */}
                <Stack spacing={1}>
                    <InfoRow
                        icon={<UpdateOutlined sx={{fontSize: 18}} />}
                        label={hasUpdated ? `Updated: ${floorMap.updatedAt}` : 'Updated: —'}
                    />
                    <InfoRow
                        icon={<UpdateOutlined sx={{fontSize: 18}} />}
                        label={hasUpdated ? `Updated by: ${updatedByName || '—'}` : 'Updated by: —'}
                    />
                </Stack>

                {/* Edit icon */}
                {onEdit && (
                    <Box sx={{display: 'flex', justifyContent: 'flex-end', mt: 1}}>
                        <EditOutlined
                            sx={{
                                fontSize: 20,
                                color: 'primary.main',
                                cursor: 'pointer',
                                '&:hover': {color: 'primary.dark'},
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(floorMap);
                            }}
                        />
                    </Box>
                )}
            </CardContent>
        </Card>
    );
}

export default FloorMapCard;
