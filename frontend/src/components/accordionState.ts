/** The customer open after a tap: the tapped one, or none when it was already open. One at a time. */
export function nextOpenId(current: number | null, clicked: number): number | null {
  return clicked === current ? null : clicked;
}
