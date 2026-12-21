import {useId} from 'react';

import type {TableShape} from '@/types/firestore';

export function TableThumbnail({shape, size = 72}: {shape: TableShape; size?: number}) {
    const id = useId();
    const wide = shape === 'rectangle';
    const booth = shape === 'vip_booth';

    return <svg width={size} height={size * 0.78} viewBox='-50 -39 100 78' aria-hidden='true'>
        <defs>
            <linearGradient id={id} x2='0' y2='1'>
                <stop stopColor='#566278'/><stop offset='1' stopColor='#303849'/>
            </linearGradient>
        </defs>
        {booth ? <path d='M-36 22 V-8 Q-36 -27 -16 -27 H16 Q36 -27 36 -8 V22' fill='none' stroke='#9699B1' strokeWidth='15' strokeLinecap='round'/> :
            [0, 90, 180, 270].map((angle) => <g key={angle} transform={`rotate(${angle})`}>
                {(wide && angle % 180 === 0 ? [-13, 13] : [0]).map((x) =>
                    <rect key={x} x={x - 10} y={wide ? angle % 180 ? -45 : -31 : -36} width='20' height='16' rx='4' fill='#9CA9BB' stroke='#D3DAE6' />)}
            </g>)}
        <rect x={wide ? -33 : -24} y={booth ? -8 : wide ? -19 : -24} width={wide ? 66 : 48}
            height={booth ? 34 : wide ? 38 : 48} rx={shape === 'round' ? 24 : 6} fill={`url(#${id})`} stroke='#AAB5C6' strokeWidth='1.5' />
    </svg>;
}
