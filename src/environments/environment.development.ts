type RuntimeEnvironment = {
  env?: Record<string, string | undefined>;
};

const runtimeEnvironment = globalThis as typeof globalThis & RuntimeEnvironment;

export const environment = {
  production: false,
  apiBaseUrl: runtimeEnvironment.env?.['API_BASE_URL'] || 'http://localhost:8080/api/v1',
  wsUrl: runtimeEnvironment.env?.['WS_URL'] || 'http://localhost:8080/ws',
  etherpadUrl: runtimeEnvironment.env?.['ETHERPAD_URL'] || 'http://localhost:9001'
};
