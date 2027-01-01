import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import NoticeSnackbar from '@modules/app/components/NoticeSnackbar';

const onClose = vi.fn();
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => {
    onClose.mockReset();
    vi.useFakeTimers();
});

afterEach(() => vi.useRealTimers());

test('good news goes away by itself', () => {
    render(<NoticeSnackbar notice={{severity: 'success', text: 'Saved.'}} onClose={onClose} />);
    wait(5900);
    expect(onClose).not.toHaveBeenCalled();
    wait(200);
    expect(onClose).toHaveBeenCalledOnce();
});

test('a warning stays until somebody closes it, also after a click next to it', () => {
    render(<NoticeSnackbar notice={{severity: 'warning', text: 'The email was not sent.'}} onClose={onClose} />);
    wait(60_000);
    fireEvent.click(document.body);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: /close/i}));
    expect(onClose).toHaveBeenCalledOnce();
});
