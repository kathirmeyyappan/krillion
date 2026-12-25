import type { BiomeKind } from '../biome';
import { aurora } from './aurora';
import { city } from './city';
import { forest } from './forest';
import { savannah } from './savannah';
import { volcano } from './volcano';

/** Each room shuffles these. */
export const biomes: BiomeKind[] = [forest, volcano, city, aurora, savannah];
