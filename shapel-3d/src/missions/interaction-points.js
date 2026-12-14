// Only include points that can actually respond to the action button. Decorative
// coordinates and inactive mission locations must not block access to a car.
export function activeInteractionPoints(state, places) {
  const keys=['friend','manager','shop','dj','host','kid','vera','secret'];
  if (state.stage===3) keys.push('park');
  return keys.map(key=>places[key]).filter(Boolean);
}
