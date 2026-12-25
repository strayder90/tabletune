/** Search text without accents, capitals and outer spaces, so "Prijovic" also finds "Prijović". */
export function normalizeSearchText(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
}
