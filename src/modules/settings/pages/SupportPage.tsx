import {Box, Button, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import CopyButton from '@modules/app/components/CopyButton';
import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import {SUPPORT_EMAIL, supportMailto} from '@modules/settings/constants/support';
import {gradientPanelSx, panelArcSx, panelIconTileSx, panelSideLinesSx, tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {formButtonSx, formSubmitButtonSx} from '@utils/mui/formButtonSx';
import {toShownLogin} from '@utils/teamLogin';

const HELPFUL_DETAILS = [
    {Icon: ArticleOutlined, title: 'Where it happened', text: 'The page you were on, and whether you used a phone, tablet or computer.'},
    {Icon: EditNoteOutlined, title: 'What went wrong', text: 'What you did, what you expected and what happened instead.'},
    {Icon: ImageOutlined, title: 'A screenshot', text: 'It often shows the problem at once. Please leave out private guest details.'},
];

function SupportPage(): React.JSX.Element {
    const accountEmail = toShownLogin(useAppSelector(selectUser)?.email ?? '');

    return (
        <SettingsPageLayout title='Contact Support' helper='We are here to help.' backTo='/dashboard'>
            <Box component='section' aria-label='Email support' sx={[gradientPanelSx, panelArcSx]}>
                <Stack spacing={2} sx={{position: 'relative', alignItems: 'center', textAlign: 'center', px: {xs: 2, sm: 4}, py: 3}}>
                    <Box aria-hidden sx={[panelIconTileSx, {width: 72, height: 72, borderRadius: '18px'}]}>
                        <SupportAgentOutlined sx={{fontSize: 40}} />
                    </Box>
                    <Typography component='h2' sx={{fontWeight: 700, fontSize: {xs: '1.6rem', sm: '1.85rem'}, lineHeight: 1.2}}>
                        How can we help?
                    </Typography>
                    <Typography sx={[tintedTextSx, {maxWidth: 430}]}>
                        Questions, problems or ideas: send us an email and we&apos;ll get back to you.
                    </Typography>
                    <Stack
                        direction='row'
                        spacing={{xs: 1, sm: 2}}
                        sx={({palette}) => ({
                            alignItems: 'center', maxWidth: '100%', minHeight: 50, pl: {xs: 2, sm: 3}, pr: {xs: 1, sm: 2}, borderRadius: '999px',
                            border: `1px solid ${alpha(palette.primary.main, 0.22)}`, bgcolor: alpha(palette.primary.main, 0.05),
                        })}
                    >
                        <Typography sx={{fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere'}}>{SUPPORT_EMAIL}</Typography>
                        <CopyButton value={SUPPORT_EMAIL} label='Copy email' color='primary.main' />
                    </Stack>
                    <Button
                        variant='contained'
                        startIcon={<EmailOutlined />}
                        href={supportMailto('TableTune support')}
                        sx={{...formButtonSx, ...formSubmitButtonSx, minHeight: 50, borderRadius: '18px', px: 4, width: {xs: '100%', sm: 'auto'}}}
                    >
                        Write an Email
                    </Button>
                    {accountEmail && (
                        <Stack direction='row' sx={[panelSideLinesSx, {alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', columnGap: 2.5}]}>
                            <Typography variant='body2' sx={[tintedTextSx, {minWidth: 0}]}>
                                Please mention your account:{' '}
                                {/* An address stays on one line; when it doesn't fit beside the text it moves below it. */}
                                <Typography
                                    component='span'
                                    variant='body2'
                                    noWrap
                                    title={accountEmail}
                                    sx={{color: 'text.primary', display: {xs: 'block', sm: 'inline-block'}, maxWidth: '100%', verticalAlign: 'bottom'}}
                                >
                                    {accountEmail}
                                </Typography>
                            </Typography>
                        </Stack>
                    )}
                </Stack>
            </Box>

            <Box component='section' aria-labelledby='support-details' sx={gradientPanelSx}>
                <Stack spacing={1.75} sx={{px: {xs: 2, sm: 3}, py: 2.5}}>
                    <Typography id='support-details' component='h2' sx={{fontWeight: 700, fontSize: {xs: '1.25rem', sm: '1.4rem'}}}>
                        What helps us help you
                    </Typography>
                    {HELPFUL_DETAILS.map(({Icon, title, text}) => (
                        <Stack key={title} direction='row' spacing={{xs: 1.5, sm: 2.5}} sx={{alignItems: 'center'}}>
                            <Box aria-hidden sx={[panelIconTileSx, {width: {xs: 48, sm: 56}, height: 48, borderRadius: '14px'}]}>
                                <Icon sx={{fontSize: 28}} />
                            </Box>
                            <Box sx={{minWidth: 0}}>
                                <Typography sx={{fontWeight: 600}}>{title}</Typography>
                                <Typography sx={[tintedTextSx, {fontSize: '0.8125rem'}]}>{text}</Typography>
                            </Box>
                        </Stack>
                    ))}
                </Stack>
            </Box>
        </SettingsPageLayout>
    );
}

export default SupportPage;
