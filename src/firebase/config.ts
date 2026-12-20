import type {FirebaseOptions} from 'firebase/app';

import {useFirebaseEmulators} from './emulator-config';

function getRequiredEnvVar(name: keyof ImportMetaEnv): string {
    const value = import.meta.env[name];
    const normalized = typeof value === 'string' ? value.trim() : '';

    if (!normalized) {
        throw new Error(
            `Missing required Firebase environment variable: ${name}. ` +
            'Set it in your deployment environment (for example Netlify environment variables or GitHub Actions secrets).'
        );
    }

    return normalized;
}

export const firebaseConfig: FirebaseOptions = useFirebaseEmulators ? {
    apiKey: 'demo-tabletune-api-key',
    authDomain: 'demo-tabletune.firebaseapp.com',
    projectId: 'demo-tabletune',
    storageBucket: 'demo-tabletune.appspot.com',
    messagingSenderId: '123456789',
    appId: '1:123456789:web:demo',
} : {
    apiKey: getRequiredEnvVar('VITE_FIREBASE_API_KEY'),
    authDomain: getRequiredEnvVar('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: getRequiredEnvVar('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: getRequiredEnvVar('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: getRequiredEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: getRequiredEnvVar('VITE_FIREBASE_APP_ID'),
    measurementId: getRequiredEnvVar('VITE_FIREBASE_MEASUREMENT_ID'),
};
