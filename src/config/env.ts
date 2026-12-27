export const APP_CONFIG = {
  name: import.meta.env.VITE_APP_NAME || 'OpenAgent Atlas',
  version: import.meta.env.VITE_APP_VERSION || '0.1.0',
  specProfile: import.meta.env.VITE_SPEC_PROFILE || 'MVP Profile 0.3',
  defaultRouterUrl: import.meta.env.VITE_DEFAULT_ROUTER_URL || 'https://otari.ai',
} as const;
