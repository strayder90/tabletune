import {useEffect, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {flushSync} from 'react-dom';
import {Box, Button, ButtonBase, FormHelperText, IconButton, Popover, Slider, Stack, TextField, Tooltip, Typography} from '@mui/material';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import ContentPasteOutlined from '@mui/icons-material/ContentPasteOutlined';
import ColorizeRounded from '@mui/icons-material/ColorizeRounded';

import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';
import {hexToHsv, hexToRgb, hsvToHex, normalizeHex, rgbToHex, type HsvColor, type RgbColor} from '@/utils/colorPicker';

const presets = ['#6366f1', '#456dff', '#58c7ef', '#50ce75', '#f4d94c', '#f39545', '#ef5590', '#9193b5', '#ffffff', '#64748b', '#111827'];
const recentKey = 'tabletune.floor-editor.recent-colors';

function readRecent(): string[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(recentKey) ?? '[]');

        return Array.isArray(stored) ? stored.filter((color): color is string => typeof color === 'string' && !!normalizeHex(color)).slice(0, 8) : [];
    } catch {return [];}
}

function rememberColor(hex: string) {
    const colors = [hex, ...readRecent().filter((color) => normalizeHex(color) !== hex)].slice(0, 8);

    try {localStorage.setItem(recentKey, JSON.stringify(colors));} catch { /* Storage can be unavailable. */ }

    return colors;
}

function Feedback({message}: {message: string}) {
    const success = message === 'Color copied.' || message === 'Color pasted.' || message === 'RGB copied.';

    return <Stack role='status' direction='row' spacing={0.75} sx={{alignItems: 'center', color: success ? 'success.main' : 'text.secondary'}}>
        {success && <CheckCircleRounded fontSize='small'/>}
        <Typography variant='caption' color='inherit'>{message}</Typography>
    </Stack>;
}

const pickerWidth = 340;
const gap = 8;
const margin = 16;

function pickerPlacement(anchor: HTMLElement, centered: boolean) {
    const {innerWidth, innerHeight, visualViewport} = window;
    const mobile = innerWidth < 600;
    const top = (visualViewport?.offsetTop ?? 0) + margin;
    const bottom = Math.min(innerHeight - (mobile ? MOBILE_NAV_HEIGHT : 0),
        visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight) - margin;

    if (centered) {
        return {
            anchorPosition: {top: (top + bottom) / 2, left: innerWidth / 2},
            transformOrigin: {vertical: 'center', horizontal: 'center'},
            maxHeight: bottom - top,
        } as const;
    }

    const rect = anchor.getBoundingClientRect();
    const rightLimit = innerWidth - pickerWidth - margin - gap;
    const fitsRight = rect.right <= rightLimit;

    if (!mobile && (fitsRight || rect.left >= pickerWidth + margin + gap)) {
        // MUI clamps against the layout viewport, which can extend behind a tablet keyboard.
        const vertical = top > margin || bottom < innerHeight - margin ? (top + bottom) / 2 - rect.top : 'center';
        const dialogRight = anchor.closest('[role="dialog"]')?.getBoundingClientRect().right;
        const right = dialogRight && dialogRight <= rightLimit ? dialogRight : rect.right;

        return {
            anchorOrigin: {vertical, horizontal: fitsRight ? right - rect.left + gap : -gap},
            transformOrigin: {vertical: 'center', horizontal: fitsRight ? 'left' : 'right'},
            maxHeight: bottom - top,
        } as const;
    }

    // Keep the swatch visible and the picker clear of the keyboard and bottom navigation.
    const above = Math.min(rect.top - gap, bottom);
    const below = Math.max(rect.bottom + gap, top);
    const openUp = above - top > bottom - below;

    return {
        anchorOrigin: {vertical: (openUp ? above : below) - rect.top, horizontal: 'left'},
        transformOrigin: {vertical: openUp ? 'bottom' : 'top', horizontal: 'left'},
        maxHeight: Math.max(above - top, bottom - below),
    } as const;
}

interface ColorPickerFieldProps {
    label: string;
    value: string;
    disabled?: boolean;
    onChange: (value: string) => void;
    /** Reports unfinished typing too, so a form can refuse to submit an invalid color. */
    onDraftChange?: (raw: string) => void;
    /** For forms that show their own label above the field. */
    hideLabel?: boolean;
    /** Keep clipboard actions inside the picker when the inline field is narrow. */
    compact?: boolean;
    centered?: boolean;
}

export function ColorPickerField({label, value, disabled = false, onChange, onDraftChange, hideLabel = false,
    compact = false, centered = false}: ColorPickerFieldProps) {
    const [draft, setDraft] = useState(value);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [placement, setPlacement] = useState<ReturnType<typeof pickerPlacement>>();
    const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(value));
    const [pickerHex, setPickerHex] = useState(value);
    const [rgb, setRgb] = useState<string[]>(() => hexToRgb(value).map(String));
    const [recent, setRecent] = useState<string[]>(readRecent);
    const [feedback, setFeedback] = useState('');
    const [invalid, setInvalid] = useState(false);
    const [samplingScreen, setSamplingScreen] = useState(false);

    useEffect(() => {
        setDraft(value);
        setInvalid(false);
    }, [value]);

    useEffect(() => {
        if (!anchor) return;
        const reposition = () => setPlacement(pickerPlacement(anchor, centered));

        window.addEventListener('resize', reposition);
        window.visualViewport?.addEventListener('resize', reposition);
        window.visualViewport?.addEventListener('scroll', reposition);

        return () => {
            window.removeEventListener('resize', reposition);
            window.visualViewport?.removeEventListener('resize', reposition);
            window.visualViewport?.removeEventListener('scroll', reposition);
        };
    }, [anchor, centered]);

    function commit(raw: string) {
        const hex = normalizeHex(raw);

        if (!hex) {
            setInvalid(true);

            return false;
        }
        setDraft(hex);
        setInvalid(false);

        if (hex !== normalizeHex(value)) {
            setRecent(rememberColor(hex));
            onChange(hex);
        }

        return true;
    }

    function openPicker(element: HTMLElement) {
        const hex = normalizeHex(draft) ?? normalizeHex(value) ?? '#000000';

        setHsv(hexToHsv(hex));
        setPickerHex(hex);
        setRgb(hexToRgb(hex).map(String));
        setRecent(readRecent());
        setFeedback('');
        setPlacement(pickerPlacement(element, centered));
        setAnchor(element);
    }

    function updateHsv(next: HsvColor) {
        setHsv(next);
        const hex = hsvToHex(next);

        setPickerHex(hex);
        setRgb(hexToRgb(hex).map(String));
    }

    function selectColor(hex: string) {
        setPickerHex(hex);
        setHsv(hexToHsv(hex));
        setRgb(hexToRgb(hex).map(String));
    }

    function updateRgb(index: number, value: string) {
        if (!/^\d{0,3}$/.test(value) || Number(value) > 255) return;
        const next = rgb.map((channel, i) => i === index ? value : channel);

        setRgb(next);

        if (next.every((channel) => channel !== '')) {
            const hex = rgbToHex(next.map(Number) as RgbColor);

            setPickerHex(hex);
            setHsv(hexToHsv(hex));
        }
    }

    function pickPoint(event: PointerEvent<HTMLDivElement>) {
        const rect = event.currentTarget.getBoundingClientRect();

        if (!rect.width || !rect.height) return;
        const clamp = (n: number) => Math.max(0, Math.min(1, n));

        updateHsv({...hsv, s: clamp((event.clientX - rect.left) / rect.width),
            v: 1 - clamp((event.clientY - rect.top) / rect.height)});
    }

    function adjustPoint(event: KeyboardEvent<HTMLDivElement>) {
        const step = event.shiftKey ? 0.1 : 0.01;
        const clamp = (n: number) => Math.max(0, Math.min(1, n));
        const delta: Record<string, [number, number]> = {ArrowLeft: [-step, 0], ArrowRight: [step, 0],
            ArrowUp: [0, step], ArrowDown: [0, -step]};
        const change = delta[event.key];

        if (!change) return;
        event.preventDefault();
        updateHsv({...hsv, s: clamp(hsv.s + change[0]), v: clamp(hsv.v + change[1])});
    }

    async function copy(raw: string) {
        const hex = normalizeHex(raw);

        if (!hex) {
            setFeedback('Enter a valid HEX color first.');

            return;
        }

        try {
            await navigator.clipboard.writeText(hex);
            setFeedback('Color copied.');
        } catch {
            setFeedback('Clipboard unavailable. Select the HEX value to copy it.');
        }
    }

    async function paste(inPicker: boolean) {
        try {
            const hex = normalizeHex(await navigator.clipboard.readText());

            if (!hex) {
                setFeedback('Clipboard must contain a HEX color.');

                return;
            }

            if (inPicker) {
                selectColor(hex);
            } else commit(hex);
            setFeedback('Color pasted.');
        } catch {
            setFeedback('Clipboard unavailable. Paste into the HEX field instead.');
        }
    }

    async function copyRgb() {
        try {
            await navigator.clipboard.writeText(hexToRgb(pickerHex).join(', '));
            setFeedback('RGB copied.');
        } catch {setFeedback('Clipboard unavailable.');}
    }

    async function pickFromScreen() {
        const EyeDropper = (window as Window & {EyeDropper?: new () => {open: () => Promise<{sRGBHex: string}>}}).EyeDropper;

        if (!EyeDropper) return;

        try {
            // Hide the picker before the browser samples the screen.
            flushSync(() => setSamplingScreen(true));
            const hex = normalizeHex((await new EyeDropper().open()).sRGBHex);

            if (hex) selectColor(hex);
        } catch { /* The user can cancel screen selection. */ }
        finally {setSamplingScreen(false);}
    }

    function clipboardActions(inPicker: boolean) {
        return <>
            <Tooltip title='Copy HEX'><IconButton size='small' aria-label={'Copy ' + label + ' HEX'}
                onClick={() => {void copy(inPicker ? pickerHex : draft);}}><ContentCopyOutlined fontSize='small'/></IconButton></Tooltip>
            <Tooltip title='Paste HEX'><span><IconButton size='small' aria-label={'Paste ' + label + ' HEX'} disabled={disabled}
                onClick={() => {void paste(inPicker);}}><ContentPasteOutlined fontSize='small'/></IconButton></span></Tooltip>
        </>;
    }

    return <Box sx={{minWidth: 0}}>
        {!hideLabel && <Typography variant='body2' sx={{mb: 0.75}}>{label}</Typography>}
        <Stack direction='row' spacing={0.5} sx={{alignItems: 'center', minWidth: 0}}>
            <Tooltip title={'Choose ' + label.toLowerCase()}><span>
                <ButtonBase aria-label={'Choose ' + label.toLowerCase()} disabled={disabled}
                    onClick={(event) => openPicker(event.currentTarget)}
                    sx={{width: 36, height: 36, borderRadius: 1.5, border: '1px solid', borderColor: 'borderPrimary',
                        bgcolor: normalizeHex(draft) ?? value, flexShrink: 0, '&:focus-visible': {outline: '2px solid #5B8CFF'}}}/>
            </span></Tooltip>
            <TextField size='small' value={draft} error={invalid} disabled={disabled} onChange={(event) => {
                setDraft(event.target.value);
                setInvalid(false);
                onDraftChange?.(event.target.value);
            }}
                onBlur={() => commit(draft)} onKeyDown={(event) => {if (event.key === 'Enter') event.currentTarget.querySelector('input')?.blur();}}
                slotProps={{htmlInput: {'aria-label': label + ' HEX', maxLength: 7}}} sx={{flex: 1, minWidth: 0, '& input': {px: 1, fontFamily: 'monospace'}}}/>
            {!compact && clipboardActions(false)}
        </Stack>
        {invalid ? <FormHelperText error>Enter a valid HEX color.</FormHelperText> :
            feedback && !anchor ? <Feedback message={feedback}/> : null}
        <Popover open={!!anchor} anchorEl={anchor} onClose={() => {if (!samplingScreen) setAnchor(null);}}
            disableEnforceFocus={samplingScreen}
            anchorReference={centered ? 'anchorPosition' : 'anchorEl'} anchorPosition={placement?.anchorPosition}
            anchorOrigin={placement?.anchorOrigin} transformOrigin={placement?.transformOrigin} marginThreshold={margin}
            slotProps={{paper: {role: 'dialog', 'aria-label': label, sx: {visibility: samplingScreen ? 'hidden' : 'visible',
                display: 'flex', flexDirection: 'column', width: pickerWidth, maxWidth: 'calc(100vw - 32px)', borderRadius: 2,
                border: 1, borderColor: 'borderPrimary', bgcolor: 'background.paper',
                maxHeight: placement?.maxHeight, overflow: 'hidden'}}}}>
            <Stack spacing={1.5} sx={{p: 2, pb: 1, overflowY: 'auto', overscrollBehavior: 'contain', '& > *': {flexShrink: 0}}}>
                <Typography variant='subtitle2'>{label}</Typography>
                <Stack direction='row' spacing={1}>
                <Box role='slider' tabIndex={0} aria-label='Saturation and brightness' aria-valuemin={0} aria-valuemax={100}
                    aria-valuenow={Math.round(hsv.s * 100)} aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
                    onKeyDown={adjustPoint} onPointerDown={(event) => {event.currentTarget.setPointerCapture(event.pointerId); pickPoint(event);}}
                    onPointerMove={(event) => {if (event.currentTarget.hasPointerCapture(event.pointerId)) pickPoint(event);}}
                    sx={{height: 150, flex: 1, borderRadius: 1.5, position: 'relative', cursor: 'default', touchAction: 'none',
                        background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h}, 100%, 50%)`}}>
                    <Box sx={{position: 'absolute', left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, width: 14, height: 14,
                        border: '2px solid white', borderRadius: '50%', boxShadow: '0 0 0 1px #222', transform: 'translate(-50%, -50%)', pointerEvents: 'none'}}/>
                </Box>
                <Slider orientation='vertical' aria-label='Hue' min={0} max={359} value={hsv.h} onChange={(_, hue) => updateHsv({...hsv, h: Number(hue)})}
                    sx={{height: 150, width: 10, borderRadius: 8, background: 'linear-gradient(to top,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)',
                        '& .MuiSlider-rail, & .MuiSlider-track': {display: 'none'}, '& .MuiSlider-thumb': {bgcolor: '#fff', width: 16, height: 16}}}/>
                </Stack>
                <Stack direction='row' spacing={0.5} sx={{alignItems: 'center'}}>
                    <TextField size='small' label='HEX' value={pickerHex} onChange={(event) => {
                        const raw = event.target.value, hex = normalizeHex(raw);

                        setPickerHex(raw);

                        if (hex) {setHsv(hexToHsv(hex)); setRgb(hexToRgb(hex).map(String));}
                    }} sx={{flex: 1, minWidth: 0}} slotProps={{htmlInput: {maxLength: 7}}}/>
                    {clipboardActions(true)}
                </Stack>
                <Stack direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                    {(['R', 'G', 'B'] as const).map((channel, index) => <TextField key={channel} size='small' label={channel}
                        value={rgb[index]} onChange={(event) => updateRgb(index, event.target.value)}
                        onBlur={() => setRgb(hexToRgb(pickerHex).map(String))}
                        slotProps={{htmlInput: {inputMode: 'numeric', 'aria-label': channel}}} sx={{flex: 1, minWidth: 0}}/>)}
                    <Tooltip title='Copy RGB'><IconButton size='small' aria-label='Copy RGB' onClick={() => {void copyRgb();}}>
                        <ContentCopyOutlined fontSize='small'/></IconButton></Tooltip>
                </Stack>
                {([['Preset colors', presets], ['Recent colors', recent]] as const).map(([title, colors]) => colors.length > 0 &&
                    <Box key={title}>
                        <Typography variant='caption' color='text.secondary'>{title}</Typography>
                        <Stack direction='row' useFlexGap spacing={0.75} sx={{mt: 0.75, flexWrap: 'wrap'}}>
                            {colors.map((hex) => <Tooltip key={hex} title={hex}><ButtonBase aria-label={title + ' ' + hex}
                                aria-pressed={normalizeHex(pickerHex) === hex} onClick={() => selectColor(hex)}
                                sx={{width: 23, height: 23, borderRadius: 1, bgcolor: hex, border: '1px solid', borderColor: 'borderPrimary',
                                    outline: normalizeHex(pickerHex) === hex ? '2px solid #5b8cff' : 'none', outlineOffset: 1}}/></Tooltip>)}
                        </Stack>
                    </Box>)}
                {typeof (window as Window & {EyeDropper?: unknown}).EyeDropper === 'function' &&
                    <Button size='small' variant='outlined' startIcon={<ColorizeRounded/>} onClick={() => {void pickFromScreen();}}>Pick color from screen</Button>}
                {feedback && <Feedback message={feedback}/>}
            </Stack>
            <Stack direction='row' spacing={1} sx={{justifyContent: 'flex-end', flexShrink: 0, px: 2, pt: 0.5, pb: 2}}>
                <Button size='small' variant='outlined' onClick={() => setAnchor(null)}>Cancel</Button>
                <Button size='small' variant='contained' disabled={!normalizeHex(pickerHex)} onClick={() => {
                    if (commit(pickerHex)) {setAnchor(null); setFeedback('');}
                }}>Apply</Button>
            </Stack>
        </Popover>
    </Box>;
}
