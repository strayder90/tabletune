import type {ReactNode} from 'react';
import {Box} from '@mui/material';

import type {LanguagePreference} from '@modules/dashboard/utils/languagePreference';

// Drawn here because Windows shows emoji flags as plain letters.
const FLAGS: Record<LanguagePreference, ReactNode> = {
    en: (
        <>
            <path fill='#B22234' d='M0 0h30v20H0z' />
            <path stroke='#FFF' strokeWidth='1.54' d='M0 2.31h30M0 5.38h30M0 8.46h30M0 11.54h30M0 14.62h30M0 17.69h30' />
            <path fill='#3C3B6E' d='M0 0h12v10.77H0z' />
            <path stroke='#FFF' strokeWidth='1' strokeLinecap='round' strokeDasharray='0 2.1' d='M1.8 2.05h8.5M1.8 4.27h8.5M1.8 6.49h8.5M1.8 8.71h8.5' />
        </>
    ),
    de: (
        <>
            <path fill='#000' d='M0 0h30v20H0z' />
            <path fill='#D00' d='M0 6.67h30V20H0z' />
            <path fill='#FFCE00' d='M0 13.33h30V20H0z' />
        </>
    ),
    sr: (
        <>
            <path fill='#C6363C' d='M0 0h30v20H0z' />
            <path fill='#0C4076' d='M0 6.67h30V20H0z' />
            <path fill='#FFF' d='M0 13.33h30V20H0z' />
        </>
    ),
    tr: (
        <>
            <path fill='#E30A17' d='M0 0h30v20H0z' />
            <circle fill='#FFF' cx='10' cy='10' r='5' />
            <circle fill='#E30A17' cx='11.25' cy='10' r='4' />
            <path fill='#FFF' d='m12.9 10 4.52-1.47-2.79 3.85V7.62l2.79 3.85z' />
        </>
    ),
};

/** Decorative: always shown beside the name or code of the language. */
function LanguageFlag({language}: {language: LanguagePreference}) {
    return (
        <Box component='svg' viewBox='0 0 30 20' aria-hidden sx={{width: 21, height: 14, flexShrink: 0, borderRadius: '2px'}}>
            {FLAGS[language]}
        </Box>
    );
}

export default LanguageFlag;
