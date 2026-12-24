export const SUPPORT_EMAIL = 'support@tabletune.app';

export function supportMailto(subject: string): string {
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
