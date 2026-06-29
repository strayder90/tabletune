import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import VenueSettings from '@modules/venueSettings/pages/VenueSettings';

// ── Mocks ──
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/admin/venue']}>
            <ThemeProvider>
                <VenueSettings />
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('VenueSettings', () => {
    test('renders the page with heading', () => {
        renderPage();

        expect(screen.getByText('Venue Settings')).toBeInTheDocument();
    });

    test('renders "coming soon" message', () => {
        renderPage();

        expect(screen.getByText('Venue settings and configuration will appear here.')).toBeInTheDocument();
    });

    test('renders back button that navigates to dashboard', () => {
        renderPage();

        const backButton = screen.getByText('Back to Dashboard');

        expect(backButton).toBeInTheDocument();

        fireEvent.click(backButton);
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
});
