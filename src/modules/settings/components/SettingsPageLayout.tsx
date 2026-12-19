import React from 'react';
import {Grid, Stack, useMediaQuery, useTheme} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';

interface SettingsPageLayoutProps {
    title: string;
    helper: string;
    isLoading: boolean;
    hasError: boolean;
    onRetry: () => void;
    children: React.ReactNode;
}

function SettingsPageLayout({title, helper, isLoading, hasError, onRetry, children}: SettingsPageLayoutProps) {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const handleMobileNavChange = useMobileNavHandler({onSectionChange: setMobileSection});
    const header = (
        <PageHeader
            title={title}
            helper={helper}
            onBack={() => navigate('/admin/settings')}
            backAriaLabel='Back to settings'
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
                            <Grid size={{xs: 12, sm: 10, md: 8, lg: 6}}>
                                <Stack spacing={2}>{children}</Stack>
                            </Grid>
                        </Grid>
                    </PageScrollArea>
                    {isMobile && (
                        <MobileBottomNav
                            value={mobileSection}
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
