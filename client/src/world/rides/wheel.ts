import { Art, tone, type Look } from '../pixels';
import { part } from './part';

const TYRE: Look = { ramp: ['#0f0c18', '#1f1a2b', '#3a3348', '#c9c3d6', '#ffffff'] };

/** A tyre in good shape. `band` is a paler ring, `hub` the look of the middle. */
export function wheel(art: Art, x: number, y: number, radius: number, turn: number, rim: string, hub: Look, band = 0) {
  part(art, TYRE, rim, (piece) => {
    piece.disc(x, y, radius, radius, tone(0.28));
    if (band) piece.disc(x, y, radius - 2.5, radius - 2.5, tone(band));
  });
  part(art, hub, rim, (piece) => {
    const inner = radius * 0.58;
    piece.disc(x, y, inner, inner, tone(0.55));
    for (let i = 0; i < 5; i++) {
      const angle = turn + (i / 5) * Math.PI * 2;
      piece.line(x, y, x + Math.cos(angle) * (inner - 1), y + Math.sin(angle) * (inner - 1), tone(0.95), 2);
    }
    piece.disc(x, y, 1.5, 1.5, tone(0.1));
  });
}
