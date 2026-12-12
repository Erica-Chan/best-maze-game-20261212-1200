// The tide: the one system that rewrites the maze while you walk it.
// Every `period` seconds the phase flips — cyan A-gates shut as coral
// B-gates open, and vice versa. The last two seconds warn with a rising
// gauge and a bell, so a flip is a decision ("dash or reroute?"), never
// a surprise. Standing in a gate that shuts pushes you back to your cell.

export function makeTide(period) {
  return { phase: 0, timer: period, period, flips: 0, warned: false };
}

export function tideFraction(tide) {
  return 1 - tide.timer / tide.period;
}

export function tideWarning(tide) {
  return tide.timer <= 2;
}

// Advance the tide; returns true on the frame it flips.
export function updateTide(tide, dt) {
  tide.timer -= dt;
  if (tide.timer > 0) return false;
  tide.phase = tide.phase === 0 ? 1 : 0;
  tide.timer += tide.period;
  tide.flips++;
  tide.warned = false;
  return true;
}

export function openFamily(tide) {
  return tide.phase === 0 ? 'A' : 'B';
}

export function shutFamily(tide) {
  return tide.phase === 0 ? 'B' : 'A';
}
