import type {Root} from 'react-dom/client';

declare global {
    interface Window {
        __tabletuneRoot__?: Root;
    }
}

export {};
