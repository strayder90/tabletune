import React from 'react';
import {afterEach, beforeEach, describe, expect, onTestFinished, test, vi} from 'vitest';
import {act, render as renderComponent, screen, fireEvent, waitFor, within} from '@testing-library/react';
import dayjs from 'dayjs';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';

import {ThemeProvider} from '@utils/mui';
import type {Event, GuestProfile, Reservation} from '@/types/firestore';
import type {GatedProps} from '@modules/floorEditor/__tests__/types';
import {ChangedMeanwhileError, FirestoreServiceError} from '@/services/errors';
import {UnconfirmedReservationError} from '@/services/reservation-transactions';
import {SLOW_SAVE_MS} from '@/hooks/useLeavableSave';
import {PermissionAction} from '@/utils/permission';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import type {ReservationFormDialogProps} from '@modules/floorEditor/types';
import {settled} from '@/testing/settled';
import {createWrapper} from '@/hooks/__tests__/testUtils';

// ── Mocks (hoisted before vi.mock) ──

const mockFindUnconfirmed = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUpdateReservationMutateAsync = vi.hoisted(() => vi.fn());
const mockUseUpdateReservation = vi.hoisted(() => vi.fn());
const mockMoveReservationToWaitingListMutateAsync = vi.hoisted(() => vi.fn());
const mockUseMoveReservationToWaitingList = vi.hoisted(() => vi.fn());
const mockCreateReservationMutateAsync = vi.hoisted(() => vi.fn());
const mockUseCreateReservationWithTableAssignment = vi.hoisted(() => vi.fn());
const mockDeleteReservationMutateAsync = vi.hoisted(() => vi.fn());
const mockUseDeleteReservation = vi.hoisted(() => vi.fn());
const mockFindOrCreateGuestMutateAsync = vi.hoisted(() => vi.fn());
const mockUseFindOrCreateGuest = vi.hoisted(() => vi.fn());
const mockUpdateGuestMutateAsync = vi.hoisted(() => vi.fn());
const mockUseUpdateGuest = vi.hoisted(() => vi.fn());
const mockUseGuest = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockUseUser = vi.hoisted(() => vi.fn());
const mockUseVenue = vi.hoisted(() => vi.fn());
const mockUseEventsByVenue = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockUseServiceReservations = vi.hoisted(() => vi.fn());
const mockEventStart = vi.hoisted(() => ({value: ''}));
const mockUpdateServiceReservationMutateAsync = vi.hoisted(() => vi.fn());
const mockUseGuestProfiles = vi.hoisted(() => vi.fn());

vi.mock('@/redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useServiceReservations: (...args: unknown[]) => mockUseServiceReservations(...args),
    useUpdateServiceReservation: () => ({mutateAsync: mockUpdateServiceReservationMutateAsync, isPending: false}),
    useUpdateReservation: (...args: unknown[]) => mockUseUpdateReservation(...args),
    useMoveReservationToWaitingList: (...args: unknown[]) => mockUseMoveReservationToWaitingList(...args),
    useCreateReservationWithTableAssignment: (...args: unknown[]) => mockUseCreateReservationWithTableAssignment(...args),
    useDeleteReservation: (...args: unknown[]) => mockUseDeleteReservation(...args),
}));

vi.mock('@/services/reservation-transactions', async (original) => ({
    ...await original<typeof import('@/services/reservation-transactions')>(), findUnconfirmedReservation: mockFindUnconfirmed,
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: (...args: unknown[]) => mockUseFindOrCreateGuest(...args),
    useGuest: (...args: unknown[]) => mockUseGuest(...args),
    useUpdateGuest: (...args: unknown[]) => mockUseUpdateGuest(...args),
    useGuestProfiles: (...args: unknown[]) => mockUseGuestProfiles(...args),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: (...args: unknown[]) => mockUseUser(...args),
    useUsersByOrganization: (...args: unknown[]) => mockUseUsersByOrganization(...args),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: (...args: unknown[]) => mockUseVenue(...args),
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: (...args: unknown[]) => mockUseEventsByVenue(...args),
    useEvent: (id: string | null) => ({data: id ? {id, name: 'Neon Night', startDate: mockEventStart.value, endDate: ''} : undefined}),
}));

// The dialog re-asserts the `reservations` DELETE bit itself (it is opened from
// table clicks, not from a permission-gated route). Deny-list shaped: everything
// is granted unless a test revokes a specific (resource, action) pair, so the
// pre-existing behaviour tests keep their baseline.
const mockGate = vi.hoisted(() => ({
    revoked: new Set<string>(),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({
        isReady: true,
        isBypass: false,
        can: (resource: string, action: number) => !mockGate.revoked.has(`${resource}:${action}`),
        hasCapability: () => true,
    }),
}));

// ── Fixtures ──

const guestProfile = {
    id: 'guest-001',
    organizationId: 'org-001',
    firstName: 'Ada',
    lastName: 'Lovelace',
    phoneNumber: '+1-555-0100',
    email: '',
    notes: '',
    tags: [],
    createdAt: '',
    updatedAt: '',
} as GuestProfile;

const venueUsers = [
    {id: 'staff-001', firstName: 'Staff', lastName: 'User', venueIds: ['venue-001'], isActive: true},
    {id: 'user-001', firstName: 'Signed In', lastName: 'User', venueIds: ['venue-001'], isActive: true},
];

const existingReservation = {
    id: 'res-001',
    organizationId: 'org-001',
    venueId: 'venue-001',
    eventId: 'event-001',
    guestId: 'guest-001',
    tableId: 'table-001',
    status: 'confirmed',
    guestsCount: 4,
    deposit: 0,
    depositCurrency: 'USD',
    notes: '',
    date: '2026-06-01',
    time: '19:30',
    tag: null,
    reservedBy: 'staff-001',
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    createdBy: 'user-001',
} as Reservation;

const mockOnClose = vi.fn();

// ── Helpers ──

interface DialogProps {
    open?: boolean;
    tableLabel?: string;
    tableId?: string;
    existingReservation?: Reservation;
    readOnly?: boolean;
    initialDate?: string;
    initialTime?: string;
    onSaved?: () => void;
}

const render = (component: React.ReactElement) => renderComponent(component, {wrapper: createWrapper()});

function renderDialogJsx(props: DialogProps = {}): React.ReactElement {
    return (
        <ThemeProvider>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <ReservationFormDialog
                    open={props.open ?? true}
                    onClose={mockOnClose}
                    tableLabel={props.tableLabel ?? 'T1'}
                    tableId={'tableId' in props ? props.tableId : 'table-001'}
                    eventId='event-001'
                    venueId='venue-001'
                    organizationId='org-001'
                    existingReservation={'existingReservation' in props ? props.existingReservation : existingReservation}
                    readOnly={props.readOnly ?? false}
                    initialDate={props.initialDate}
                    initialTime={props.initialTime}
                    onSaved={props.onSaved}
                />
            </LocalizationProvider>
        </ThemeProvider>
    );
}

/**
 * Renders the dialog and returns `rerender` so callers can simulate the page's
 * always-mounted dialog toggling between edit and create opens.
 */
function renderDialog(props: DialogProps = {}): {rerender: (ui: React.ReactElement) => void} {
    const view = render(renderDialogJsx(props));
    return {rerender: view.rerender};
}

/**
 * MUI X v9 pickers render a sectioned field with a visually hidden `<input>`
 * that the label's `for` points at — typing the display-format value into it
 * commits the picker's onChange.
 */
function getPickerInput(label: string): HTMLInputElement {
    const labelEl = screen.getByText(label);
    const htmlFor = labelEl.getAttribute('for');
    const input = htmlFor ? document.getElementById(htmlFor) : null;

    if (!(input instanceof HTMLInputElement)) {
        throw new Error(`Picker input not found for label ${label}`);
    }

    return input;
}

async function selectOption(label: RegExp, optionName: string): Promise<void> {
    fireEvent.mouseDown(screen.getByLabelText(label));
    await settled();
    await waitFor(() => expect(screen.getByRole('option', {name: optionName})).toBeInTheDocument());
    fireEvent.click(screen.getByRole('option', {name: optionName}));
    await settled();
}

async function selectStatus(optionName: string): Promise<void> {
    await selectOption(/^Status$/, optionName);
}

function fillRequiredCreateFields(): void {
    fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Ada'}});
    fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Lovelace'}});
    fireEvent.change(getPickerInput('Date'), {target: {value: '01/Jun/2026'}});
    fireEvent.change(getPickerInput('Time'), {target: {value: '19:30'}});
}

/** RHF isDirty/isValid flush asynchronously after field changes — wait for the button to enable. */
async function clickSave(): Promise<void> {
    const saveButton = screen.getByRole('button', {name: 'Save'}) as HTMLButtonElement;
    await settled();
    await waitFor(() => expect(saveButton.disabled).toBe(false));
    fireEvent.click(saveButton);
    await settled();
}

async function clickCreate(): Promise<void> {
    const createButton = screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement;
    await settled();
    await waitFor(() => expect(createButton.disabled).toBe(false));
    fireEvent.click(createButton);
    await settled();
}

function getDeleteConfirmDialog(): HTMLElement {
    return screen.getByRole('dialog', {name: 'Delete Reservation?'});
}

/** Phone and Email must be the only two fields in the same responsive MUI Grid row. */
function getContactRow(): HTMLElement {
    const phone = screen.getByLabelText(/^Phone Number$/);
    const email = screen.getByLabelText(/^Email$/);
    const phoneWrapper = phone.closest('.MuiGrid-grid-xs-12');
    const emailWrapper = email.closest('.MuiGrid-grid-xs-12');

    expect(phoneWrapper).not.toBeNull();
    expect(emailWrapper).not.toBeNull();
    expect(phoneWrapper).not.toBe(emailWrapper);
    expect(phoneWrapper).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
    expect(emailWrapper).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
    expect(phoneWrapper?.parentElement).toBe(emailWrapper?.parentElement);
    expect(phoneWrapper?.parentElement).toHaveClass('MuiGrid-container');
    expect(phoneWrapper?.parentElement?.querySelectorAll('input')).toHaveLength(2);

    return phoneWrapper?.parentElement as HTMLElement;
}

async function submitWithEmail(email: string): Promise<void> {
    fireEvent.change(screen.getByLabelText(/^Email$/), {target: {value: email}});
    await clickCreate();
}

// ── Tests ──

describe('ReservationFormDialog', () => {
    beforeEach(() => {
        mockOnClose.mockClear();
        mockUseAppSelector.mockReturnValue({uid: 'user-001'});
        mockUseUpdateReservation.mockReturnValue({mutateAsync: mockUpdateReservationMutateAsync, isPending: false});
        mockUseMoveReservationToWaitingList.mockReturnValue({
            mutateAsync: mockMoveReservationToWaitingListMutateAsync,
            isPending: false,
        });
        mockUseCreateReservationWithTableAssignment.mockReturnValue({
            mutateAsync: mockCreateReservationMutateAsync,
            isPending: false,
        });
        mockUseDeleteReservation.mockReturnValue({mutateAsync: mockDeleteReservationMutateAsync, isPending: false});
        mockUseFindOrCreateGuest.mockReturnValue({mutateAsync: mockFindOrCreateGuestMutateAsync, isPending: false});
        mockUseUpdateGuest.mockReturnValue({mutateAsync: mockUpdateGuestMutateAsync, isPending: false});
        mockUseGuest.mockReturnValue({data: guestProfile});
        mockUseReservationsByEvent.mockReturnValue({data: []});
        mockUseServiceReservations.mockReturnValue({data: []});
        mockEventStart.value = '2026-06-01T19:00:00';
        mockUseGuestProfiles.mockReturnValue({data: [guestProfile]});
        mockUseUsersByOrganization.mockReturnValue({data: venueUsers});
        mockUseUser.mockReturnValue({data: null});
        mockUseVenue.mockReturnValue({data: {id: 'venue-001', ownerId: 'owner-001'}});
        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isError: false,
            isLoading: false,
            isFetching: false,
            isSuccess: true,
        });

        mockUpdateReservationMutateAsync.mockReset().mockResolvedValue(undefined);
        mockMoveReservationToWaitingListMutateAsync.mockReset().mockResolvedValue(undefined);
        mockCreateReservationMutateAsync.mockReset().mockResolvedValue('res-new-001');
        mockDeleteReservationMutateAsync.mockReset().mockResolvedValue(undefined);
        mockFindOrCreateGuestMutateAsync.mockReset().mockResolvedValue('guest-001');
        mockUpdateGuestMutateAsync.mockReset().mockResolvedValue(undefined);

        // Nothing revoked unless a test revokes a bit.
        mockGate.revoked = new Set<string>();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('ReservationFormDialogProps is exported from the module types file', () => {
        const props: ReservationFormDialogProps = {
            open: true,
            onClose: () => {},
            eventId: 'event-001',
            venueId: 'venue-001',
            organizationId: 'org-001',
            enableEventSelection: true,
        };

        expect(props.enableEventSelection).toBe(true);
    });

    test('a save that waits for the connection can be left, and then books nothing and leaves the next form alone', async () => {
        vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true});

        try {
            let answer: (guestId: string) => void = () => {};

            mockFindOrCreateGuestMutateAsync.mockReturnValue(new Promise<string>((resolve) => {
                answer = resolve;
            }));
            const {rerender} = renderDialog({existingReservation: undefined});

            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await clickCreate();
            await waitFor(() => expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalled());
            expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();

            act(() => {
                vi.advanceTimersByTime(SLOW_SAVE_MS);
            });
            expect(screen.getByRole('button', {name: 'Saving...'})).toBeDisabled();
            fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
            expect(mockOnClose).toHaveBeenCalledTimes(1);

            rerender(renderDialogJsx({existingReservation: undefined, open: false}));
            rerender(renderDialogJsx({existingReservation: undefined}));
            expect(screen.getByLabelText(/First Name/)).toBeEnabled();
            expect(screen.getByLabelText(/First Name/)).toHaveValue('');

            await act(async () => answer('guest-001'));
            expect(mockCreateReservationMutateAsync).not.toHaveBeenCalled();
            expect(mockOnClose).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });

    test('a booking without an answer locks its own form, and not the one of the next guest', async () => {
        mockCreateReservationMutateAsync.mockRejectedValue(new UnconfirmedReservationError('res-lost'));
        const {rerender} = renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();
        expect(await screen.findByText('We couldn’t confirm that this was saved')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Check reservation'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        expect(screen.getByLabelText(/First Name/)).not.toHaveValue('');

        // Closed with the Back button of the browser.
        rerender(renderDialogJsx({existingReservation: undefined, open: false}));
        rerender(renderDialogJsx({existingReservation: undefined}));
        expect(screen.queryByText('We couldn’t confirm that this was saved')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Check reservation'})).not.toBeInTheDocument();
        mockCreateReservationMutateAsync.mockResolvedValue('res-next');
        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();
        await waitFor(() => expect(mockOnClose).toHaveBeenCalledOnce());
    });

    test('a booking without an answer can be saved again once it is known to be missing', async () => {
        mockCreateReservationMutateAsync.mockRejectedValue(new UnconfirmedReservationError('res-lost'));
        mockFindUnconfirmed.mockResolvedValue(false);
        renderDialog({existingReservation: undefined});
        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();
        fireEvent.click(await screen.findByRole('button', {name: 'Check reservation'}));
        expect(await screen.findByText('The reservation was not saved. You can save it now.')).toBeInTheDocument();
        expect(mockFindUnconfirmed).toHaveBeenCalledWith('res-lost');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    test('a slow change of the guest can be left, and then the booking is not changed either', async () => {
        vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true});

        try {
            let answer = () => undefined as void;

            mockUpdateGuestMutateAsync.mockReturnValue(new Promise<void>((resolve) => { answer = resolve; }));
            const {rerender} = renderDialog();

            fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Grace'}});
            await clickSave();
            act(() => { vi.advanceTimersByTime(SLOW_SAVE_MS); });
            fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
            expect(mockOnClose).toHaveBeenCalledOnce();
            rerender(renderDialogJsx({open: false}));
            await act(async () => answer());
            expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
            expect(mockOnClose).toHaveBeenCalledOnce();
        } finally {
            vi.useRealTimers();
        }
    });

    // ── Seating a guest who is already booked for the event ──

    describe('add scheduled reservation', () => {
        const waitingGuest: Reservation = {...existingReservation, id: 'res-wait', tableId: null, status: 'waiting', tag: 'VIP', notes: 'Window'};
        const switchName = /Add scheduled reservation/;
        const openAdd = () => renderDialog({existingReservation: undefined});
        const offer = (...data: Reservation[]) => mockUseReservationsByEvent.mockReturnValue({data});

        async function choose(name: RegExp): Promise<void> {
            fireEvent.click(screen.getByRole('switch', {name: switchName}));
            fireEvent.mouseDown(screen.getByRole('combobox', {name: /Guest name/}));
            fireEvent.click(await screen.findByRole('option', {name}));
        }

        test.each([
            ['2026-06-01T19:00:00', '2026-06-01'],
            ['2026-06-02T01:00:00', '2026-06-01'],
        ])('for an event at %s looks for the day-to-day guests of %s', (startDate, evening) => {
            mockEventStart.value = startDate;
            mockUseVenue.mockReturnValue({data: {id: 'venue-001', ownerId: 'owner-001', dayToDayBusiness: true, timeZone: 'UTC'}});
            openAdd();

            expect(mockUseServiceReservations).toHaveBeenLastCalledWith('org-001', 'venue-001', evening, evening);
        });

        test('is offered only when a guest of the event still has no table', () => {
            offer(existingReservation, {...waitingGuest, status: 'cancelled'});
            const {rerender} = openAdd();

            expect(screen.queryByRole('switch', {name: switchName})).not.toBeInTheDocument();

            offer(existingReservation, waitingGuest);
            rerender(renderDialogJsx({existingReservation: undefined, tableLabel: 'T2'}));

            expect(screen.getByRole('switch', {name: switchName})).toBeInTheDocument();
        });

        test('is not offered without the right to change reservations', () => {
            mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);
            mockGate.revoked.add(`schedule:${PermissionAction.UPDATE}`);
            offer(waitingGuest);
            openAdd();

            expect(screen.queryByRole('switch', {name: switchName})).not.toBeInTheDocument();
        });

        test('gives the table to the booked guest instead of making a second reservation', async () => {
            offer(waitingGuest, {...waitingGuest, id: 'res-early', time: '18:00', guestsCount: 1});
            openAdd();
            fireEvent.click(screen.getByRole('switch', {name: switchName}));

            expect(screen.queryByLabelText(/First Name/)).not.toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();

            fireEvent.mouseDown(screen.getByRole('combobox', {name: /Guest name/}));
            const options = await screen.findAllByRole('option');

            expect(options.map((option) => option.textContent)).toEqual(['Ada Lovelace18:00 · 1 guest', 'Ada Lovelace19:30 · 4 guests']);
            fireEvent.click(options[1]!);
            fireEvent.change(screen.getByLabelText(/^Phone Number$/), {target: {value: '+1-555-0199'}});
            await clickCreate();

            await waitFor(() => expect(mockOnClose).toHaveBeenCalledTimes(1));
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
                seen: expect.objectContaining({id: 'res-wait'}),
                reservationId: 'res-wait',
                data: {tableId: 'table-001', status: 'confirmed', guestsCount: 4, notes: 'Window', date: '2026-06-01', time: '19:30',
                    reservedBy: 'staff-001', tag: 'VIP'},
                assignScheduled: {organizationId: 'org-001', venueId: 'venue-001', eventId: 'event-001'},
            });
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
                guestId: 'guest-001', data: {phoneNumber: '+1-555-0199', email: ''}, seen: expect.objectContaining({id: 'guest-001'}),
            });
            expect(mockCreateReservationMutateAsync).not.toHaveBeenCalled();
            expect(mockFindOrCreateGuestMutateAsync).not.toHaveBeenCalled();
        });

        test('lists the day-to-day guests of that day too and keeps them a day-to-day booking', async () => {
            vi.useFakeTimers({toFake: ['Date'], now: Date.parse('2026-06-01T18:30:00Z')});
            onTestFinished(() => { vi.useRealTimers(); });
            mockUpdateServiceReservationMutateAsync.mockReset().mockResolvedValue(undefined);
            mockUseVenue.mockReturnValue({data: {id: 'venue-001', ownerId: 'owner-001', dayToDayBusiness: true, timeZone: 'UTC'}});
            mockUseServiceReservations.mockReturnValue({data: [{
                ...waitingGuest, id: 'res-day', eventId: null, bookingType: 'service', date: undefined, time: undefined, tag: null, notes: '',
                guestsCount: 2, serviceDate: '2026-06-01', startsAt: '2026-06-01T18:15:00.000Z', endsAt: '2026-06-01T20:15:00.000Z',
            }]});
            offer(waitingGuest);
            openAdd();
            fireEvent.click(screen.getByRole('switch', {name: switchName}));
            fireEvent.mouseDown(screen.getByRole('combobox', {name: /Guest name/}));

            expect((await screen.findAllByRole('option')).map((option) => option.textContent))
                .toEqual(['Ada Lovelace18:15 · 2 guests', 'Ada Lovelace19:30 · 4 guests']);
            expect(screen.getByText('Event')).toBeInTheDocument();

            fireEvent.click(screen.getByRole('option', {name: /18:15/}));
            fireEvent.change(getPickerInput('Time'), {target: {value: '19:00'}});
            await clickCreate();

            await waitFor(() => expect(mockOnClose).toHaveBeenCalledTimes(1));
            expect(mockUpdateServiceReservationMutateAsync).toHaveBeenCalledWith({
                seen: expect.objectContaining({id: 'res-day'}),
                reservationId: 'res-day',
                data: {tableId: 'table-001', status: 'confirmed', guestsCount: 2, notes: '', reservedBy: 'staff-001', tag: null,
                    serviceDate: '2026-06-01', startsAt: '2026-06-01T19:00:00.000Z', endsAt: '2026-06-01T21:00:00.000Z'},
                assignScheduled: {organizationId: 'org-001', venueId: 'venue-001'},
            });
            expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
        });

        test('choosing another guest after the first one still gives back what was typed before both', async () => {
            offer(waitingGuest, {...waitingGuest, id: 'res-early', time: '18:00', guestsCount: 1, reservedBy: ''});
            openAdd();
            fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Grace'}});
            await choose(/19:30/);
            fireEvent.keyDown(screen.getByRole('combobox', {name: /Guest name/}), {key: 'ArrowDown'});
            fireEvent.click(await screen.findByRole('option', {name: /18:00/}));
            expect(screen.getByLabelText(/^Guests/)).toHaveValue(1);
            // Nobody is named in the second booking, so the person of the first one stays.
            expect(screen.getByLabelText(/Reserved by/)).toHaveTextContent('Staff User');
            fireEvent.click(screen.getByRole('switch', {name: switchName}));
            expect(screen.getByLabelText(/First Name/)).toHaveValue('Grace');
            await settled();
        });

        test('a guest without a phone or an email in the profile is not changed by being seated', async () => {
            mockUseGuestProfiles.mockReturnValue({data: [{...guestProfile, phoneNumber: undefined, email: undefined}]});
            offer(waitingGuest);
            openAdd();
            await choose(/19:30/);
            await clickCreate();
            await waitFor(() => expect(mockOnClose).toHaveBeenCalledOnce());
            expect(mockUpdateGuestMutateAsync).not.toHaveBeenCalled();
        });

        test('gives back what was typed when the switch is turned off again', async () => {
            offer(waitingGuest);
            openAdd();
            fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Grace'}});
            await choose(/^Ada Lovelace.*19:30/);
            expect(screen.getByLabelText(/^Guests/)).toHaveValue(4);

            fireEvent.click(screen.getByRole('switch', {name: switchName}));

            expect(screen.getByLabelText(/First Name/)).toHaveValue('Grace');
            expect(screen.getByLabelText(/^Guests/)).toHaveValue(1);
            await waitFor(() => expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled());
        });

        test('stays open with the reason when somebody else was faster, and starts clean at the next table', async () => {
            mockUpdateReservationMutateAsync.mockRejectedValue(new FirestoreServiceError('reservation/not-available', 'x'));
            offer(waitingGuest);
            const {rerender} = openAdd();
            await choose(/^Ada Lovelace.*19:30/);
            await clickCreate();

            expect(await screen.findByText('Reservation no longer available')).toBeInTheDocument();
            expect(mockOnClose).not.toHaveBeenCalled();

            rerender(renderDialogJsx({existingReservation: undefined, open: false}));
            rerender(renderDialogJsx({existingReservation: undefined, tableId: 'table-002'}));

            expect(screen.getByRole('switch', {name: switchName})).not.toBeChecked();
            expect(screen.getByLabelText(/First Name/)).toHaveValue('');
        });
    });

    // ── Edit mode: status lifecycle mapping ──

    test('edit mode maps Occupied status to checked_in (req 13 regression)', async () => {
        renderDialog();

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();

        await selectStatus('Occupied');
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({status: 'checked_in'}),
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalledWith({
            reservationId: 'res-001',
            data: expect.objectContaining({status: 'arrived'}),
        });
        expect(mockOnClose).toHaveBeenCalledTimes(1);
        await settled();
    });

    test('edit mode renders title and prefills status Reserved for confirmed', () => {
        renderDialog();

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.getByText('T1')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();
    });

    test('keeps what is being typed when a colleague changes the same booking, and starts over for another one', async () => {
        const {rerender} = renderDialog();
        const guests = () => screen.getByLabelText(/Guests/);

        fireEvent.change(guests(), {target: {value: '7'}});
        rerender(renderDialogJsx({existingReservation: {...existingReservation, guestsCount: 3, notes: 'Birthday'}}));
        expect(await screen.findByDisplayValue('Birthday')).toBeInTheDocument();
        expect(guests()).toHaveValue(7);

        rerender(renderDialogJsx({existingReservation: {...existingReservation, id: 'another', guestsCount: 5}}));
        await waitFor(() => expect(guests()).toHaveValue(5));
    });

    test('edit mode Free detaches to waiting list, carrying same-submit field edits (move hook called, updateReservation NOT called)', async () => {
        renderDialog();

        await selectStatus('Free');
        // H1: guests bump on the same submit must NOT be dropped by the move
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockMoveReservationToWaitingListMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockMoveReservationToWaitingListMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            extraUpdates: expect.objectContaining({
                guestsCount: 5,
                date: '2026-06-01',
                time: '19:30',
                reservedBy: 'staff-001',
            }),
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).toHaveBeenCalledTimes(1);
        await settled();
    });

    test.each(['checked_in', 'arrived'] as const)('completes a reservation of %s guests when their table is set to Free', async (status) => {
        renderDialog({
            existingReservation: {...existingReservation, status},
        });

        await selectStatus('Free');
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({status: 'completed', guestsCount: 5}),
        });
        expect(mockMoveReservationToWaitingListMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).toHaveBeenCalledTimes(1);
        await settled();
    });

    describe('a colleague saves something else while the form is open', () => {
        test('a new booking state is not undone by a form in which only the notes were changed', async () => {
            const {rerender} = renderDialog();

            fireEvent.change(screen.getByLabelText(/Notes/), {target: {value: 'Window'}});
            rerender(renderDialogJsx({existingReservation: {...existingReservation, status: 'checked_in', guestsCount: 6}}));
            await clickSave();

            await waitFor(() => expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1));
            expect(mockUpdateReservationMutateAsync.mock.calls[0]?.[0]).toMatchObject({
                data: {status: 'checked_in', guestsCount: 6, notes: 'Window'}, seen: {status: 'checked_in', guestsCount: 6},
            });
            await settled();
        });

        test('the same field asks first, and saving again is the decision', async () => {
            mockUpdateReservationMutateAsync.mockRejectedValueOnce(new ChangedMeanwhileError({guestsCount: 6, tableId: 'table-001', reservedBy: 'staff-001'}));
            const {rerender} = renderDialog();

            fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '3'}});
            rerender(renderDialogJsx({existingReservation: {...existingReservation, guestsCount: 6}}));
            await clickSave();

            expect(await screen.findByRole('alert')).toHaveTextContent(/A colleague changed the number of guests to 6, moved the guests to table .+ Save again to use your version instead\./);
            expect(mockOnClose).not.toHaveBeenCalled();
            expect(screen.getByLabelText(/^Guests/)).toHaveValue(3);
            expect(mockUpdateReservationMutateAsync.mock.calls[0]?.[0].seen).toMatchObject({guestsCount: existingReservation.guestsCount});

            await clickSave();
            await waitFor(() => expect(mockOnClose).toHaveBeenCalledTimes(1));
            expect(mockUpdateReservationMutateAsync.mock.calls[1]?.[0]).toMatchObject({data: {guestsCount: 3}, seen: {guestsCount: 6}});
            await settled();
        });
    });

    test('guest-name change on a Free edit fires guest update AND move hook (two writes, onClose once)', async () => {
        renderDialog();

        await selectStatus('Free');
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Grace'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'guest-001'}),
            guestId: 'guest-001',
            editedBookingId: 'res-001',
            data: {firstName: 'Grace'},
        });

        await waitFor(() => {
            expect(mockMoveReservationToWaitingListMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockMoveReservationToWaitingListMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            extraUpdates: expect.objectContaining({guestsCount: 4}),
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).toHaveBeenCalledTimes(1);
        await settled();
    });

    test('terminal origin (completed) edited with Free stays terminal — updateReservation gets status completed, move NOT called', async () => {
        renderDialog({
            existingReservation: {...existingReservation, status: 'completed'},
        });

        // completed maps to free in form; bump guests to make isDirty
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        // Terminal reservation must NOT be resurrected to waiting — the edit
        // goes through LIFECYCLE_STATUS (free → completed) with fields preserved
        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({status: 'completed', guestsCount: 5}),
        });
        expect(mockMoveReservationToWaitingListMutateAsync).not.toHaveBeenCalled();
    });

    test('legacy waiting-prefill (waiting still holding a tableId) edited with Free moves to waiting list', async () => {
        renderDialog({
            existingReservation: {...existingReservation, status: 'waiting'},
        });

        // waiting maps to free in the form; bump guests to make isDirty
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockMoveReservationToWaitingListMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockMoveReservationToWaitingListMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            extraUpdates: expect.objectContaining({guestsCount: 5}),
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('closed-dialog guard: dirty form submitted after close → neither mutation called', async () => {
        const {rerender} = renderDialog();

        // Dirty the form while open so isDirty is true (Save stays enabled)
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        const saveButton = screen.getByRole('button', {name: 'Save'}) as HTMLButtonElement;
        await waitFor(() => expect(saveButton.disabled).toBe(false));

        // Close: page clears open while the dialog stays mounted (MUI fade-out)
        rerender(renderDialogJsx({open: false}));

        // The Save button is still mounted — a residual click must hit the
        // `if (!open) return` guard and fire NO mutation
        fireEvent.click(screen.getByRole('button', {name: 'Save'}) as HTMLButtonElement);

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
        });
        expect(mockMoveReservationToWaitingListMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    test('moveReservationToWaitingList rejection surfaces the submit error alert and keeps the dialog open', async () => {
        mockMoveReservationToWaitingListMutateAsync.mockRejectedValueOnce(new Error('Move failed'));
        renderDialog();

        await selectStatus('Free');
        await clickSave();

        expect(await screen.findByText('The reservation wasn’t saved')).toBeInTheDocument();
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(mockOnClose).not.toHaveBeenCalled();
        await settled();
    });

    test('edit mode keeps status confirmed when form stays reserved (guests bumped)', async () => {
        renderDialog();

        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({status: 'confirmed', guestsCount: 5}),
        });
    });

    test('edit mode takes a saved tag away', async () => {
        renderDialog({existingReservation: {...existingReservation, tag: 'VIP'}});

        await selectOption(/^Tag$/, 'No tag');
        await clickSave();

        await waitFor(() => expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({data: expect.objectContaining({tag: null})})
        ));
    });

    test('edit mode passes a selected tag through to the update payload', async () => {
        renderDialog();

        await selectOption(/^Tag$/, 'VIP');
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({status: 'confirmed', tag: 'VIP'}),
        });
    });

    test('edit mode with changed first name updates the guest profile', async () => {
        renderDialog();

        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Grace'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'guest-001'}),
            guestId: 'guest-001',
            editedBookingId: 'res-001',
            data: {firstName: 'Grace'},
        });
        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('edit mode with changed last name and phone updates the guest profile', async () => {
        renderDialog();

        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Byron'}});
        fireEvent.change(screen.getByLabelText(/Phone/), {target: {value: '+1-555-0199'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'guest-001'}),
            guestId: 'guest-001',
            editedBookingId: 'res-001',
            data: {lastName: 'Byron', phoneNumber: '+1-555-0199'},
        });
        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({data: expect.objectContaining({guestName: {firstName: 'Ada', lastName: 'Byron'}})})
        );
    });

    test('edit mode clearing the phone number writes null to the guest profile', async () => {
        renderDialog();

        fireEvent.change(screen.getByLabelText(/^Phone Number$/), {target: {value: ''}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'guest-001'}),
            guestId: 'guest-001',
            editedBookingId: 'res-001',
            data: {phoneNumber: null},
        });
    });

    test('edit mode without a guest profile skips the guest update', async () => {
        mockUseGuest.mockReturnValue({data: null});
        renderDialog();

        // Form is empty without a profile — fill names so the form validates
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Grace'}});
        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Hopper'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateGuestMutateAsync).not.toHaveBeenCalled();
    });

    test('cancel closes the dialog without mutations', () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(mockOnClose).toHaveBeenCalledTimes(1);
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockUpdateGuestMutateAsync).not.toHaveBeenCalled();
    });

    test('updateReservation rejection surfaces the submit error alert', async () => {
        mockUpdateReservationMutateAsync.mockRejectedValueOnce(new Error('Update failed'));
        renderDialog();

        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        expect(await screen.findByText('The reservation wasn’t saved')).toBeInTheDocument();
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    // ── Edit mode: delete flow ──

    test('delete asks for confirmation and deletes the reservation', async () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        const confirmDialog = getDeleteConfirmDialog();
        fireEvent.click(within(confirmDialog).getByRole('button', {name: 'Delete'}));

        await waitFor(() => {
            expect(mockDeleteReservationMutateAsync).toHaveBeenCalledWith('res-001');
        });
        expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    // ── Edit mode: the reservations DELETE bit gates the delete affordance ──

    test('given the reservations DELETE bit, when the edit dialog renders, then Delete is available', () => {
        renderDialog();

        expect(screen.getByRole('button', {name: 'Delete'})).toBeInTheDocument();
    });

    test('given no reservations DELETE bit, when the edit dialog renders, then Delete is withheld', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.DELETE}`);

        renderDialog();

        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test('given no reservations DELETE bit, when the edit dialog renders, then the rest of the form still works', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.DELETE}`);

        renderDialog();

        // Only the destructive affordance is gated — Save survives.
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /save/i})).toBeInTheDocument();
    });

    // ── L15: the confirm handler re-checks the bit, not just the button ──
    //
    // The Delete BUTTON is hidden when the bit is absent, but `deleteConfirmOpen`
    // is plain component state — a permission flip between opening the confirm
    // dialog and pressing its Delete button would otherwise fire a write the app
    // already knows is unauthorized. The Firestore rules remain the boundary;
    // this pins the app-side refusal.

    test('given the DELETE bit is revoked while the confirm dialog is open, when confirmed, then nothing is deleted', async () => {
        const {rerender} = renderDialog();
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));

        // The bit is revoked AFTER the confirm dialog opened (role refresh)
        mockGate.revoked.add(`reservations:${PermissionAction.DELETE}`);
        rerender(renderDialogJsx());

        fireEvent.click(within(getDeleteConfirmDialog()).getByRole('button', {name: 'Delete'}));

        expect(mockDeleteReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).not.toHaveBeenCalled();
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete Reservation?'})).not.toBeInTheDocument();
        });
    });

    test('given read-only is toggled while the confirm dialog is open, when confirmed, then nothing is deleted', async () => {
        const {rerender} = renderDialog();
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));

        // The PAGE flips the reservation to read-only underneath the open dialog
        rerender(renderDialogJsx({readOnly: true}));

        fireEvent.click(within(getDeleteConfirmDialog()).getByRole('button', {name: 'Delete'}));

        expect(mockDeleteReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).not.toHaveBeenCalled();
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete Reservation?'})).not.toBeInTheDocument();
        });
    });

    test('delete confirmation cancel closes the confirm dialog without deleting', async () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        const confirmDialog = getDeleteConfirmDialog();
        fireEvent.click(within(confirmDialog).getByRole('button', {name: 'Cancel'}));

        expect(mockDeleteReservationMutateAsync).not.toHaveBeenCalled();
        // MUI keeps the dialog mounted during its exit transition — wait for removal
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete Reservation?'})).not.toBeInTheDocument();
        });
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    test('delete confirmation closes via backdrop/escape without deleting', async () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        expect(getDeleteConfirmDialog()).toBeInTheDocument();

        fireEvent.keyDown(getDeleteConfirmDialog(), {key: 'Escape'});

        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete Reservation?'})).not.toBeInTheDocument();
        });
        expect(mockDeleteReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('delete confirmation stays open when a delete is already pending', async () => {
        // isPending is read live from the mock on every render
        let deletePending = false;
        mockUseDeleteReservation.mockImplementation(() => ({
            mutateAsync: mockDeleteReservationMutateAsync,
            isPending: deletePending,
        }));
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        expect(getDeleteConfirmDialog()).toBeInTheDocument();

        // Start a delete that never settles, then flip the pending flag so the
        // re-render from setSubmitError(null) sees isSubmitting = true
        mockDeleteReservationMutateAsync.mockReturnValue(new Promise(() => {}));
        deletePending = true;
        fireEvent.click(within(getDeleteConfirmDialog()).getByRole('button', {name: 'Delete'}));

        expect(mockDeleteReservationMutateAsync).toHaveBeenCalledWith('res-001');
        fireEvent.keyDown(getDeleteConfirmDialog(), {key: 'Escape'});

        expect(getDeleteConfirmDialog()).toBeInTheDocument();
    });

    test('delete rejection surfaces the submit error alert', async () => {
        mockDeleteReservationMutateAsync.mockRejectedValueOnce(new Error('Delete failed'));
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        const confirmDialog = getDeleteConfirmDialog();
        fireEvent.click(within(confirmDialog).getByRole('button', {name: 'Delete'}));

        expect(await screen.findByText('The reservation wasn’t deleted')).toBeInTheDocument();
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    test('wait-list delete shows the wait-list confirmation copy', async () => {
        renderDialog({
            tableId: undefined,
            tableLabel: undefined,
            existingReservation: {...existingReservation, tableId: null},
        });

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        const confirmDialog = getDeleteConfirmDialog();

        expect(confirmDialog).toHaveTextContent(/delete a reservation for Ada Lovelace/);
        fireEvent.click(within(confirmDialog).getByRole('button', {name: 'Delete'}));

        await waitFor(() => {
            expect(mockDeleteReservationMutateAsync).toHaveBeenCalledWith('res-001');
        });
    });

    // ── Wait-list mode ──

    test('creates an event reservation with the supplied schedule date and time', async () => {
        const onSaved = vi.fn();
        renderDialog({tableId: undefined, existingReservation: undefined, initialDate: '2026-06-10', initialTime: '18:30', onSaved});

        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Ada'}});
        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Lovelace'}});
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();
        await waitFor(() => expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
            eventId: 'event-001', date: '2026-06-10', time: '18:30', status: 'waiting',
        })));
        expect(onSaved).toHaveBeenCalledOnce();
    });

    test('wait-list create submits a waiting reservation', async () => {
        renderDialog({tableId: undefined, tableLabel: undefined, existingReservation: undefined});

        expect(screen.getByText('Add to Wait List')).toBeInTheDocument();
        expect(screen.getByText('Wait List — No table assigned')).toBeInTheDocument();

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'waiting',
                organizationId: 'org-001',
                venueId: 'venue-001',
                eventId: 'event-001',
                guestId: 'guest-001',
            })
        );
        expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('wait-list create passes a selected tag through to the create payload', async () => {
        renderDialog({tableId: undefined, tableLabel: undefined, existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/^Tag$/, 'Birthday');
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({status: 'waiting', tag: 'Birthday'})
        );
    });

    test('wait-list edit updates the reservation without a status key', async () => {
        renderDialog({
            tableId: undefined,
            tableLabel: undefined,
            existingReservation: {...existingReservation, tableId: null},
        });

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Window seat'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        const [callArg] = mockUpdateReservationMutateAsync.mock.calls[0] as [
            {reservationId: string; data: Record<string, unknown>}
        ];

        expect(callArg).toEqual({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({notes: 'Window seat'}),
        });
        expect(callArg.data).not.toHaveProperty('status');
    });

    test('wait-list mode renders exactly one Reserved by and one Tag (no duplication)', () => {
        renderDialog({tableId: undefined, tableLabel: undefined, existingReservation: undefined});

        expect(screen.getByText('Add to Wait List')).toBeInTheDocument();

        expect(screen.getAllByLabelText(/Reserved by/)).toHaveLength(1);
        expect(screen.getAllByLabelText(/^Tag$/)).toHaveLength(1);
    });

    test('wait-list mode places Reserved by full-width below the Guests + Tag row', () => {
        renderDialog({tableId: undefined, tableLabel: undefined, existingReservation: undefined});

        const reservedBy = screen.getByLabelText(/Reserved by/);
        const guestsCount = screen.getByLabelText(/^Guests/);
        const tag = screen.getByLabelText(/^Tag$/);

        // Reserved by renders BELOW the Guests + Tag row
        expect(guestsCount.compareDocumentPosition(reservedBy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(tag.compareDocumentPosition(reservedBy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        // Guests and Tag share the same Grid row
        const guestsWrapper = guestsCount.closest('.MuiGrid-grid-xs-6');
        const tagWrapper = tag.closest('.MuiGrid-grid-xs-6');
        expect(guestsWrapper).not.toBeNull();
        expect(tagWrapper).not.toBeNull();
        expect(guestsWrapper?.parentElement).toBe(tagWrapper?.parentElement);
        expect(guestsWrapper?.parentElement).toHaveClass('MuiGrid-container');
    });

    // ── Reserved by: no venue users → disabled + info message ──

    test('reserved by is disabled with info message when no venue users (table mode)', () => {
        mockUseUsersByOrganization.mockReturnValue({data: []});
        renderDialog({existingReservation: undefined});

        expect(screen.getByText('New Reservation')).toBeInTheDocument();

        expect(screen.getByLabelText(/Reserved by/)).toHaveAttribute('aria-disabled', 'true');
        expect(
            screen.getByText(/Add team members to enable this field\./)
        ).toBeInTheDocument();
    });

    test('reserved by is disabled with info message when no venue users (wait-list mode)', () => {
        mockUseUsersByOrganization.mockReturnValue({data: []});
        renderDialog({tableId: undefined, tableLabel: undefined, existingReservation: undefined});

        expect(screen.getByText('Add to Wait List')).toBeInTheDocument();

        expect(screen.getByLabelText(/Reserved by/)).toHaveAttribute('aria-disabled', 'true');
        expect(
            screen.getByText(/Add team members to enable this field\./)
        ).toBeInTheDocument();
    });

    test('reserved by is enabled with no info message when venue users exist', () => {
        renderDialog({existingReservation: undefined});

        expect(screen.getByLabelText(/Reserved by/)).not.toHaveAttribute('aria-disabled', 'true');
        expect(screen.queryByText(/Add team members to enable this field/)).not.toBeInTheDocument();
    });

    // ── Create mode (with table) ──

    test('defaults Reserved by to the signed-in user and includes the venue owner without a venue assignment', async () => {
        mockUseUsersByOrganization.mockReturnValue({data: [
            ...venueUsers,
            {id: 'other-001', firstName: 'Other', lastName: 'User', venueIds: ['other-venue'], isActive: true},
        ]});
        mockUseUser.mockReturnValue({data: {
            id: 'owner-001', firstName: 'Venue', lastName: 'Owner', venueIds: [], isActive: true,
        }});
        renderDialog({existingReservation: undefined});

        await waitFor(() => expect(screen.getByLabelText(/Reserved by/)).toHaveTextContent('Signed In User'));
        fireEvent.mouseDown(screen.getByLabelText(/Reserved by/));
        expect(await screen.findByRole('option', {name: 'Venue Owner'})).toBeInTheDocument();
        expect(mockUseUser).toHaveBeenCalledWith('owner-001');
        expect(screen.queryByRole('option', {name: 'Other User'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('option', {name: 'Staff User'}));

        fillRequiredCreateFields();
        await clickCreate();
        await waitFor(() => expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({createdBy: 'user-001', reservedBy: 'staff-001'})
        ));
    });

    test('asks for the team only once it is open and on the screen', () => {
        const {rerender} = renderDialog({existingReservation: undefined, open: false});
        const asked = () => mockUseUsersByOrganization.mock.calls.map(([organizationId]) => organizationId as string | null);

        expect(new Set(asked())).toEqual(new Set([null]));
        mockUseUsersByOrganization.mockClear();
        rerender(renderDialogJsx({existingReservation: undefined}));
        expect(asked()[0]).toBeNull();
        expect(asked().at(-1)).toEqual(expect.any(String));
    });

    test('defaults after the user roster loads without replacing a chosen colleague', async () => {
        mockUseUsersByOrganization.mockReturnValue({data: []});
        const {rerender} = renderDialog({existingReservation: undefined});
        mockUseUsersByOrganization.mockReturnValue({data: venueUsers});
        rerender(renderDialogJsx({existingReservation: undefined}));
        await waitFor(() => expect(screen.getByLabelText(/Reserved by/)).toHaveTextContent('Signed In User'));
        await selectOption(/Reserved by/, 'Staff User');
        rerender(renderDialogJsx({existingReservation: undefined}));
        await waitFor(() => expect(screen.getByRole('combobox', {name: /Reserved by/})).toHaveTextContent('Staff User'));
    });

    test('defaults to the venue owner when the owner is signed in without a venue assignment', async () => {
        mockUseAppSelector.mockReturnValue({uid: 'owner-001'});
        mockUseUser.mockReturnValue({data: {
            id: 'owner-001', firstName: 'Venue', lastName: 'Owner', venueIds: [], isActive: true,
        }});
        renderDialog({existingReservation: undefined});

        await waitFor(() => expect(screen.getByRole('combobox', {name: /Reserved by/})).toHaveTextContent('Venue Owner'));
    });

    test('keeps the existing Reserved by value when editing', () => {
        renderDialog();
        expect(screen.getByLabelText(/Reserved by/)).toHaveTextContent('Staff User');
    });

    test('defaults date to today and time to 00:00 in create mode', () => {
        renderDialog({existingReservation: undefined});

        expect(getPickerInput('Date').value).toBe(dayjs().format('DD/MMM/YYYY'));
        expect(getPickerInput('Time').value).toBe('00:00');
    });

    test('edit mode keeps the existing reservation date and time unchanged', () => {
        renderDialog();

        expect(getPickerInput('Date').value).toBe('01/Jun/2026');
        expect(getPickerInput('Time').value).toBe('19:30');
    });

    test('create mode maps the reserved form status to confirmed', async () => {
        renderDialog({existingReservation: undefined});

        expect(screen.getByText('New Reservation')).toBeInTheDocument();

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'confirmed',
                tableId: 'table-001',
                createdBy: 'user-001',
            })
        );
        expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('create mode maps the occupied form status to checked_in', async () => {
        renderDialog({existingReservation: undefined});

        expect(screen.getByText('New Reservation')).toBeInTheDocument();

        fillRequiredCreateFields();
        await selectStatus('Occupied');
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'checked_in',
                tableId: 'table-001',
                createdBy: 'user-001',
            })
        );
        expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('create mode blocks the free status with an alert', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await selectStatus('Free');
        await clickCreate();

        expect(
            await screen.findByText('New reservations require a reserved or occupied table.')
        ).toBeInTheDocument();
        expect(mockFindOrCreateGuestMutateAsync).not.toHaveBeenCalled();
        expect(mockCreateReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('create mode rejects when a required field is missing (submit disabled)', () => {
        renderDialog({existingReservation: undefined});

        const createButton = screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement;

        expect(createButton.disabled).toBe(true);
    });

    test('create mode passes a selected tag through to the create payload', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/^Tag$/, 'VIP');
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({status: 'confirmed', tag: 'VIP'})
        );
    });

    test('uniform layout renders exactly one Guests and one Tag in create and edit modes', () => {
        const {rerender} = renderDialog({existingReservation: undefined});

        // Create mode with table: Tag standalone, Guests beside Status
        expect(screen.getByText('New Reservation')).toBeInTheDocument();
        expect(screen.getAllByLabelText(/^Guests/)).toHaveLength(1);
        expect(screen.getAllByLabelText(/^Tag$/)).toHaveLength(1);

        // Edit mode with table: identical field set — Tag standalone, Guests beside Status
        rerender(renderDialogJsx({existingReservation}));
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.getAllByLabelText(/^Guests/)).toHaveLength(1);
        expect(screen.getAllByLabelText(/^Tag$/)).toHaveLength(1);
    });

    // ── Optional guest email on the shared create/edit dialog ──

    test('renders Phone Number and Email as responsive contact cells, Phone first', () => {
        renderDialog({existingReservation: undefined});

        expect(screen.getAllByLabelText(/^Email$/)).toHaveLength(1);
        expect(screen.getByLabelText(/^Email$/)).not.toBeRequired();
        expect(screen.getByLabelText(/^Email$/)).not.toHaveAttribute('placeholder');
        expect(screen.queryByText('Optional')).not.toBeInTheDocument();

        const contactRow = getContactRow();
        const [phoneCell, emailCell] = Array.from(contactRow.children) as HTMLElement[];
        expect(phoneCell).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
        expect(emailCell).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6');
        expect(phoneCell.compareDocumentPosition(emailCell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('create sends a blank email as an empty string to findOrCreateGuest', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({email: '', phoneNumber: null})
        );
    });

    test('create stores a blank phone number as null without a format error', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        fireEvent.change(screen.getByLabelText(/^Phone Number$/), {target: {value: '   '}});
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(screen.queryByText('Enter a valid phone number')).not.toBeInTheDocument();
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({phoneNumber: null})
        );
    });

    test('create preserves arbitrary phone formatting because guest phones are not validated', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        fireEvent.change(screen.getByLabelText(/^Phone Number$/), {target: {value: '  call me  '}});
        await selectOption(/Reserved by/, 'Staff User');
        await clickCreate();

        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(screen.queryByText('Enter a valid phone number')).not.toBeInTheDocument();
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({phoneNumber: 'call me'})
        );
    });

    test('create sends a typed email trimmed to findOrCreateGuest', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await submitWithEmail('  ada@example.com  ');

        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({email: 'ada@example.com'})
        );
        await settled();
    });

    test('whitespace-only email is valid and submitted as an empty string', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await submitWithEmail('   ');

        expect(screen.queryByText('Enter a valid email address')).not.toBeInTheDocument();
        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({email: ''})
        );
        await settled();
    });

    test('wait-list create sends a trimmed email to findOrCreateGuest', async () => {
        renderDialog({tableId: undefined, tableLabel: undefined, existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        await submitWithEmail(' waitlist@example.com ');

        await waitFor(() => {
            expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({email: 'waitlist@example.com'})
        );
        expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
        await settled();
    });

    test('invalid non-empty email shows the exact helper message and fires no mutation', async () => {
        renderDialog({existingReservation: undefined});

        fillRequiredCreateFields();
        await selectOption(/Reserved by/, 'Staff User');
        fireEvent.change(screen.getByLabelText(/^Email$/), {target: {value: 'not-an-email'}});

        expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
        const createButton = screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement;
        expect(createButton.disabled).toBe(true);
        fireEvent.click(createButton);

        expect(mockFindOrCreateGuestMutateAsync).not.toHaveBeenCalled();
        expect(mockCreateReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    test('edit prefills Email from the guest profile beside Phone Number', () => {
        mockUseGuest.mockReturnValue({data: {...guestProfile, email: 'ada@example.com'}});

        renderDialog();

        expect(screen.getByLabelText(/^Email$/)).toHaveValue('ada@example.com');
        expect(screen.getAllByLabelText(/^Email$/)).toHaveLength(1);
        expect(getContactRow()).toBeInTheDocument();
    });

    test('edit prefills Phone Number from the guest profile', () => {
        renderDialog();

        expect(screen.getByLabelText(/^Phone Number$/)).toHaveValue('+1-555-0100');
    });

    test('edit leaves Email empty when the guest has no stored address', () => {
        renderDialog();

        expect(screen.getByLabelText(/^Email$/)).toHaveValue('');
    });

    test('edit sends a changed email in the guest update', async () => {
        mockUseGuest.mockReturnValue({data: {...guestProfile, email: 'ada@example.com'}});

        renderDialog();
        fireEvent.change(screen.getByLabelText(/^Email$/), {target: {value: '  grace@example.com  '}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'guest-001'}),
            guestId: 'guest-001',
            editedBookingId: 'res-001',
            data: {email: 'grace@example.com'},
        });
        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
    });

    test('edit clearing a stored email sends an empty string to the guest update', async () => {
        mockUseGuest.mockReturnValue({data: {...guestProfile, email: 'ada@example.com'}});

        renderDialog();
        fireEvent.change(screen.getByLabelText(/^Email$/), {target: {value: ''}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateGuestMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockUpdateGuestMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'guest-001'}),
            guestId: 'guest-001',
            editedBookingId: 'res-001',
            data: {email: ''},
        });
    });

    test('edit with an unchanged email omits it from the guest update', async () => {
        mockUseGuest.mockReturnValue({data: {...guestProfile, email: 'ada@example.com'}});

        renderDialog();
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockUpdateGuestMutateAsync).not.toHaveBeenCalled();
    });

    test('edit with only surrounding whitespace added to the email omits it from the guest update', async () => {
        mockUseGuest.mockReturnValue({data: {...guestProfile, email: 'ada@example.com'}});

        renderDialog();
        fireEvent.change(screen.getByLabelText(/^Email$/), {target: {value: ' ada@example.com '}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });
        expect(mockUpdateGuestMutateAsync).not.toHaveBeenCalled();
    });

    test('read-only mode disables Email and submitting cannot mutate the guest or reservation', async () => {
        mockUseGuest.mockReturnValue({data: {...guestProfile, email: 'ada@example.com'}});

        renderDialog({readOnly: true});

        const email = screen.getByLabelText(/^Email$/);
        expect(email).toBeDisabled();
        expect(screen.getByLabelText(/^Phone Number$/)).toBeDisabled();
        expect(screen.queryByRole('button', {name: 'Save'})).not.toBeInTheDocument();

        fireEvent.submit(email.closest('form') as HTMLFormElement);

        expect(mockUpdateGuestMutateAsync).not.toHaveBeenCalled();
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
        expect(mockOnClose).not.toHaveBeenCalled();
        await settled();
    });

    // ── Edit → create transition (stuck edit-mode regression) ──

    test('edit → close → add opens create mode, not a stale edit (regression)', async () => {
        const {rerender} = renderDialog();

        // Edit open: reservation present, edit UI shown
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();

        // Dialog close: page clears existingReservation while open goes false (fade-out)
        rerender(renderDialogJsx({open: false, existingReservation: undefined}));

        // Fade-safety: the close frame must NOT flash to create mode — cache is kept while open=false
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();

        // Add Reservation: dialog reopens with open=true and no existingReservation
        rerender(renderDialogJsx({open: true, existingReservation: undefined}));

        await waitFor(() => {
            expect(screen.getByText('New Reservation')).toBeInTheDocument();
        });
        expect(screen.getByRole('button', {name: 'Create'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Save'})).not.toBeInTheDocument();
        expect(screen.queryByText('Edit Reservation')).not.toBeInTheDocument();
    });

    test('edit → direct reopen without existingReservation switches back to create mode', async () => {
        const {rerender} = renderDialog();

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();

        // Page keeps the dialog mounted; a create open passes open=true with no reservation
        rerender(renderDialogJsx({open: true, existingReservation: undefined}));

        await waitFor(() => {
            expect(screen.getByText('New Reservation')).toBeInTheDocument();
        });
        expect(screen.getByRole('button', {name: 'Create'})).toBeInTheDocument();
        expect(screen.queryByText('Edit Reservation')).not.toBeInTheDocument();
    });

    test('create defaults still reset after edit → close → add transition', async () => {
        const {rerender} = renderDialog();

        expect(getPickerInput('Date').value).toBe('01/Jun/2026');

        rerender(renderDialogJsx({open: false, existingReservation: undefined}));
        rerender(renderDialogJsx({open: true, existingReservation: undefined}));

        await waitFor(() => {
            expect(screen.getByText('New Reservation')).toBeInTheDocument();
        });

        // prevOpenRef reset effect must re-apply today + 00:00 create defaults
        expect(getPickerInput('Date').value).toBe(dayjs().format('DD/MMM/YYYY'));
        expect(getPickerInput('Time').value).toBe('00:00');
    });

    test('edit → close with tableId cleared does not flash wait-list mode (ghost regression)', async () => {
        const {rerender} = renderDialog();

        // Edit open with table: "Edit Reservation" shown, no wait-list subtitle
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.queryByText('Wait List — No table assigned')).not.toBeInTheDocument();

        // Close frame: parent clears BOTH existingReservation AND tableId (floor-page case)
        rerender(
            renderDialogJsx({
                open: false,
                tableId: undefined,
                existingReservation: undefined,
            }),
        );

        // DURING CLOSE: "Edit Reservation" must STILL be present (cache holds it)
        // and the ghost wait-list subtitle must NOT appear
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.queryByText('Wait List — No table assigned')).not.toBeInTheDocument();

        // Reopen for create (no table) — shows wait-list create, NOT stale edit
        rerender(
            renderDialogJsx({
                open: true,
                tableId: undefined,
                existingReservation: undefined,
            }),
        );

        await waitFor(() => {
            expect(screen.getByText('Add to Wait List')).toBeInTheDocument();
        });
        expect(screen.getByText('Wait List — No table assigned')).toBeInTheDocument();
        expect(screen.queryByText('Edit Reservation')).not.toBeInTheDocument();

        // Reopen for edit with table
        rerender(
            renderDialogJsx({
                open: true,
                tableId: 'table-001',
                existingReservation,
            }),
        );

        await waitFor(() => {
            expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        });
        expect(screen.getByText('T1')).toBeInTheDocument();
        expect(screen.queryByText('Wait List — No table assigned')).not.toBeInTheDocument();
    });

    test('clearing the date field clears the value and re-entering commits', async () => {
        renderDialog();

        // Clearing triggers the picker's null branch (field.onChange(''))
        fireEvent.change(getPickerInput('Date'), {target: {value: ''}});

        expect(await screen.findByText('Required field')).toBeInTheDocument();

        fireEvent.change(getPickerInput('Date'), {target: {value: '02/Jun/2026'}});
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({date: '2026-06-02'}),
        });
    });

    test('a closing add form stays an add form, whatever the page passes in the meantime', () => {
        const {rerender} = renderDialog({existingReservation: undefined});
        rerender(renderDialogJsx({open: false, existingReservation, tableId: undefined, tableLabel: ''}));

        expect(screen.getByText('New Reservation')).toBeInTheDocument();
        expect(screen.getByText('T1')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test('renders no table subline when a table id is absent but not in wait-list mode', () => {
        render(
            <ThemeProvider>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <ReservationFormDialog
                        open
                        onClose={mockOnClose}
                        tableLabel=''
                        tableId='table-001'
                        eventId='event-001'
                        venueId='venue-001'
                        organizationId='org-001'
                        existingReservation={existingReservation}
                    />
                </LocalizationProvider>
            </ThemeProvider>
        );

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.queryByText(/Table — /)).not.toBeInTheDocument();
    });

    test('submitting error alert can be dismissed without closing the dialog', async () => {
        mockUpdateReservationMutateAsync.mockRejectedValueOnce(new Error('Dismiss me'));
        renderDialog();

        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        const alert = await screen.findByRole('alert');
        fireEvent.click(within(alert).getByRole('button', {name: 'Close'}));

        await waitFor(() => {
            expect(screen.queryByText('Dismiss me')).not.toBeInTheDocument();
        });
        expect(mockOnClose).not.toHaveBeenCalled();
    });

    test('clearing the time field clears the value and re-entering commits', async () => {
        renderDialog();

        // Clearing triggers the picker's null branch (field.onChange(''))
        fireEvent.change(getPickerInput('Time'), {target: {value: ''}});

        expect(await screen.findByText('Required field')).toBeInTheDocument();

        fireEvent.change(getPickerInput('Time'), {target: {value: '20:00'}});
        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: '5'}});
        await clickSave();

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledTimes(1);
        });

        expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
            seen: expect.objectContaining({id: 'res-001'}),
            reservationId: 'res-001',
            data: expect.objectContaining({time: '20:00'}),
        });
    });

    test('empty guests count shows the validation error', async () => {
        renderDialog();

        fireEvent.change(screen.getByLabelText(/^Guests/), {target: {value: ''}});
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'note'}});

        expect(await screen.findByText('Required field')).toBeInTheDocument();
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
    });

    // ── Submitting state ──

    test('books the guests once when Create is tapped again while the guest is still being looked up', async () => {
        let foundGuest: (id: string) => void = () => undefined;
        mockFindOrCreateGuestMutateAsync.mockImplementation(() => new Promise<string>((resolve) => { foundGuest = resolve; }));
        renderDialog({existingReservation: undefined});
        fillRequiredCreateFields();
        await clickCreate();
        await waitFor(() => expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1));

        const createButton = screen.getByRole('button', {name: /Create|Creating|Saving/});
        expect(createButton).toBeDisabled();
        fireEvent.submit(createButton.closest('form')!);
        await act(async () => { foundGuest('guest-001'); });

        await waitFor(() => expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1));
        expect(mockFindOrCreateGuestMutateAsync).toHaveBeenCalledTimes(1);
    });

    test('renders the submitting overlay while a mutation is pending', () => {
        mockUseUpdateReservation.mockReturnValue({mutateAsync: mockUpdateReservationMutateAsync, isPending: true});
        renderDialog();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Saving...'})).toBeInTheDocument();
        expect(screen.getByLabelText(/^Email$/)).toBeDisabled();
    });

    test('does not render LinearProgress or CircularProgress when not submitting', () => {
        renderDialog();

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('replaces CircularProgress with LinearProgress while submitting', () => {
        mockUseUpdateReservation.mockReturnValue({mutateAsync: mockUpdateReservationMutateAsync, isPending: true});
        renderDialog();

        // Only ONE progressbar exists — the LinearProgress. If the old CircularProgress
        // overlay were still present, there would be two progressbars.
        expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    });

    // ── Gated Event selection on wait-list create ──

    describe('gated Event selection on wait-list create', () => {
        const gatedEvents: Event[] = [
            {
                id: 'event-past',
                organizationId: 'org-001',
                venueId: 'venue-001',
                name: 'Past Event',
                description: '',
                startDate: '2026-10-01T19:00:00Z',
                endDate: '2026-10-01',
                floorMapSnapshotId: null,
                status: 'draft',
                isActive: false,
                createdAt: '',
                updatedAt: '',
            },
            {
                id: 'event-upcoming',
                organizationId: 'org-001',
                venueId: 'venue-001',
                name: 'Upcoming Event',
                description: '',
                startDate: '2026-11-29T19:30:00Z',
                endDate: '2026-11-29',
                floorMapSnapshotId: null,
                status: 'confirmed',
                isActive: true,
                createdAt: '',
                updatedAt: '',
            },
            {
                id: 'event-later',
                organizationId: 'org-001',
                venueId: 'venue-001',
                name: 'Later Event',
                description: '',
                startDate: '2026-12-05T20:00:00Z',
                endDate: '2026-12-05',
                floorMapSnapshotId: null,
                status: 'completed',
                isActive: false,
                createdAt: '',
                updatedAt: '',
            },
        ];

        function gatedDialogJsx(props: GatedProps = {}): React.ReactElement {
            return (
                <ThemeProvider>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <ReservationFormDialog
                            open={props.open ?? true}
                            onClose={mockOnClose}
                            tableLabel='T1'
                            tableId={'tableId' in props ? props.tableId : undefined}
                            eventId={props.eventId ?? 'event-from-filter'}
                            venueId={props.venueId ?? 'venue-001'}
                            organizationId={props.organizationId ?? 'org-001'}
                            existingReservation={props.existingReservation ?? undefined}
                            readOnly={false}
                            enableEventSelection={props.enableEventSelection ?? true}
                        />
                    </LocalizationProvider>
                </ThemeProvider>
            );
        }

        function renderGatedDialog(props: GatedProps = {}): {rerender: (ui: React.ReactElement) => void} {
            const view = render(gatedDialogJsx(props));

            return {rerender: view.rerender};
        }

        function eventSelect(): HTMLElement {
            return screen.getByRole('combobox', {name: /^Event/});
        }

        /** MUI 9 Select exposes the submitted value on a hidden native input, not the combobox div. */
        function eventValue(): HTMLInputElement {
            const input = document.querySelector<HTMLInputElement>('input[name="eventId"]');

            if (!input) throw new Error('Event native input not found');

            return input;
        }

        beforeEach(() => {
            vi.useFakeTimers({toFake: ['Date']});
            vi.setSystemTime(new Date(2026, 10, 28, 12, 0)); // 2026-11-28 local
            mockUseEventsByVenue.mockReturnValue({
                data: gatedEvents,
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        test('offers Create without a tag, also when the names are typed while the form still fills in the event', async () => {
            const {rerender} = renderGatedDialog({open: false});

            // Without a pause, so that the names arrive while the check of the defaults is still under way.
            rerender(gatedDialogJsx());
            fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Ada'}});
            fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Lovelace'}});

            expect(screen.getByRole('combobox', {name: 'Tag'})).toHaveTextContent('No tag');
            await clickCreate();
            await waitFor(() => expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1));
            expect(mockCreateReservationMutateAsync.mock.calls[0]?.[0]).not.toHaveProperty('tag');
        });

        test('the next new reservation starts without the guest and the tag of the one before', async () => {
            const {rerender} = renderGatedDialog();

            fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Ada'}});
            fireEvent.change(screen.getByLabelText(/^Phone Number$/), {target: {value: '064'}});
            await selectOption(/^Tag$/, 'VIP');
            rerender(gatedDialogJsx({open: false}));
            rerender(gatedDialogJsx());

            await waitFor(() => expect(screen.getByLabelText(/First Name/)).toHaveValue(''));
            expect(screen.getByLabelText(/^Phone Number$/)).toHaveValue('');
            expect(screen.getByRole('combobox', {name: 'Tag'})).toHaveTextContent('No tag');
        });

        test('gates the event query on wait-list create only', async () => {
            const {rerender} = renderGatedDialog();

            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith('venue-001', 'org-001');
            expect(eventSelect()).toBeInTheDocument();

            rerender(gatedDialogJsx({enableEventSelection: false}));
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);
            expect(screen.queryByLabelText(/^Event/)).not.toBeInTheDocument();

            rerender(gatedDialogJsx({tableId: 'table-001'}));
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);
            expect(screen.queryByLabelText(/^Event/)).not.toBeInTheDocument();
            await settled();
        });

        test('preselects the earliest upcoming event and lists every event regardless of status', async () => {
            renderGatedDialog();

            expect(eventValue()).toHaveValue('event-upcoming');
            fireEvent.mouseDown(eventSelect());
            expect(await screen.findByRole('listbox')).toBeInTheDocument();
            expect(screen.queryByRole('option', {name: 'Select event'})).not.toBeInTheDocument();
            expect(screen.getAllByRole('option')).toHaveLength(gatedEvents.length);
            expect(screen.getByRole('option', {name: 'Past Event — 01-10-2026'})).toBeInTheDocument();
            expect(screen.getByRole('option', {name: 'Upcoming Event — 29-11-2026'})).toBeInTheDocument();
            expect(screen.getByRole('option', {name: 'Later Event — 05-12-2026'})).toBeInTheDocument();
        });

        test('prefers the event selected on the reservations page when it is available', async () => {
            renderGatedDialog({eventId: 'event-later'});

            expect(eventValue()).toHaveValue('event-later');
            expect(eventSelect()).toHaveTextContent('Later Event');
            await settled();
        });

        test('renders an exact menu label for a UTC timestamp on mocked today', async () => {
            const todayEvent: Event = {
                ...gatedEvents[1],
                id: 'event-today',
                startDate: '2026-11-28T19:30:00Z',
            };
            mockUseEventsByVenue.mockReturnValue({
                data: [todayEvent],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });

            renderGatedDialog();
            fireEvent.mouseDown(eventSelect());

            expect(await screen.findByRole('option', {name: 'Upcoming Event — 28-11-2026'})).toBeInTheDocument();
        });

        test('shows only the event name in the closed field', async () => {
            renderGatedDialog();

            expect(eventSelect().textContent?.trim()).toBe('Upcoming Event');
            expect(eventSelect()).not.toHaveTextContent('—');
            expect(eventSelect()).not.toHaveTextContent('2026-11-29');
            await settled();
        });

        test('renders name-only menu options for malformed, missing, and non-string dates', async () => {
            mockUseEventsByVenue.mockReturnValue({
                data: [
                    {...gatedEvents[1], id: 'event-malformed', name: 'Malformed Date', startDate: 'not-a-date'},
                    {...gatedEvents[1], id: 'event-missing', name: 'Missing Date', startDate: ''},
                    {...gatedEvents[1], id: 'event-undefined', name: 'Undefined Date', startDate: undefined as unknown as string},
                    {...gatedEvents[1], id: 'event-number', name: 'Number Date', startDate: 20261128 as unknown as string},
                ],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });

            renderGatedDialog();
            fireEvent.mouseDown(eventSelect());

            const listbox = await screen.findByRole('listbox');
            expect(within(listbox).getByRole('option', {name: 'Malformed Date'})).toBeInTheDocument();
            expect(within(listbox).getByRole('option', {name: 'Missing Date'})).toBeInTheDocument();
            expect(within(listbox).getByRole('option', {name: 'Undefined Date'})).toBeInTheDocument();
            expect(within(listbox).getByRole('option', {name: 'Number Date'})).toBeInTheDocument();
            expect(listbox.textContent).not.toContain('—');
        });

        test('falls back to the earliest event overall when no event is upcoming', async () => {
            mockUseEventsByVenue.mockReturnValue({
                data: [gatedEvents[0], {...gatedEvents[2], startDate: '2026-05-01'}],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });

            renderGatedDialog();

            expect(eventValue()).toHaveValue('event-later');
            await settled();
        });

        test('shows every query-state helper text and disables the Event select', async () => {
            const {rerender} = renderGatedDialog();

            mockUseEventsByVenue.mockReturnValue({
                data: undefined,
                isError: true,
                isLoading: false,
                isFetching: false,
                isSuccess: false,
            });
            rerender(gatedDialogJsx());
            expect(screen.getByText('Could not load events. Try again.')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');

            mockUseEventsByVenue.mockReturnValue({
                data: undefined,
                isError: false,
                isLoading: true,
                isFetching: false,
                isSuccess: false,
            });
            rerender(gatedDialogJsx());
            expect(screen.getByText('Loading events…')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');

            mockUseEventsByVenue.mockReturnValue({
                data: [],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());
            expect(screen.getByText('No events available.')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');

            // Missing venue/org while the field is enabled: explicit unavailable contract.
            mockUseEventsByVenue.mockReturnValue({
                data: gatedEvents,
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx({venueId: ''}));
            expect(screen.getByText('Event selection unavailable.')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');
            await settled();
        });

        test('keeps a valid selection and an enabled Create button during refetch', async () => {
            const {rerender} = renderGatedDialog();

            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await waitFor(() => {
                expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(false);
            });

            mockUseEventsByVenue.mockReturnValue({
                data: gatedEvents,
                isError: false,
                isLoading: false,
                isFetching: true,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());

            expect(screen.getByText('Loading events…')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');
            expect(eventValue()).toHaveValue('event-upcoming');
            expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(false);
        });

        test('keeps an explicit user choice during refetch', async () => {
            const {rerender} = renderGatedDialog();
            await selectOption(/^Event/, 'Later Event — 05-12-2026');
            expect(eventValue()).toHaveValue('event-later');

            mockUseEventsByVenue.mockReturnValue({
                data: [
                    {...gatedEvents[2], id: 'event-earlier', name: 'Earlier Event', startDate: '2026-11-29T08:00:00Z'},
                    gatedEvents[2],
                ],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());

            expect(eventValue()).toHaveValue('event-later');
            await settled();
        });

        test('requires an event when none are available and defaults when events arrive', async () => {
            mockUseEventsByVenue.mockReturnValue({
                data: [],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            const {rerender} = renderGatedDialog();
            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');

            expect(screen.getByText('No events available.')).toBeInTheDocument();
            expect(eventValue()).toHaveValue('');
            expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(true);

            await act(async () => {
                fireEvent.submit(eventSelect().closest('form') as HTMLFormElement);
            });

            expect(mockFindOrCreateGuestMutateAsync).not.toHaveBeenCalled();
            expect(mockCreateReservationMutateAsync).not.toHaveBeenCalled();

            mockUseEventsByVenue.mockReturnValue({
                data: [{...gatedEvents[2], startDate: '2026-11-29T08:00:00Z'}],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());
            expect(eventValue()).toHaveValue('event-later');
            await settled();
        });

        test('writes the form-selected eventId into the wait-list create payload', async () => {
            renderGatedDialog();

            await selectOption(/^Event/, 'Later Event — 05-12-2026');
            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await clickCreate();

            await waitFor(() => {
                expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
            });
            const createPayload = mockCreateReservationMutateAsync.mock.calls[0][0];
            expect(createPayload).toEqual({
                organizationId: 'org-001',
                venueId: 'venue-001',
                eventId: 'event-later',
                guestId: 'guest-001',
                guestName: {firstName: 'Ada', lastName: 'Lovelace'},
                status: 'waiting',
                guestsCount: 1,
                notes: '',
                date: '2026-06-01',
                time: '19:30',
                createdBy: 'user-001',
                reservedBy: 'staff-001',
            });
            expect(mockCreateReservationMutateAsync).not.toHaveBeenCalledWith(
                expect.objectContaining({eventId: 'event-from-filter'})
            );
            expect(mockOnClose).toHaveBeenCalledTimes(1);
        });

        test('places Event to the left of Reserved by in one sm+ row', async () => {
            renderGatedDialog();

            const eventCell = eventSelect().closest('.MuiGrid-grid-sm-6');
            const reservedByCell = screen.getByLabelText(/Reserved by/).closest('.MuiGrid-grid-sm-6');

            expect(eventCell).not.toBeNull();
            expect(reservedByCell).not.toBeNull();
            expect(eventCell).toHaveClass('MuiGrid-grid-xs-12');
            expect(reservedByCell).toHaveClass('MuiGrid-grid-xs-12');
            expect(eventCell?.parentElement).toBe(reservedByCell?.parentElement);
            expect(eventCell?.parentElement).toHaveClass('MuiGrid-container');
            expect(
                eventSelect().compareDocumentPosition(screen.getByLabelText(/Reserved by/)) &
                    Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy();
            await settled();
        });

        test('renders no Event field and keeps prop eventId in gated-off modes', async () => {
            const {rerender} = renderGatedDialog({enableEventSelection: false});

            expect(screen.queryByLabelText(/^Event/)).not.toBeInTheDocument();
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);

            rerender(gatedDialogJsx({tableId: 'table-001'}));
            expect(screen.queryByLabelText(/^Event/)).not.toBeInTheDocument();

            // The edit route passes enableEventSelection=false (isAddMode is false).
            rerender(gatedDialogJsx({
                existingReservation: {...existingReservation, tableId: null},
                enableEventSelection: false,
            }));
            expect(screen.queryByLabelText(/^Event/)).not.toBeInTheDocument();

            rerender(gatedDialogJsx({enableEventSelection: false, tableId: 'table-001'}));
            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await clickCreate();

            await waitFor(() => {
                expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
            });
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({eventId: 'event-from-filter', status: 'confirmed'})
            );
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);
        });
    });

test('says that the team is loading instead of asking to add somebody', () => {
    mockUseUsersByOrganization.mockReturnValue({data: undefined, isLoading: true});
    renderDialog();

    expect(screen.getByText('Loading the team…')).toBeInTheDocument();
    expect(screen.queryByText('Add team members to enable this field.')).not.toBeInTheDocument();
});
});
