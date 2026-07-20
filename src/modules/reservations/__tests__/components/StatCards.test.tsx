import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import StatCards from '@modules/reservations/components/StatCards';
import type {StatsData} from '@modules/reservations/types';

const mockStats: StatsData = {
    todayReservations: 5,
    checkedIn: 8,
    pending: 3,
    waitList: 2,
    history: 10,
};

function renderStatCards(stats?: StatsData) {
    return render(
        <ThemeProvider>
            <StatCards stats={stats ?? mockStats} />
        </ThemeProvider>,
    );
}

describe('StatCards', () => {
    test('renders all 4 stat cards with correct labels', () => {
        renderStatCards();

        expect(screen.getByText("Today's")).toBeInTheDocument();
        expect(screen.getByText('Checked In')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.getByText('History')).toBeInTheDocument();
    });

    test('displays correct numbers from stats prop', () => {
        renderStatCards();

        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('8')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
        expect(screen.getByText('10')).toBeInTheDocument();
    });
});
