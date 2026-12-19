import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import StatCards from '@modules/reservations/components/StatCards';
import type {StatsData, TabType} from '@modules/reservations/types';

const mockStats: StatsData = {
    todayReservations: 5,
    checkedIn: 8,
    pending: 3,
    waitList: 2,
    history: 10,
};

function renderStatCards(activeTab: TabType = 'history', onSelect = vi.fn()) {
    return {
        onSelect,
        ...render(
            <ThemeProvider>
                <StatCards stats={mockStats} activeTab={activeTab} onSelect={onSelect} />
            </ThemeProvider>,
        ),
    };
}

function cardButtons(): HTMLElement[] {
    return screen.getAllByRole('button');
}

describe('StatCards', () => {
    test('renders all 4 stat cards with the exact labels', () => {
        renderStatCards();

        expect(screen.getByText('Total')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.getByText('CHECKED')).toBeInTheDocument();
        expect(screen.getByText('Waiting')).toBeInTheDocument();
        expect(screen.queryByText('Checked In')).not.toBeInTheDocument();
        expect(
            cardButtons().map((card) =>
                within(card).getByText(/^(Pending|Waiting|CHECKED|Total)$/).textContent
            )
        ).toEqual(['Pending', 'Waiting', 'CHECKED', 'Total']);
    });

    test('displays correct numbers from stats prop', () => {
        renderStatCards();

        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('8')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
    });

    test('renders the exact mapped icon for each card with aria-hidden', () => {
        renderStatCards();

        const icons = [
            'GridViewOutlinedIcon',
            'BoltOutlinedIcon',
            'CheckCircleOutlinedIcon',
            'HourglassEmptyOutlinedIcon',
        ];

        for (const icon of icons) {
            expect(screen.getByTestId(icon)).toHaveAttribute('aria-hidden', 'true');
        }
    });

    test('marks only the active card as selected with stronger elevation', () => {
        renderStatCards('history');
        const [pending, waiting, checked, total] = cardButtons();

        expect(total).toHaveAttribute('aria-pressed', 'true');
        expect(total).toHaveAttribute('data-selected', 'true');
        expect(total).toHaveStyle({
            minHeight: '44px',
            boxShadow: '0 0 24px rgba(91, 140, 255, 0.30)',
        });

        for (const card of [pending, waiting, checked]) {
            expect(card).toHaveAttribute('aria-pressed', 'false');
            expect(card).toHaveAttribute('data-selected', 'false');
            expect(card).not.toHaveStyle({boxShadow: '0 0 24px rgba(91, 140, 255, 0.30)'});
        }
    });

    test('keeps keyboard focus separate from the selected card', () => {
        renderStatCards('history');
        const [pending, , , total] = cardButtons();

        fireEvent.keyDown(document, {key: 'Tab'});
        act(() => pending.focus());

        expect(pending).toHaveClass('Mui-focusVisible');
        expect(pending).toHaveAttribute('aria-pressed', 'false');
        expect(total).toHaveAttribute('aria-pressed', 'true');
    });

    test('uses each status color only for the selected card glow', () => {
        const selectedGlowCases = [
            {glow: '0 0 24px rgba(245, 158, 11, 0.30)', tab: 'upcoming' as TabType},
            {glow: '0 0 24px rgba(139, 92, 246, 0.30)', tab: 'waiting' as TabType},
            {glow: '0 0 24px rgba(76, 175, 80, 0.30)', tab: 'checked_in' as TabType},
            {glow: '0 0 24px rgba(91, 140, 255, 0.30)', tab: 'history' as TabType},
        ] as const;

        for (const {glow, tab} of selectedGlowCases) {
            const view = renderStatCards(tab);
            const selectedCard = cardButtons().find((card) => card.getAttribute('data-selected') === 'true');
            expect(selectedCard).toHaveAttribute('data-selected', 'true');
            expect(selectedCard).toHaveStyle({boxShadow: glow});
            for (const card of cardButtons()) {
                if (card !== selectedCard) {
                    expect(card).not.toHaveStyle({boxShadow: glow});
                }
            }
            view.unmount();
        }
    });

    test('uses the matching status color for the selected card border only', () => {
        const selectedBorderCases = [
            {border: '#F59E0B', tab: 'upcoming' as TabType},
            {border: '#8B5CF6', tab: 'waiting' as TabType},
            {border: '#4CAF50', tab: 'checked_in' as TabType},
            {border: '#5B8CFF', tab: 'history' as TabType},
        ] as const;

        for (const {border, tab} of selectedBorderCases) {
            const view = renderStatCards(tab);
            const selectedCard = cardButtons().find((card) => card.getAttribute('data-selected') === 'true');
            const selectedSurface = selectedCard?.firstElementChild;

            expect(selectedSurface).toHaveStyle({border: `1px solid ${border}`});

            for (const card of cardButtons()) {
                if (card === selectedCard) continue;
                expect(card.firstElementChild).not.toHaveStyle({border: `1px solid ${border}`});
            }
            view.unmount();
        }
    });

    test('clicks map to the exact tab values and re-clicking a selected card keeps it selected', () => {
        const onSelect = vi.fn();
        const view = renderStatCards('history', onSelect);
        const [pending, waiting, checked, total] = cardButtons();

        fireEvent.click(pending);
        fireEvent.click(waiting);
        fireEvent.click(checked);
        fireEvent.click(total);

        expect(onSelect.mock.calls.map(([tab]) => tab)).toEqual([
            'upcoming',
            'waiting',
            'checked_in',
            'history',
        ]);

        // Simulate the parent applying the last selection, then click again.
        view.rerender(
            <ThemeProvider>
                <StatCards stats={mockStats} activeTab='waiting' onSelect={onSelect} />
            </ThemeProvider>,
        );
        const waitingAgain = cardButtons()[1];

        fireEvent.click(waitingAgain);

        expect(waitingAgain).toHaveAttribute('aria-pressed', 'true');
        expect(onSelect).toHaveBeenLastCalledWith('waiting');
        expect(onSelect).toHaveBeenCalledTimes(5);
        expect(cardButtons().filter((card) => card.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    });
});
