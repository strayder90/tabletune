import {Pagination, Stack, Typography} from '@mui/material';

interface ListPaginationProps {
    total: number;
    /** One entry of the list, such as `event`. */
    noun: string;
    /** Leave out for a list that is shown whole. */
    paging?: {
        page: number;
        pageSize: number;
        label: string;
        onChange: (page: number) => void;
    };
}

/** Line under a list: how much of it is shown, and the pages when there is more than one. */
function ListPagination({total, noun, paging}: ListPaginationProps) {
    const {page, pageSize} = paging ?? {page: 1, pageSize: total};
    const pageCount = Math.ceil(total / pageSize);
    const first = (page - 1) * pageSize + 1;
    const last = Math.min(page * pageSize, total);

    if (total === 0) return null;

    return (
        <Stack direction='row' sx={{alignItems: 'center', justifyContent: {xs: 'center', sm: 'space-between'}, gap: 2, mt: 2}}>
            {/* Phones have room for the page buttons only. */}
            <Typography variant='body2' sx={{display: {xs: 'none', sm: 'block'}, color: 'textMuted'}}>
                {`Showing ${first === last ? first : `${first}–${last}`} of ${total} ${noun}${total === 1 ? '' : 's'}`}
            </Typography>
            {paging && pageCount > 1 && (
                <Pagination
                    size='small'
                    shape='rounded'
                    color='primary'
                    count={pageCount}
                    page={page}
                    onChange={(_event, newPage) => paging.onChange(newPage)}
                    aria-label={paging.label}
                    sx={{
                        '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
                            minWidth: {xs: 44, sm: 36},
                            minHeight: {xs: 44, sm: 36},
                            borderRadius: '10px',
                            border: 1,
                            borderColor: 'glassBorder',
                            '&:not(.Mui-selected)': {bgcolor: 'glassBackground'},
                        },
                    }}
                />
            )}
        </Stack>
    );
}

export default ListPagination;
