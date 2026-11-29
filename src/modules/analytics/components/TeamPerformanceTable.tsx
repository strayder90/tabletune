import React, {useMemo, useState} from 'react';
import {
    Box,
    InputAdornment,
    Pagination,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TableSortLabel,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import type {AnalyticsTeamRow} from '@modules/analytics/types';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';

interface TeamPerformanceTableProps {
    rows: AnalyticsTeamRow[];
}

type SortKey = 'name' | 'count' | 'share';
type SortDirection = 'asc' | 'desc';
type MobileSortValue = `${SortKey}-${SortDirection}`;

function sortRows(rows: AnalyticsTeamRow[], key: SortKey, direction: SortDirection): AnalyticsTeamRow[] {
    const factor = direction === 'asc' ? 1 : -1;

    return [...rows].sort((a, b) => {
        let primary = 0;

        if (key === 'name') {
            primary = a.label.localeCompare(b.label);
        } else if (key === 'count') {
            primary = a.count - b.count;
        } else {
            primary = a.share - b.share;
        }

        if (primary !== 0) {
            return factor * primary;
        }

        // Tie-breakers always stay ascending, even when the primary sort is descending.
        return a.label.localeCompare(b.label) || a.uid.localeCompare(b.uid);
    });
}

function TeamPerformanceTable({rows}: TeamPerformanceTableProps): React.JSX.Element {
    const theme = useTheme();
    const isDesktop = useMediaQuery(theme.breakpoints.up('sm'));
    const [search, setSearch] = useState('');
    const [sortKey, setSortKey] = useState<SortKey>('count');
    const [direction, setDirection] = useState<SortDirection>('desc');
    const [page, setPage] = useState(0);
    const MOBILE_PAGE_SIZE = 5;
    const DESKTOP_PAGE_SIZE = 10;
    const searchIconSx = {fontSize: '18px', color: theme.palette.textMuted, mr: 1.5};

    const visibleRows = useMemo(() => {
        const needle = search.trim().toLowerCase();
        const filtered = needle
            ? rows.filter((row) => row.label.toLowerCase().includes(needle) || row.email.toLowerCase().includes(needle))
            : rows;

        return sortRows(filtered, sortKey, direction);
    }, [rows, search, sortKey, direction]);

    React.useEffect(() => {
        setPage(0);
    }, [search, sortKey, direction, isDesktop]);

    const pagedVisibleRows = useMemo(() => {
        const pageSize = isDesktop ? DESKTOP_PAGE_SIZE : MOBILE_PAGE_SIZE;
        const start = page * pageSize;

        return visibleRows.slice(start, start + pageSize);
    }, [isDesktop, page, visibleRows]);

    const pageCount = Math.ceil(visibleRows.length / (isDesktop ? DESKTOP_PAGE_SIZE : MOBILE_PAGE_SIZE));

    function handleSort(nextKey: SortKey): void {
        if (nextKey === sortKey) {
            setDirection((current) => current === 'asc' ? 'desc' : 'asc');
        } else {
            setSortKey(nextKey);
            setDirection(nextKey === 'name' ? 'asc' : 'desc');
        }
    }

    function sortAria(key: SortKey): 'ascending' | 'descending' | 'none' {
        if (sortKey !== key) {
            return 'none';
        }

        return direction === 'asc' ? 'ascending' : 'descending';
    }

    const mobileSort = `${sortKey}-${direction}` as MobileSortValue;

    function handleMobileSort(value: MobileSortValue): void {
        const [nextKey, nextDirection] = value.split('-') as [SortKey, SortDirection];

        setSortKey(nextKey);
        setDirection(nextDirection);
    }

    return (
        <Paper
            elevation={0}
            sx={{p: 2, minWidth: 0, borderRadius: 2.5, border: '1px solid', borderColor: 'borderPrimary', backgroundColor: 'backgroundSurface'}}
        >
            <Stack
                direction={{xs: 'column', sm: 'row'}}
                spacing={1.5}
                sx={{alignItems: {xs: 'stretch', sm: 'center'}, justifyContent: 'space-between', mb: 2}}
            >
                <Box>
                    <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 700}}>
                        Team Performance
                    </Typography>
                    <Typography variant='caption' sx={{color: 'text.secondary'}}>
                        Reservation activity by team member
                    </Typography>
                </Box>
                <Stack
                    direction={{xs: 'column', sm: 'row'}}
                    spacing={1.5}
                    sx={{alignItems: {xs: 'stretch', sm: 'center'}, width: {xs: '100%', sm: 'auto'}}}
                >
                    {!isDesktop && (
                        <TextField
                            select
                            size='small'
                            label='Sort by'
                            value={mobileSort}
                            onChange={(event) => handleMobileSort(event.target.value as MobileSortValue)}
                            slotProps={{select: {native: true}}}
                            sx={{
                                minWidth: 0,
                                width: {xs: '100%', sm: 150},
                                '& .MuiOutlinedInput-root': {
                                    height: {xs: '44px', md: '42px'},
                                    borderRadius: '14px',
                                    backgroundColor: theme.palette.backgroundInput,
                                    '& fieldset': {borderColor: theme.palette.borderPrimary},
                                    '&:hover fieldset': {borderColor: theme.palette.borderLight},
                                    '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                                },
                                '& .MuiSelect-select': {
                                    color: theme.palette.text.primary,
                                    fontSize: '14px',
                                },
                            }}
                        >
                            <option value='count-desc'>Reservations (high to low)</option>
                            <option value='count-asc'>Reservations (low to high)</option>
                            <option value='name-asc'>Name (A to Z)</option>
                            <option value='name-desc'>Name (Z to A)</option>
                            <option value='share-desc'>Share (high to low)</option>
                            <option value='share-asc'>Share (low to high)</option>
                        </TextField>
                    )}
                    <TextField
                        label='Search team members'
                        placeholder='Search team members'
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        size='small'
                        fullWidth
                        sx={{
                            width: {xs: '100%', sm: 240},
                            '& .MuiOutlinedInput-root': {
                                height: {xs: '44px', md: '42px'},
                                borderRadius: '14px',
                                backgroundColor: theme.palette.backgroundInput,
                                '& fieldset': {borderColor: theme.palette.borderPrimary},
                                '&:hover fieldset': {borderColor: theme.palette.borderLight},
                                '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                            },
                            '& .MuiInputBase-input': {
                                color: theme.palette.text.primary,
                                fontSize: '14px',
                                '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                            },
                            '& input:-webkit-autofill': {
                                WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                                WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                            },
                        }}
                        slotProps={{
                            htmlInput: {'data-testid': 'analytics-team-search'},
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRoundedIcon sx={searchIconSx} />
                                    </InputAdornment>
                                ),
                                endAdornment: renderClearSearchAdornment(search, setSearch, theme),
                            },
                        }}
                    />
                </Stack>
            </Stack>

            {visibleRows.length === 0 ? (
                <Box data-testid='analytics-team-empty' sx={{py: 4, textAlign: 'center'}}>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        No team members match your search.
                    </Typography>
                </Box>
            ) : isDesktop ? (
                <>
                    <TableContainer>
                        <Table data-testid='analytics-team-table' size='small'
                            sx={{'& .MuiTableCell-root': {borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}}
                        >
                            <TableHead>
                                <TableRow
                                    sx={{'& .MuiTableCell-root': {borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}}
                                >
                                    <TableCell aria-sort={sortAria('name')} sx={{borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}>
                                        <TableSortLabel
                                            active={sortKey === 'name'}
                                            direction={sortKey === 'name' ? direction : 'asc'}
                                            onClick={() => handleSort('name')}
                                        >
                                            Staff Member
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell align='right' aria-sort={sortAria('count')} sx={{borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}>
                                        <TableSortLabel
                                            active={sortKey === 'count'}
                                            direction={sortKey === 'count' ? direction : 'desc'}
                                            onClick={() => handleSort('count')}
                                        >
                                            Reservations
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell align='right' aria-sort={sortAria('share')} sx={{borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}>
                                        <TableSortLabel
                                            active={sortKey === 'share'}
                                            direction={sortKey === 'share' ? direction : 'desc'}
                                            onClick={() => handleSort('share')}
                                        >
                                            Share
                                        </TableSortLabel>
                                    </TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {pagedVisibleRows.map((row) => (
                                    <TableRow key={row.uid} hover
                                        sx={{'&:last-child .MuiTableCell-root': {borderBottom: 'none'}}}
                                    >
                                        <TableCell sx={{color: 'text.primary', borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}>{row.label}</TableCell>
                                        <TableCell align='right' sx={{color: 'text.primary', borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}>{row.count}</TableCell>
                                        <TableCell align='right' sx={{color: 'text.secondary', borderBottomColor: 'rgba(255, 255, 255, 0.08)'}}>{row.share.toFixed(1)}%</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                    {pageCount > 1 && (
                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                            <Pagination
                                count={pageCount}
                                page={page + 1}
                                onChange={(_, v) => setPage(v - 1)}
                                size='small'
                                color='primary'
                            />
                        </Box>
                    )}
                </>
            ) : (
                <>
                    <Stack data-testid='analytics-team-cards' spacing={1}>
                        {pagedVisibleRows.map((row) => (
                            <Paper
                                key={row.uid}
                                data-testid='analytics-team-card'
                                elevation={0}
                                sx={{p: 1.5, border: '1px solid', borderColor: 'borderPrimary', backgroundColor: 'backgroundSurfaceLight'}}
                            >
                                <Stack direction='row' spacing={1} sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                                    <Box sx={{minWidth: 0, overflow: 'hidden'}}>
                                        <Typography
                                            variant='body1'
                                            title={row.label}
                                            sx={{color: 'text.primary', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}
                                        >
                                            {row.label}
                                        </Typography>
                                        <Typography
                                            variant='caption'
                                            title={row.email}
                                            sx={{color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}
                                        >
                                            {row.email}
                                        </Typography>
                                    </Box>
                                    <Box sx={{textAlign: 'right', flexShrink: 0}}>
                                        <Typography variant='body2' sx={{color: 'text.primary', fontWeight: 700}}>
                                            {row.count} reservations
                                        </Typography>
                                        <Typography variant='caption' sx={{color: 'text.secondary'}}>
                                            {row.share.toFixed(1)}%
                                        </Typography>
                                    </Box>
                                </Stack>
                            </Paper>
                        ))}
                    </Stack>
                    {pageCount > 1 && (
                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                            <Pagination
                                count={pageCount}
                                page={page + 1}
                                onChange={(_, v) => setPage(v - 1)}
                                size='small'
                                color='primary'
                            />
                        </Box>
                    )}
                </>
            )}
        </Paper>
    );
}

export default TeamPerformanceTable;
