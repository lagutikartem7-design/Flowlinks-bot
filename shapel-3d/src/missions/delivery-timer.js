// Delivery uses active gameplay time, not wall-clock time while paused/offline.
export const DELIVERY_DURATION=45;
export function restoreDeliveryTimer(value, wasDriving=false) {
  if (typeof value==='number' && Number.isFinite(value) && value>=0 && value<=DELIVERY_DURATION) return value;
  // Legacy save with a live delivery in a car had no persisted remaining time.
  return wasDriving ? DELIVERY_DURATION : null;
}
export function startDeliveryTimer(value) {
  return value===null ? DELIVERY_DURATION : value;
}
export function stepDeliveryTimer(value, dt) {
  if(value===null)return null;
  const step=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0;
  return Math.max(0,value-step);
}
