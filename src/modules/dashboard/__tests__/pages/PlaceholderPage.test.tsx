import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter, Routes, Route} from 'react-router-dom';

import PlaceholderPage from '@modules/dashboard/pages/PlaceholderPage';
import {ThemeProvider} from '@utils/mui/ThemeProvider';

function renderPlaceholder({
    title,
    phase,
    description,
}: {
    title: string;
    phase?: string;
    description?: string;
}) {
    return render(
        <MemoryRouter>
            <ThemeProvider>
                <PlaceholderPage title={title} phase={phase} description={description} />
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('PlaceholderPage', () => {
    test('Renders the title', () => {
        renderPlaceholder({title: 'My Feature'});
        expect(screen.getByRole('heading', {level: 4, name: 'My Feature'})).toBeInTheDocument();
    });

    test('Renders phase badge when provided', () => {
        renderPlaceholder({title: 'Test', phase: '2'});
        expect(screen.getByText('Planned for Phase 2')).toBeInTheDocument();
    });

    test('Does not render phase badge when not provided', () => {
        renderPlaceholder({title: 'Test'});
        expect(screen.queryByText(/Planned for Phase/)).not.toBeInTheDocument();
    });

    test('Shows default description when not provided', () => {
        renderPlaceholder({title: 'Test'});
        expect(
            screen.getByText('This feature is coming soon. It will be available in an upcoming release.')
        ).toBeInTheDocument();
    });

    test('Shows custom description when provided', () => {
        renderPlaceholder({title: 'Test', description: 'Custom description text'});
        expect(screen.getByText('Custom description text')).toBeInTheDocument();
    });

    test('Renders Back to Dashboard button', () => {
        renderPlaceholder({title: 'Test'});
        expect(screen.getByRole('button', {name: 'Back to Dashboard'})).toBeInTheDocument();
    });

    test('Back button navigates to /dashboard', () => {
        render(
            <MemoryRouter initialEntries={['/placeholder']}>
                <ThemeProvider>
                    <Routes>
                        <Route
                            path='/placeholder'
                            element={<PlaceholderPage title='Test' />}
                        />
                        <Route
                            path='/dashboard'
                            element={<div data-testid='dashboard-page' />}
                        />
                    </Routes>
                </ThemeProvider>
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('button', {name: 'Back to Dashboard'}));
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
});
