import {useEffect, useState} from 'react';
import {Box, IconButton, Stack, Typography, useMediaQuery} from '@mui/material';
import IosShareRounded from '@mui/icons-material/IosShareRounded';
import AddBoxOutlined from '@mui/icons-material/AddBoxOutlined';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import FilterNoneRounded from '@mui/icons-material/FilterNoneRounded';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import InstallDesktopRounded from '@mui/icons-material/InstallDesktopRounded';
import InstallMobileRounded from '@mui/icons-material/InstallMobileRounded';

export type Platform = 'ios' | 'android' | 'desktop';

const instructions = {
    android: [
        ['Open the Chrome menu', 'Tap the three dots in the top right corner.'],
        ['Choose Add to Home screen', 'Some versions of Chrome show Install app instead.'],
        ['Confirm with Install', 'If asked, choose Install instead of a shortcut.'],
        ['Open TableTune', 'Look for TableTune on your Home screen or in your apps.'],
    ],
    desktop: [
        ['Find the install icon', 'In Chrome or Edge, look at the right end of the address bar.'],
        ['Choose Install TableTune', 'You can also find the install option in the browser menu.'],
        ['Click Install to confirm', 'If installation is unavailable, you can keep using TableTune in your browser.'],
        ['Launch TableTune', 'Open TableTune from your applications or desktop.'],
    ],
    ios: [
        ['Tap Share in Safari', 'Share may be inside the page menu.'],
        ['Choose Add to Home Screen', 'Scroll down in the share menu if needed.'],
        ['Turn on Open as Web App', 'If shown, turn it on. Then tap Add at the top right.'],
        ['Find TableTune on your Home Screen', 'Tap the icon to open the app.'],
    ],
} as const;
const frameMs = 3500;
const row = {alignItems: 'center', justifyContent: 'space-between', bgcolor: '#222D42', p: 1.25, borderRadius: 1.5};
const highlight = {border: '1px solid #78ACFF', bgcolor: '#223659', color: '#fff'};
const tap = {
    '@keyframes installTap': {'0%': {boxShadow: '0 0 0 0 #8ABBFF'}, '100%': {boxShadow: '0 0 0 12px transparent'}},
    animation: 'installTap 1.4s ease-out infinite',
    '@media (prefers-reduced-motion: reduce)': {animation: 'none'},
};

export function InstallIcon({size = 52}: {size?: number}) {
    return <Box component='img' src='/icon-192x192.png' alt='' sx={{width: size, height: size, borderRadius: '24%'}}/>;
}

function BrowserFrame({platform, step, playing}: {platform: Platform; step: number; playing: boolean}) {
    const desktop = platform === 'desktop';
    const target = playing ? tap : {};
    const brand = <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
        <InstallIcon size={28}/><strong>TableTune</strong>
    </Stack>;

    return <Stack aria-hidden='true' spacing={1} sx={{justifyContent: 'center', bgcolor: '#101624', color: '#F6F8FF',
        minHeight: 160, px: 1.5, py: 1, borderRadius: 2, border: '1px solid #33415B', fontSize: 13, textAlign: 'left'}}>
        {platform !== 'ios' && step < 3 && <>
            <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                <Stack direction='row' sx={{...row, flex: 1, minWidth: 0, borderRadius: 5}}>
                    <Box sx={{overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'}}>{window.location.hostname}</Box>
                    {desktop && <Box sx={{display: 'flex', borderRadius: 1, p: .5, ...(step === 0 && {...highlight, ...target})}}>
                        <InstallDesktopRounded fontSize='small'/>
                    </Box>}
                </Stack>
                <Box sx={{display: 'flex', borderRadius: 1, p: .5, ...(!desktop && step === 0 && {...highlight, ...target})}}>
                    <MoreVertRounded/>
                </Box>
            </Stack>
            {step === 0 && <Box sx={{alignSelf: 'center', py: 2}}>{brand}</Box>}
            {step === 1 && <Stack direction='row' sx={{...row, ...highlight, ...target}}>
                <strong>{desktop ? 'Install TableTune' : 'Add to Home screen'}</strong>
                {desktop ? <InstallDesktopRounded/> : <InstallMobileRounded/>}
            </Stack>}
            {step === 2 && <Stack direction='row' sx={row}>{brand}
                <Box sx={{...highlight, ...target, borderRadius: 4, px: 1.5, py: .75}}>Install</Box>
            </Stack>}
        </>}
        {platform === 'ios' && step === 0 && <>
            {brand}
            <Box sx={{...row, borderRadius: 6, display: 'flex'}}><span>aA</span><span>{window.location.hostname}</span>↻</Box>
            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-around', color: '#9CC1FF'}}>
                <ChevronLeftRounded/><ChevronRightRounded/>
                <Box sx={{...highlight, ...target, display: 'flex', p: .75, borderRadius: 1.25}}><IosShareRounded/></Box>
                <MenuBookRounded/><FilterNoneRounded fontSize='small'/>
            </Stack>
        </>}
        {platform === 'ios' && step === 1 && <>
            {brand}
            <Stack direction='row' sx={row}>Add Bookmark<BookmarkBorderRounded fontSize='small'/></Stack>
            <Stack direction='row' sx={{...row, ...highlight, ...target}}>
                <strong>Add to Home Screen</strong><AddBoxOutlined fontSize='small'/>
            </Stack>
        </>}
        {platform === 'ios' && step === 2 && <>
            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                <strong>Add to Home Screen</strong><Box sx={{...target, borderRadius: 3, bgcolor: '#346DE2', px: 1.5, py: .5}}>Add</Box>
            </Stack>
            {brand}
            <Stack direction='row' sx={row}>
                <strong>Open as Web App</strong>
                <Box sx={{bgcolor: '#21B96D', borderRadius: 4, p: .3, pl: 2.5}}>
                    <Box sx={{width: 18, height: 18, borderRadius: '50%', bgcolor: '#fff'}}/>
                </Box>
            </Stack>
        </>}
        {step === 3 && <Box sx={{position: 'relative', borderRadius: 1.5, p: 1.5, background: 'linear-gradient(135deg,#203158,#42326E)',
            display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 1, justifyItems: 'center'}}>
            {Array.from({length: 15}, (_, i) => <Box key={i} sx={{width: '100%', maxWidth: 30, height: 30, borderRadius: 1, bgcolor: '#FFFFFF29',
                visibility: i % 5 === 2 ? 'hidden' : 'visible'}}/>)}
            <Stack sx={{position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', alignItems: 'center'}}>
                <InstallIcon/><strong>TableTune</strong>
                <CheckCircleRounded sx={{position: 'absolute', right: 0, top: -5, color: '#39D8A5', bgcolor: '#101624', borderRadius: '50%'}}/>
            </Stack>
        </Box>}
    </Stack>;
}

export default function InstallTutorial({platform}: {platform: Platform}) {
    const steps = instructions[platform];
    const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
    const [paused, setPaused] = useState(false);
    const [step, setStep] = useState(0);
    const playing = !paused && !reduced;
    const [title, detail] = steps[step]!;

    useEffect(() => {
        if (!playing) return;
        const timer = window.setInterval(() => setStep(value => (value + 1) % steps.length), frameMs);

        return () => window.clearInterval(timer);
    }, [playing, steps.length]);

    function move(delta: number) {
        setPaused(true);
        setStep((step + delta + steps.length) % steps.length);
    }

    return <Stack spacing={.5} sx={{textAlign: 'center', '& .MuiIconButton-root': {width: 44, height: 44}}}>
        <BrowserFrame platform={platform} step={step} playing={playing}/>
        <Stack direction='row' sx={{alignItems: 'center'}}>
            <IconButton aria-label='Previous instruction' onClick={() => move(-1)}><ChevronLeftRounded/></IconButton>
            <Stack spacing={.4} sx={{flex: 1}}>
                <Stack direction='row' spacing={.5} aria-hidden='true'>
                    {steps.map(([name], index) => <Box key={name} sx={{height: 4, flex: 1, borderRadius: 1,
                        bgcolor: step === 3 ? 'success.main' : index <= step ? 'primary.main' : 'divider'}}/>)}
                </Stack>
                <Typography variant='caption' sx={{fontWeight: 700, color: 'text.secondary'}}>
                    {step === 3 ? 'After you add it' : 'Step ' + (step + 1) + ' of 3'}
                </Typography>
            </Stack>
            <IconButton aria-label='Next instruction' onClick={() => move(1)}><ChevronRightRounded/></IconButton>
            {!reduced && <IconButton aria-label={paused ? 'Play tutorial' : 'Pause tutorial'} onClick={() => setPaused(!paused)}>
                {paused ? <PlayArrowRounded/> : <PauseRounded/>}
            </IconButton>}
        </Stack>
        <Box aria-live={playing ? 'off' : 'polite'} sx={{minHeight: 66}}>
            <Typography variant='body2' sx={{fontWeight: 700}}>{title}</Typography>
            <Typography variant='body2' color='text.secondary'>{detail}</Typography>
        </Box>
    </Stack>;
}
