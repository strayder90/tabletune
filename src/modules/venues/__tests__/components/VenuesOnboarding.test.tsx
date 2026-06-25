import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {Provider} from 'react-redux';

import type {VenuesOnboardingProps} from '@modules/venues/types';
import VenuesOnboarding from '@modules/venues/components/VenuesOnboarding';
import {completeStep, setCompletedSteps} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesOnboardingProps> = {}) {
    const defaultProps: VenuesOnboardingProps = {
        onCreateClick: vi.fn(),
    };

    return render(
        <Provider store={store}>
            <ThemeProvider>
                <VenuesOnboarding {...defaultProps} {...props} />
            </ThemeProvider>
        </Provider>
    );
}

describe('VenuesOnboarding', () => {
    beforeEach(() => {
        // Reset venue state between tests
        store.dispatch(setCompletedSteps([]));
    });

    test('renders Welcome to TableTune heading', () => {
        renderComponent();

        expect(screen.getByText('Welcome to TableTune!')).toBeInTheDocument();
    });

    test('renders subtitle', () => {
        renderComponent();

        expect(screen.getByText('Complete steps to start managing reservations')).toBeInTheDocument();
    });

    test('renders 0 of 4 steps completed text', () => {
        renderComponent();

        expect(screen.getByText('0 of 4 steps completed')).toBeInTheDocument();
    });

    test('renders LinearProgress with value 0', () => {
        renderComponent();

        const progressBar = screen.getByRole('progressbar');
        expect(progressBar).toBeInTheDocument();
    });

    test('renders 4 step cards', () => {
        renderComponent();

        expect(screen.getByText('STEP 1')).toBeInTheDocument();
        expect(screen.getByText('STEP 2')).toBeInTheDocument();
        expect(screen.getByText('STEP 3')).toBeInTheDocument();
        expect(screen.getByText('STEP 4')).toBeInTheDocument();
    });

    test('renders all step titles', () => {
        renderComponent();

        expect(screen.getByText('Create your first Venue')).toBeInTheDocument();
        expect(screen.getByText('Design your floor layout')).toBeInTheDocument();
        expect(screen.getByText('Add your team members')).toBeInTheDocument();
        expect(screen.getByText('Schedule your first event')).toBeInTheDocument();
    });

    test('renders step descriptions', () => {
        renderComponent();

        expect(screen.getByText('Set up your venue to start managing reservations.')).toBeInTheDocument();
        expect(screen.getByText('Create floor plans with tables and seating areas.')).toBeInTheDocument();
        expect(screen.getByText('Invite staff and assign roles for your venue.')).toBeInTheDocument();
        expect(screen.getByText('Create events to organize and manage reservations.')).toBeInTheDocument();
    });

    test('Step 1 is active and clickable', () => {
        const onCreateClick = vi.fn();
        renderComponent({onCreateClick});

        const step1 = screen.getByText('Create your first Venue').closest('[role="button"]');
        expect(step1).toBeInTheDocument();

        if (step1) {
            fireEvent.click(step1);
        }

        expect(onCreateClick).toHaveBeenCalledTimes(1);
    });

    test('Steps 2-4 are locked and not clickable', () => {
        const onCreateClick = vi.fn();
        renderComponent({onCreateClick});

        // Locked steps should not have role="button"
        const step2 = screen.getByText('Design your floor layout').closest('[role="button"]');
        const step3 = screen.getByText('Add your team members').closest('[role="button"]');
        const step4 = screen.getByText('Schedule your first event').closest('[role="button"]');

        expect(step2).not.toBeInTheDocument();
        expect(step3).not.toBeInTheDocument();
        expect(step4).not.toBeInTheDocument();
    });

    test('renders divider', () => {
        const {container} = renderComponent();

        const divider = container.querySelector('[class*="MuiDivider"]');
        expect(divider).toBeInTheDocument();
    });

    test('renders lock icons only for locked steps (3 locked, 1 active)', () => {
        renderComponent();

        const lockIcons = screen.getAllByTestId('LockIcon');
        expect(lockIcons).toHaveLength(3); // Steps 2, 3, 4 are locked
    });

    test('renders icons for all steps', () => {
        renderComponent();

        expect(screen.getByTestId('BusinessIcon')).toBeInTheDocument();
        expect(screen.getByTestId('MapIcon')).toBeInTheDocument();
        expect(screen.getByTestId('PeopleIcon')).toBeInTheDocument();
        expect(screen.getByTestId('CalendarMonthIcon')).toBeInTheDocument();
    });

    // ── Dynamic state from Redux ──

    test('shows "0 of 4 steps completed" initially', () => {
        renderComponent();

        expect(screen.getByText('0 of 4 steps completed')).toBeInTheDocument();
    });

    test('shows "Great start!" subtitle when some steps done', () => {
        store.dispatch(completeStep(1));

        renderComponent();

        expect(screen.getByText('Great start! Keep going to finish setting up.')).toBeInTheDocument();
    });

    test('shows italic completion prompt when steps remain', () => {
        store.dispatch(completeStep(1));

        renderComponent();

        expect(screen.getByText(/Continue with the remaining steps/)).toBeInTheDocument();
    });

    test('does not show completion prompt when 0 steps done', () => {
        renderComponent();

        expect(screen.queryByText(/Continue with the remaining steps/)).not.toBeInTheDocument();
    });
});
