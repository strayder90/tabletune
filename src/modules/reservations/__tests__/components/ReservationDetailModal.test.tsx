import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {BrowserRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import type {ReservationDisplayData} from '@modules/reservations/types';

const mockReservation: ReservationDisplayData = {
    id: 'res-001',
    eventId: 'event-1',
    tableId: 'table-001',
    time: '20:30',
    guestName: 'John Doe',
    guestPhone: '+447700900000',
    guestEmail: 'john@example.com',
    guestTags: ['VIP'],
    tableLabel: 'Table abc123',
    partySize: 4,
    status: 'confirmed',
    notes: 'Birthday celebration',
    createdAt: '2026-06-15T20:30:00.000Z',
    guestsCount: 4,
    date: '15/06/2026',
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

function renderModal(
    open: boolean,
    reservation: ReservationDisplayData | null,
    onClose?: () => void,
    hideFloorPlanAction = false,
    onCheckIn?: (id: string) => void,
    isCheckInPending = false,
    floorMapId?: string,
    onEdit?: () => void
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

    test('displays "No special requests" when notes empty', () => {
        renderModal(true, mockReservationNoNotes);

        expect(screen.getByText('No special requests')).toBeInTheDocument();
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

    test('keeps Check In button when hideFloorPlanAction is true', () => {
        renderModal(true, mockReservation, undefined, true);

        expect(screen.getByRole('button', {name: /check in/i})).toBeInTheDocument();
    });

    test('navigates to floor plan when floor plan button clicked', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, 'fm-1');

        fireEvent.click(screen.getByRole('button', {name: /view table on a floor/i}));

        expect(window.location.pathname).toContain('/operations/reservations/event-1/floor/fm-1/table=table-001');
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
        renderModal(true, {...mockReservation, status: 'unknown_status'});

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('shows Checked In status and hides Check In button for checked-in reservation', () => {
        renderModal(true, {...mockReservation, status: 'checked_in'});

        expect(screen.getByText('Checked In')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /check in/i})).not.toBeInTheDocument();
    });

    test('calls onCheckIn with reservation id when Check In clicked', () => {
        const onCheckIn = vi.fn();

        renderModal(true, mockReservation, undefined, false, onCheckIn);

        fireEvent.click(screen.getByRole('button', {name: /check in/i}));

        expect(onCheckIn).toHaveBeenCalledWith('res-001');
    });

    test('disables Check In and shows pending label while checking in', () => {
        renderModal(true, mockReservation, undefined, false, vi.fn(), true);

        const btn = screen.getByRole('button', {name: /checking in/i});
        expect(btn).toBeDisabled();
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

    test('shows Edit button label on desktop and hides on mobile via responsive display', () => {
        renderModal(true, mockReservation, undefined, false, undefined, false, undefined, vi.fn());

        const label = screen.getByText('Edit');
        expect(label).toBeInTheDocument();

        // Mobile-first: the label's display is 'none' at xs (min-width:0px)
        // and 'inline' at sm+ (min-width:600px). happy-dom can't resolve
        // responsive sx via getComputedStyle, so read the emotion-generated
        // @media rules directly from the stylesheet (pattern from
        // DashboardStatCard.test.tsx).
        expect(getMediaRuleDisplay(label, 0)).toBe('none');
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
