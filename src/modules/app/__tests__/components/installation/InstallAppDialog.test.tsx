import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import InstallAccess from '@modules/app/components/installation/InstallAccess';
import InstallAppDialog from '@modules/app/components/installation/InstallAppDialog';
import {listenForInstallation} from '@utils/installation';
import {claimReminder} from '@utils/installReminder';
import {ThemeProvider} from '@utils/mui';

beforeEach(() => {
    listenForInstallation();
    window.dispatchEvent(new Event('appinstalled'));
    sessionStorage.clear();
    localStorage.clear();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone Mobile Safari');
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

function open() {
    const close = vi.fn();

    render(<ThemeProvider><InstallAppDialog open onClose={close}/></ThemeProvider>);

    return close;
}

test('Safari instructions loop, pause, advance manually and never report a completed install', () => {
    vi.useFakeTimers();
    const close = open();

    expect(screen.getByText('Tap Share in Safari')).toBeVisible();
    act(() => vi.advanceTimersByTime(3500));
    expect(screen.getByText('Choose Add to Home Screen')).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'Pause tutorial'}));
    act(() => vi.advanceTimersByTime(3500));
    expect(screen.getByText('Choose Add to Home Screen')).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'Next instruction'}));
    expect(screen.getByText('Turn on Open as Web App')).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'Play tutorial'}));
    act(() => vi.advanceTimersByTime(3500));
    expect(screen.getByText('After you add it')).toBeVisible();
    act(() => vi.advanceTimersByTime(3500));
    expect(screen.getByText('Tap Share in Safari')).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'Got it'}));
    expect(close).toHaveBeenCalledOnce();
    expect(claimReminder('operator')).toBe(false);
});

test.each(['accepted', 'dismissed', 'failed'])('Android only uses an available prompt after a click (%s)', async outcome => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Android Chrome');
    const prompt = vi.fn(async () => { if (outcome === 'failed') throw new Error('unavailable'); });

    open();
    expect(screen.getByText(/Open the Chrome menu/)).toBeVisible();
    act(() => {window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
        prompt, userChoice: Promise.resolve({outcome}),
    }));});
    expect(prompt).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Install TableTune'}));
    expect(prompt).toHaveBeenCalledOnce();
    expect(await screen.findByText(outcome === 'accepted' ? /after installation/ : /Installation was not completed/)).toBeVisible();
    expect(screen.queryByRole('button', {name: 'Install TableTune'})).toBeNull();
});

test('the mobile reminder waits for idle, yields to open dialogs and uses a dismissible banner', () => {
    vi.useFakeTimers();
    const view = render(<ThemeProvider><div aria-modal='true'/><InstallAccess reminderFor='staff'/></ThemeProvider>);

    act(() => vi.advanceTimersByTime(8100));
    expect(screen.queryByText('Install TableTune')).toBeNull();
    view.rerender(<ThemeProvider><div/><InstallAccess reminderFor='staff'/></ThemeProvider>);
    fireEvent.keyDown(document);
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.queryByText('Install TableTune')).toBeNull();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Install TableTune')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Close'}));
    expect(screen.queryByText('Install TableTune')).toBeNull();
});

test('opening the reminder and dismissing the guide suppresses further prompts in this tab', async () => {
    vi.useFakeTimers();
    render(<ThemeProvider><InstallAccess reminderFor='staff'/></ThemeProvider>);
    act(() => vi.advanceTimersByTime(8100));
    vi.useRealTimers();
    fireEvent.click(screen.getByText('Install TableTune'));
    fireEvent.click(await screen.findByLabelText('Close installation guide'));
    expect(screen.queryByText('Install TableTune')).toBeNull();
    expect(claimReminder('another-user')).toBe(false);
});

test('corrupt reminder history suppresses automatic prompts while manual installation still works', () => {
    localStorage.setItem('tabletune.install.reminder:one', '{');
    expect(claimReminder('one')).toBe(false);
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone Instagram');
    open();
    expect(screen.getByText(/Open this page in Safari/)).toBeVisible();
    expect(screen.getByRole('button', {name: 'Copy install link'})).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'Previous instruction'}));
    expect(screen.getByText('After you add it')).toBeVisible();
    act(() => {window.dispatchEvent(new Event('appinstalled'));});
    expect(screen.getByText(/after installation/)).toBeVisible();
});

test('manual installation stays available after three weekly reminders and hides after installation', () => {
    const week = 7 * 86400000;
    const start = Date.now();

    expect(claimReminder('one', start)).toBe(true);
    expect(claimReminder('one', start + week - 1)).toBe(false);
    expect(claimReminder('one', start + week)).toBe(true);
    expect(claimReminder('one', start + week * 2)).toBe(true);
    expect(claimReminder('one', start + week * 3)).toBe(false);
    expect(claimReminder('two', start)).toBe(true);
    render(<ThemeProvider><InstallAccess/></ThemeProvider>);
    expect(screen.getByText('Install TableTune')).toBeVisible();
    act(() => {window.dispatchEvent(new Event('appinstalled'));});
    expect(screen.queryByText('Install TableTune')).toBeNull();
});

test.each([
    ['Android', 'Open the Chrome menu', 'Choose Add to Home screen', 'Confirm with Install', 'Open TableTune'],
    ['Desktop', 'Find the install icon', 'Choose Install TableTune', 'Click Install to confirm', 'Launch TableTune'],
])('%s shows all four frames and resets when a different guide is chosen', (platform, ...titles) => {
    vi.useFakeTimers();
    open();
    fireEvent.click(screen.getByRole('tab', {name: platform}));
    for (const title of titles) {
        expect(screen.getByText(title)).toBeVisible();
        act(() => vi.advanceTimersByTime(3500));
    }
    expect(screen.getByText(titles[0])).toBeVisible();
    fireEvent.click(screen.getByLabelText('Next instruction'));
    fireEvent.click(screen.getByRole('tab', {name: 'iPhone & iPad'}));
    expect(screen.getByText('Tap Share in Safari')).toBeVisible();
    expect(screen.queryByRole('img', {name: /QR code/})).toBeNull();
});

test.each([
    ['https://tabletuneio.web.app', 'production'],
    ['https://tabletuneio-staging.web.app', 'staging'],
    ['http://localhost:5174', 'local'],
])('the desktop QR for %s never includes private data and offers a fallback', (origin, asset) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Windows Chrome');
    vi.stubGlobal('location', new URL(origin + '/auth/action?oobCode=private#discard'));
    try {
        open();
        const qr = screen.getByRole('img', {name: /QR code/});

        expect(qr).toHaveAttribute('src', '/install-' + asset + '.svg');
        expect(qr.closest('a')).toHaveAttribute('href', origin + '/welcome?install=1');
        fireEvent.error(qr);
        expect(screen.getByRole('button', {name: 'Copy install link'})).toBeVisible();
    } finally {
        vi.unstubAllGlobals();
    }
});
