import type { Api } from './types';

export * from './types';

export const DEMO = import.meta.env.VITE_DEMO_MODE === 'true';

let api: Promise<Api> | undefined;

export function getApi(): Promise<Api> {
  api ??= DEMO
    ? import('./demo').then((m) => m.createDemoApi(window.localStorage))
    : import('./supabase').then((m) => m.createSupabaseApi());
  return api;
}
