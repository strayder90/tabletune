import {Box, Button, Card, CardContent, Chip, Stack, Typography} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import {alpha} from '@mui/material/styles';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';

import {comingSoonChipSx, settingsCardSx} from '@modules/settings/styles/Settings.styles';

/**
 * Static security reassurance strip, rendered full-width below the catalogue.
 * Informational only — neither the chip nor the disabled "Learn more" button
 * is focusable or navigable.
 */
function SecurityCard(): React.JSX.Element {
    const theme = useTheme();

    return (
        <Card sx={settingsCardSx}>
            <CardContent sx={{p: 2, '&:last-child': {pb: 2}}}>
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: {xs: 'column', sm: 'row'},
                        alignItems: {xs: 'flex-start', sm: 'center'},
                        gap: {xs: 1.5, sm: 2},
                    }}
                >
                    <Box
                        aria-hidden
                        sx={{
                            width: {xs: 40, sm: 44},
                            height: {xs: 40, sm: 44},
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            backgroundColor: alpha(theme.palette.textMuted, 0.12),
                        }}
                    >
                        <ShieldOutlined aria-hidden sx={{fontSize: {xs: 20, sm: 22}, color: 'textMuted'}} />
                    </Box>
                    <Box sx={{flex: 1, minWidth: 0}}>
                        <Typography
                            variant='h6'
                            sx={{fontWeight: 600, fontSize: {xs: '0.9375rem', sm: '1rem'}, color: 'text.primary'}}
                        >
                            Your data is secure and encrypted
                        </Typography>
                        <Typography
                            variant='body2'
                            sx={{
                                fontSize: {xs: '0.75rem', sm: '0.8125rem'},
                                color: 'text.secondary',
                                lineHeight: 1.5,
                                mt: 0.25,
                            }}
                        >
                            We take your security and privacy seriously.
                        </Typography>
                    </Box>
                    <Stack direction={{xs: 'row', sm: 'column'}} spacing={1} sx={{alignItems: {xs: 'flex-start', sm: 'flex-end'}}}>
                        <Chip size='small' label='Coming soon' sx={comingSoonChipSx} />
                        <Button variant='outlined' size='small' disabled>
                            Learn more
                        </Button>
                    </Stack>
                </Box>
            </CardContent>
        </Card>
    );
}

export default SecurityCard;
