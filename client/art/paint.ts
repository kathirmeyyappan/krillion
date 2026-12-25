import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import sharp from 'sharp';
import { aurora } from './aurora';
import { blossom } from './blossom';
import { cave } from './cave';
import { city } from './city';
import { forest } from './forest';
import type { Painting } from './layers';
import { reef } from './reef';
import { savannah } from './savannah';
import { tropics } from './tropics';
import { volcano } from './volcano';
import { wasteland } from './wasteland';

/** Every biome, with a painter for each of its looks. */
const painters: Record<string, () => Record<string, Painting>> = {
  'aurora-0': aurora,
  'blossom-0': blossom,
  'cave-0': cave,
  'city-0': () => city(0),
  'city-1': () => city(1),
  'forest-0': forest,
  'reef-0': reef,
  'savannah-0': savannah,
  'tropics-0': tropics,
  'volcano-0': () => volcano(0),
  'volcano-1': () => volcano(1),
  'wasteland-0': wasteland,
};

async function paint(name: string) {
  const folder = `public/art/${name}`;
  mkdirSync(folder, { recursive: true });
  const layers = Object.entries(painters[name]()).map(async ([layer, { art, ...place }]) => {
    const { width, height, data } = art;
    await sharp(data, { raw: { width, height, channels: 4 } }).webp({ lossless: true, effort: 4 }).toFile(`${folder}/${layer}.webp`);
    return [layer, { ...place, width, height }];
  });
  writeFileSync(`${folder}/layers.json`, JSON.stringify(Object.fromEntries(await Promise.all(layers))));
}

/** With names, paints those. Without, paints everything, one process for each biome. */
const names = process.argv.slice(2);
for (const name of names) await paint(name);
if (!names.length) {
  const queue = Object.keys(painters);
  const work = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const code = await new Promise((done) => spawn('tsx', ['art/paint.ts', name!], { stdio: 'inherit' }).on('exit', done));
      if (code) process.exit(1);
    }
  };
  await Promise.all(cpus().map(work));
}
