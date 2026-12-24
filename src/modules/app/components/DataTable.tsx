import type {ReactNode} from 'react';
import {Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow} from '@mui/material';

export const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

/** For the header and cells of a column that a tablet has no room for. */
export const wideOnlySx = {display: {xs: 'none', md: 'table-cell'}};

export function CenteredHeaderCell({children, wideOnly = false}: {children: ReactNode; wideOnly?: boolean}) {
    return <TableCell sx={{...headerCellSx, textAlign: 'center', ...(wideOnly && wideOnlySx)}}>{children}</TableCell>;
}

function DataTable({header, children}: {header: ReactNode; children: ReactNode}) {
    return (
        <TableContainer
            component={Paper}
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'rgba(255, 255, 255, 0.05)',
                overflow: 'hidden',
            }}
        >
            <Table>
                <TableHead sx={{'&& .MuiTableRow-root': {bgcolor: 'rgba(18, 22, 33, 0.85)'}}}>
                    <TableRow sx={{'& .MuiTableCell-root': {px: 1.5, py: 2}}}>{header}</TableRow>
                </TableHead>
                <TableBody>{children}</TableBody>
            </Table>
        </TableContainer>
    );
}

export default DataTable;
