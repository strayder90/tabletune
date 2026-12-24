import StatusPill from '@modules/app/components/StatusPill';
import {activeStatusColor} from '@utils/mui/colorTokens';

/** Active or Inactive, for venues and floor maps. */
function ActiveStatusPill({active}: {active: boolean}) {
    return <StatusPill label={active ? 'Active' : 'Inactive'} color={activeStatusColor(active)} />;
}

export default ActiveStatusPill;
