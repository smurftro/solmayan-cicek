import type { ColorVariant, FlowerSpecies, GlyphStamp } from '../types';
import { generateLilyStamp } from './lily';
import { generateRoseStamp, STAMP_CELL_H, STAMP_CELL_W } from './rose';
import { generateTulipStamp } from './tulip';

export { STAMP_CELL_H, STAMP_CELL_W };
export {
  generateBackWrapCells,
  generateFrontWrapCells,
  generateRibbonCells,
  getSceneGrid,
  SCENE_CELL_H,
  SCENE_CELL_W,
} from './wrapping';

const stampMemo = new Map<string, GlyphStamp>();

export function getFlowerStamp(
  species: FlowerSpecies,
  color: ColorVariant,
  defaultWords: readonly string[],
  customWords?: string
): GlyphStamp {
  const cacheKey = `${species}|${color.id}|${customWords ?? defaultWords.join(',')}`;
  const cached = stampMemo.get(cacheKey);
  if (cached) {
    return cached;
  }

  let stamp: GlyphStamp;
  switch (species) {
    case 'rose':
      stamp = generateRoseStamp(color, defaultWords, customWords);
      break;
    case 'tulip':
      stamp = generateTulipStamp(color, defaultWords, customWords);
      break;
    case 'lily':
      stamp = generateLilyStamp(color, defaultWords, customWords);
      break;
  }

  stampMemo.set(cacheKey, stamp);
  return stamp;
}
