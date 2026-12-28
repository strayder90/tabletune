import {useState} from 'react';
import {Link, useLocation, useMatch} from 'react-router-dom';
import {Box, Button, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import SendRounded from '@mui/icons-material/SendRounded';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import CopyButton from '@modules/app/components/CopyButton';
import NoticeSnackbar from '@modules/app/components/NoticeSnackbar';
import {useCloseRouteDialog, usePageBefore} from '@modules/app/components/RouteHistoryProvider';
import type {Notice} from '@modules/app/types';
import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SupportMessageDialog from '@modules/settings/components/SupportMessageDialog';
import {SUPPORT_EMAIL} from '@modules/settings/constants/support';
import {findPlan} from '@modules/settings/utils/billing';
import {gradientPanelSx, panelArcSx, panelIconTileSx, panelSideLinesSx, tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import {formButtonSx, formSubmitButtonSx} from '@utils/mui/formButtonSx';

const HELPFUL_DETAILS = [
    {Icon: ArticleOutlined, title: 'Where it happened', text: 'The page you were on, and whether you used a phone, tablet or computer.'},
    {Icon: EditNoteOutlined, title: 'What went wrong', text: 'What you did, what you expected and what happened instead.'},
    {Icon: ImageOutlined, title: 'A screenshot', text: 'It often shows the problem at once. Send it by email, without private guest details.'},
];

const [mailbox, domain] = SUPPORT_EMAIL.split('@');

function SupportPage(): React.JSX.Element {
    const isWriting = Boolean(useMatch('/support/message'));
    const closeForm = useCloseRouteDialog('/support');
    const page = usePageBefore('/support');
    // Set by "Write to us" on the Pricing page.
    const {state} = useLocation();
    const plan = findPlan(state?.plan ?? null);
    const [notice, setNotice] = useState<Notice>();

    return (
        <SettingsPageLayout title='Contact Support' helper='We are here to help.' backTo='/dashboard'>
            <Box component='section' aria-label='Write to us' sx={[gradientPanelSx, panelArcSx]}>
                <Stack spacing={2} sx={{position: 'relative', alignItems: 'center', textAlign: 'center', px: {xs: 2, sm: 4}, py: 3}}>
                    <Box aria-hidden sx={[panelIconTileSx, {width: 72, height: 72, borderRadius: '18px'}]}>
                        <SupportAgentOutlined sx={{fontSize: 40}} />
                    </Box>
                    <Typography component='h2' sx={{fontWeight: 700, fontSize: {xs: '1.6rem', sm: '1.85rem'}, lineHeight: 1.2}}>
                        How can we help?
                    </Typography>
                    <Typography sx={[tintedTextSx, {maxWidth: 430}]}>
                        Questions, problems or ideas: send us a message and we&apos;ll get back to you.
                    </Typography>
                    <Stack
                        direction='row'
                        spacing={{xs: 1, sm: 2}}
                        sx={({palette}) => ({
                            alignItems: 'center', maxWidth: '100%', minHeight: 50, pl: {xs: 2, sm: 3}, pr: {xs: 1, sm: 2}, borderRadius: '999px',
                            border: `1px solid ${alpha(palette.primary.main, 0.22)}`, bgcolor: alpha(palette.primary.main, 0.05),
                        })}
                    >
                        {/* On a narrow phone the address takes two lines, and the second one starts with the @. */}
                        <Typography sx={{fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere', fontSize: {xs: '0.9rem', sm: '1rem'}}}>
                            {mailbox}<wbr />@{domain}
                        </Typography>
                        <CopyButton value={SUPPORT_EMAIL} label='Copy email' color='primary.main' />
                    </Stack>
                    <Button
                        variant='contained'
                        component={Link}
                        to='/support/message'
                        startIcon={<SendRounded />}
                        onClick={() => setNotice(undefined)}
                        sx={{...formButtonSx, ...formSubmitButtonSx, minHeight: 50, borderRadius: '18px', px: 4, width: {xs: '100%', sm: 'auto'}}}
                    >
                        Send a message
                    </Button>
                    <Stack direction='row' sx={[panelSideLinesSx, {alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', columnGap: 2.5}]}>
                        <Typography variant='body2' sx={[tintedTextSx, {minWidth: 0}]}>
                            You can also email us. Just add the account you log in with, for example{' '}
                            <Box component='span' sx={{color: 'text.primary', whiteSpace: 'nowrap'}}>name@yourorganization.org</Box>
                        </Typography>
                    </Stack>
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
            <SupportMessageDialog
                open={isWriting}
                page={page}
                plan={plan}
                period={state?.period === 'annual' ? 'annual' : 'monthly'}
                onClose={closeForm}
                onSent={() => {
                    closeForm();
                    setNotice({severity: 'success', text: 'Your message was sent. We will get back to you.'});
                }}
            />
            <NoticeSnackbar notice={notice} onClose={() => setNotice(undefined)} />
        </SettingsPageLayout>
    );
}

export default SupportPage;
