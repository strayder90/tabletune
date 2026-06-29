/** Build metadata from /build-info.json */
export interface BuildInfo {
    version: string;
    buildDate: string;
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

export interface ErrorDialogProps {
    open: boolean;
    title?: string;
    message: string;
    onCancel: () => void;
    onBackToPage: () => void;
}
