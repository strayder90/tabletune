import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import Business from '@mui/icons-material/Business';
import {Button} from '@mui/material';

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
    // ── Content rendering ──

    test('renders title, description and icon when mounted', () => {
        renderComponent();

        expect(screen.getByText('Test Step Title')).toBeInTheDocument();
        expect(screen.getByText('Test step description text')).toBeInTheDocument();
        expect(screen.getByTestId('step-icon')).toBeInTheDocument();
    });

    test('renders without crashing when compact (mobile) variant is enabled', () => {
        renderComponent({compact: true});

        expect(screen.getByText('Test Step Title')).toBeInTheDocument();
        expect(screen.getByText('Test step description text')).toBeInTheDocument();
        expect(screen.getByTestId('step-icon')).toBeInTheDocument();
    });

    // ── Compact pixel geometry ──

    // Pins the compact (mobile) card footprint: content padding 1.5 (12px) and a 48px icon
    // container. Drag-and-drop this if the design tokens intentionally change — otherwise any
    // drift here is a responsive regression.
    test('compact variant pins card padding and icon container size via computed styles', () => {
        const {container} = renderComponent({compact: true});

        // Padding ships on the inner content wrapper (the title's nearest Box), not the root —
        // the root Box carries only border/radius/shadow.
        const contentBox = screen.getByText('Test Step Title').closest('.MuiBox-root') as HTMLElement;
        const iconContainer = screen.getByTestId('step-icon').closest('.MuiBox-root')?.parentElement as HTMLElement;

        // The narrow-format card root is the component's single rendered parent element.
        expect(container.firstChild).not.toBeNull();

        const contentPadding = getComputedStyle(contentBox).padding;
        const iconWidth = getComputedStyle(iconContainer).width;
        const iconHeight = getComputedStyle(iconContainer).height;

        // jsdom resolves these to exact px — pin precisely (compact 1.5 = 12px, icon 48px).
        expect(contentPadding).toBe('12px');
        expect(iconWidth).toBe('48px');
        expect(iconHeight).toBe('48px');
    });

    test('non-compact (desktop) variant keeps the wider 2.5-unit card padding', () => {
        const {container} = renderComponent({compact: false});

        const contentBox = screen.getByText('Test Step Title').closest('.MuiBox-root') as HTMLElement;
        expect(container.firstChild).not.toBeNull();

        const contentPadding = getComputedStyle(contentBox).padding;

        // Non-compact resolves the `md` breakpoint (3 units = 24px) — strictly wider than
        // the compact 12px, pinning desktop/legacy parity.
        expect(contentPadding).toBe('24px');
    });

    // ── Active state ──

    test('exposes button role and tabindex 0 when active', () => {
        renderComponent({isActive: true});

        const card = screen.getByRole('button');

        expect(card).toHaveAttribute('tabindex', '0');
    });

    test('calls onClick once when active card is clicked', () => {
        const onClick = vi.fn();
        renderComponent({isActive: true, onClick});

        const card = screen.getByRole('button');
        fireEvent.click(card);

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // Regression net: full-height content child means real mouse clicks land on a descendant,
    // never the card root — card body must activate exactly once (Issue 1).
    test('calls onClick once when a card body descendant (title) is clicked', () => {
        const onClick = vi.fn();
        renderComponent({isActive: true, onClick});

        fireEvent.click(screen.getByText('Test Step Title'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('does not call card onClick when inner action button is clicked', () => {
        const onClick = vi.fn();
        const actionSpy = vi.fn();
        renderComponent({
            isActive: true,
            onClick,
            action: (
                <Button data-testid='action-btn' onClick={actionSpy}>
                    Go
                </Button>
            ),
        });

        fireEvent.click(screen.getByTestId('action-btn'));

        expect(actionSpy).toHaveBeenCalledTimes(1);
        expect(onClick).toHaveBeenCalledTimes(0);
    });

    test('calls onClick once on Enter and once on Space keydown', () => {
        const onClick = vi.fn();
        renderComponent({isActive: true, onClick});

        const card = screen.getByRole('button');
        fireEvent.keyDown(card, {key: 'Enter'});

        expect(onClick).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(card, {key: ' '});

        expect(onClick).toHaveBeenCalledTimes(2);
    });

    test('does not call card onClick when Enter originates from inner button', () => {
        const onClick = vi.fn();
        const actionSpy = vi.fn();
        renderComponent({
            isActive: true,
            onClick,
            action: (
                <Button data-testid='action-btn' onClick={actionSpy}>
                    Go
                </Button>
            ),
        });

        fireEvent.keyDown(screen.getByTestId('action-btn'), {key: 'Enter'});

        expect(onClick).not.toHaveBeenCalled();
    });

    // ── Locked state ──

    test('renders locked card inert with lock icon and aria-disabled', () => {
        const onClick = vi.fn();
        const {container} = renderComponent({isActive: false, onClick});

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.getByTestId('LockIcon')).toBeInTheDocument();

        const root = container.firstChild as HTMLElement;
        expect(root).toHaveAttribute('aria-disabled', 'true');

        fireEvent.click(root);

        expect(onClick).not.toHaveBeenCalled();
    });

    // ── Completed state ──

    test('renders completed card with Done chip, check icon and no button role', () => {
        const onClick = vi.fn();
        const {container} = renderComponent({
            isCompleted: true,
            isActive: false,
            onClick,
        });

        expect(screen.getByText('Done')).toBeInTheDocument();
        expect(screen.getByTestId('CheckCircleIcon')).toBeInTheDocument();
        expect(screen.queryByTestId('LockIcon')).not.toBeInTheDocument();
        expect(screen.queryByRole('button')).not.toBeInTheDocument();

        const root = container.firstChild as HTMLElement;
        expect(root).not.toHaveAttribute('role', 'button');
    });

    // ── Step number accents ──

    test.each([1, 2, 3, 4])('renders STEP %i badge for active step', (stepNumber) => {
        renderComponent({stepNumber, isActive: true});

        expect(screen.getByText(`STEP ${stepNumber}`)).toBeInTheDocument();
    });

    test('applies distinct accent colors to primary and secondary steps', () => {
        const firstRender = renderComponent({stepNumber: 1, isActive: true});
        const primaryColor = window.getComputedStyle(screen.getByText('STEP 1')).color;
        firstRender.unmount();

        const secondRender = renderComponent({stepNumber: 2, isActive: true});
        const secondaryColor = window.getComputedStyle(screen.getByText('STEP 2')).color;

        expect(primaryColor).not.toBe(secondaryColor);
        secondRender.unmount();
    });

    // ── Completed accent ──

    test('renders Done chip with success background color', () => {
        renderComponent({isCompleted: true, isActive: false});

        const doneLabel = screen.getByText('Done');
        const chipRoot = doneLabel.closest('.MuiChip-root') as HTMLElement;

        expect(chipRoot).not.toBeNull();

        // happy-dom reports computed colors as source hex; jsdom as rgb()
        const backgroundColor = window.getComputedStyle(chipRoot).backgroundColor.toLowerCase();
        // success.main #22C55E resolved by happy-dom as hex — guards palette regressions (theme.ts)
        expect(['rgb(34, 197, 94)', '#22c55e']).toContain(backgroundColor);
    });
});
