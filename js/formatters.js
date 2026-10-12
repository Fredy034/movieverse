'use strict';

export function formatRuntime(runtime) {
  const minutes = Number(runtime);
  if (runtime === null || runtime === undefined || runtime === '' || !Number.isFinite(minutes) || minutes <= 0)
    return 'Runtime unavailable';

  const totalMinutes = Math.floor(minutes);
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}min`;
}
