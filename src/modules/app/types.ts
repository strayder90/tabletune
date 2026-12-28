/** Shown by `NoticeSnackbar`. */
export interface Notice {
    severity: 'success' | 'warning';
    text: string;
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
    error: unknown;
    resetKey: string;
}

/** Props for the reusable ErrorState component */
export interface ErrorStateProps {
    /** Human-readable title (default: "Something Went Wrong") */
    title?: string;
    /** Friendly description of what happened */
    description?: string;
    /** Raw error object — logged to console, optionally shown in technical details */
    error?: unknown;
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
    open: boolean;
    title?: string;
    message: string;
    /** Label for the primary action button (default: "Back to page"). */
    actionLabel?: string;
    /**
     * Optional dismiss action. When omitted, no Cancel button or close icon
     * is rendered and the dialog can only be exited via `onBackToPage`.
     */
    onCancel?: () => void;
    onBackToPage: () => void;
}
