import {Box, Container, Divider, IconButton, Typography} from '@mui/material';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import type {ReactNode} from 'react';

import HeaderBackButton from '@modules/app/components/HeaderBackButton';

interface PageHeaderProps {
    title: string;
    helper?: string;
    onBack?: () => void;
    onToggleDrawer?: () => void;
    backAriaLabel?: string;
    drawerAriaLabel?: string;
    /** Above the title, for a bar that several pages share. */
    top?: ReactNode;
    /** Beside the title. */
    action?: ReactNode;
    /** Rendered below the divider, inside the same Container (page tools row) */
    tools?: ReactNode;
}

function PageHeader({title, helper, onBack, onToggleDrawer, backAriaLabel = 'Go back', drawerAriaLabel = 'Open navigation', top, action, tools}: PageHeaderProps) {
    return (
        <Box sx={{flexShrink: 0, overflow: 'visible'}}>
            <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pb: 1}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                {top}
                <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1, ...(action ? {flexWrap: 'wrap'} : {})}}>
                    {onBack && (
                        <HeaderBackButton onFallback={onBack} ariaLabel={backAriaLabel} />
                    )}
                    <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                        {title}
                    </Typography>
                    {action}
                    {onToggleDrawer && (
                        <IconButton onClick={onToggleDrawer} sx={{display: {xs: 'none', sm: 'inline-flex'}, color: 'text.secondary'}} aria-label={drawerAriaLabel}>
                            <MenuOutlined />
                        </IconButton>
                    )}
                </Box>
                {helper && (
                    <Typography variant='body1' sx={{mb: '5px', color: ({palette}) => palette.mode === 'light' ? palette.text.secondary : 'rgba(255, 255, 255, 0.25)'}}>
                        {helper}
                    </Typography>
                )}
                <Divider sx={{mb: '10px', borderColor: 'glassBorder'}} />
                {tools}
            </Container>
        </Box>
    );
}

export default PageHeader;
