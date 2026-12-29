import {initializeApp} from 'firebase/app';
import {browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth} from 'firebase/auth';

import {firebaseConfig} from './config';
import {assertLocalEmulatorBrowser, useFirebaseEmulators} from './emulator-config';

// Both entry points share this instance. Auth can restore the session before Firestore and React arrive.
if (useFirebaseEmulators) assertLocalEmulatorBrowser();

export const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});

if (useFirebaseEmulators) connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
