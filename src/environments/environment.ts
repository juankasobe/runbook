export type DataSourceMode = 'local' | 'firebase';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface AppEnvironment {
  production: boolean;
  dataSource: DataSourceMode;
  adminEmail: string;
  firebase: FirebaseConfig;
}

export const environment: AppEnvironment = {
  production: true,
  dataSource: 'firebase',
  adminEmail: 'soberonjuandev@gmail.com',
  firebase: {
    apiKey: 'AIzaSyDnO6J9E_ZB66kI6KL4PHhaICj5NmOZZsA',
    authDomain: 'runbook-kb-soberon.firebaseapp.com',
    projectId: 'runbook-kb-soberon',
    storageBucket: 'runbook-kb-soberon.firebasestorage.app',
    messagingSenderId: '763185926572',
    appId: '1:763185926572:web:c8a9e4ebac8a621d7b6a09',
  },
};
