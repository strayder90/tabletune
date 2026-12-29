import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import WelcomePage from '@modules/authorization/pages/WelcomePage';
import {ThemeProvider} from '@utils/mui';
import {listenForInstallation} from '@utils/installation';

function open() {
    render(<ThemeProvider><MemoryRouter initialEntries={['/welcome']}><Routes>
        <Route path='/welcome' element={<WelcomePage/>}/>
        <Route path='/' element={<h1>Login destination</h1>}/>
    </Routes></MemoryRouter></ThemeProvider>);
}

beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla Windows Firefox');
    listenForInstallation();
    window.dispatchEvent(new Event('appinstalled'));
});

test('desktop fallback can be completed, backtracked and skipped to login', () => {
    open();
    fireEvent.click(screen.getByRole('button', {name: 'Get started'}));
    expect(screen.getByText(/browser does not offer installation/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'I have added it'}));
    expect(screen.getByText(/from your desktop/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'Back'}));
    expect(screen.getByText('Step 2 of 3')).toBeVisible();
    fireEvent.click(screen.getByRole('link', {name: 'Skip and log in here'}));
    expect(screen.getByRole('heading', {name: 'Login destination'})).toBeVisible();
});

test('iPhone embedded browser offers Safari guidance while keeping normal steps reachable', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone Instagram');
    open();
    fireEvent.click(screen.getByRole('button', {name: 'Get started'}));
    expect(screen.getByText(/Open this page in Safari/)).toBeVisible();
    expect(screen.getByText('Choose Add to Home Screen.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name: 'I have added it'}));
    expect(screen.getByText(/from your Home Screen/)).toBeVisible();
    expect(screen.getByRole('link', {name: 'Need help? Write to us'})).toHaveAttribute('href', expect.stringContaining('mailto:'));
});

test.each(['accepted', 'dismissed', 'error'] as const)('handles an early install prompt that is %s', async outcome => {
    const prompt = vi.fn(async () => { if (outcome === 'error') throw new Error('Browser refused'); });
    const event = Object.assign(new Event('beforeinstallprompt', {cancelable: true}), {
        prompt, userChoice: Promise.resolve({outcome}),
    });
    window.dispatchEvent(event);
    open();
    fireEvent.click(screen.getByRole('button', {name: 'Get started'}));
    fireEvent.click(screen.getByRole('button', {name: 'Install Table Tune'}));
    await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
    if (outcome === 'accepted') {
        expect(await screen.findByText('Step 3 of 3')).toBeVisible();
    } else {
        expect(await screen.findByText(/Installation was not completed/)).toBeVisible();
        expect(screen.getByText('Step 2 of 3')).toBeVisible();
        expect(screen.queryByRole('button', {name: 'Install Table Tune'})).not.toBeInTheDocument();
    }
});

test('an installed iOS app redirects directly to login', async () => {
    Object.defineProperty(navigator, 'standalone', {configurable: true, value: true});
    try {
        open();
        expect(await screen.findByRole('heading', {name: 'Login destination'})).toBeVisible();
    } finally {
        Object.defineProperty(navigator, 'standalone', {configurable: true, value: undefined});
    }
});

test('a standalone desktop app redirects directly to login', () => {
    const original = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation(query => {
        const result = original(query);

        return {...result, matches: query === '(display-mode: standalone)' || result.matches};
    });
    open();
    expect(screen.getByRole('heading', {name: 'Login destination'})).toBeVisible();
});

test('an install event arriving after the page loads becomes available', () => {
    open();
    fireEvent.click(screen.getByRole('button', {name: 'Get started'}));
    act(() => { window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
        prompt: vi.fn(), userChoice: Promise.resolve({outcome: 'accepted'}),
    })); });
    expect(screen.getByRole('button', {name: 'Install Table Tune'})).toBeVisible();
});

test('a completed installation removes the saved prompt', () => {
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
        prompt: vi.fn(), userChoice: Promise.resolve({outcome: 'accepted'}),
    }));
    open();
    fireEvent.click(screen.getByRole('button', {name: 'Get started'}));
    expect(screen.getByRole('button', {name: 'Install Table Tune'})).toBeVisible();
    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(screen.queryByRole('button', {name: 'Install Table Tune'})).not.toBeInTheDocument();
    expect(screen.getByText(/browser does not offer installation/)).toBeVisible();
});
