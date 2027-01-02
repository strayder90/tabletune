import {Avatar} from '@mui/material';
import {alpha} from '@mui/material/styles';

const COLORS = ['primary', 'secondary', 'success', 'warning', 'info', 'beige'] as const;

/** "Velvet Lounge" → VL, "Retro" → RE */
export function getInitials(name: string): string {
    const words = name.trim().split(/\s+/);

    return (words.length > 1 ? `${[...words[0]][0]}${[...words[1]][0]}` : [...words[0]].slice(0, 2).join('')).toUpperCase();
}

/** The same customer always has the same colour, also under a new name. */
const pickColor = (id: string) => COLORS[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % COLORS.length];

function CustomerAvatar({id, name}: {id: string; name: string}) {
    const color = pickColor(id);

    return (
        <Avatar aria-hidden variant='rounded' sx={({palette}) => ({
            width: 38, height: 38, borderRadius: '11px', fontSize: '0.8125rem', fontWeight: 700, color: palette.mode === 'light' ? palette[color].dark : palette[color].light,
            bgcolor: alpha(palette[color].main, 0.18), border: `1px solid ${alpha(palette[color].main, 0.35)}`,
        })}>
            {getInitials(name)}
        </Avatar>
    );
}

export default CustomerAvatar;
