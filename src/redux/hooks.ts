import {useDispatch, useSelector} from 'react-redux';

import type {AppDispatch, RootState} from '@redux/store';

export function useAppDispatch(): AppDispatch {
    return useDispatch<AppDispatch>();
}

// eslint-disable-next-line no-unused-vars
export function useAppSelector<TSelected>(selector: (state: RootState) => TSelected): TSelected {
    return useSelector(selector);
}
