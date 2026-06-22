import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {Business} from '@mui/icons-material';

import type {VenuesOnboardingStepProps} from '@modules/venues/types';
import VenuesOnboardingStep from '@modules/venues/components/VenuesOnboardingStep';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesOnboardingStepProps> = {}) {
    const defaultProps: VenuesOnboardingStepProps = {
        stepNumber: 1,
        title: 'Test Step Title',
        description: 'Test step description text',
        icon: <Business data-testid='step-icon' />,
        isActive: true,
        isCompleted: false,
    };

    return render(
        <ThemeProvider>
            <VenuesOnboardingStep {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('VenuesOnboardingStep', () => {
    test('renders title and description', () => {
        renderComponent({title: 'My Title', description: 'My Description'});

        expect(screen.getByText('My Title')).toBeInTheDocument();
        expect(screen.getByText('My Description')).toBeInTheDocument();
    });

    test('renders badge with correct step number for active step', () => {
        renderComponent({stepNumber: 1});

        expect(screen.getByText('STEP 1')).toBeInTheDocument();
    });

    test('renders badge with correct step number for locked step', () => {
        renderComponent({stepNumber: 2, isActive: false});

        expect(screen.getByText('STEP 2')).toBeInTheDocument();
    });

    test('renders lock icon for locked step', () => {
        renderComponent({isActive: false});

        expect(screen.getByTestId('LockIcon')).toBeInTheDocument();
    });

    test('does not render lock icon for active step', () => {
        renderComponent({isActive: true});

        expect(screen.queryByTestId('LockIcon')).not.toBeInTheDocument();
    });

    test('renders icon', () => {
        renderComponent();

        expect(screen.getByTestId('step-icon')).toBeInTheDocument();
    });

    test('calls onClick when active step is clicked', () => {
        const onClick = vi.fn();
        renderComponent({isActive: true, onClick});

        const card = screen.getByRole('button');
        fireEvent.click(card);

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('does not call onClick when locked step is clicked', () => {
        const onClick = vi.fn();
        renderComponent({isActive: false, onClick});

        const card = screen.queryByRole('button');
        // Locked step should not be a button
        expect(card).not.toBeInTheDocument();
        expect(onClick).not.toHaveBeenCalled();
    });

    test('active step has pointer cursor', () => {
        renderComponent({isActive: true});

        const card = screen.getByRole('button');
        expect(card).toHaveStyle('cursor: pointer');
    });

    test('locked step has default cursor', () => {
        const {container} = renderComponent({isActive: false});

        // The root Box should have cursor: default
        const box = container.firstChild as HTMLElement;
        expect(box).toHaveStyle('cursor: default');
    });

    test('triggers onClick on Enter key', () => {
        const onClick = vi.fn();
        renderComponent({isActive: true, onClick});

        const card = screen.getByRole('button');
        fireEvent.keyDown(card, {key: 'Enter'});

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('triggers onClick on Space key', () => {
        const onClick = vi.fn();
        renderComponent({isActive: true, onClick});

        const card = screen.getByRole('button');
        fireEvent.keyDown(card, {key: ' '});

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // ── Completed state ──

    test('shows "Done" chip for completed step', () => {
        renderComponent({isCompleted: true});

        expect(screen.getByText('Done')).toBeInTheDocument();
    });

    test('does not show lock icon for completed step', () => {
        renderComponent({isCompleted: true});

        expect(screen.queryByTestId('LockIcon')).not.toBeInTheDocument();
    });

    test('completed step does not have role="button"', () => {
        renderComponent({isCompleted: true, onClick: vi.fn()});

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('completed step has default cursor', () => {
        const {container} = renderComponent({isCompleted: true});

        const box = container.firstChild as HTMLElement;
        expect(box).toHaveStyle('cursor: default');
    });
});
