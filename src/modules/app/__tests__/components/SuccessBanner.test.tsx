import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import SuccessBanner from '@modules/app/components/SuccessBanner';

describe('SuccessBanner', () => {
    test('announces the message and can be dismissed', () => {
        const onClose = vi.fn();
        render(<SuccessBanner message='Table assigned.' onClose={onClose} />);

        expect(screen.getByRole('alert')).toHaveTextContent('Table assigned.');
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(onClose).toHaveBeenCalledOnce();
    });
});
