import { Injectable } from '@angular/core';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore/lite';
import { environment } from '../../../environments/environment';

/** Lazily initializes and provides the Firebase Web App, Auth, and Firestore Lite instances. */
@Injectable({ providedIn: 'root' })
export class FirebaseService {
  readonly isConfigured = Boolean(
    environment.firebase.projectId &&
      environment.firebase.apiKey &&
      environment.firebase.appId,
  );

  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private firestore: Firestore | null = null;

  getAuthInstance(): Auth {
    if (!this.auth) {
      this.auth = getAuth(this.getOrInitApp());
    }
    return this.auth;
  }

  getFirestoreInstance(): Firestore {
    if (!this.firestore) {
      this.firestore = getFirestore(this.getOrInitApp());
    }
    return this.firestore;
  }

  private getOrInitApp(): FirebaseApp {
    if (!this.isConfigured) {
      throw new Error('Firebase configuration is missing in environment.');
    }

    if (!this.app) {
      this.app = getApps().length > 0 ? getApp() : initializeApp(environment.firebase);
    }
    return this.app;
  }
}
