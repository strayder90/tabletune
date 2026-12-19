import type {RootState} from '@redux/store';
import type {EventTab} from '@redux/events/EventsSlice';

export const selectEventTab = (state: RootState): EventTab => state.events.activeTab;
