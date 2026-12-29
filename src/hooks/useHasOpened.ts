import {useEffect, useState} from 'react';

/** Skip loading a closed overlay, then keep it mounted for its exit transition. */
export function useHasOpened(open: boolean) {
    const [opened, setOpened] = useState(open);

    useEffect(() => {
        if (open) setOpened(true);
    }, [open]);

    return open || opened;
}
