// Residential courtyard west of the central junction. Before this, the opening
// meeting happened on the carriageway; these coordinates are all off-road.
export const COURTYARD = Object.freeze({
 doorStep: {x: -22.6, z: 16},           // where the player appears after leaving home
 friend: {x: -15, z: 14},               // Derban's post
 heroMark: {x: -17.4, z: 15},           // where the meeting is staged
 house: {x: -27, z: 16, hw: 3, hd: 6, height: 9},
 meetingRadius: 3.6
});

export const COURTYARD_OBSTACLES = Object.freeze([
 COURTYARD.house,
 {x: -19.5, z: 21.5, hw: 1.2, hd: .5, height: 1.4}, // bench
 {x: -13.5, z: 21.5, hw: 1.2, hd: .5, height: 1.4}  // bench
]);
