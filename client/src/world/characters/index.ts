import { cow } from './cow';
import { ghost } from './ghost';
import { monkey } from './monkey';
import type { Character } from './puppet';

export const characters: Character[] = [monkey, cow, ghost];
export * from './puppet';
export { icon } from './icon';
