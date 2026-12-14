// Deterministic accelerated 24-hour cycle used by the scene lighting.
export const DAY_CYCLE_SECONDS = 720;
export function createDayCycle(startHour = 16.25) {
  const hour = Number.isFinite(startHour) ? ((startHour % 24) + 24) % 24 : 16.25;
  return { seconds: hour / 24 * DAY_CYCLE_SECONDS, hour };
}
export function stepDayCycle(state, dt, duration = DAY_CYCLE_SECONDS) {
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
  const cycle = Number.isFinite(duration) && duration > 0 ? duration : DAY_CYCLE_SECONDS;
  const seconds = ((state.seconds + safeDt) % cycle + cycle) % cycle;
  const hour = seconds / cycle * 24;
  // Smooth dawn/dusk, with a warm late-afternoon colour temperature.
  const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const twilight = Math.max(0, 1 - Math.abs(hour - 6) / 2.2) + Math.max(0, 1 - Math.abs(hour - 18) / 2.2);
  return { seconds, hour, daylight: Math.max(0, Math.min(1, daylight)), twilight: Math.max(0, Math.min(1, twilight)) };
}
export function formatGameTime(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
