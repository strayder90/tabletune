import React from 'react';
import {Grid, Stack, useMediaQuery, useTheme} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';

interface SettingsPageLayoutProps {
    title: string;
    helper: string;
    isLoading?: boolean;
    hasError?: boolean;
    onRetry?: () => void;
    backTo?: string;
    /** For content that needs more room than a form. */
    wide?: boolean;
    children: React.ReactNode;
}

function SettingsPageLayout({
    title,
    helper,
    isLoading = false,
    hasError = false,
    onRetry,
    backTo = '/admin/settings',
    wide = false,
    children,
}: SettingsPageLayoutProps) {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const handleMobileNavChange = useMobileNavHandler();
    const header = (
        <PageHeader
            title={title}
            helper={helper}
            onBack={() => navigate(backTo)}
            onToggleDrawer={toggleDrawer}
        />
    );

    return (
        <PageShell>
            {header}
            {isLoading ? <LoadingSpinner /> : hasError ? (
                <PageScrollArea>
                    <ErrorState onRetry={onRetry} />
                </PageScrollArea>
            ) : (
                <>
                    <PageScrollArea>
                        <Grid container sx={{justifyContent: 'center', mt: 2}}>
                            <Grid size={wide ? {xs: 12, lg: 9} : {xs: 12, sm: 10, md: 8, lg: 6}}>
                                <Stack spacing={2}>{children}</Stack>
                            </Grid>
                        </Grid>
                    </PageScrollArea>
                    {isMobile && (
                        <MobileBottomNav
                            value={null}
                            isMenuActive={isDrawerOpen}
                            onChange={handleMobileNavChange}
                        />
                    )}
                </>
            )}
        </PageShell>
    );
}

export default SettingsPageLayout;
