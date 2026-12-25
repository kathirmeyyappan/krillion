import { INK } from '../characters';
import { Art, shade, type Look } from '../pixels';

/** Adds a piece drawn in greys, coloured, lit and outlined. */
export function part(art: Art, look: Look, rim: string, paint: (piece: Art) => void) {
  const piece = new Art(art.width, art.height);
  paint(piece);
  art.stamp(shade(piece, { ...look, rim }).outline(INK));
}
