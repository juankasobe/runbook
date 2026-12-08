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
  firebase: FirebaseConfig;
}

export const environment: AppEnvironment = {
  production: true,
  dataSource: 'local',
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  },
};
