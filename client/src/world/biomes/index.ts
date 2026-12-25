import type { BiomeKind } from '../biome';
import { aurora } from './aurora';
import { blossom } from './blossom';
import { cave } from './cave';
import { city } from './city';
import { forest } from './forest';
import { reef } from './reef';
import { savannah } from './savannah';
import { tropics } from './tropics';
import { volcano } from './volcano';
import { wasteland } from './wasteland';

/** Each room shuffles these. */
export const biomes: BiomeKind[] = [forest, volcano, city, aurora, savannah, tropics, cave, wasteland, blossom, reef];
