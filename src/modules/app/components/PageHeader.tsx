import {Box, Container, Divider, IconButton, Typography} from '@mui/material';
import {ArrowBackRounded, MenuOutlined} from '@mui/icons-material';
import type {ReactNode} from 'react';

interface PageHeaderProps {
    title: string;
    helper?: string;
    onBack?: () => void;
    onToggleDrawer?: () => void;
    showDrawerOnMobile?: boolean;
    backAriaLabel?: string;
    drawerAriaLabel?: string;
    /** Rendered below the divider, inside the same Container (page tools row) */
    tools?: ReactNode;
}

function PageHeader({title, helper, onBack, onToggleDrawer, showDrawerOnMobile = false, backAriaLabel = 'Go back', drawerAriaLabel = 'Open navigation', tools}: PageHeaderProps) {
    return (
        <Box sx={{flexShrink: 0, overflow: 'visible'}}>
            <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pb: 1}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                    {onBack && (
                        <IconButton onClick={onBack} sx={{color: 'text.secondary'}} aria-label={backAriaLabel}>
                            <ArrowBackRounded />
                        </IconButton>
                    )}
                    <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                        {title}
                    </Typography>
                    {onToggleDrawer && (
                        <IconButton onClick={onToggleDrawer} sx={{display: {xs: showDrawerOnMobile ? 'inline-flex' : 'none', md: 'inline-flex'}, color: 'text.secondary'}} aria-label={drawerAriaLabel}>
                            <MenuOutlined />
                        </IconButton>
                    )}
                </Box>
                {helper && (
                    <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                        {helper}
                    </Typography>
                )}
                <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                {tools}
            </Container>
        </Box>
    );
}

export default PageHeader;
