import {initializeApp} from 'firebase/app';
import {browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth} from 'firebase/auth';
import {connectFirestoreEmulator, getFirestore} from 'firebase/firestore';
import type {FirebaseApp} from 'firebase/app';
import type {Auth} from 'firebase/auth';
import type {Firestore} from 'firebase/firestore';

import {firebaseConfig} from './config';
import {assertLocalEmulatorBrowser, createFirestoreEmulatorHost, useFirebaseEmulators} from './emulator-config';

if (useFirebaseEmulators) assertLocalEmulatorBrowser();

const app: FirebaseApp = initializeApp(firebaseConfig);
// `getAuth` stores the session in the same places, but also brings the code for logins in a pop-up window, which this app has not.
const auth: Auth = initializeAuth(app, {persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]});
const db: Firestore = getFirestore(app);

if (useFirebaseEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
    connectFirestoreEmulator(db, createFirestoreEmulatorHost(), 8080);
}

export {app, auth, db};
