/** Opens an email to the sender. The address comes from a form, so it can't add anything to the link. */
export function getAnswerLink(address: string): string {
    return `mailto:${encodeURIComponent(address).replaceAll('%40', '@')}?subject=${encodeURIComponent('Your message to TableTune')}`;
}
