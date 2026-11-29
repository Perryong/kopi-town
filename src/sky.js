// Real Singapore clock (UTC+8, no DST) and the sun it implies.

export function sgtHours(date = new Date(), offsetHours = 0) {
  const h = (date.getUTCHours() + 8 + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600 + offsetHours) % 24;
  return (h + 24) % 24;
}

export function formatClock(h) {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const ampm = hh < 12 ? 'AM' : 'PM';
  const h12 = ((hh + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
}

const SUNRISE = 7.0, SUNSET = 19.2; // roughly right all year at 1°N

/** elevation in [-1, 1] (sin of sun angle), azimuth progress 0..1 across the day, and a night factor 0..1. */
export function sunState(h) {
  const t = (h - SUNRISE) / (SUNSET - SUNRISE);
  const elevation = Math.sin(t * Math.PI);           // >0 by day, <0 at night
  const night = Math.min(1, Math.max(0, (-elevation + 0.12) / 0.3));
  const dusk = Math.max(0, 1 - Math.abs(elevation) / 0.25) * (1 - night * 0.5);
  return { t, elevation, night, dusk };
}

export function isOpen(h, open, close) {
  return close > open ? h >= open && h < close : h >= open || h < close;
}
