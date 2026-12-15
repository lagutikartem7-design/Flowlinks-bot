// Pure layout data for the home interior: collision, spawn and interaction points.
// Kept free of Three.js so it can be unit tested and reused by the QA navigator.
export const APARTMENT = Object.freeze({
 bounds: {x: 6.45, z: 4.95},
 spawn: {x: -3.0, z: -1.2, yaw: Math.PI * .5},
 phone: {id: 'phone', x: -3.25, z: -3.55, radius: 1.7, label: '✦ ВЗЯТЬ ТЕЛЕФОН'},
 door: {id: 'door', x: 3.3, z: -4.6, radius: 1.5, label: '✦ ВЫЙТИ ВО ДВОР'},
 obstacles: [
  {x: -5.35, z: -3.35, hw: 1.25, hd: 2.0},   // bed
  {x: -3.3, z: -4.85, hw: .55, hd: .55},     // nightstand with the phone
  {x: -6.05, z: 1.2, hw: .65, hd: 1.45},     // wardrobe
  {x: -1.1, z: -4.95, hw: 1.3, hd: .5},      // desk
  {x: 6.0, z: -1.4, hw: .7, hd: 2.6},        // kitchen run
  {x: 6.0, z: 2.0, hw: .7, hd: .75},         // fridge
  {x: 2.4, z: 1.4, hw: 1.15, hd: .85},       // table
  {x: -2.6, z: 3.95, hw: 1.6, hd: .75}       // sofa
 ]
});

export function isApartmentBlocked(x, z, padding = .34) {
 const b = APARTMENT.bounds;
 if (Math.abs(x) > b.x || Math.abs(z) > b.z) return true;
 return APARTMENT.obstacles.some(o => Math.abs(x - o.x) < o.hw + padding && Math.abs(z - o.z) < o.hd + padding);
}

export function nearbyApartmentPoint(position) {
 for (const point of [APARTMENT.phone, APARTMENT.door])
  if (Math.hypot(position.x - point.x, position.z - point.z) < point.radius) return point;
 return null;
}
