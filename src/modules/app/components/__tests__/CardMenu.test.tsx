import {MenuItem} from '@mui/material';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import CardMenu from '@modules/app/components/CardMenu';

const onCard = vi.fn();
const onPress = vi.fn();
const onEdit = vi.fn();

beforeEach(() => {
    vi.resetAllMocks();
    render(
        <div onClick={onCard} onMouseDown={onPress}>
            <CardMenu label='Options'><MenuItem onClick={onEdit}>Edit</MenuItem></CardMenu>
        </div>
    );
});

test('opening the menu and choosing from it leaves the card around it alone', async () => {
    const button = screen.getByRole('button', {name: 'Options'});

    fireEvent.mouseDown(button);
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('menuitem', {name: 'Edit'}));

    expect(onEdit).toHaveBeenCalledOnce();
    expect(onCard).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
});

test('Escape closes the menu without choosing', async () => {
    fireEvent.click(screen.getByRole('button', {name: 'Options'}));
    fireEvent.keyDown(screen.getByRole('menuitem', {name: 'Edit'}), {key: 'Escape'});

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(onEdit).not.toHaveBeenCalled();
});
