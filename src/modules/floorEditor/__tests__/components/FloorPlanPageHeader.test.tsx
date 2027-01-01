import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {expect, test, vi} from 'vitest';

import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';

test('offers to turn the floor only where it can be turned', () => {
    const onRotate = vi.fn();
    const header = (turns: boolean) => <MemoryRouter>
        <FloorPlanPageHeader title='Gala' description='' onBack={vi.fn()} onRecenter={vi.fn()} onOpenMenu={vi.fn()} onRotate={turns ? onRotate : undefined}/>
    </MemoryRouter>;
    const {rerender} = render(header(true));

    fireEvent.click(screen.getByRole('button', {name: 'Rotate floor map clockwise'}));
    expect(onRotate).toHaveBeenCalledOnce();
    rerender(header(false));
    expect(screen.queryByRole('button', {name: 'Rotate floor map clockwise'})).not.toBeInTheDocument();
});
