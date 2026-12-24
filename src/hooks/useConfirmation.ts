import {useEffect, useState} from 'react';

/** Open state of a confirmation that belongs to a dialog. Closing the dialog drops it, so it is not there on the next open. */
export function useConfirmation(dialogOpen: boolean) {
    const [requested, setRequested] = useState(false);

    useEffect(() => {
        if (!dialogOpen) setRequested(false);
    }, [dialogOpen]);

    return {
        isOpen: dialogOpen && requested,
        ask: () => setRequested(true),
        close: () => setRequested(false),
    };
}
