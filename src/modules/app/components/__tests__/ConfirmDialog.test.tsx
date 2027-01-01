import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import ActionDialog from '@modules/app/components/ActionDialog';
import ConfirmDialog from '@modules/app/components/ConfirmDialog';

const onConfirm = vi.fn();

function Question({Dialog}: {Dialog: typeof ConfirmDialog | typeof ActionDialog}) {
    const [open, setOpen] = useState(true);

    return <Dialog open={open} title='Delete User?' confirmLabel='Delete' busy={false} error={null} onClose={() => setOpen(false)} onConfirm={onConfirm}>Sure?</Dialog>;
}

// The window fades out for a moment, and its buttons are still there.
test.each([['ConfirmDialog', ConfirmDialog], ['ActionDialog', ActionDialog]])('%s does nothing any more once it was cancelled', (_name, Dialog) => {
    onConfirm.mockClear();
    render(<Question Dialog={Dialog} />);
    const confirm = screen.getByRole('button', {name: 'Delete'});

    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(confirm).toBeInTheDocument();
    fireEvent.click(confirm);

    expect(onConfirm).not.toHaveBeenCalled();
});
