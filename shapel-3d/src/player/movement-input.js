// Radial dead zone and proportional speed for a touch stick, while preserving
// full-speed cardinal/diagonal keyboard input. Input axes are screen-relative.
export function resolveMovementInput(stickX, stickZ, keys = {}) {
  const finite = n => Number.isFinite(n) ? n : 0;
  const x = finite(stickX) + (keys.d || keys.ArrowRight ? 1 : 0) - (keys.a || keys.ArrowLeft ? 1 : 0);
  const z = finite(stickZ) + (keys.s || keys.ArrowDown ? 1 : 0) - (keys.w || keys.ArrowUp ? 1 : 0);
  const length = Math.hypot(x, z), deadZone = .12;
  if (length <= deadZone) return {x:0,z:0,amount:0};
  return {x:x/length,z:z/length,amount:(Math.min(length,1)-deadZone)/(1-deadZone)};
}
