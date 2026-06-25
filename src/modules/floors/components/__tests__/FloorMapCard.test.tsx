import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import FloorMapCard from '@modules/floors/components/FloorMapCard';
import type {OnboardingFloorMap} from '@/types/firestore';

const mockFloorMap: OnboardingFloorMap = {
    id: 'f1',
    name: 'Main Floor',
    ownerId: 'user-1',
    venueId: 'venue-1',
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
    hasBeenUpdated: false,
    createdBy: 'user-1',
    updatedBy: 'user-1',
};

const mockFloorMapUpdated: OnboardingFloorMap = {
    ...mockFloorMap,
    id: 'f3',
    name: 'Renovated Floor',
    hasBeenUpdated: true,
    updatedAt: '20/07/2026',
};

function renderComponent(
    floorMap: OnboardingFloorMap = mockFloorMap,
    overrides?: {
        createdByName?: string;
        updatedByName?: string;
        onEdit?: (floorMap: OnboardingFloorMap) => void;
    }
) {
    const onClick = vi.fn();
    const onEdit = overrides?.onEdit ?? vi.fn();

    return {
        onClick,
        onEdit,
        ...render(
            <ThemeProvider>
                <FloorMapCard
                    floorMap={floorMap}
                    onClick={onClick}
                    onEdit={overrides?.onEdit}
                    createdByName={overrides?.createdByName}
                    updatedByName={overrides?.updatedByName}
                />
            </ThemeProvider>
        ),
    };
}

describe('FloorMapCard', () => {
    test('renders floor map name', () => {
        renderComponent();

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
    });

    test('renders created date with label', () => {
        renderComponent();

        expect(screen.getByText('Created: 18/06/2026')).toBeInTheDocument();
    });

    test('renders created by name when provided', () => {
        renderComponent(mockFloorMap, {createdByName: 'Alice Johnson'});

        expect(screen.getByText('Created by: Alice Johnson')).toBeInTheDocument();
    });

    test('renders dash for created by when name not provided', () => {
        renderComponent(mockFloorMap);

        expect(screen.getByText('Created by: —')).toBeInTheDocument();
    });

    test('renders dash for updated when hasBeenUpdated is false', () => {
        renderComponent();

        expect(screen.getByText('Updated: —')).toBeInTheDocument();
        expect(screen.getByText('Updated by: —')).toBeInTheDocument();
    });

    test('renders updated date when hasBeenUpdated is true', () => {
        renderComponent(mockFloorMapUpdated);

        expect(screen.getByText('Updated: 20/07/2026')).toBeInTheDocument();
        expect(screen.queryByText('Updated: —')).not.toBeInTheDocument();
    });

    test('renders updated by name when hasBeenUpdated and name provided', () => {
        renderComponent(mockFloorMapUpdated, {updatedByName: 'Bob Smith'});

        expect(screen.getByText('Updated by: Bob Smith')).toBeInTheDocument();
    });

    test('renders dash for updated by when hasBeenUpdated but name not provided', () => {
        renderComponent(mockFloorMapUpdated);

        expect(screen.getByText('Updated by: —')).toBeInTheDocument();
    });

    test('renders dash for updated by when not updated even with name prop', () => {
        renderComponent(mockFloorMap, {updatedByName: 'Alice Johnson'});

        expect(screen.getByText('Updated by: —')).toBeInTheDocument();
    });

    test('calls onClick when card is clicked', () => {
        const {onClick} = renderComponent();

        const card = screen.getByText('Main Floor').closest('.MuiCard-root');
        expect(card).toBeInTheDocument();

        if (card) {
            fireEvent.click(card);
        }

        expect(onClick).toHaveBeenCalledWith(mockFloorMap);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('calls onEdit when edit icon is clicked', () => {
        const onEdit = vi.fn();
        renderComponent(mockFloorMap, {onEdit});

        const editIcon = screen.getByTestId('EditOutlinedIcon');
        expect(editIcon).toBeInTheDocument();

        fireEvent.click(editIcon);

        expect(onEdit).toHaveBeenCalledWith(mockFloorMap);
        expect(onEdit).toHaveBeenCalledTimes(1);
    });

    test('does not show edit icon when onEdit is not provided', () => {
        renderComponent(mockFloorMap, {});

        expect(screen.queryByTestId('EditOutlinedIcon')).not.toBeInTheDocument();
    });

    test('stops propagation when edit icon is clicked', () => {
        const onClick = vi.fn();
        const onEdit = vi.fn();

        render(
            <ThemeProvider>
                <div onClick={onClick}>
                    <FloorMapCard
                        floorMap={mockFloorMap}
                        onClick={vi.fn()}
                        onEdit={onEdit}
                    />
                </div>
            </ThemeProvider>
        );

        const editIcon = screen.getByTestId('EditOutlinedIcon');
        fireEvent.click(editIcon);

        expect(onEdit).toHaveBeenCalledWith(mockFloorMap);
        expect(onClick).not.toHaveBeenCalled();
    });

    test('renders different floor map names', () => {
        const floorMapNoVenue: OnboardingFloorMap = {
            ...mockFloorMap,
            id: 'f2',
            name: 'VIP Lounge',
            venueId: null,
        };
        renderComponent(floorMapNoVenue);

        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('renders created date for different dates', () => {
        const floorMapWithDifferentDate: OnboardingFloorMap = {
            ...mockFloorMap,
            createdAt: '20/07/2026',
        };

        renderComponent(floorMapWithDifferentDate);

        expect(screen.getByText('Created: 20/07/2026')).toBeInTheDocument();
    });
});
