import {IconButton} from '@mui/material';
import {ArrowBackRounded} from '@mui/icons-material';
import {useInRouterContext, useNavigate} from 'react-router-dom';

interface HeaderBackButtonProps {
    onFallback: () => void;
    ariaLabel: string;
}

function RouterHeaderBackButton({onFallback, ariaLabel}: HeaderBackButtonProps) {
    const navigate = useNavigate();

    function goBack() {
        // BrowserRouter records its in-app history index in history.state.
        // A direct entry starts at zero, even when the browser has external history.
        const index = window.history.state?.idx;

        if (typeof index === 'number' && index > 0) navigate(-1);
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
