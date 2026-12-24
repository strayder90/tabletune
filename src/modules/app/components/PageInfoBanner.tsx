import type {ReactNode} from 'react';

import AppBanner from '@modules/app/components/AppBanner';

export default function PageInfoBanner({children, spaced = false, onClose}: {children: ReactNode; spaced?: boolean; onClose?: () => void}) {
    return <AppBanner severity='info' onClose={onClose} sx={spaced ? {mt: 2} : {}}>{children}</AppBanner>;
}
