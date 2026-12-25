import {Box, Divider, Menu, MenuItem, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';

import type {FloorEditorTopBarProps} from '@modules/floorEditor/types';

function PdfIcon() {
    return (
        <Box sx={{position: 'relative', display: 'grid'}}>
            <InsertDriveFileOutlined/>
            <Box component='span' sx={{
                position: 'absolute', left: 7, bottom: 2, px: 0.4, borderRadius: 0.5, bgcolor: 'error.main', color: 'common.white',
                fontSize: 8, lineHeight: 1.4, fontWeight: 800, letterSpacing: 0.3,
            }}>PDF</Box>
        </Box>
    );
}

const ENTRIES = [
    {format: null, label: 'Import floor plan', hint: 'TableTune JSON • Creates an inactive copy', Icon: UploadFileOutlined},
    {format: 'json', label: 'Export floor plan', hint: 'TableTune JSON • Can be imported again', Icon: FileDownloadOutlined},
    {format: 'png', label: 'Export as image', hint: 'PNG • The floor on screen', Icon: ImageOutlined},
    {format: 'pdf', label: 'Export as PDF', hint: 'A4 • Every floor on its own page', Icon: PdfIcon},
] as const;

interface FloorFileMenuProps {
    anchor: HTMLElement | null;
    busy: boolean;
    /** False with unsaved changes: the file would not match the saved floor. */
    canExportFile: boolean;
    onClose: () => void;
    onImport?: () => void;
    onExport: FloorEditorTopBarProps['onExport'];
}

function FloorFileMenu({anchor, busy, canExportFile, onClose, onImport, onExport}: FloorFileMenuProps) {
    return (
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: 'right'}} transformOrigin={{vertical: 'top', horizontal: 'right'}}
            slotProps={{
                paper: {sx: (theme) => ({
                    width: 368, maxWidth: 'calc(100vw - 32px)', mt: 1, borderRadius: 2.5, border: 1, borderColor: 'borderPrimary',
                    background: `linear-gradient(160deg, ${theme.palette.backgroundSurface}, ${theme.palette.backgroundApp})`,
                    boxShadow: `0 24px 60px ${alpha(theme.palette.common.black, 0.6)}`,
                })},
                list: {sx: {p: 1.25, display: 'flex', flexDirection: 'column', gap: 0.75}},
            }}>
            {ENTRIES.map(({format, label, hint, Icon}) => {
                const unsaved = format === 'json' && !canExportFile;

                return (
                    <MenuItem key={label} aria-label={label} disabled={busy || unsaved || (format ? !onExport : !onImport)}
                        // One highlight at a time: it follows the pointer as well as the arrow keys.
                        onMouseEnter={(event) => event.currentTarget.focus()}
                        onClick={() => {
                            onClose();

                            if (format) onExport?.(format);
                            else onImport?.();
                        }}
                        sx={({palette, transitions}) => {
                            const surface = `linear-gradient(${palette.backgroundSurface}, ${palette.backgroundSurface}) padding-box`;

                            return {
                                gap: 1.25, px: 1, py: 0.75, minHeight: 52, whiteSpace: 'normal', borderRadius: 2,
                                border: '1px solid transparent',
                                background: `${surface}, linear-gradient(${palette.borderPrimary}, ${palette.borderPrimary}) border-box`,
                                '& .file-menu-icon': {
                                    flexShrink: 0, display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 1.5,
                                    color: 'text.primary', bgcolor: 'backgroundSurfaceLight',
                                    transition: transitions.create('background-color', {duration: transitions.duration.shortest}),
                                },
                                '&:hover, &:focus, &.Mui-focusVisible': {
                                    background: `linear-gradient(110deg, ${alpha(palette.primary.main, 0.4)}, ${alpha(palette.secondary.main, 0.35)}) padding-box, `
                                        + `${surface}, ${palette.gradientPrimary} border-box`,
                                    boxShadow: `0 0 12px ${alpha(palette.primary.main, 0.35)}`,
                                    '& .file-menu-icon': {bgcolor: 'primary.main'},
                                },
                                '&.Mui-disabled': {opacity: 0.5},
                            };
                        }}>
                        <Box className='file-menu-icon'><Icon/></Box>
                        <Divider orientation='vertical' flexItem sx={{my: 0.5}}/>
                        <Box sx={{flex: 1, minWidth: 0}}>
                            <Typography variant='body2' sx={{fontWeight: 700}}>{label}</Typography>
                            <Typography variant='caption' sx={{display: 'block', lineHeight: 1.4, color: 'text.secondary'}}>{unsaved ? 'Save your changes first' : hint}</Typography>
                        </Box>
                        <ChevronRightRounded fontSize='small' sx={{color: 'text.secondary'}}/>
                    </MenuItem>
                );
            })}
            <Box component='li' role='none' sx={{
                display: 'flex', alignItems: 'center', gap: 1, mt: 0.25, pt: 1, px: 0.5, borderTop: 1, borderColor: 'borderPrimary', outline: 0,
            }}>
                <InfoOutlined color='primary' sx={{fontSize: 16}}/>
                <Typography variant='caption' color='text.secondary'>Choose an option to export or import your floor plan.</Typography>
            </Box>
        </Menu>
    );
}

export default FloorFileMenu;
