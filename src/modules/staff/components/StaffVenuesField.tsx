import {Box, Checkbox, Typography} from '@mui/material';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import FormSection from '@modules/app/components/FormSection';
import type {CreateStaffDialogProps} from '@modules/staff/types';

interface StaffVenuesFieldProps extends Pick<CreateStaffDialogProps, 'venues' | 'venuesError'> {
    selectedIds: string[];
    error?: string;
    disabled: boolean;
    onToggle: (_venueId: string) => void;
}

/** Accordion with one checkbox row per venue. */
function StaffVenuesField({venues = [], venuesError, selectedIds, error, disabled, onToggle}: StaffVenuesFieldProps) {
    const selectedNames = venues.filter(({id}) => selectedIds.includes(id)).map(({name}) => name).join(', ');

    return (
        <>
            <FormSection
                title='Venues *'
                description={selectedNames || 'Select which venues this user can access.'}
                Icon={StorefrontOutlined}
                // Loading problems and the empty hint must stay visible, so only a real list folds away.
                collapsible={venues.length > 0}
            >
                {venues.length > 0 ? (
                    <Box sx={{display: 'grid', gridTemplateColumns: 'max-content minmax(0, max-content) 1fr', columnGap: 1.5, rowGap: 0.5}}>
                        {venues.map((venue) => {
                            const isSelected = selectedIds.includes(venue.id);

                            return (
                                <Box
                                    key={venue.id}
                                    role='checkbox'
                                    aria-checked={isSelected}
                                    aria-label={venue.name}
                                    tabIndex={disabled ? -1 : 0}
                                    onClick={() => !disabled && onToggle(venue.id)}
                                    onKeyDown={(e: React.KeyboardEvent) => {
                                        if (disabled) return;

                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            onToggle(venue.id);
                                        }
                                    }}
                                    sx={{
                                        display: 'grid',
                                        gridColumn: '1 / -1',
                                        gridTemplateColumns: 'subgrid',
                                        alignItems: 'center',
                                        minHeight: 44,
                                        px: 1.5,
                                        borderRadius: '10px',
                                        bgcolor: 'background.default',
                                        cursor: disabled ? 'default' : 'pointer',
                                        '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2},
                                    }}
                                >
                                    <StorefrontOutlined sx={{fontSize: 20, color: 'text.primary'}} />
                                    <Typography variant='body2' sx={{minWidth: 0, overflowWrap: 'anywhere'}}>{venue.name}</Typography>
                                    <Checkbox
                                        checked={isSelected}
                                        size='small'
                                        disabled={disabled}
                                        tabIndex={-1}
                                        sx={{p: 0, justifySelf: 'start', pointerEvents: 'none', '&.Mui-checked': {color: 'primary.main'}}}
                                    />
                                </Box>
                            );
                        })}
                    </Box>
                ) : (
                    <Typography variant='body2' color={venuesError ? 'error' : 'text.disabled'}>
                        {venuesError ? 'Couldn\'t load venues — try again.' : 'No venues yet — create a venue first.'}
                    </Typography>
                )}
            </FormSection>
            {error && <Typography variant='caption' color='error'>{error}</Typography>}
        </>
    );
}

export default StaffVenuesField;
