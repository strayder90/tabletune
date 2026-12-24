import {initializeApp} from 'firebase/app';
import {connectAuthEmulator, getAuth} from 'firebase/auth';
import {connectFirestoreEmulator, getFirestore} from 'firebase/firestore';
import type {FirebaseApp} from 'firebase/app';
import type {Auth} from 'firebase/auth';
import type {Firestore} from 'firebase/firestore';

import {firebaseConfig} from './config';
import {assertLocalEmulatorBrowser, createFirestoreEmulatorHost, useFirebaseEmulators} from './emulator-config';

if (useFirebaseEmulators) assertLocalEmulatorBrowser();

const app: FirebaseApp = initializeApp(firebaseConfig);
const auth: Auth = getAuth(app);
const db: Firestore = getFirestore(app);

if (useFirebaseEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
    connectFirestoreEmulator(db, createFirestoreEmulatorHost(), 8080);
}

export {app, auth, db};
