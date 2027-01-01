import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import {ThemeProvider} from '@utils/mui';
import EventCard from '@modules/events/components/EventCard';
import type {EventDisplayData} from '@modules/events/types';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

const mockEvent: EventDisplayData = {
    id: 'evt-test',
    name: 'Test Night',
    dateIso: '2099-06-26',
    date: {month: 'JUN', day: '26', accent: 'blue'},
    dateTime: 'Fri, Jun 26, 2099',
    entryPrice: '0',
    startTime: '22:00',
    endTime: '04:00',
    venue: 'Main Hall',
    categoryLabel: 'Entertainment',
    status: 'confirmed',
    guestsConfirmed: 45,
    guestsTotal: 200,
    guestsWaiting: 12,
    hasFloorMap: false,
    floorMapName: '',
    isActive: false,
    isPast: false,
};

const mockEventDraft: EventDisplayData = {
    id: 'evt-draft',
    name: 'Draft Event',
    dateIso: '2099-07-04',
    date: {month: 'JUL', day: '4', accent: 'orange'},
    dateTime: 'Sat, Jul 4, 2099',
    entryPrice: '0',
    startTime: '20:00',
    endTime: '02:00',
    venue: 'Rooftop Lounge',
    categoryLabel: 'Business',
    status: 'draft',
    guestsConfirmed: 10,
    guestsTotal: 80,
    guestsWaiting: 0,
    hasFloorMap: true,
    floorMapName: '',
    isActive: false,
    isPast: false,
};

const mockEventCancelled: EventDisplayData = {
    id: 'evt-cancelled',
    name: 'Cancelled Show',
    dateIso: '2099-08-15',
    date: {month: 'AUG', day: '15', accent: 'purple'},
    dateTime: 'Sat, Aug 15, 2099',
    entryPrice: '0',
    startTime: '21:00',
    endTime: '03:00',
    venue: 'VIP Room',
    categoryLabel: 'Special Event',
    status: 'cancelled',
    guestsConfirmed: 5,
    guestsTotal: 50,
    guestsWaiting: 0,
    hasFloorMap: false,
    floorMapName: '',
    isActive: false,
    isPast: false,
};

function renderEventCard(event?: EventDisplayData, onClick?: () => void) {
    return render(
        <ThemeProvider>
            <EventCard event={event ?? mockEvent} onClick={onClick} onEdit={vi.fn()} onDelete={vi.fn()} />
        </ThemeProvider>,
    );
}

describe('EventCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default: a role with every events bit, so the pre-existing overflow-menu
        // assertions keep their meaning. Suites asserting hiding override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    test('renders event title', () => {
        renderEventCard();

        expect(screen.getByText('Test Night')).toBeInTheDocument();
    });

    test('renders date block with month and day', () => {
        renderEventCard();

        expect(screen.getByText('JUN')).toBeInTheDocument();
        expect(screen.getByText('26')).toBeInTheDocument();
    });

    test('renders metadata date/time/category', () => {
        renderEventCard();

        expect(screen.getByText('Fri, Jun 26, 2099')).toBeInTheDocument();
        expect(screen.getByText('22:00 – 04:00')).toBeInTheDocument();
        expect(screen.getByText('Entertainment')).toBeInTheDocument();
    });

    test('renders status badge', () => {
        renderEventCard();

        expect(screen.getByText('Confirmed')).toBeInTheDocument();
    });

    test('renders guest count inline with status', () => {
        renderEventCard();

        // Guest count is now horizontal: "45 / 200"
        expect(screen.getByText('45')).toBeInTheDocument();
        expect(screen.getByText('/ 200')).toBeInTheDocument();
    });

    test('renders overflow menu button', () => {
        renderEventCard();

        expect(screen.getByLabelText('Event options')).toBeInTheDocument();
    });

    test('click handler works', () => {
        const onClick = vi.fn();
        renderEventCard(mockEvent, onClick);

        fireEvent.click(screen.getByText('Test Night'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('renders draft status correctly', () => {
        renderEventCard(mockEventDraft);

        expect(screen.getByText('Draft Event')).toBeInTheDocument();
        expect(screen.getByText('Draft')).toBeInTheDocument();
        expect(screen.getByText('Business')).toBeInTheDocument();
    });

    test('renders cancelled status correctly', () => {
        renderEventCard(mockEventCancelled);

        expect(screen.getByText('Cancelled Show')).toBeInTheDocument();
        expect(screen.getByText('Cancelled')).toBeInTheDocument();
        expect(screen.getByText('Special Event')).toBeInTheDocument();
    });

    test('renders all metadata icons', () => {
        const {container} = renderEventCard();

        expect(
            container.querySelector('[data-testid="CalendarTodayRoundedIcon"]'),
        ).toBeInTheDocument();
        expect(
            container.querySelector('[data-testid="AccessTimeRoundedIcon"]'),
        ).toBeInTheDocument();
    });

    test('opens menu on overflow click', () => {
        renderEventCard();

        const moreButton = screen.getByLabelText('Event options');
        fireEvent.click(moreButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('menu has edit and delete items', () => {
        renderEventCard();

        fireEvent.click(screen.getByLabelText('Event options'));

        const editItem = screen.getByText('Edit');
        const deleteItem = screen.getByText('Delete');

        expect(editItem).toBeInTheDocument();
        expect(deleteItem).toBeInTheDocument();
    });

    test('menu close on item click', async () => {
        renderEventCard();

        fireEvent.click(screen.getByLabelText('Event options'));
        expect(screen.getByText('Edit')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Edit'));
        await waitFor(() => {
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        });
    });

    test('card click only triggers when onClick is provided', () => {
        const onClick = vi.fn();
        renderEventCard(mockEventDraft, onClick);

        fireEvent.click(screen.getByText('Draft Event'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('does not render Active chip when event is inactive', () => {
        renderEventCard(mockEvent);

        expect(screen.queryByText('Active')).not.toBeInTheDocument();
    });

    test('renders Active chip when event is active', () => {
        const activeEvent = {...mockEvent, isActive: true};
        renderEventCard(activeEvent);

        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('explains the guest count on tap without opening the event', async () => {
        const onClick = vi.fn();
        renderEventCard(mockEvent, onClick);
        const info = screen.getByRole('button', {name: 'About guests'});

        fireEvent.mouseOver(info);
        fireEvent.click(info);

        const tooltip = await screen.findByRole('tooltip');
        expect(tooltip).toHaveTextContent('Checked in:45 guests');
        expect(tooltip).toHaveTextContent('Booked, not here yet:143 guests');
        expect(tooltip).toHaveTextContent('Wait list:12 guests');
        expect(onClick).not.toHaveBeenCalled();
    });

    describe('changing the category', () => {
        function renderWithCategory(onCategoryChange = vi.fn()) {
            const onClick = vi.fn();
            render(<ThemeProvider><EventCard event={mockEvent} onClick={onClick} onCategoryChange={onCategoryChange} /></ThemeProvider>);

            return {onClick, onCategoryChange};
        }

        test('reports the picked category without opening the event', () => {
            const {onClick, onCategoryChange} = renderWithCategory();

            fireEvent.click(screen.getByRole('button', {name: /change category/i}));
            fireEvent.click(screen.getByRole('menuitem', {name: 'Wedding'}));

            expect(onCategoryChange).toHaveBeenCalledWith('Wedding');
            expect(onClick).not.toHaveBeenCalled();
        });

        test('does not save when the current category is picked again', () => {
            const {onCategoryChange} = renderWithCategory();

            fireEvent.click(screen.getByRole('button', {name: /change category/i}));
            fireEvent.click(screen.getByRole('menuitem', {name: 'Entertainment'}));

            expect(onCategoryChange).not.toHaveBeenCalled();
        });

        test('only shows the category to a role without events UPDATE', () => {
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));
            renderWithCategory();

            expect(screen.getByText('Entertainment')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /change category/i})).not.toBeInTheDocument();
        });
    });

    describe('event mutation gates', () => {
        test('given events UPDATE, when the card renders, then the overflow button is offered', () => {
            // GIVEN a role that may update events
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events']}));

            // WHEN the card renders
            renderEventCard();

            // THEN the action affordance is present
            expect(screen.getByLabelText('Event options')).toBeInTheDocument();
        });

        test('given no events UPDATE and no DELETE, when the card renders, then the overflow button is hidden', () => {
            // GIVEN a read-only events role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the card renders
            renderEventCard();

            // THEN no action affordance exists
            expect(screen.queryByLabelText('Event options')).not.toBeInTheDocument();
        });

        test('given no events UPDATE and no DELETE, when the card renders, then the event summary is still shown', () => {
            // GIVEN a read-only events role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the card renders
            renderEventCard();

            // THEN the read path is untouched
            expect(screen.getByText('Test Night')).toBeInTheDocument();
            expect(screen.getByText('45')).toBeInTheDocument();
        });

        test('given no events UPDATE, when the overflow menu opens, then only Delete is offered', () => {
            // GIVEN a delete-only role, which includes the reservations that go with an event
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (resource, action) => ['events', 'reservations'].includes(resource) && action === PermissionAction.DELETE,
            }));

            // WHEN the overflow menu is opened
            renderEventCard();
            fireEvent.click(screen.getByLabelText('Event options'));

            // THEN the update-only entries are absent
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
            expect(screen.queryByText('Activate')).not.toBeInTheDocument();
            expect(screen.getByText('Delete')).toBeInTheDocument();
        });

        test('given no events DELETE, when the overflow menu opens, then the destructive entry is absent', () => {
            // GIVEN an update-only role
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (resource, action) => resource === 'events' && action === PermissionAction.UPDATE,
            }));

            // WHEN the overflow menu is opened
            renderEventCard();
            fireEvent.click(screen.getByLabelText('Event options'));

            // THEN only the update entries remain
            expect(screen.getByText('Edit')).toBeInTheDocument();
            expect(screen.queryByText('Delete')).not.toBeInTheDocument();
        });

        test('given an unresolved gate, when the card renders, then the overflow button is hidden', () => {
            // GIVEN the role document has not settled — fail closed
            mockUsePermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));

            // WHEN the card renders
            renderEventCard();

            // THEN nothing mutating is offered
            expect(screen.queryByLabelText('Event options')).not.toBeInTheDocument();
        });
    });

    test('an event without an end shows only when it starts', () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());
        render(<ThemeProvider><EventCard event={{...mockEvent, endTime: ''}} /></ThemeProvider>);

        expect(screen.getByText('22:00')).toBeInTheDocument();
    });
});
