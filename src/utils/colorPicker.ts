export interface HsvColor {h: number; s: number; v: number}
export type RgbColor = [number, number, number];

export function hexToRgb(hex: string): RgbColor {
    const normalized = normalizeHex(hex) ?? '#000000';

    return [1, 3, 5].map((index) => parseInt(normalized.slice(index, index + 2), 16)) as RgbColor;
}

export function rgbToHex(rgb: RgbColor): string {
    return '#' + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('');
}

export function normalizeHex(value: string): string | null {
    const hex = value.trim().replace(/^#/, '');

    if (/^[\da-f]{3}$/i.test(hex)) return '#' + [...hex].map((digit) => digit + digit).join('').toLowerCase();

    return /^[\da-f]{6}$/i.test(hex) ? '#' + hex.toLowerCase() : null;
}

export function hexToHsv(hex: string): HsvColor {
    const normalized = normalizeHex(hex) ?? '#000000';
    const [r, g, b] = [1, 3, 5].map((index) => parseInt(normalized.slice(index, index + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
    const sector = !delta ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;

    return {h: (sector * 60 + 360) % 360, s: max ? delta / max : 0, v: max};
}

export function hsvToHex({h, s, v}: HsvColor): string {
    const chroma = v * s;
    const x = chroma * (1 - Math.abs((h / 60) % 2 - 1));
    const m = v - chroma;
    const rgb = h < 60 ? [chroma, x, 0] : h < 120 ? [x, chroma, 0] : h < 180 ? [0, chroma, x] :
        h < 240 ? [0, x, chroma] : h < 300 ? [x, 0, chroma] : [chroma, 0, x];

    return '#' + rgb.map((channel) => Math.round((channel + m) * 255).toString(16).padStart(2, '0')).join('');
}
