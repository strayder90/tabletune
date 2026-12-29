import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import WelcomeMessageDialog from '@modules/administration/components/WelcomeMessageDialog';
import {ThemeProvider} from '@utils/mui';

const recipient = {firstName: 'Alex', organization: 'Müller & Sons', email: 'alex@example.test'};

test('edited draft is used for copying and email without claiming it was sent', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {...navigator, clipboard: {writeText}});
    const close = vi.fn();
    render(<ThemeProvider><WelcomeMessageDialog recipient={recipient} onClose={close} /></ThemeProvider>);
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

test('failed password email is visible while keeping the manual welcome draft usable', () => {
    render(<ThemeProvider><WelcomeMessageDialog recipient={{...recipient, emailSent: false}} onClose={vi.fn()} /></ThemeProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('the email was not sent');
    expect(screen.getByRole('link', {name: 'Open in email'})).toBeInTheDocument();
});
