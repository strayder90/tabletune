import {startSession} from '@modules/authorization/services/startSession';
import {store} from '@redux/store';
import {queryClient} from '@utils/react-query/queryClient';

const stop = startSession(store, queryClient);

if (import.meta.hot) import.meta.hot.dispose(stop);
