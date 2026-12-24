import type {ReactNode} from 'react';
import {Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import CardMeta from '@modules/app/components/CardMeta';

const EMPTY_VALUE = '—';

interface DataColumnSort {
    active: boolean;
    direction: 'asc' | 'desc';
    onSort: () => void;
}

export interface DataColumn<Row> {
    /** Heading; also identifies the column, so it must be unique in its table. */
    label: string;
    /** Nothing, an empty text or a dash shows as a muted dash. */
    render: (row: Row) => ReactNode;
    /** Shown before the value. */
    Icon?: SvgIconComponent;
    /** Smallest screen with room for the column; every size when left out. */
    from?: 'md' | 'lg';
    sort?: DataColumnSort;
    /** For a value people copy: text cursor, and a click on it does not open the row. */
    copyable?: boolean;
}

interface DataTableProps<Row> {
    columns: DataColumn<Row>[];
    rows: readonly Row[];
    getRowKey: (row: Row) => string;
    onRowClick?: (row: Row) => void;
    /** Colour of a row's left edge, usually its status. */
    getRowColor?: (row: Row) => string;
    isRowSelected?: (row: Row) => boolean;
    testId?: string;
}

function visibilitySx(from?: 'md' | 'lg') {
    return from && {display: {xs: 'none', [from]: 'table-cell'}};
}

/** The edge and a faint glow, drawn on the first cell because a table row cannot hold them. */
function rowEdgeSx(color: string) {
    return {
        position: 'relative',
        background: `linear-gradient(90deg, ${alpha(color, 0.03)}, transparent 50%)`,
        '&::before': {
            content: '""', position: 'absolute', left: 0, top: 3, bottom: 3, width: 4, borderRadius: '0 4px 4px 0', bgcolor: color,
        },
    };
}

/** A drag that starts in one cell and ends in another still clicks the row, but selected text means it was no click. */
function isSelectingText() {
    return window.getSelection()?.isCollapsed === false;
}

function CellValue<Row>({column: {Icon, render}, row}: {column: DataColumn<Row>; row: Row}) {
    const value = render(row);

    if (value === null || value === undefined || value === false || value === '' || value === EMPTY_VALUE) return EMPTY_VALUE;

    return Icon ? <CardMeta wrap Icon={Icon}>{value}</CardMeta> : value;
}

/** The table of every list on tablet and desktop. A page describes its columns; the look lives here. */
function DataTable<Row>({columns, rows, getRowKey, onRowClick, getRowColor, isRowSelected, testId}: DataTableProps<Row>) {
    return (
        <TableContainer sx={{bgcolor: 'backgroundSurface', borderRadius: '16px', border: 1, borderColor: 'glassBorder'}}>
            <Table
                data-testid={testId}
                sx={{
                    '& .MuiTableCell-root': {px: {xs: 0.75, md: 1.5}, borderColor: 'glassBorder', color: 'text.secondary'},
                    '& .MuiTableCell-root:first-of-type': {pl: {xs: 2, md: 3}},
                    // Names line up on the left; every other title and its values share one centre line.
                    '& .MuiTableCell-root:not(:first-of-type)': {textAlign: 'center'},
                    // Out of the flow, so the arrow does not push a sortable title off that line.
                    '& .MuiTableSortLabel-icon': {position: 'absolute', left: '100%'},
                    '& .MuiTableCell-body': {py: 1, height: 60},
                    '& .MuiTableCell-body > *': {verticalAlign: 'middle'},
                    '& .MuiTableCell-body:first-of-type': {fontWeight: 600, color: 'text.primary'},
                    '& tbody tr:last-of-type > td': {borderBottom: 0},
                }}
            >
                <TableHead>
                    <TableRow sx={{bgcolor: 'glassBackground'}}>
                        {columns.map(({label, sort, from}) => (
                            <TableCell
                                key={label}
                                aria-sort={sort && (sort.active ? `${sort.direction}ending` : 'none')}
                                sx={{
                                    py: 2, fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase',
                                    whiteSpace: 'nowrap', ...visibilitySx(from),
                                }}
                            >
                                {sort
                                    ? <TableSortLabel active={sort.active} direction={sort.direction} onClick={sort.onSort}>{label}</TableSortLabel>
                                    : label}
                            </TableCell>
                        ))}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((row) => (
                        <TableRow
                            key={getRowKey(row)}
                            hover
                            selected={isRowSelected?.(row)}
                            onClick={onRowClick && (() => { if (!isSelectingText()) onRowClick(row); })}
                            sx={{cursor: onRowClick ? 'pointer' : 'default'}}
                        >
                            {columns.map((column, index) => (
                                <TableCell
                                    key={column.label}
                                    onClick={column.copyable ? (event) => event.stopPropagation() : undefined}
                                    sx={{
                                        ...visibilitySx(column.from), ...(column.copyable && {cursor: 'text'}),
                                        ...(index === 0 && getRowColor && rowEdgeSx(getRowColor(row))),
                                    }}
                                >
                                    <CellValue column={column} row={row} />
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}

export default DataTable;
