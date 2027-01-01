import {useId, useState} from 'react';
import {Box, Button, Collapse, Typography} from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';

import CopyTextButton from '@modules/app/components/CopyTextButton';
import {describeError, printError} from '@utils/errors/describeError';
import type {AppError} from '@utils/errors/types';

/** What support needs to know about an error, closed until somebody asks for it. Give it the reference as `key`. */
function ErrorDetails({error}: {error: AppError}) {
    const [isOpen, setIsOpen] = useState(false);
    const id = useId();

    return (
        <Box sx={{width: '100%', textAlign: 'left'}}>
            <Button
                type='button'
                variant='text'
                size='small'
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => setIsOpen(!isOpen)}
                startIcon={<ExpandMoreRounded sx={{transform: isOpen ? 'rotate(180deg)' : 'none'}} />}
                sx={{minHeight: 44, px: 1, ml: -1, color: 'text.secondary', textTransform: 'none', fontWeight: 600}}
            >
                {isOpen ? 'Hide details' : 'Show details'}
            </Button>
            <Collapse id={id} in={isOpen} unmountOnExit>
                <Box sx={{p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'backgroundInput'}}>
                    <Box component='dl' sx={{
                        display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 2, rowGap: 0.5, m: 0, mb: 1.5,
                        fontSize: '0.8125rem', lineHeight: 1.5, userSelect: 'text', overflowWrap: 'anywhere',
                        '& dt': {color: 'text.secondary'}, '& dd': {m: 0, color: 'text.primary'},
                    }}>
                        {describeError(error).map(([label, value]) => [<dt key={label}>{label}</dt>, <dd key={`${label} value`}>{value}</dd>])}
                    </Box>
                    <CopyTextButton value={printError(error)} label='Copy details' />
                    <Typography variant='body2' sx={{mt: 1, color: 'text.secondary'}}>Share these details with support if the problem continues.</Typography>
                </Box>
            </Collapse>
        </Box>
    );
}

export default ErrorDetails;
