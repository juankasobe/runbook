import type { AppEnvironment } from './environment';

export const environment: AppEnvironment = {
  production: false,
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
