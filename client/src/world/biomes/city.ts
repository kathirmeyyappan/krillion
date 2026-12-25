import { air, live, type BiomeKind, type Live } from '../biome';
import { groove } from '../characters';
import { halo, lights } from '../light';
import { hash, lerp, mod } from '../pixels';
import { AMBER, CITY, PINK } from './palettes';

export const city: BiomeKind = {
  id: 'city',
  contrast: ['#c6ff5e', '#ff86b8'],
  make(look, art) {
    const { rim, moon } = CITY[look];

    const shine: Live = ({ ctx, width, ground, time }) => halo(ctx, width * 0.66, ground - 300, 200, look ? '#7fb0b0' : '#ffcf9a', 0.3 + Math.sin(time) * 0.02);

    /** Glints on the harbour, brightest under the moon. */
    const glinting: Live = ({ ctx, width, ground, time }) => {
      ctx.fillStyle = moon;
      for (let i = 0; i < 90; i++) {
        const down = hash(i, 1);
        ctx.globalAlpha = Math.max(0, Math.sin(time * (1 + hash(i, 2)) + i * 2)) * 0.7;
        ctx.fillRect(Math.round(width * 0.66 + (hash(i, 3) - 0.5) * (60 + down * 170)), Math.round(ground - 62 + down * 56), 3 + hash(i, 4) * 8, 1);
      }
      ctx.globalAlpha = 1;
    };
    const train: Live = ({ ctx, width, time, snap, spots }) => {
      const [[, y]] = spots(art.bridge, 'beacon');
      const lead = mod(time * 90, width + 1500) - 100;
      for (let car = 0; car < 7; car++) ctx.drawImage(art.carriage.image!, snap(lead - car * 57), y + 155);
    };
    /** The one below ground. It stops for a while. */
    const subway: Live = ({ ctx, width, time, spots }) => {
      const [[from, y], [to]] = spots(art.road, 'subway');
      if (to < 0 || from > width) return;
      const t = mod(time, 11) / 11;
      const stop = (from + to) / 2 + 230;
      const lead = t < 0.3 ? lerp(from - 40, stop, 1 - (1 - t / 0.3) ** 2) : t < 0.6 ? stop : lerp(stop, to + 700, ((t - 0.6) / 0.4) ** 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(from, y - 80, to - from, 90);
      ctx.clip();
      for (let car = 0; car < 5; car++) ctx.drawImage(art.subway.image!, Math.round(lead - car * 114 - 112), y - 34);
      halo(ctx, lead + 14, y - 18, 40, '#fff3cf', 0.7);
      ctx.restore();
    };

    const steam: Live = ({ ctx, time, spots }) => {
      ctx.fillStyle = '#ffffff';
      spots(art.street, 'shop').forEach(([x, y], i) => {
        for (let j = 0; j < 14; j++) {
          const age = mod(time * 0.35 + hash(i, j), 1);
          const size = 2 + age * 9;
          ctx.globalAlpha = (1 - age) * 0.16;
          ctx.fillRect(Math.round(x - 34 + hash(i, j, 1) * 22 + Math.sin(age * 5 + j) * 5), Math.round(y - 22 - age * 60), size, size);
        }
      });
      ctx.globalAlpha = 1;
    };
    const rain: Live = ({ ctx, width, ground, scroll, time }) => {
      for (let i = 0; i < 260; i++) {
        const pace = 0.7 + hash(i, 1) * 0.6;
        const y = mod(hash(i, 2) * ground + time * 640 * pace, ground + 30) - 30;
        const x = mod(hash(i, 3) * width * 1.5 - scroll * pace - y * 0.22, width + 10);
        ctx.fillStyle = i % 4 ? 'rgba(143, 200, 214, 0.32)' : 'rgba(210, 240, 240, 0.55)';
        for (let j = 0; j < 4; j++) ctx.fillRect(Math.round(x - j), Math.round(y + j * 5), 1, 5);
      }
      ctx.fillStyle = '#bfe8ea';
      for (let i = 0; i < 50; i++) {
        const beat = time * 3 + hash(i, 4);
        const t = mod(beat, 1);
        const x = mod(hash(i, Math.floor(beat)) * width * 2 - scroll, width);
        for (const side of [-1, 1]) ctx.fillRect(Math.round(x + side * t * 5), Math.round(ground + 1 - Math.sin(t * Math.PI) * 5), 1, 1);
      }
    };

    return {
      name: look ? 'Neon Rain' : 'Neon Night',
      sky: art.sky,
      rim,
      idle: groove,
      layers: [
        air(0.01, shine),
        art.skyline,
        live(0.031, lights(art.skyline, { beacon: ['#ff4a4a', 14] })),
        art.smog,
        art.uptown,
        art.water,
        air(0.145, glinting),
        live(0.119, train),
        art.bridge,
        live(0.121, lights(art.bridge, { bulb: [AMBER, 10], beacon: ['#ff4a4a', 16] })),
        art.vapour,
        art.street,
        live(0.521, lights(art.street, { shop: [AMBER, 90], pink: [PINK, 60], amber: [AMBER, 70] })),
        live(0.522, steam),
        art.road,
        live(1, lights(art.road, { lamp: [AMBER, 78], vending: ['#bfefff', 40], tube: ['#fff3cf', 44] })),
        live(1, subway),
        ...(look ? [air(1.1, rain)] : []),
        art.wires,
      ],
    };
  },
};
