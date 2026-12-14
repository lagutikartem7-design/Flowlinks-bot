// Current district coordinate contract. Future districts are deliberately not
// defined as playable until roads, collision and save migration are implemented.
export const CITY_MAP_VERSION = 2;
export const CITY_BOUNDS = Object.freeze({pedestrianX:46,pedestrianZ:46,vehicleX:45,vehicleZ:45,legacyVehicleX:31,legacyVehicleZ:30});
export const CITY_MAP_DISPLAY = Object.freeze({center:75, scale:1.57});
export function vehicleBoundsForSave(version) {
  return version === CITY_MAP_VERSION ? {x:CITY_BOUNDS.vehicleX,z:CITY_BOUNDS.vehicleZ} : {x:CITY_BOUNDS.legacyVehicleX,z:CITY_BOUNDS.legacyVehicleZ};
}
