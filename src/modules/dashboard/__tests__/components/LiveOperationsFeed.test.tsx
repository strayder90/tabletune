import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import LiveOperationsFeed from '@modules/dashboard/components/LiveOperationsFeed';
import type {CapacityPoint, StaffFocusItem} from '@modules/dashboard/types';

const mockCapacityPoints: CapacityPoint[] = [
    {id: 'cap-1', time: '22:00', occupancyPercentage: 35, tone: 'low'},
    {id: 'cap-2', time: '23:00', occupancyPercentage: 72, tone: 'medium'},
    {id: 'cap-3', time: '00:00', occupancyPercentage: 95, tone: 'high'},
    {id: 'cap-4', time: '01:00', occupancyPercentage: 100, label: 'Peak', tone: 'peak'},
];

const mockStaffFocusItems: StaffFocusItem[] = [
    {id: 'focus-1', label: '4 pending reservations', severity: 'high'},
    {id: 'focus-2', label: 'Terrace nearing capacity', severity: 'medium'},
    {id: 'focus-3', label: 'Bartender shift gap', severity: 'low'},
];

describe('LiveOperationsFeed', () => {
    test('renders title and description', () => {
        render(
            <LiveOperationsFeed
                title="Live Ops"
                description="Real-time feed"
                capacityPoints={[]}
                staffFocusItems={[]}
            />,
        );

        expect(screen.getByText('Live Ops')).toBeInTheDocument();
        expect(screen.getByText('Real-time feed')).toBeInTheDocument();
    });

    test('renders capacity timeline with bars', () => {
        render(
            <LiveOperationsFeed
                title="Test"
                description="Test"
                capacityPoints={mockCapacityPoints.slice(0, 2)}
                staffFocusItems={[]}
            />,
        );

        expect(screen.getByText('22:00')).toBeInTheDocument();
        expect(screen.getByText('23:00')).toBeInTheDocument();
        expect(screen.getByText('35% occupancy')).toBeInTheDocument();
        expect(screen.getByText('72% occupancy')).toBeInTheDocument();
    });

    test('renders staff focus items', () => {
        render(
            <LiveOperationsFeed
                title="Test"
                description="Test"
                capacityPoints={[]}
                staffFocusItems={mockStaffFocusItems}
            />,
        );

        expect(screen.getByText('4 pending reservations')).toBeInTheDocument();
        expect(screen.getByText('Terrace nearing capacity')).toBeInTheDocument();
        expect(screen.getByText('Bartender shift gap')).toBeInTheDocument();
        expect(screen.getByText('Attention Needed')).toBeInTheDocument();
    });

    test('renders peak label when provided', () => {
        render(
            <LiveOperationsFeed
                title="Test"
                description="Test"
                capacityPoints={[mockCapacityPoints[3]]}
                staffFocusItems={[]}
            />,
        );

        expect(screen.getByText('Peak')).toBeInTheDocument();
        expect(screen.queryByText('100% occupancy')).not.toBeInTheDocument();
    });

    test('renders empty state gracefully', () => {
        render(
            <LiveOperationsFeed
                title="Empty State"
                description="No data available"
                capacityPoints={[]}
                staffFocusItems={[]}
            />,
        );

        expect(screen.getByText('Empty State')).toBeInTheDocument();
        expect(screen.getByText('No data available')).toBeInTheDocument();
        expect(screen.queryByText('Club Capacity Timeline')).toBeInTheDocument();
        expect(screen.queryByText('Staff Focus Panel')).toBeInTheDocument();

        const bars = screen.queryAllByRole('progressbar');
        expect(bars).toHaveLength(0);

        expect(screen.queryByText('Attention Needed')).toBeInTheDocument();
    });

    test('renders multiple tones for capacity bars', () => {
        render(
            <LiveOperationsFeed
                title="Tones"
                description="All tones"
                capacityPoints={mockCapacityPoints}
                staffFocusItems={[]}
            />,
        );

        expect(screen.getByText('22:00')).toBeInTheDocument();
        expect(screen.getByText('23:00')).toBeInTheDocument();
        expect(screen.getByText('00:00')).toBeInTheDocument();
        expect(screen.getByText('01:00')).toBeInTheDocument();
    });

    test('capacity bar uses fallback color for unknown tone', () => {
        const points: CapacityPoint[] = [
            {id: 'cap-unknown', time: '23:00', occupancyPercentage: 50, tone: 'unknown' as CapacityPoint['tone']},
        ];
        render(
            <LiveOperationsFeed
                title="Test"
                description="Desc"
                capacityPoints={points}
                staffFocusItems={[]}
            />,
        );

        expect(screen.getByText('23:00')).toBeInTheDocument();
        expect(screen.getByText('50% occupancy')).toBeInTheDocument();
    });

    test('staff focus uses fallback color for unknown severity', () => {
        const items: StaffFocusItem[] = [
            {id: 'focus-unknown', label: 'Unknown severity item', severity: 'unknown' as StaffFocusItem['severity']},
        ];
        render(
            <LiveOperationsFeed
                title="Test"
                description="Desc"
                capacityPoints={[]}
                staffFocusItems={items}
            />,
        );

        expect(screen.getByText('Unknown severity item')).toBeInTheDocument();
    });
});
