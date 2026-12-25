import { air, live, type BiomeKind, type Live } from '../biome';
import { groove } from '../characters';
import { halo, lights } from '../light';
import { hash, lerp, mod } from '../pixels';
import { AMBER, CITY, CYAN, GREEN, PINK } from './palettes';

export const city: BiomeKind = {
  id: 'city',
  contrast: ['#c6ff5e', '#ff86b8'],
  make(look, art) {
    const { rim, moon } = CITY[look];

    const shine: Live = ({ ctx, width, ground, time }) => halo(ctx, width * 0.66, ground - 300, 200, look ? '#7fb0b0' : '#ffcf9a', 0.3 + Math.sin(time) * 0.02);

    const searching: Live = ({ ctx, width, ground, time, scroll }) => {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const x = mod(width * (0.2 + i * 0.36) - scroll * 0.03, width + 200) - 100;
        const angle = -Math.PI / 2 + Math.sin(time * 0.3 + i * 2) * 0.5;
        const fade = ctx.createLinearGradient(x, ground, x + Math.cos(angle) * 500, ground + Math.sin(angle) * 500);
        fade.addColorStop(0, `${moon}40`);
        fade.addColorStop(1, `${moon}00`);
        ctx.fillStyle = fade;
        ctx.beginPath();
        ctx.moveTo(x, ground);
        for (const side of [-0.05, 0.05]) ctx.lineTo(x + Math.cos(angle + side) * 560, ground + Math.sin(angle + side) * 560);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    /** A hologram of a whale, swimming between the towers. */
    const whale: Live = ({ ctx, width, ground, scroll, time }) => {
      const x = mod(time * 11 - scroll * 0.07 + width * 0.35, width + 800) - 420;
      const y = ground - 300 + Math.sin(time * 0.5) * 14;
      const glitch = hash(Math.floor(time * 12)) > 0.96 ? 9 : 0;
      ctx.globalCompositeOperation = 'lighter';
      halo(ctx, x, y, 230, CYAN, 0.28);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 300; i += 3) {
        const t = i / 300;
        const body = t < 0.16 ? 6 + Math.sin((t / 0.16) * Math.PI * 0.5) * 7 : 13 + Math.sin(((t - 0.16) / 0.84) * Math.PI) ** 0.8 * 48;
        const wave = Math.sin(time * 1.6 - t * 4) * (1 - t) * 26;
        const left = Math.round(x - 170 + i + (Math.floor(i / 24) % 3 === 0 ? glitch : 0));
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#1f7fae';
        ctx.fillRect(left, Math.round(y + wave - body * 0.55), 2, Math.round(body));
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = CYAN;
        ctx.fillRect(left, Math.round(y + wave - body * 0.55), 2, 2);
        if (t > 0.4) for (let line = 0; line < 4; line++) ctx.fillRect(left, Math.round(y + wave + body * (0.1 + line * 0.1)), 2, 1);
        ctx.fillRect(left, Math.round(y + wave + body * 0.45), 2, 1);
      }
      const tail = Math.sin(time * 1.6) * 26;
      ctx.fillStyle = CYAN;
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 46; i += 2) for (const side of [-1, 1]) ctx.fillRect(Math.round(x - 172 - i), Math.round(y + tail + side * i * 0.62), 2, Math.round(9 - i * 0.15));
      const flap = Math.sin(time * 1.6 - 2.4) * 16;
      for (let i = 0; i < 60; i += 2) ctx.fillRect(Math.round(x + 40 - i), Math.round(y + 20 + (i / 60) * (30 + flap)), 2, Math.round(9 - i * 0.12));
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x + 96), Math.round(y + 2), 4, 3);
      ctx.globalCompositeOperation = 'source-over';
    };

    /** Lanes of flying cars, nose to tail lights. */
    const traffic: Live = ({ ctx, width, ground, scroll, time }) => {
      for (let lane = 0; lane < 4; lane++) {
        const way = lane % 2 ? -1 : 1;
        for (let i = 0; i < 9; i++) {
          const x = Math.round(mod(hash(i, lane) * (width + 300) + time * way * (46 + lane * 16) - scroll * 0.12, width + 80) - 40);
          const y = Math.round(ground - 190 - lane * 44 + Math.sin(time * 1.4 + i) * 2 + hash(i, lane, 2) * 12);
          ctx.fillStyle = '#0c0e20';
          ctx.fillRect(x - 5, y, 11, 3);
          ctx.fillRect(x - 2, y - 2, 6, 2);
          ctx.fillStyle = '#fff3cf';
          ctx.fillRect(x + way * 6, y + 1, 2, 1);
          ctx.fillStyle = PINK;
          ctx.fillRect(x - way * 6, y + 1, 2, 1);
          ctx.globalAlpha = 0.4;
          ctx.fillRect(x - way * 13 - 3, y + 1, 8, 1);
          ctx.globalAlpha = 1;
        }
      }
    };

    const turning: Live = ({ ctx, ground, time, spots }) => {
      const [[x, y]] = spots(art.wheel, 'car');
      const [cx, cy] = [x - 110, y];
      if (cx < -140) return;
      ctx.fillStyle = CITY[look].mid[1];
      for (const side of [-1, 1]) for (let i = 0; i < 130; i++) ctx.fillRect(Math.round(cx + side * i * 0.5), cy + i, 4, 1);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.12);
      ctx.drawImage(art.wheel.image!, -125, -125);
      ctx.restore();
      halo(ctx, cx, cy, 150, PINK, 0.3);
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2 + time * 0.12;
        const [px, py] = [Math.round(cx + Math.cos(angle) * 110), Math.round(cy + Math.sin(angle) * 110)];
        if (py > ground) continue;
        ctx.fillStyle = [PINK, CYAN, AMBER, GREEN][i % 4];
        ctx.fillRect(px - 6, py + 3, 12, 9);
        ctx.fillStyle = '#ffe6ab';
        ctx.fillRect(px - 4, py + 5, 8, 4);
      }
    };

    /** The big screen changes every few seconds, with a bad connection. */
    const screen: Live = ({ ctx, time, spots }) => {
      const [[x, y]] = spots(art.plaza, 'screen');
      const at = time / 4;
      const show = Math.floor(at) % 3;
      const { image } = art.adverts;
      ctx.drawImage(image!, 0, show * 114, 170, 114, x, y, 170, 114);
      const change = at % 1;
      if (change < 0.09)
        for (let row = 0; row < 114; row += 6) {
          const shift = Math.round((hash(row, Math.floor(time * 24)) - 0.5) * 60);
          ctx.drawImage(image!, Math.max(0, shift), mod(show + 2, 3) * 114 + row, 170 - Math.abs(shift), 6, x + Math.max(0, -shift), y + row, 170 - Math.abs(shift), 6);
        }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(x, y + (Math.floor(time * 40) % 114), 170, 3);
      halo(ctx, x + 85, y + 57, 170, ['#ffcf4a', '#6a4ae0', '#ff5f92'][show], 0.42);
    };

    const train: Live = ({ ctx, width, ground, time, snap }) => {
      const lead = mod(time * 260, width + 2600) - 500;
      for (let car = 0; car < 6; car++) {
        const x = snap(lead - car * 114);
        if (x < -130 || x > width + 40) continue;
        ctx.drawImage(art.carriage.image!, x, ground - 143);
        halo(ctx, x + 55, ground - 130, 56, AMBER, 0.35);
      }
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
      for (let car = 0; car < 5; car++) ctx.drawImage(art.carriage.image!, Math.round(lead - car * 114 - 112), y - 34);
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
    const cats: Live = ({ ctx, time, spots }) => {
      ctx.fillStyle = '#ffe04f';
      spots(art.street, 'cat').forEach(([x, y], i) => {
        if (mod(time + i * 1.3, 3.4) < 0.15) return;
        ctx.fillRect(x - 2, y - 1, 2, 2);
        ctx.fillRect(x + 1, y - 1, 2, 2);
        ctx.fillRect(Math.round(x - 14 - Math.sin(time * 2 + i) * 3), y + 7, 1, 1);
      });
    };

    const rain: Live = ({ ctx, width, height, ground, scroll, time }) => {
      for (let i = 0; i < 260; i++) {
        const pace = 0.7 + hash(i, 1) * 0.6;
        const y = mod(hash(i, 2) * height + time * 640 * pace, height + 30) - 30;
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
        air(0.02, searching),
        art.skyline,
        live(0.031, lights(art.skyline, { beacon: ['#ff4a4a', 14] })),
        art.smog,
        air(0.07, whale),
        art.uptown,
        air(0.12, traffic),
        live(0.13, turning),
        art.steam,
        art.plaza,
        live(0.201, screen),
        live(0.202, lights(art.plaza, { sign: [AMBER, 80], hotel: [CYAN, 60], pink: [PINK, 40] })),
        live(0.319, train),
        art.rails,
        live(0.321, lights(art.rails, { bulb: [AMBER, 26], station: [CYAN, 40] })),
        art.robot,
        live(0.361, lights(art.robot, { lamp: ['#ff5a4a', 40], heart: [CYAN, 70] })),
        art.vapour,
        art.street,
        live(0.521, lights(art.street, { shop: [AMBER, 90], pink: [PINK, 70], cyan: [CYAN, 70], green: [GREEN, 60], amber: [AMBER, 70] })),
        live(0.522, steam),
        live(0.523, cats),
        art.road,
        live(1, lights(art.road, { lamp: [AMBER, 78], vending: ['#bfefff', 40], tube: ['#fff3cf', 44], gator: [GREEN, 40] })),
        live(1, subway),
        ...(look ? [air(1.1, rain)] : []),
        art.wires,
        art.fence,
      ],
    };
  },
};
