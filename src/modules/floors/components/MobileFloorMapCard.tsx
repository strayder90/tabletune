import React, {useState} from 'react';
import type {ReactNode} from 'react';
import {
    Box,
    Card,
    Divider,
    IconButton,
    Menu,
    MenuItem,
    Stack,
    Typography,
} from '@mui/material';
import {alpha} from '@mui/material/styles';
import type {SvgIconComponent} from '@mui/icons-material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import OpenInFull from '@mui/icons-material/OpenInFull';
import StarBorder from '@mui/icons-material/StarBorder';

import BackgroundSwatch from '@modules/floors/components/BackgroundSwatch';
import FloorMapThumbnail from '@modules/floors/components/FloorMapThumbnail';
import ActiveStatusPill from '@modules/app/components/ActiveStatusPill';
import Can from '@modules/authorization/components/Can';
import {useFloorMapActions} from '@modules/floors/hooks/useFloorMapActions';
import {PermissionAction} from '@/utils/permission';
import type {MobileFloorMapCardProps} from '@modules/floors/types';
import {formatDateTime} from '@utils/date-utils';
import {floorCount} from '@/utils/floorLevels';
import {GOLD_ACCENT} from '@utils/mui/colorTokens';

const dateWithDot = (date: string | null) => formatDateTime(date).replace(' - ', ' • ');

function DetailRow({Icon, children}: {Icon: SvgIconComponent; children: ReactNode}) {
    return (
        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
            <Icon sx={{fontSize: 20, width: 24, color: 'text.secondary'}}/>
            <Typography variant='body2' sx={{color: 'text.secondary'}}>{children}</Typography>
        </Stack>
    );
}

function MobileFloorMapCard({
    floorMap,
    onRename,
    onSetActive,
    onDuplicate,
    onDelete,
}: MobileFloorMapCardProps): React.JSX.Element {
    // ── Action menu state ──
    const floors = floorCount(floorMap);
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    // Read-only roles get no overflow affordance at all rather than an empty menu.
    const {canDuplicate, canDelete, showActions} = useFloorMapActions();

    function handleMenuOpen(event: React.MouseEvent<HTMLElement>): void {
        setMenuAnchor(event.currentTarget);
    }

    function handleMenuClose(): void {
        setMenuAnchor(null);
    }

    function handleMenuAction(action: () => void): void {
        action();
        handleMenuClose();
    }

    return (
        <Card
            sx={({palette}) => ({
                p: 2,
                borderRadius: 3,
                border: '2px solid transparent',
                // The border is a gradient, so it is painted as a background behind the card.
                background: floorMap.activeMap
                    ? `linear-gradient(150deg, ${alpha(palette.primary.main, 0.12)}, ${alpha(palette.secondary.main, 0.2)}) padding-box, `
                        + `linear-gradient(${palette.backgroundSurface}, ${palette.backgroundSurface}) padding-box, ${palette.gradientPrimary} border-box`
                    : `linear-gradient(${palette.backgroundSurface}, ${palette.backgroundSurface}) padding-box, `
                        + `linear-gradient(${palette.borderPrimary}, ${palette.borderPrimary}) border-box`,
                boxShadow: floorMap.activeMap ? `0 0 20px ${alpha(palette.secondary.main, 0.25)}` : 'none',
            })}
        >
            <Stack direction='row' spacing={1.75}>
                <FloorMapThumbnail floorMap={floorMap}/>
                <Stack direction='row' sx={{flex: 1, minWidth: 0, flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', alignItems: 'flex-start', alignContent: 'flex-start'}}>
                    <Box sx={{minWidth: 0}}>
                        <Typography sx={{fontWeight: 700, fontSize: 18, lineHeight: 1.3, overflowWrap: 'break-word'}}>{floorMap.name}</Typography>
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>{floors === 1 ? '1 floor' : `${floors} floors`}</Typography>
                    </Box>
                    <Box sx={{flexShrink: 0}}><ActiveStatusPill active={floorMap.activeMap}/></Box>
                </Stack>
            </Stack>

            <Divider sx={{my: 1.75}}/>

            <Stack spacing={1}>
                <DetailRow Icon={OpenInFull}>
                    {floorMap.canvasWidth && floorMap.canvasHeight ? `${floorMap.canvasWidth} × ${floorMap.canvasHeight}` : '—'}
                </DetailRow>
                <DetailRow Icon={LayersOutlined}>Floors: {floors}</DetailRow>
                <DetailRow Icon={CalendarMonthOutlined}>Created at {dateWithDot(floorMap.createdAt)}</DetailRow>
                <DetailRow Icon={CalendarMonthOutlined}>Last updated {dateWithDot(floorMap.updatedAt)}</DetailRow>
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center', minHeight: 44}}>
                    <BackgroundSwatch color={floorMap.backgroundColor} size={24}/>
                    {showActions && (
                        <IconButton
                            aria-label={`Actions for ${floorMap.name}`}
                            onClick={handleMenuOpen}
                            sx={{width: 56, height: 44, borderRadius: 2, border: 1, borderColor: 'borderLight', bgcolor: 'glassBackground', color: 'text.primary'}}
                        >
                            <MoreVert fontSize='small'/>
                        </IconButton>
                    )}
                </Stack>
            </Stack>

            {/* ── Action Menu ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
            >
                <Can resource='floors' action={PermissionAction.UPDATE}>
                    <MenuItem onClick={() => handleMenuAction(() => onRename(floorMap))}>
                        <EditOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                    <MenuItem onClick={() => handleMenuAction(() => onSetActive(floorMap.id))}>
                        <StarBorder sx={{fontSize: 18, mr: 1, color: GOLD_ACCENT}} />
                        {floorMap.activeMap ? 'Deactivate' : 'Activate'}
                    </MenuItem>
                </Can>
                {canDuplicate && (
                    <MenuItem onClick={() => handleMenuAction(() => onDuplicate(floorMap))}>
                        <ContentCopyOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                        Duplicate
                    </MenuItem>
                )}
                {canDelete && [
                    <Box key='divider' sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />,
                    <MenuItem key='delete' onClick={() => handleMenuAction(() => onDelete(floorMap))}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1, color: 'error.main'}} />
                        Delete
                    </MenuItem>,
                ]}
            </Menu>
        </Card>
    );
}

export default MobileFloorMapCard;
