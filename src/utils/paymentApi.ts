const DEFAULT_LIVE_BACKEND_ORIGIN =
  'https://ais-pre-6anarjk4nf6fucetl46k3x-673110512769.asia-southeast1.run.app';

export function resolvePaymentApiUrl(path: string): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (configured) {
    return `${configured.replace(/\/+$/, '')}${path}`;
  }
  if (typeof window === 'undefined') {
    return path;
  }
  const host = window.location.hostname.toLowerCase();
  const isStaticPagesHost =
    host === 'caissachessstudio.in' ||
    host === 'www.caissachessstudio.in' ||
    host.endsWith('.github.io');
  return isStaticPagesHost ? `${DEFAULT_LIVE_BACKEND_ORIGIN}${path}` : path;
}
