import {Box, InputAdornment, TextField} from '@mui/material';
import SearchOutlined from '@mui/icons-material/SearchOutlined';

import type {StaffSearchProps} from '@modules/staff/types';

function StaffSearch({value, onChange}: StaffSearchProps): React.JSX.Element {
    return (
        <Box sx={{mb: 3}}>
            <TextField
                placeholder='Search users...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchOutlined sx={{color: 'text.disabled'}} />
                            </InputAdornment>
                        ),
                    },
                }}
                sx={{
                    maxWidth: 380,
                    '& .MuiOutlinedInput-root': {
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                    },
                }}
            />
        </Box>
    );
}


export default StaffSearch;
