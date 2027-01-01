import {Box, useTheme} from '@mui/material';
import type {SxProps, Theme} from '@mui/material/styles';

interface AppLogoProps {
    alt: string;
    className?: string;
    sx?: SxProps<Theme>;
}

/** The logo without a background: white letters with a glow, or dark letters on the light theme. */
function AppLogo({alt, className, sx}: AppLogoProps) {
    const isLight = useTheme().palette.mode === 'light';

    return <Box component='img' src={isLight ? '/tabletune-logo-light.svg' : '/tabletune-logo.svg'} alt={alt} className={className} sx={sx} />;
}

export default AppLogo;
