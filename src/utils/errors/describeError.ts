import {describeDevice} from '@/utils/device';
import {nameOperation} from '@/utils/errors/operations';
import type {AppError, Outcome} from '@/utils/errors/types';

const OUTCOMES: Record<Outcome, string> = {failed: 'Not completed', unknown: 'Not confirmed', partial: 'Partly completed'};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const formatTime = (iso: string) => new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short',
});

/**
 * Everything that support may see of an error, and nothing else. Each line is named here one by one: no message of Firebase, no id, no
 * name and no address may ever join them.
 */
export function describeError(error: AppError): [label: string, value: string][] {
    return [
        ['Error code', error.code],
        ['Reference', error.reference],
        ['Operation', nameOperation(error.operation)],
        ['Result', OUTCOMES[error.outcome]],
        ['Category', capitalize(error.category)],
        ['Cause', error.cause],
        ['Time', formatTime(error.happenedAt)],
        ['Page', capitalize(error.page)],
        ['Connection', error.isOnline ? 'Online' : 'Offline'],
        ['App version', import.meta.env.VITE_APP_VERSION || 'Not known'],
        ['Device', describeDevice()],
    ];
}

/** The same lines as text, for an email or a chat. */
export const printError = (error: AppError): string => describeError(error).map(([label, value]) => `${label}: ${value}`).join('\n');
