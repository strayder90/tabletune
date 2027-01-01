/** A part of a whole as a percentage (0–100) with one decimal; 0 of nothing is 0. */
export function share(count: number, total: number): number {
    return total === 0 ? 0 : Math.round((count / total) * 1000) / 10;
}
