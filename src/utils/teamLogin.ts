/** Shown after the short name of an organization, so that its team logins read like maria@retro.org. */
export const TEAM_LOGIN_ENDING = '.org';

/** For an organization without a short name, and for every login made before there were short names. */
const SHARED_DOMAIN = 'luminus.org';
const RESERVED_SLUGS = ['luminus'];
/**
 * Firebase stores a team login with this behind it. Somebody may really own retro.org, but nobody can ever own an address
 * that ends in `.invalid` (RFC 2606). So no email about a team login reaches a stranger, and an owner with a real address
 * there still gets a login of their own.
 */
const HIDDEN_ENDING = '.invalid';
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

/** What comes after the @ in the logins of an organization, such as "retro.org". */
export function getTeamLoginDomain(slug: string | undefined | null): string {
    return slug && isValidSlug(slug) ? `${slug}${TEAM_LOGIN_ENDING}` : SHARED_DOMAIN;
}

/** The address that Firebase knows for a team login. Any other address stays as it is. */
export function toStoredLogin(address: string): string {
    const login = address.trim().toLowerCase();
    const domain = login.slice(login.lastIndexOf('@') + 1);
    const slug = domain.endsWith(TEAM_LOGIN_ENDING) ? domain.slice(0, -TEAM_LOGIN_ENDING.length) : '';

    return login.includes('@') && isValidSlug(slug) && domain !== SHARED_DOMAIN ? `${login}${HIDDEN_ENDING}` : address;
}

/** The address as people know and type it. */
export function toShownLogin(stored: string): string {
    return stored.endsWith(HIDDEN_ENDING) ? stored.slice(0, -HIDDEN_ENDING.length) : stored;
}

/** True for a login that was made for a team member, given the address that Firebase knows. */
export function isTeamLogin(stored: string | undefined | null): boolean {
    const login = stored?.toLowerCase() ?? '';

    return login.endsWith(HIDDEN_ENDING) || login.endsWith(`@${SHARED_DOMAIN}`);
}
