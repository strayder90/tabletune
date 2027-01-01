import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import FloorCountField from '@modules/app/components/FloorCountField';

test('always has an answer: pressing the chosen number again does not clear it', () => {
    const change = vi.fn();
    render(<FloorCountField label='Number of floors' description='' value={2} onChange={change} disabled={false}/>);

    fireEvent.click(screen.getByRole('button', {name: '2 floors'}));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: '1 floor'}));
    expect(change).toHaveBeenCalledExactlyOnceWith(1);
});
