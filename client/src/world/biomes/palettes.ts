import type { Ramp } from '../pixels';

interface Lava {
  sky: Ramp;
  smoke: Ramp;
  /** Cool crust to white hot. */
  lava: Ramp;
  haze: string;
  far: Ramp;
  mid: Ramp;
  near: Ramp;
  earth: Ramp;
  rim: string;
}

/** Each look of the volcano. */
export const VOLCANO: Lava[] = [
  {
    sky: ['#0e0817', '#1d0e20', '#3a1426', '#6c232c', '#a83c2d', '#dd6c33', '#fbb359'],
    smoke: ['#170d1a', '#2b1822', '#4a2529', '#8a3b2c', '#c9602f'],
    lava: ['#5a1420', '#a82a1c', '#ee5a1c', '#ffa030', '#ffe07a', '#fffbe0'],
    haze: '#c9502e',
    far: ['#5a2230', '#7a2f33', '#a04436', '#c9653d'],
    mid: ['#25111f', '#3a1a27', '#56262d', '#7d3830', '#a85438'],
    near: ['#0f0914', '#1c0f1c', '#301a26', '#4d2a30', '#6e3f3a'],
    earth: ['#0a0810', '#130d17', '#20151f', '#33212a', '#523640', '#8a6a68', '#cdb2a2'],
    rim: '#ffb060',
  },
  {
    sky: ['#040816', '#081028', '#0f2148', '#18406a', '#2f7090', '#62a8a8', '#b0e0c4'],
    smoke: ['#080d1c', '#111d33', '#1d3650', '#3a6f86', '#6fb0b8'],
    lava: ['#0f2a6a', '#1d55c4', '#2f9cff', '#6fdcff', '#c8fbff', '#ffffff'],
    haze: '#2f6f94',
    far: ['#1a3a5c', '#24506f', '#357086', '#5596a0'],
    mid: ['#0a1730', '#112744', '#1b3c5a', '#2c5a72', '#4a8290'],
    near: ['#050914', '#0a1424', '#13243a', '#213c52', '#38586c'],
    earth: ['#06080f', '#0b111d', '#142030', '#213446', '#365466', '#7d9a8c', '#e6e49a'],
    rim: '#9fe8ff',
  },
];

interface City {
  night: Ramp;
  haze: string;
  rim: string;
  moon: string;
  far: Ramp;
  mid: Ramp;
  near: Ramp;
  street: Ramp;
}

/** Each look of the city: a clear night, and a wet one. */
export const CITY: City[] = [
  {
    night: ['#04050f', '#080c22', '#121a40', '#262557', '#53346a', '#a2527a', '#f09a6a'],
    haze: '#a8586a',
    rim: '#ffb27a',
    moon: '#fff0d0',
    far: ['#33294f', '#4a3459', '#6a4060', '#8f5468'],
    mid: ['#17173a', '#252048', '#3d2a55', '#643c5e', '#8a5468'],
    near: ['#080a1c', '#101130', '#1d1a40', '#3a2850', '#5c3c60'],
    street: ['#06060f', '#0c0c1c', '#17152c', '#2a2444', '#493a5c', '#8a6a7c', '#f0c0a0'],
  },
  {
    night: ['#050810', '#091220', '#10212f', '#1a3644', '#2c5560', '#558078', '#9ab8a0'],
    haze: '#2f5f68',
    rim: '#8fe0e0',
    moon: '#b9d8d0',
    far: ['#183443', '#21464f', '#2f5c60', '#447874'],
    mid: ['#0c1f2c', '#14303c', '#20464e', '#356468', '#4f8280'],
    near: ['#060d15', '#0b1822', '#132732', '#234048', '#3a5c60'],
    street: ['#05080f', '#0a111a', '#121e28', '#203540', '#3a5a62', '#7fa8a4', '#d0ecdf'],
  },
];
export const [PINK, CYAN, AMBER, GREEN] = ['#ff4f8b', '#4fe3ff', '#ffb648', '#7dffa0'];
