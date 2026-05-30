import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

const mockClosePrompt = vi.fn();
const mockUpdateServiceWorker = vi.fn();

const mockUseAppUpdate = vi.hoisted(() => vi.fn());

vi.mock('@modules/app/hooks/useAppUpdate', () => ({
    useAppUpdate: mockUseAppUpdate,
}));

import AppUpdateNotification from '@modules/app/components/AppUpdateNotification';

function renderComponent(): ReturnType<typeof render> {
    return render(
        <ThemeProvider>
            <AppUpdateNotification />
        </ThemeProvider>
    );
}

describe('AppUpdateNotification', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppUpdate.mockReturnValue({
            needRefresh: false,
            updateServiceWorker: mockUpdateServiceWorker,
            closePrompt: mockClosePrompt,
        });
    });

    test('renders nothing when needRefresh is false', () => {
        const {container} = renderComponent();

        expect(container.firstChild).toBeNull();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('renders notification when needRefresh is true', () => {
        mockUseAppUpdate.mockReturnValue({
            needRefresh: true,
            updateServiceWorker: mockUpdateServiceWorker,
            closePrompt: mockClosePrompt,
        });

        renderComponent();

        expect(screen.getByText('Application Updated')).toBeInTheDocument();
        expect(
            screen.getByText('A new version of TableTune is available.')
        ).toBeInTheDocument();
    });

    test('"Later" button calls closePrompt', () => {
        mockUseAppUpdate.mockReturnValue({
            needRefresh: true,
            updateServiceWorker: mockUpdateServiceWorker,
            closePrompt: mockClosePrompt,
        });

        renderComponent();

        const laterButton = screen.getByRole('button', {name: /later/i});
        expect(laterButton).toBeInTheDocument();

        fireEvent.click(laterButton);

        expect(mockClosePrompt).toHaveBeenCalledTimes(1);
    });

    test('"Update Now" button calls updateServiceWorker', () => {
        mockUseAppUpdate.mockReturnValue({
            needRefresh: true,
            updateServiceWorker: mockUpdateServiceWorker,
            closePrompt: mockClosePrompt,
        });

        renderComponent();

        const updateButton = screen.getByRole('button', {name: /update now/i});
        expect(updateButton).toBeInTheDocument();

        fireEvent.click(updateButton);

        expect(mockUpdateServiceWorker).toHaveBeenCalledTimes(1);
    });

    test('has correct ARIA attributes', () => {
        mockUseAppUpdate.mockReturnValue({
            needRefresh: true,
            updateServiceWorker: mockUpdateServiceWorker,
            closePrompt: mockClosePrompt,
        });

        renderComponent();

        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeInTheDocument();
        expect(dialog).toHaveAttribute('aria-label', 'Application update available');
    });
});
