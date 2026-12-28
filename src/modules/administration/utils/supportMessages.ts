import type {Organization, SupportMessage} from '@/types/firestore';

/** Finds a message by its text, or by who sent it from where. */
export function filterSupportMessages(messages: readonly SupportMessage[], search: string, organizations: readonly Organization[]): SupportMessage[] {
    const text = search.trim().toLowerCase();
    const names = new Map(organizations.map(({id, name}) => [id, name]));

    return messages.filter(({text: message, senderName, account, contact, venueName, organizationId}) =>
        [message, senderName, account, contact, venueName, organizationId && names.get(organizationId)].some((value) => value?.toLowerCase().includes(text)));
}

/** Opens an email to the sender. The address comes from a form, so it can't add anything to the link. */
export function getAnswerLink(address: string, subject: string = 'Your message to TableTune'): string {
    return `mailto:${encodeURIComponent(address).replaceAll('%40', '@')}?subject=${encodeURIComponent(subject)}`;
}
