import React from 'react';
import {afterEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {BrowserRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import type {ReservationDisplayData} from '@modules/reservations/types';
import type {ReservationStatus} from '@/types/firestore';

const guestQuery = vi.hoisted(() => ({data: {phoneNumber: '+447700900000', email: 'john@example.com'} as object | undefined, isLoading: false}));

vi.mock('@/hooks/guests.hooks', () => ({useGuest: () => guestQuery}));

const contact = guestQuery.data;

afterEach(() => { Object.assign(guestQuery, {data: contact, isLoading: false}); });

const mockReservation: ReservationDisplayData = {
    id: 'res-001',
    eventId: 'event-1',
    tableId: 'table-001',
    time: '20:30',
    guestName: 'John Doe',
    guestId: 'guest-1',
    tableLabel: 'Table abc123',
    partySize: 4,
    status: 'confirmed',
    notes: 'Birthday celebration',
    createdAt: '2026-06-15T20:30:00.000Z',
    guestsCount: 4,
    date: '15/06/2026',
    tag: null,
    creatorName: 'Admin',
    reservationNumber: 'res-001',
};

const mockReservationNoNotes: ReservationDisplayData = {
    ...mockReservation,
    notes: '',
};

const mockWaitingReservation: ReservationDisplayData = {
    ...mockReservation,
    id: 'res-waiting',
    tableId: undefined,
    tableLabel: '—',
    status: 'waiting',
};

const mockCheckedIn: ReservationDisplayData = {
    ...mockReservation,
    id: 'res-checked-in',
    status: 'checked_in',
};

function renderModal(
    open: boolean,
    reservation: ReservationDisplayData | null,
    onClose?: () => void,
    hideFloorPlanAction = false,
    onCheckIn?: (id: string) => void,
    isCheckInPending = false,
    floorMapId?: string,
    onEdit?: () => void,
    // Defaults to TRUE so the pre-existing floor-plan/assign assertions keep
    // their meaning; the new gating tests pass false explicitly. (The
    // component's own default is `false` — fail closed.)
    canUpdateReservation = true
) {
    return render(
        <BrowserRouter>
            <ThemeProvider>
                <ReservationDetailModal
                    open={open}
                    reservation={reservation}
                    onClose={onClose ?? vi.fn()}
                    onEdit={onEdit}
                    onCheckIn={onCheckIn}
                    isCheckInPending={isCheckInPending}
                    hideFloorPlanAction={hideFloorPlanAction}
                    floorMapId={floorMapId}
                    canUpdateReservation={canUpdateReservation}
                />
            </ThemeProvider>
        </BrowserRouter>,
    );
}

describe('ReservationDetailModal', () => {
    test('renders nothing when reservation is null', () => {
        const {container} = renderModal(true, null);

        // Dialog should not be rendered when reservation is null
        expect(container.textContent).toBe('');
    });

    test('renders nothing when reservation is null even if open is true', () => {
        const {container} = renderModal(true, null);

        expect(container.textContent).toBe('');
    });

    test('says that phone and email are loading, and that a deleted guest has none', () => {
        guestQuery.data = undefined;
        guestQuery.isLoading = true;
        const {unmount} = renderModal(true, mockReservation);

        expect(screen.getAllByText('Loading…')).toHaveLength(2);
        unmount();
        guestQuery.isLoading = false;
        renderModal(true, mockReservation);

        expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
        expect(screen.getAllByText('—')).toHaveLength(2);
    });

    test('displays guest info section', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Guest')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('+447700900000')).toBeInTheDocument();
        expect(screen.getByText('john@example.com')).toBeInTheDocument();
    });

    test('displays reservation info section', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Reservation')).toBeInTheDocument();
        expect(screen.getByText('15/06/2026')).toBeInTheDocument();
        expect(screen.getByText('20:30')).toBeInTheDocument();
        expect(screen.getByText('Table abc123')).toBeInTheDocument();
        expect(screen.getByText('4 Guests')).toBeInTheDocument();
    });

    test('displays "No notes" when notes empty', () => {
        renderModal(true, mockReservationNoNotes);

        expect(screen.getByText('No notes')).toBeInTheDocument();
    });

    test('displays notes text when notes present', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Birthday celebration')).toBeInTheDocument();
    });

    test('displays status badge', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('renders table floor plan button when reservation has tableId and floorMapId', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, 'fm-1');

        const btn = screen.getByRole('button', {name: /view table on a floor/i});
        expect(btn).toBeInTheDocument();
    });

    test('renders assign button for waiting reservation by default', () => {
        renderModal(true, mockWaitingReservation);

        const btn = screen.getByRole('button', {name: /assign reservation to a table/i});
        expect(btn).toBeInTheDocument();
    });

    test('renders "Not assigned" for waiting reservation', () => {
        renderModal(true, mockWaitingReservation);

        expect(screen.getByText('Not assigned')).toBeInTheDocument();
    });

    test('hides floor plan button when hideFloorPlanAction is true', () => {
        renderModal(true, mockReservation, undefined, true);

        expect(screen.queryByRole('button', {name: /view table on a floor/i})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /close/i})).toBeInTheDocument();
    });

    test('hides assign button for waiting reservation when hideFloorPlanAction is true', () => {
        renderModal(true, mockWaitingReservation, undefined, true);

        expect(screen.queryByRole('button', {name: /assign reservation to a table/i})).not.toBeInTheDocument();
    });

    test('keeps Check button when hideFloorPlanAction is true', () => {
        // onCheckIn must be supplied: the button is bound to the UPDATE bit
        // via this callback, and this test is about hideFloorPlanAction, not
        // about permissions.
        renderModal(true, mockReservation, undefined, true, vi.fn());

        expect(screen.getByRole('button', {name: /^check$/i})).toBeInTheDocument();
    });

    // ── FIX-3: the floor-plan action is an UPDATE ──
    //
    // The action navigates to the floor editor, where the same reservation's
    // table is placed. It was ungated, so a role with only the reservations
    // READ bit — and no `tables` bit at all — was handed an editing surface
    // the rules refuse. Gated on the reservations UPDATE bit, fail-closed.
    describe('floor-plan action permission gating (FIX-3)', () => {
        test('hides the floor-plan action without the reservations UPDATE bit', () => {
            renderModal(
                true,
                mockReservation,
                undefined,
                false,
                undefined,
                false,
                'fm-1',
                undefined,
                false
            );

            expect(
                screen.queryByRole('button', {name: /view table on a floor/i})
            ).not.toBeInTheDocument();
        });

        test('hides the assign action for a wait-list reservation without the UPDATE bit', () => {
            renderModal(
                true,
                mockWaitingReservation,
                undefined,
                false,
                undefined,
                false,
                'fm-1',
                undefined,
                false
            );

            expect(
                screen.queryByRole('button', {name: /assign reservation to a table/i})
            ).not.toBeInTheDocument();
        });

        test('shows the floor-plan action with the reservations UPDATE bit', () => {
            renderModal(
                true,
                mockReservation,
                undefined,
                false,
                undefined,
                false,
                'fm-1',
                undefined,
                true
            );

            expect(screen.getByRole('button', {name: /view table on a floor/i})).toBeInTheDocument();
        });

        test('shows the assign action for a wait-list reservation with the UPDATE bit', () => {
            renderModal(
                true,
                mockWaitingReservation,
                undefined,
                false,
                undefined,
                false,
                'fm-1',
                undefined,
                true
            );

            expect(
                screen.getByRole('button', {name: /assign reservation to a table/i})
            ).toBeInTheDocument();
        });

        test('the gate is fail-closed: omitting canUpdateReservation hides the action', () => {
            // `renderModal` defaults to `true` for the existing tests, so this
            // renders the component directly with no prop at all — the shape a
            // caller that forgets the prop gets.
            render(
                <BrowserRouter>
                    <ThemeProvider>
                        <ReservationDetailModal
                            open={true}
                            reservation={mockReservation}
                            onClose={vi.fn()}
                            floorMapId='fm-1'
                        />
                    </ThemeProvider>
                </BrowserRouter>
            );

            expect(
                screen.queryByRole('button', {name: /view table on a floor/i})
            ).not.toBeInTheDocument();
        });

        test('Check survives the gate — it is a separate bit, gated by onCheckIn', () => {
            renderModal(
                true,
                mockReservation,
                undefined,
                false,
                vi.fn(),
                false,
                'fm-1',
                undefined,
                false
            );

            expect(screen.getByRole('button', {name: /^check$/i})).toBeInTheDocument();
        });
    });

    // Given the reservations UPDATE bit is absent
    // When the detail modal renders
    // Then Check is hidden entirely rather than rendered as a dead button
    test('hides the Check button when onCheckIn is absent', () => {
        renderModal(true, mockReservation);

        expect(screen.queryByRole('button', {name: /^check$/i})).not.toBeInTheDocument();
    });

    // Given a reservation already checked in
    // When onCheckIn is present
    // Then Check is hidden (idempotency guard is independent of permissions)
    test('hides the Check button for an already checked-in reservation', () => {
        renderModal(true, mockCheckedIn, undefined, false, vi.fn());

        expect(screen.queryByRole('button', {name: /^check$/i})).not.toBeInTheDocument();
    });

    test('navigates to floor plan when floor plan button clicked', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, 'fm-1');

        fireEvent.click(screen.getByRole('button', {name: /view table on a floor/i}));

        expect(window.location.pathname).toContain('/operations/reservations/event-1/floors/fm-1/tables/table-001/edit');
    });

    test('hides floor plan button when floorMapId is missing', () => {
        renderModal(true, mockReservation);

        expect(screen.queryByRole('button', {name: /view table on a floor/i})).not.toBeInTheDocument();
    });

    test('navigates to assign page when assign button clicked for waiting reservation', () => {
        renderModal(true, mockWaitingReservation);

        fireEvent.click(screen.getByRole('button', {name: /assign reservation to a table/i}));

        expect(window.location.pathname).toContain('/operations/reservations/assign/res-waiting');
    });

    test('renders tag chip when tag is present', () => {
        renderModal(true, {...mockReservation, tag: 'VIP'});

        expect(screen.getByText('VIP')).toBeInTheDocument();
    });

    test('falls back to neutral colors for unknown tag', () => {
        renderModal(true, {...mockReservation, tag: 'NoSuchTag'});

        expect(screen.getByText('NoSuchTag')).toBeInTheDocument();
    });

    test('renders singular Guest label for party size 1', () => {
        renderModal(true, {...mockReservation, partySize: 1});

        expect(screen.getByText('1 Guest')).toBeInTheDocument();
    });

    test('falls back to Pending style for unknown status', () => {
        renderModal(true, {...mockReservation, status: 'unknown_status' as string as ReservationStatus});

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('shows Checked status and hides Check button for checked-in reservation', () => {
        renderModal(true, {...mockReservation, status: 'checked_in'});

        expect(screen.getByText('Checked')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^check$/i})).not.toBeInTheDocument();
    });

    test('calls onCheckIn with reservation id when Check clicked', () => {
        const onCheckIn = vi.fn();

        renderModal(true, mockReservation, undefined, false, onCheckIn);

        fireEvent.click(screen.getByRole('button', {name: /^check$/i}));

        expect(onCheckIn).toHaveBeenCalledWith('res-001');
    });

    test('disables Check and shows pending label while checking in', () => {
        renderModal(true, mockReservation, undefined, false, vi.fn(), true);

        const btn = screen.getByRole('button', {name: /^checking/i});
        expect(btn).toBeDisabled();
    });

    // ── Check is an OUTLINED control, not a contained pill ──
    //
    // It used to render `variant='contained' color='success'` while every
    // neighbour in the same DialogActions row was outlined, so one green filled
    // button read as a heavier, higher-emphasis action than it is — Check is
    // the same UPDATE-gated status change as Edit, and it is disabled while
    // pending. `hideFloorPlanAction` is on and `onEdit` / `onCheckIn` supplied
    // so every footer control is on screen at once.
    describe('Check button variant', () => {
        test('given a writable reservation, when the footer renders, then Check is outlined', () => {
            renderModal(true, mockReservation, undefined, true, vi.fn(), false, undefined, vi.fn());

            const checkIn = screen.getByRole('button', {name: /^check$/i});

            expect(checkIn).toHaveClass('MuiButton-outlined');
            expect(checkIn).not.toHaveClass('MuiButton-contained');
        });

        test('given the full footer, when it renders, then Check matches the outlined idiom of its neighbours', () => {
            renderModal(true, mockReservation, undefined, true, vi.fn(), false, undefined, vi.fn());

            // Close and Edit were already outlined; Check now shares the row.
            expect(screen.getByRole('button', {name: /close/i})).toHaveClass('MuiButton-outlined');
            expect(screen.getByRole('button', {name: /edit reservation/i})).toHaveClass('MuiButton-outlined');
            expect(screen.getByRole('button', {name: /^check$/i})).toHaveClass('MuiButton-outlined');
        });

        test('every Check control the footer renders is outlined', () => {
            renderModal(true, mockReservation, undefined, false, vi.fn(), false, 'fm-1', vi.fn());

            // Swept rather than singularly queried, so a second Check render
            // site added later is covered by this test and not just the first.
            const controls = screen.getAllByRole('button', {name: /^(check|checking)/i});

            expect(controls.length).toBeGreaterThan(0);
            for (const control of controls) {
                expect(control).toHaveClass('MuiButton-outlined');
                expect(control).not.toHaveClass('MuiButton-contained');
            }
        });

        test('given a pending check-in, when it renders, then the control stays outlined and disabled', () => {
            renderModal(true, mockReservation, undefined, false, vi.fn(), true);

            const pending = screen.getByRole('button', {name: /^checking/i});

            expect(pending).toHaveClass('MuiButton-outlined');
            expect(pending).not.toHaveClass('MuiButton-contained');
            expect(pending).toBeDisabled();
        });

        test('given an outlined Check, when clicked, then onCheckIn still fires with the reservation id', () => {
            const onCheckIn = vi.fn();

            renderModal(true, mockReservation, undefined, false, onCheckIn);

            fireEvent.click(screen.getByRole('button', {name: /^check$/i}));

            expect(onCheckIn).toHaveBeenCalledWith('res-001');
        });
    });

    test('renders linear progress when check-in pending and absent when not', () => {
        const {rerender} = renderModal(true, mockReservation, undefined, false, undefined, true, 'fm-1');

        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        rerender(
            <BrowserRouter>
                <ThemeProvider>
                    <ReservationDetailModal
                        open={true}
                        reservation={mockReservation}
                        onClose={vi.fn()}
                        floorMapId={'fm-1'}
                    />
                </ThemeProvider>
            </BrowserRouter>
        );

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('disables close icon, floor plan button and close button while check-in pending', () => {
        renderModal(true, mockReservation, undefined, false, vi.fn(), true, 'fm-1');

        expect(screen.getByTestId('CloseIcon').closest('button')).toBeDisabled();
        expect(screen.getByRole('button', {name: /view table on a floor/i})).toBeDisabled();
        expect(screen.getByRole('button', {name: /close/i})).toBeDisabled();
    });

    test('keeps controls interactive when not check-in pending', () => {
        renderModal(true, mockReservation, undefined, false, vi.fn(), false, 'fm-1');

        expect(screen.getByTestId('CloseIcon').closest('button')).not.toBeDisabled();
        expect(screen.getByRole('button', {name: /view table on a floor/i})).not.toBeDisabled();
        expect(screen.getByRole('button', {name: /close/i})).not.toBeDisabled();
    });

    test('blocks Escape/backdrop close while check-in pending, allows it when done', () => {
        const onClose = vi.fn();

        // While pending, Escape must NOT close the dialog
        renderModal(true, mockReservation, onClose, false, undefined, true);
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).not.toHaveBeenCalled();

        // When not pending, Escape closes the dialog
        renderModal(true, mockReservation, onClose, false, undefined, false);
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    // ── Edit button ──

    test('does not render Edit button when onEdit is not passed', () => {
        renderModal(true, mockReservation);

        expect(screen.queryByRole('button', {name: /edit/i})).not.toBeInTheDocument();
    });

    test('renders Edit button with aria-label and calls onEdit when clicked', () => {
        const onEdit = vi.fn();

        renderModal(true, mockReservation, undefined, false, undefined, false, undefined, onEdit);

        const editBtn = screen.getByRole('button', {name: /edit reservation/i});
        expect(editBtn).toBeInTheDocument();
        expect(editBtn).toHaveAttribute('aria-label', 'Edit reservation');

        fireEvent.click(editBtn);

        expect(onEdit).toHaveBeenCalledTimes(1);
    });

    test('disables Edit button while check-in pending', () => {
        const onEdit = vi.fn();

        renderModal(true, mockReservation, undefined, false, vi.fn(), true, undefined, onEdit);

        expect(screen.getByRole('button', {name: /edit reservation/i})).toBeDisabled();
    });

    test('keeps Edit button interactive when not check-in pending', () => {
        renderModal(true, mockReservation, undefined, false, vi.fn(), false, undefined, vi.fn());

        expect(screen.getByRole('button', {name: /edit reservation/i})).not.toBeDisabled();
    });

    test('Edit icon is a direct child button (no startIcon slot class)', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, undefined, vi.fn());

        const editBtn = screen.getByRole('button', {name: /edit reservation/i});

        // startIcon slot would add .MuiButton-startIcon — verify it's absent,
        // meaning the icon is a direct child and centers via justify-content.
        expect(editBtn.querySelector('.MuiButton-startIcon')).toBeNull();

        // Icon SVG should be a direct child of the button
        expect(editBtn.querySelector('svg')).toBeInTheDocument();
    });

    test('shows the Edit button label on both mobile and desktop viewports', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, undefined, vi.fn());

        const label = screen.getByText('Edit');
        expect(label).toBeInTheDocument();
        expect(label).toBeVisible();

        // No xs display rule: the label is never hidden on mobile. happy-dom
        // can't resolve responsive sx via getComputedStyle, so read the
        // emotion-generated @media rules directly (pattern from
        // DashboardStatCard.test.tsx).
        expect(getMediaRuleDisplay(label, 0)).toBeNull();
        expect(getMediaRuleDisplay(label, 600)).toBe('inline');
    });

    test('Edit button has mr auto to position it far-left in the footer', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, undefined, vi.fn());

        const editBtn = screen.getByRole('button', {name: /edit reservation/i});

        // mr:'auto' compiles to margin-right:auto in emotion base stylesheet
        expect(getMediaRule(editBtn, null, 'margin-right')).toBe('auto');
    });
});

/**
 * happy-dom's getComputedStyle does not resolve responsive sx values, so
 * assert against the emotion-generated @media stylesheet rules for the
 * element's class. Emotion emits the xs base value as a `(min-width:0px)`
 * media rule and breakpoint-bumped values (e.g. sm) as their own media rules.
 */
function getMediaRuleDisplay(element: HTMLElement, minWidthPx: number): string | null {
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[] = [];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (!(rule instanceof CSSMediaRule)) {
                continue;
            }

            if (!rule.conditionText.includes(`min-width:${minWidthPx}px`)) {
                continue;
            }

            for (const innerRule of Array.from(rule.cssRules)) {
                if (innerRule instanceof CSSStyleRule && innerRule.selectorText.includes(String(className))) {
                    const value = innerRule.style.getPropertyValue('display');

                    if (value) {
                        return value;
                    }
                }
            }
        }
    }

    return null;
}

/**
 * Generic version of getMediaRuleDisplay — returns any CSS property from the
 * emotion-generated @media rule for the element's class at the given breakpoint.
 * Pass minWidthPx=null to check base (non-media) rules instead.
 */
function getMediaRule(element: HTMLElement, minWidthPx: number | null, property: string): string | null {
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[] = [];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (minWidthPx === null) {
                // Check base rules (not inside @media)
                if (rule instanceof CSSStyleRule && rule.selectorText.includes(String(className))) {
                    const value = rule.style.getPropertyValue(property);

                    if (value) {
                        return value;
                    }
                }

                continue;
            }

            if (!(rule instanceof CSSMediaRule)) {
                continue;
            }

            if (!rule.conditionText.includes(`min-width:${minWidthPx}px`)) {
                continue;
            }

            for (const innerRule of Array.from(rule.cssRules)) {
                if (innerRule instanceof CSSStyleRule && innerRule.selectorText.includes(String(className))) {
                    const value = innerRule.style.getPropertyValue(property);

                    if (value) {
                        return value;
                    }
                }
            }
        }
    }

    return null;
}
