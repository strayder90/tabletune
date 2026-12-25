import {IconButton} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import {useInRouterContext, useLocation, useNavigate} from 'react-router-dom';

import {useRouteHistory} from './RouteHistoryProvider';

interface HeaderBackButtonProps {
    onFallback: () => void;
    ariaLabel: string;
}

function RouterHeaderBackButton({onFallback, ariaLabel}: HeaderBackButtonProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const history = useRouteHistory();

    function goBack() {
        // BrowserRouter records its in-app history index in history.state.
        // A direct entry starts at zero, even when the browser has external history.
        const index = window.history.state?.idx;

        const previous = typeof index === 'number' ? history?.previousPage(index, location.pathname) : undefined;

        // A replace followed by a push can be batched by React Router before
        // the observer renders the replacement. These flows know the actual
        // preceding entry is the intended parent page.
        if (typeof index === 'number' && index > 0 && location.state?.replacedPreviousPage) {
            navigate(-1);

            return;
        }

        if (previous !== undefined) navigate(previous - index);
        else if (!history && typeof index === 'number' && index > 0) navigate(-1);
        else onFallback();
    }

    return <IconButton onClick={goBack} aria-label={ariaLabel} sx={{color: 'text.secondary'}}><ArrowBackRounded /></IconButton>;
}

function HeaderBackButton({onFallback, ariaLabel}: HeaderBackButtonProps) {
    const inRouter = useInRouterContext();

    if (inRouter) return <RouterHeaderBackButton onFallback={onFallback} ariaLabel={ariaLabel} />;

    return <IconButton onClick={onFallback} aria-label={ariaLabel} sx={{color: 'text.secondary'}}><ArrowBackRounded /></IconButton>;
}

export default HeaderBackButton;
