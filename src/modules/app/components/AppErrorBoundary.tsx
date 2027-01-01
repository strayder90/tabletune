import {Component} from 'react';

import ErrorState from '@modules/app/components/ErrorState';
import {toAppError} from '@utils/errors/appError';
import type {AppErrorBoundaryProps, AppErrorBoundaryState} from '@modules/app/types';

/**
 * Shows a way out when a page crashes or its code can't be loaded; without it React leaves a blank screen.
 * Going to another page clears it. React offers this to class components only.
 */
class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
    state: AppErrorBoundaryState = {error: null, resetKey: this.props.resetKey};

    static getDerivedStateFromError(error: unknown): Partial<AppErrorBoundaryState> {
        return {error: toAppError(error, 'open-page')};
    }

    static getDerivedStateFromProps({resetKey}: AppErrorBoundaryProps, state: AppErrorBoundaryState): AppErrorBoundaryState | null {
        return resetKey === state.resetKey ? null : {error: null, resetKey};
    }

    render(): React.ReactNode {
        if (this.state.error === null) return this.props.children;

        return (
            <ErrorState
                error={this.state.error}
                primaryAction={{label: 'Reload', onClick: () => window.location.reload()}}
            />
        );
    }
}

export default AppErrorBoundary;
