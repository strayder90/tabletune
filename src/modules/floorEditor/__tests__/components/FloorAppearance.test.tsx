/** A floor looks the same wherever it is shown: what was set in the editor must not change with the theme of the app. */
import type {Theme} from '@mui/material/styles';
import {getContrastRatio, ThemeProvider} from '@mui/material/styles';
import {render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import type {DecorElement, FloorMap, StructureElement, Table, TableStatus} from '@/types/firestore';
import FloorDrawing from '@modules/floorEditor/components/FloorDrawing';
import {panelHeaderSx, panelPaperSx, sectionLabelSx} from '@modules/floorEditor/components/PropertiesPanel.styles';
import {lightTheme, theme as darkTheme} from '@utils/mui/theme';

const table = (id: string, rest: Partial<Table> = {}): Table => ({id, venueId: 'v', floorMapId: 'f', label: id.toUpperCase(), shape: 'square', capacity: 4,
    positionX: 100, positionY: 100, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: '', ...rest});
const decor = (type: DecorElement['type'], rest: Partial<DecorElement> = {}): DecorElement =>
    ({id: type, type, x: 500, y: 500, width: 60, height: 60, rotation: 0, locked: false, ...rest});
const wall: StructureElement = {id: 'w', type: 'wall', x: 300, y: 300, width: 200, height: 10, rotation: 0, color: '#AA5500', layer: 1, locked: false};
const floor: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false, canvasWidth: 900, canvasHeight: 900,
    gridStep: 20, backgroundColor: '#123456', createdAt: '', updatedAt: ''};

function draw(theme: Theme, props: Partial<React.ComponentProps<typeof FloorDrawing>> = {}) {
    const view = render(<ThemeProvider theme={theme}><FloorDrawing floorMap={floor} tables={[table('t1')]} scale={0.5} {...props}/></ThemeProvider>);
    const picture = screen.getByRole('img', {name: 'Floor preview: Main'});
    const top = (label: string) => screen.getByText(label).parentElement!.style;

    return {...view, picture, top};
}

describe('the picture of a floor', () => {
    test.each<[string, TableStatus | undefined]>([
        ['free', 'free'], ['reserved', 'reserved'], ['occupied', 'occupied'],
    ])('a %s table has the same colours in the light and the dark theme', (_name, status) => {
        const statusMap = {t1: status!};
        const light = draw(lightTheme, {statusMap});
        const inLight = light.top('T1').cssText;

        light.unmount();
        expect(draw(darkTheme, {statusMap}).top('T1').cssText).toBe(inLight);
    });

    test('the surface of a table, its chairs, the walls and the floor keep their colours without a status too', () => {
        const props = {floorMap: {...floor, structureElements: [wall]}};
        const looks = ({picture, top}: ReturnType<typeof draw>) => [top('T1').backgroundImage, top('T1').backgroundColor, top('T1').color,
            picture.querySelector<HTMLElement>('[data-seats]')!.style.backgroundImage, getComputedStyle(picture).backgroundColor,
            picture.innerHTML.includes('#AA5500') || picture.innerHTML.includes('rgb(170, 85, 0)')];
        const light = draw(lightTheme, props);
        const inLight = looks(light);

        light.unmount();
        expect(looks(draw(darkTheme, props))).toEqual(inLight);
        expect(inLight.at(-1)).toBe(true);
    });

    test('shows a zone around its tables, leaves out a hidden one, and draws the furniture', () => {
        const zone = decor('zone', {id: 'terrace', name: 'Terrace', x: 0, y: 0, zone: {tableIds: ['t1'], visible: true, color: '#6366F1'}});
        const hidden = decor('zone', {id: 'bar', name: 'Bar area', zone: {tableIds: [], visible: false, color: '#6366F1'}});
        const {picture} = draw(darkTheme, {floorMap: {...floor, decorElements: [decor('sofa'), zone, hidden]}});
        const box = screen.getByText('Terrace').closest<HTMLElement>('div[style*="position: absolute"]')!;

        expect(screen.queryByText('Bar area')).not.toBeInTheDocument();
        expect(picture.querySelectorAll('svg').length).toBeGreaterThan(1);
        expect(parseFloat(box.style.width)).toBeGreaterThanOrEqual(40);
    });

    test('says that a floor is empty where there is room for text', () => {
        const {rerender} = draw(lightTheme, {tables: []});

        expect(screen.getByText('No tables on this floor map')).toBeInTheDocument();
        rerender(<ThemeProvider theme={darkTheme}><FloorDrawing floorMap={floor} tables={[]} scale={0.1} showLabels={false}/></ThemeProvider>);
        expect(screen.queryByText('No tables on this floor map')).not.toBeInTheDocument();
    });

    test('marks a table that was searched for, whatever its shape', () => {
        draw(darkTheme, {tables: [table('t1'), table('t2', {shape: 'round', positionX: 300}), table('t3', {positionX: 500})],
            highlightedTableIds: ['t1', 't2'], sx: [{mt: 1}]});
        expect(screen.getByTestId('highlight-t1')).toBeInTheDocument();
        expect(screen.getByTestId('highlight-t2')).toBeInTheDocument();
        expect(screen.queryByTestId('highlight-t3')).not.toBeInTheDocument();
    });
});

describe.each([['light', lightTheme], ['dark', darkTheme]])('the side panel in the %s theme', (_mode, theme) => {
    test('has readable labels, tabs and headings', () => {
        const paper = theme.palette.background.paper;
        const colours = [panelPaperSx['& .MuiInputLabel-root'].color, panelHeaderSx['& .MuiTab-root'].color,
            panelHeaderSx['& .Mui-selected'].color, sectionLabelSx.color].map((colour) => colour(theme).replace(' !important', ''));

        for (const colour of colours) expect(getContrastRatio(colour, paper)).toBeGreaterThanOrEqual(4.5);
    });

    test('has visible lines between its parts', () => {
        const lines = [panelPaperSx.borderLeft(theme), panelHeaderSx.borderBottom(theme)];
        const field = panelPaperSx['& .MuiOutlinedInput-notchedOutline'].borderColor(theme);

        for (const line of lines) expect(line).toMatch(/^1px solid (#|rgb)/);
        expect(field).not.toBe(theme.palette.background.default);
    });
});
