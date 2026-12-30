'use strict';

export function formatRuntime(runtime) {
  const minutes = Number(runtime);
  if (runtime === null || runtime === undefined || runtime === '' || !Number.isFinite(minutes) || minutes <= 0)
    return 'Runtime unavailable';

  const totalMinutes = Math.floor(minutes);
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}min`;
}

const CURRENCY = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const LANGUAGES = new Intl.DisplayNames('en', { type: 'language', fallback: 'none' });

export function formatCurrency(value) {
  return Number(value) > 0 ? CURRENCY.format(Number(value)) : 'Undisclosed';
}

/** TMDb uses `cn` for Cantonese and `xx` for films without dialogue. */
export function formatLanguage(code) {
  const normalized = String(code ?? '').toLowerCase();
  if (normalized === 'cn') return 'Cantonese';
  if (normalized === 'xx') return 'No language';
  try {
    return LANGUAGES.of(normalized) ?? 'Unavailable';
  } catch {
    return 'Unavailable';
  }
}
