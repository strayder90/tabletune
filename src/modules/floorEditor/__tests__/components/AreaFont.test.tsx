import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import type {DecorElement} from '@/types/firestore';
import {zoneAppearance} from '@/utils/floorAreas';
import {DecorObject} from '@modules/floorEditor/components/DecorObject';
import {DecorThumbnail} from '@modules/floorEditor/components/DecorThumbnail';
import {ZoneBoundary} from '@modules/floorEditor/components/ZoneBoundary';
import {ZoneLibrary} from '@modules/floorEditor/components/ZoneLibrary';
import {ZoneInspector} from '@modules/floorEditor/components/ZoneInspector';
import {ZonePreview} from '@modules/floorEditor/components/ZonePreview';

vi.mock('react-konva', () => ({
    Group: ({children}: React.PropsWithChildren) => <div>{children}</div>,
    Text: ({text, fill}: {text: string; fill: string}) => <svg><text fill={fill}>{text}</text></svg>,
    Rect: () => null,
}));

const area: DecorElement = {
    id: 'vip', name: 'Balcony', type: 'vipArea', x: 20, y: 30, width: 200, height: 100, rotation: 0, locked: false,
    zone: {visible: true, color: '#8B5CF6', tableIds: [], boundsMode: 'drawn'}, style: {fontSize: 18, opacity: 0.4},
};

test('font, opacity and zone edits are independent and locking prevents changes', () => {
    const change = vi.fn();
    const inspector = (element: DecorElement) => <ZoneInspector element={element} zones={[element]} tables={[]} assigning={false}
        onChange={change} onToggleTable={vi.fn()} onAssignMode={vi.fn()}/>;
    const view = render(inspector(area));
    const font = screen.getByLabelText('Font color HEX');

    expect(font).toHaveValue('#E2E8F0');
    expect(screen.queryByRole('button', {name: 'Copy Font color HEX'})).not.toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Copy Zone color HEX'})).toBeEnabled();
    fireEvent.change(font, {target: {value: 'invalid'}});
    fireEvent.blur(font);
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(font, {target: {value: '#ffcc22'}});
    fireEvent.blur(font);
    expect(change).toHaveBeenCalledWith('vip', {style: {...area.style, fill: '#ffcc22'}});
    const style = {...area.style, fill: '#ffcc22'};

    view.rerender(inspector({...area, style}));
    fireEvent.blur(screen.getByLabelText('Font size'), {target: {value: '25'}});
    expect(change).toHaveBeenLastCalledWith('vip', {style: {...style, fontSize: 25}});
    fireEvent.blur(screen.getByLabelText('Opacity (%)'), {target: {value: '65'}});
    expect(change).toHaveBeenLastCalledWith('vip', {style: {...style, opacity: 0.65}});
    expect(screen.getByLabelText('Zone color HEX')).toHaveValue('#8B5CF6');
    view.rerender(inspector({...area, locked: true}));
    expect(font).toBeDisabled();
    expect(screen.getByRole('button', {name: 'Choose font color'})).toBeDisabled();
});

test('both canvas renderers, the preview and thumbnail use the saved text color', () => {
    const element = {...area, style: {...area.style, fill: '#FAAA22'}};
    const props = {element, selected: false, roomWidth: 800, roomHeight: 600};

    render(<>
        <ZoneBoundary {...props} bounds={area}/>
        <DecorObject {...props} step={12} editor={false}/>
        <ZonePreview element={element}/>
        <DecorThumbnail type={element.type} element={element}/>
    </>);
    const labels = screen.getAllByText('Balcony');

    expect(labels).toHaveLength(4);
    for (const label of labels) expect(label).toHaveAttribute('fill', '#FAAA22');
});

test('a zone counts its tables and seats, and can be hidden, but not while it is locked', () => {
    const change = vi.fn();
    const table = {id: 't', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'square', capacity: 1, positionX: 10, positionY: 10, width: 40, height: 40,
        rotation: 0, createdAt: '', updatedAt: ''} as const;
    const zone: DecorElement = {...area, zone: {...area.zone, tableIds: ['t'], visible: true, color: '#6366F1'}};
    const inspector = (element: DecorElement) => <ZoneInspector element={element} zones={[element]} tables={[table]} assigning={false}
        onChange={change} onToggleTable={vi.fn()} onAssignMode={vi.fn()}/>;
    const {rerender} = render(inspector(zone));

    expect(screen.getByText('1 table · 1 seat')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Show zone'));
    expect(change).toHaveBeenLastCalledWith('vip', {zone: expect.objectContaining({visible: false, tableIds: ['t']})});
    change.mockClear();
    fireEvent.click(screen.getByRole('button', {name: 'Top left'}));
    expect(change).not.toHaveBeenCalled();
    rerender(inspector({...zone, locked: true}));
    expect(screen.getByLabelText('Show zone')).toBeDisabled();
});

test('a zone without a name of its own can be found and hidden by the name that is shown', () => {
    const visibility = vi.fn();
    const nameless: DecorElement = {...area, name: undefined};
    const shown = zoneAppearance(nameless)!.name;
    const library = (query: string) => <ZoneLibrary zones={[nameless]} tables={[]} query={query} canEdit onCreate={vi.fn()} onSelect={vi.fn()} onVisibility={visibility}/>;
    const {rerender} = render(library(shown.toLowerCase().slice(0, 3)));

    fireEvent.click(screen.getByRole('button', {name: 'Hide ' + shown}));
    expect(visibility).toHaveBeenCalledExactlyOnceWith('vip', false);
    rerender(library('nothing like it'));
    expect(screen.getByText('No zones found.')).toBeInTheDocument();
});

test('a zone without a name shows what it is, and a hidden or damaged one is not drawn', () => {
    const props = {selected: false, roomWidth: 800, roomHeight: 600};
    const chair = {...area, type: 'chair' as const};

    render(<>
        <ZoneBoundary {...props} element={{...area, name: ''}} bounds={area}/>
        <DecorObject {...props} element={{...area, name: ''}} step={12} editor={false}/>
        <ZoneBoundary {...props} element={chair} bounds={area}/>
        <DecorObject {...props} element={{...area, zone: {...area.zone!, visible: false}}} step={12} editor={false}/>
    </>);

    expect(screen.getAllByText('VIP Area')).toHaveLength(2);
    expect(screen.queryByText('Balcony')).not.toBeInTheDocument();
});

test.each([['left', 'start', 10], ['center', 'middle', 60], ['right', 'end', 110]] as const)(
    'a text label that is aligned %s stays so in a preview', (textAlign, anchor, x) => {
        const label: DecorElement = {...area, zone: undefined, type: 'shapeText', name: 'Entrance', width: 120, height: 40, style: {textAlign}};

        render(<DecorThumbnail type='shapeText' element={label} stretch/>);
        const text = screen.getByText('Entrance');

        expect(text).toHaveAttribute('text-anchor', anchor);
        expect(Math.abs(Number(text.getAttribute('x')) - x)).toBeLessThanOrEqual(10);
    }
);

test('a zone is recolored, and a table of a zone without a name says that it belongs to another one', () => {
    const change = vi.fn();
    const table = {id: 't', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'square', capacity: 2, positionX: 10, positionY: 10, width: 40, height: 40,
        rotation: 0, createdAt: '', updatedAt: ''} as const;
    const other: DecorElement = {...area, id: 'other', name: '', zone: {...area.zone!, tableIds: ['t']}};

    render(<ZoneInspector element={area} zones={[area, other]} tables={[table]} assigning={false} onChange={change} onToggleTable={vi.fn()} onAssignMode={vi.fn()}/>);
    const color = screen.getByLabelText('Zone color HEX');

    fireEvent.change(color, {target: {value: '#112233'}});
    fireEvent.blur(color);
    expect(change).toHaveBeenLastCalledWith('vip', {zone: expect.objectContaining({color: '#112233', tableIds: []})});
    fireEvent.click(screen.getByRole('button', {name: /^Select tables from list$/}));
    expect(screen.getByLabelText('T1 · Another zone')).toBeDisabled();
});
