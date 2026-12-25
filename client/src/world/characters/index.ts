import { cow } from './cow';
import { ghost } from './ghost';
import { maye } from './maye';
import { monkey } from './monkey';
import type { Character } from './puppet';
import { santa } from './santa';
import { snoop } from './snoop';

export const characters: Character[] = [monkey, cow, ghost, santa, maye, snoop];
export * from './puppet';
export { icon } from './icon';
