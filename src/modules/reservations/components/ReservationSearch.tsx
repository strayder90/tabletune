import {InputAdornment, TextField} from '@mui/material';
import {SearchOutlined} from '@mui/icons-material';

interface ReservationSearchProps {
    value: string;
    onChange: (value: string) => void;
}

function ReservationSearch({
    value,
    onChange,
}: ReservationSearchProps): React.JSX.Element {
    return (
        <>
            {/* Mobile search — full width */}
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth
                data-testid='search-mobile'
                sx={{display: {xs: 'flex', sm: 'none'}, mb: 2}}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchOutlined
                                    sx={{fontSize: 20, color: 'text.disabled'}}
                                />
                            </InputAdornment>
                        ),
                    },
                }}
            />

            {/* Desktop search — left-aligned */}
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                data-testid='search-desktop'
                sx={{display: {xs: 'none', sm: 'flex'}, mb: 2, width: 300}}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchOutlined
                                    sx={{fontSize: 20, color: 'text.disabled'}}
                                />
                            </InputAdornment>
                        ),
                    },
                }}
            />
        </>
    );
}

export default ReservationSearch;
