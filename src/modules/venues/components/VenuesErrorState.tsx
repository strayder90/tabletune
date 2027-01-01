import ErrorState from '@modules/app/components/ErrorState';
import type {VenuesErrorStateProps} from '@modules/venues/types';
import {toLoadError} from '@utils/errors/appError';

function VenuesErrorState({error, onRetry, onBack}: VenuesErrorStateProps) {
    return (
        <ErrorState
            error={toLoadError(error, 'load-venues')}
            onRetry={onRetry}
            secondaryAction={onBack && {label: 'Go Back', onClick: onBack}}
        />
    );
}

export default VenuesErrorState;
