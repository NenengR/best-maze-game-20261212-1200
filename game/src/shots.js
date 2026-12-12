// Deterministic screenshot presets. Opening the page with ?seed=7&shot=cover
// stages a real mid-run state (same maze, same rules, frozen clock) so the
// screenshots in the repo are honest renders of the game itself.
export const SHOT_PRESETS = {
  start: {
    depth: 0, state: 'title', explored: 0.16, keysTaken: 0, chartsTaken: 0,
    time: 0, steps: 0, score: 0, playerAt: 'start',
    message: 'Three depths. Every key. One golden exit.',
  },
  cover: {
    depth: 1, state: 'playing', explored: 0.62, keysTaken: 2, chartsTaken: 1,
    time: 167, steps: 318, score: 1450, playerAt: 'frontier',
    message: 'Two keys down. One more, then the EXIT.',
  },
  deep: {
    depth: 2, state: 'playing', explored: 0.47, keysTaken: 2, chartsTaken: 2,
    time: 402, steps: 731, score: 2980, playerAt: 'frontier',
    message: 'Sluices cycle shut down here. Watch the pips.',
  },
  win: {
    depth: 2, state: 'win', explored: 0.88, keysTaken: 3, chartsTaken: 3,
    time: 512, steps: 1046, score: 5210, playerAt: 'exit',
    message: 'The dome is lit. Rank earned.',
  },
};

export function shotFromUrl(search) {
  const params = new URLSearchParams(search || '');
  const name = params.get('shot');
  if (!name || !SHOT_PRESETS[name]) return null;
  return { name, preset: SHOT_PRESETS[name] };
}

export function seedFromUrl(search) {
  const params = new URLSearchParams(search || '');
  return params.get('seed') || 'tideglass';
}
