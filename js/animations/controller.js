// Coordinates the one-shot particle entrance and the idle-only ASCII background.
import { createParticleEntrance } from './particle-entrance.js';
import { createAsciiBackground } from './ascii-background.js';

export function initAnimations({ motion, onRelayout }) {
  const ascii = createAsciiBackground({ motion });
  const entrance = createParticleEntrance({ motion, onRelayout });
  entrance.start(() => ascii.enable());
  motion.addEventListener?.('change', () => ascii.enable());
  return { ascii, entrance, refresh: () => ascii.refresh() };
}
