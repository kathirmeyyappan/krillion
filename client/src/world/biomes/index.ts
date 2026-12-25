import type { BiomeKind } from '../biome';
import { city } from './city';
import { forest } from './forest';
import { volcano } from './volcano';

/** Each room shuffles these. */
export const biomes: BiomeKind[] = [forest, volcano, city];
