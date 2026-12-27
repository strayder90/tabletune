/** Shown after the short name of an organization, so that its team logins read like maria@retro.org. */
export const TEAM_LOGIN_ENDING = '.org';

/** Logins made before organizations had a name of their own end in @luminus.org. */
const RESERVED_SLUGS = ['luminus'];
const MAX_SLUG_LENGTH = 40;

/** "Café Đorđe & Co" becomes "cafe-djordje-co". Empty when a name has no Latin letters or numbers. */
export function toSlug(name: string): string {
    return name.toLowerCase()
        .replace(/đ/g, 'dj').replace(/ß/g, 'ss')
        .normalize('NFD').replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, MAX_SLUG_LENGTH)
        .replace(/^-+|-+$/g, '');
}

export function isValidSlug(slug: string): boolean {
    return slug.length > 0 && toSlug(slug) === slug;
}

export function isSlugTaken(slug: string, taken: readonly string[]): boolean {
    return RESERVED_SLUGS.includes(slug) || taken.includes(slug);
}

/** The second "Retro" becomes "retro-2". */
export function suggestSlug(name: string, taken: readonly string[]): string {
    const slug = toSlug(name);

    if (!slug || !isSlugTaken(slug, taken)) return slug;

    let number = 2;

    while (isSlugTaken(`${slug}-${number}`, taken)) number += 1;

    return `${slug}-${number}`;
}
