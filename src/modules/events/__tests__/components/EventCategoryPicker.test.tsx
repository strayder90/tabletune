import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import EventCategoryPicker from '@modules/events/components/EventCategoryPicker';

function setup(value: string) {
    const change = vi.fn();
    const openCard = vi.fn();
    render(<div onClick={openCard}><EventCategoryPicker value={value} saving={false} onChange={change}/></div>);
    fireEvent.click(screen.getByRole('button', {name: /Change category/}));

    return {change, openCard};
}

test('changes the category on the card without opening the event', async () => {
    const {change, openCard} = setup('');
    const other = screen.getAllByRole('menuitem').at(-1)!;

    fireEvent.click(other);
    expect(change).toHaveBeenCalledExactlyOnceWith(other.textContent);
    expect(openCard).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
});

test('saves nothing for the same category, or when the menu is closed', async () => {
    const {change} = setup('Our own party');

    fireEvent.click(screen.getByRole('menuitem', {name: 'Our own party'}));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', {name: /Change category/}));
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(change).not.toHaveBeenCalled();
});
