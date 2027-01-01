import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import WelcomeMessageDialog from '@modules/administration/components/WelcomeMessageDialog';
import {ThemeProvider} from '@utils/mui';
import {settled} from '@/testing/settled';

const markSent = vi.hoisted(() => ({mutate: vi.fn(), isPending: false, error: null as Error | null}));

vi.mock('@/hooks/administration.hooks', () => ({useMarkWelcomeSent: () => markSent}));

beforeEach(() => {
    vi.resetAllMocks();
    markSent.error = null;
});

const recipient = {organizationId: 'o1', firstName: 'Alex', organization: 'Müller & Sons', email: 'alex@example.test'};

test('edited draft is used for copying and email without claiming it was sent', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {...navigator, clipboard: {writeText}});
    const close = vi.fn();
    render(<ThemeProvider><WelcomeMessageDialog recipient={recipient} onClose={close} onSent={vi.fn()} /></ThemeProvider>);
    fireEvent.change(screen.getByLabelText('Subject'), {target: {value: 'Hello & welcome'}});
    fireEvent.change(screen.getByLabelText('Message'), {target: {value: 'Müller\nTeam'}});
    fireEvent.click(screen.getByRole('button', {name: 'Copy text'}));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Hello & welcome\r\n\r\nMüller\nTeam'));
    const href = screen.getByRole('link', {name: 'Open in email'}).getAttribute('href')!;
    expect(new URLSearchParams(href.split('?')[1]).get('body')).toBe('Müller\r\nTeam');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Not now'}));
    expect(close).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
});

test('copies the address and the edited subject on their own', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {...navigator, clipboard: {writeText}});
    render(<ThemeProvider><WelcomeMessageDialog recipient={recipient} onClose={vi.fn()} onSent={vi.fn()} /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button', {name: 'Copy email address'}));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('alex@example.test'));
    fireEvent.change(screen.getByLabelText('Subject'), {target: {value: 'Hello & welcome'}});
    fireEvent.click(screen.getByRole('button', {name: 'Copy subject'}));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('Hello & welcome'));
    vi.unstubAllGlobals();
});

test('the message about the password email can be closed without closing the draft', () => {
    const close = vi.fn();
    render(<ThemeProvider><WelcomeMessageDialog recipient={{...recipient, emailSent: true}} onClose={close} onSent={vi.fn()} /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button', {name: 'Dismiss message'}));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
});

test('failed password email is visible while keeping the manual welcome draft usable', () => {
    render(<ThemeProvider><WelcomeMessageDialog recipient={{...recipient, emailSent: false}} onClose={vi.fn()} onSent={vi.fn()} /></ThemeProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('the email was not sent');
    expect(screen.getByRole('link', {name: 'Open in email'})).toBeInTheDocument();
});

test('only the admin saying so marks the message as sent, not opening or copying it', async () => {
    const onSent = vi.fn();
    markSent.mutate.mockImplementation((_id: string, {onSuccess}: {onSuccess: () => void}) => onSuccess());
    render(<ThemeProvider><WelcomeMessageDialog recipient={recipient} onClose={vi.fn()} onSent={onSent} /></ThemeProvider>);
    fireEvent.click(screen.getByRole('link', {name: 'Open in email'}));
    fireEvent.click(screen.getByRole('button', {name: 'Copy text'}));
    expect(markSent.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Mark as sent'}));
    expect(markSent.mutate).toHaveBeenCalledExactlyOnceWith('o1', expect.anything());
    expect(onSent).toHaveBeenCalledOnce();
    await settled();
});

test('stays open with the reason when marking fails', () => {
    markSent.error = new FirestoreServiceError('unavailable', 'x');
    render(<ThemeProvider><WelcomeMessageDialog recipient={recipient} onClose={vi.fn()} onSent={vi.fn()} /></ThemeProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('The change wasn’t saved');
    expect(screen.getByRole('button', {name: 'Mark as sent'})).toBeEnabled();
});

test('pressing Enter in the subject sends nothing and keeps the draft', () => {
    const close = vi.fn();
    const sent = vi.fn();
    render(<ThemeProvider><WelcomeMessageDialog recipient={recipient} onClose={close} onSent={sent} /></ThemeProvider>);
    fireEvent.change(screen.getByLabelText('Subject'), {target: {value: 'Hello'}});
    fireEvent.submit(screen.getByLabelText('Subject').closest('form')!);
    expect(screen.getByLabelText('Subject')).toHaveValue('Hello');
    expect(sent).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
});
