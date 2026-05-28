import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import type {DashboardMetricCard} from '@modules/dashboard/types';

const mockMetric: DashboardMetricCard = {
    id: 'metric-reservations',
    label: 'Reservations',
    value: '86',
    description: 'Booked tables across upcoming events',
    tone: 'primary',
};

describe('DashboardStatCard', () => {
    test('renders label, value, and description', () => {
        render(<DashboardStatCard metric={mockMetric}/>);

        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByText('86')).toBeInTheDocument();
        expect(screen.getByText('Booked tables across upcoming events')).toBeInTheDocument();
    });
});
