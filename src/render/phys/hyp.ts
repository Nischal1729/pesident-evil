/** Length of a vector. Math.hypot makes garbage on every call (and is several times slower); this runs some ten thousand times a frame. */
export const hyp = (a: number, b: number, c = 0, d = 0): number => Math.sqrt(a * a + b * b + c * c + d * d);
