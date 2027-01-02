import type {AppError} from '@utils/errors/types';

/** Shown by `NoticeSnackbar`. */
export interface Notice {
    severity: 'success' | 'warning';
    text: string;
    /** What to do about it. */
    action?: {label: string; onClick: () => void};
}

/** Result of the useAppUpdate hook */
export interface UseAppUpdateResult {
    /** Whether a new version is available and waiting */
    needRefresh: boolean;
    /** Activate the new service worker and reload the page */
    updateServiceWorker: () => Promise<void>;
    /** Dismiss the update notification */
    closePrompt: () => void;
}

export interface AppErrorBoundaryProps {
    /** A new value clears the error: the address of the page. */
    resetKey: string;
    children: React.ReactNode;
}

export interface AppErrorBoundaryState {
    error: AppError | null;
    resetKey: string;
}

/** Props for the reusable ErrorState component */
export interface ErrorStateProps {
    /** What failed. It brings its own words, and the details for support. */
    error?: AppError | null;
    /** Instead of the title and the words of the error. */
    title?: string;
    description?: string;
    /** Retry callback — renders Retry button when provided */
    onRetry?: () => void;
    /** Primary action button config */
    primaryAction?: {
        label: string;
        onClick: () => void;
    };
    /** Secondary action button config */
    secondaryAction?: {
        label: string;
        onClick: () => void;
    };
    /** Custom icon component override */
    icon?: React.ReactNode;
}

export interface ErrorDialogProps {
    /** The window is open while there is one. */
    error: AppError | null;
    /** The way on. */
    action?: {
        label: string;
        onClick: () => void;
    };
    /** Left out when nothing behind the window can be used. */
    onClose?: () => void;
}
