import {Box, Container, Divider, IconButton, Typography} from '@mui/material';
import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
import RotateRight from '@mui/icons-material/RotateRight';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import type {ReactNode} from 'react';

import HeaderBackButton from '@modules/app/components/HeaderBackButton';

interface FloorPlanPageHeaderProps {
    title: string;
    description: ReactNode;
    onBack: () => void;
    onRecenter: () => void;
    onRotate?: () => void;
    onOpenMenu: () => void;
    actions?: ReactNode;
    dividerSpacing?: number;
}

function FloorPlanPageHeader({
    title, description, onBack, onRecenter, onRotate, onOpenMenu, actions, dividerSpacing = 2,
}: FloorPlanPageHeaderProps) {
    return (
        <Box sx={{flexShrink: 0}}>
            <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                    <HeaderBackButton onFallback={onBack} ariaLabel='Back' />
                    <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                        {title}
                    </Typography>
                    {onRotate && <IconButton onClick={onRotate} aria-label='Rotate floor map clockwise' sx={{color: 'text.secondary'}}>
                        <RotateRight />
                    </IconButton>}
                    <IconButton onClick={onRecenter} aria-label='recenter floor map' sx={{color: 'text.secondary'}}>
                        <CenterFocusStrong />
                    </IconButton>
                    <IconButton onClick={onOpenMenu} aria-label='Open menu' sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                        <MenuOutlined />
                    </IconButton>
                </Box>
                <Typography variant='body1' sx={{mb: '5px', color: ({palette}) => palette.mode === 'light' ? palette.text.secondary : 'rgba(255, 255, 255, 0.25)'}}>
                    {description}
                </Typography>
                <Divider sx={{mb: actions ? {xs: 0, sm: dividerSpacing} : dividerSpacing, borderColor: 'glassBorder'}} />
                {actions && <Box sx={{display: 'flex', justifyContent: 'flex-end', width: {xs: '100%', sm: 'auto'}, pt: 1}}>{actions}</Box>}
            </Container>
        </Box>
    );
}

export default FloorPlanPageHeader;
