import { boo } from './boo';
import { daisy } from './daisy';
import { momo } from './momo';
import type { Character } from './puppet';

export const characters: Character[] = [momo, daisy, boo];
export * from './puppet';
export { icon } from './icon';
