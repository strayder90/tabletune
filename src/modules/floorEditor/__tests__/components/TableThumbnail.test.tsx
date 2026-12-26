import {render} from '@testing-library/react';
import {expect, test} from 'vitest';

import {TableThumbnail} from '../../components/TableThumbnail';

test('renders distinct seating previews with independent gradients for the library and inspector', () => {
    const {container} = render(<>
        <TableThumbnail shape='round'/>
        <TableThumbnail shape='square'/>
        <TableThumbnail shape='rectangle'/>
        <TableThumbnail shape='vip_booth' size={48}/>
    </>);
    const icons = Array.from(container.querySelectorAll('svg'));

    expect(icons.map((icon) => icon.querySelectorAll('g rect').length)).toEqual([4, 4, 6, 0]);
    expect(icons[3].querySelector('path')).toBeTruthy();
    expect(icons[3]).toHaveAttribute('width', '48');
    expect(new Set(icons.map((icon) => icon.querySelector('defs > *')?.id)).size).toBe(4);
});
