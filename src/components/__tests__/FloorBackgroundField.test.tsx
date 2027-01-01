import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import {FloorBackgroundField} from '@/components/FloorBackgroundField';

test('a quick color is taken at once, and the one already in use is not saved again', () => {
    const change = vi.fn();

    render(<FloorBackgroundField label='Floor color' value='#FFFFFF' disabled={false} onChange={change} />);
    const current = screen.getByRole('button', {name: 'Background #ffffff'});

    expect(current).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(current);
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Background #1e3a5f'}));
    expect(change).toHaveBeenCalledExactlyOnceWith('#1e3a5f');
});
