import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, deleteUser } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { firestoreStore } from './store-firebase.js';

export function start(config) {
  const app = initializeApp(config), auth = getAuth(app); auth.languageCode = 'he';
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (config.emulator) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8085); } // local tests only
  const uid = () => auth.currentUser?.uid, store = firestoreStore(db, uid);
  return { ...store, demo: false, uid,
    onUser: (cb) => onAuthStateChanged(auth, cb),
    google: () => signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => { if (e.code === 'auth/popup-blocked') return signInWithRedirect(auth, new GoogleAuthProvider()); throw e; }),
    signUp: (mail, pass) => createUserWithEmailAndPassword(auth, mail, pass),
    signIn: (mail, pass) => signInWithEmailAndPassword(auth, mail, pass),
    reset: (mail) => sendPasswordResetEmail(auth, mail),
    signOut: () => signOut(auth),
    async deleteAccount() {
      // Firebase refuses to delete a login older than a few minutes; check first so the data is not removed alone
      if (Date.now() - new Date(auth.currentUser.metadata.lastSignInTime) > 4 * 6e4) throw Object.assign(new Error(), { code: 'auth/requires-recent-login' });
      await store.wipeMe(); await deleteUser(auth.currentUser);
    } };
}
