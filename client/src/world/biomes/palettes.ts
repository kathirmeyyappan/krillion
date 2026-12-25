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

export const AURORA = {
  night: ['#02050e', '#050d20', '#0a1b38', '#0f3050', '#184c64', '#2c7078'],
  /** From the top of a ray to its foot. */
  lights: ['#5a2a9c', '#7a3fc0', '#2f9fa8', '#35e08a', '#8dffb0'],
  snow: ['#0a1428', '#142a48', '#24486a', '#46759a', '#86b4c8', '#c8e8e4', '#f4fffa'],
  ice: ['#071226', '#0d2340', '#17405e', '#2a6a82', '#58a0a8'],
  haze: '#27586f',
  rim: '#a8ffd0',
};

export const SAVANNAH = {
  dusk: ['#1c1638', '#3a1f4c', '#76304f', '#c24f42', '#f0823c', '#ffb950', '#ffe08c'],
  far: ['#6a3a50', '#8f4c50', '#b8684c', '#dc9258', '#fff2dc'],
  mid: ['#2c1628', '#4a2430', '#743a32', '#a96238', '#dda04c'],
  near: ['#160b18', '#2a1420', '#4c2626', '#7c4a2a', '#b98238', '#efc25c'],
  earth: ['#0f0812', '#1e0f18', '#34191c', '#562a20', '#8a4a28', '#c4803a', '#f2c460'],
  haze: '#f09a4c',
  rim: '#ffd27a',
};

export const TROPICS = {
  sky: ['#0b4a9e', '#1467bd', '#2c8fd6', '#5cbbe6', '#9fe0ea', '#d8f6ea'],
  cloud: ['#7fb2d8', '#a8d0e6', '#d6ecf0', '#ffffff'],
  sea: ['#0d6aa8', '#1489b8', '#22adc0', '#4fd0c4', '#97ead0', '#dffbe6'],
  rock: ['#3c4a5e', '#5f6b76', '#8f938e', '#c4bda6', '#f2e6c8'],
  leaf: ['#0c2f33', '#13503f', '#1f7a43', '#4aa84a', '#a3d65a'],
  bark: ['#2b1d28', '#4d3232', '#7d533f', '#b98558', '#ecc48a'],
  sand: ['#5a3a3c', '#8a5a48', '#bd8658', '#e3b574', '#f6dca0', '#fff4cc'],
  haze: '#a8e2ea',
  rim: '#fffbd8',
};

export const CAVE = {
  dark: ['#04030c', '#090718', '#120e2c', '#1f1848', '#332a6c', '#54489a'],
  rock: ['#05040e', '#0c0a1e', '#191436', '#2c2454', '#483c7c', '#7468ac'],
  water: ['#060512', '#0c0c26', '#141a40', '#1f3464', '#3a6c98'],
  haze: '#3b2f86',
  rim: '#9ff0ff',
  ice: { dark: '#1c5fa0', mid: '#37a4d8', light: '#8be8f4', edge: '#f0ffff' },
  rose: { dark: '#6a2a96', mid: '#b04cc8', light: '#f08ae0', edge: '#ffeaff' },
};

export const WASTELAND = {
  sky: ['#1c2633', '#33434c', '#5d675c', '#968a5e', '#cfa963', '#ecd08c'],
  far: ['#7c7354', '#94845a', '#b09a63', '#d0b776'],
  mid: ['#252a30', '#3b3d3a', '#5c5342', '#8a7148', '#bb975a'],
  near: ['#101318', '#1e2022', '#38302c', '#604733', '#93693f', '#cfa262'],
  earth: ['#0c0e13', '#17181b', '#2a2624', '#46382f', '#765a40', '#ab8656', '#dcbc80'],
  rust: ['#1c1416', '#3c1f1c', '#6e3220', '#a8502a', '#d98a4a'],
  haze: '#cdaa68',
  rim: '#ffe6a0',
};

export const BLOSSOM = {
  sky: ['#4a6fb4', '#7c96cc', '#b0b4de', '#dcc4de', '#f8d4cc', '#ffeccc'],
  peak: ['#40548a', '#5c74a6', '#8c9cc4', '#cdd2e6', '#ffffff'],
  water: ['#5478ac', '#7898c0', '#a4b4d2', '#d4c4d8', '#f6d8d4'],
  petals: ['#b0588a', '#d67aa2', '#f0a0ba', '#fcc6d2', '#fff2f0'],
  bark: ['#1c1428', '#34223a', '#543a4c', '#80605e', '#b89480'],
  leaf: ['#1c3a48', '#2c5a52', '#4a8456', '#86b45c', '#d2dc80'],
  earth: ['#140f1e', '#22182c', '#3a2a3c', '#5a4648', '#5c8a54', '#96c060', '#dce68a'],
  red: ['#5a1428', '#9a2430', '#d83c34', '#ff7a4c'],
  haze: '#ecc8dc',
  rim: '#fff4dc',
};

export const REEF = {
  sea: ['#021026', '#03224a', '#05406e', '#0a6a96', '#1e9cba', '#74dcd8', '#d4fff0'],
  rock: ['#03142c', '#08284a', '#114766', '#2a7484', '#62b0a4'],
  kelp: ['#052630', '#0a4442', '#1c6c4a', '#4c9c4c', '#a8cc5c'],
  coral: [
    ['#4a1440', '#8c245c', '#d84878', '#ff8a94', '#ffd4c4'],
    ['#5a2418', '#a8481c', '#ee8430', '#ffc060', '#fff0b0'],
    ['#2a1c60', '#4c349c', '#7c5cd4', '#b494f4', '#e8dcff'],
  ],
  sand: ['#04182c', '#0a2c44', '#164a5c', '#2f7074', '#649c88', '#aecca0', '#eef4c8'],
  haze: '#0c6c98',
  rim: '#b4fff0',
};
