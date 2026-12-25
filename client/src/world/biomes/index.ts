import type { BiomeKind } from '../biome';
import { grassland } from './grassland';
import { neon } from './neon';
import { volcano } from './volcano';

/** Each room shuffles these. */
export const biomes: BiomeKind[] = [grassland, volcano, neon];
