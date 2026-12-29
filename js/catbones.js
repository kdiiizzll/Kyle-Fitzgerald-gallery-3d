// The cat's skeleton as it stands, in metres: y up, z forward, x to its own left. Used by js/cat.js and by tools/cat.html, which sculpts it.
const side = (n, s, p) => p.map(([k, up, x, y, z]) => [k + n, up.replace('*', n), x * s, y, z]);
const front = [['shoulder', 'chest', 0.034, 0.19, 0.112], ['arm', 'shoulder*', 0.034, 0.18, 0.12], ['fore', 'arm*', 0.043, 0.13, 0.084], ['paw', 'fore*', 0.038, 0.042, 0.094], ['tips', 'paw*', 0.038, 0.014, 0.109]];
const back = [['thigh', 'hips', 0.031, 0.203, -0.123], ['shin', 'thigh*', 0.045, 0.136, -0.08], ['foot', 'shin*', 0.04, 0.072, -0.148], ['toes', 'foot*', 0.04, 0.017, -0.131]];
export const TAIL = { n: 8, len: 0.037, y: 0.226, z: -0.158 };
export const BONES = [
  ['hips', '', 0, 0.214, -0.13], ['loin', 'hips', 0, 0.22, -0.062], ['back', 'loin', 0, 0.222, 0.006], ['chest', 'back', 0, 0.215, 0.07], ['neck', 'chest', 0, 0.228, 0.128], ['head', 'neck', 0, 0.281, 0.186],
  ...Array.from({ length: TAIL.n }, (_, i) => ['tail' + i, i ? 'tail' + (i - 1) : 'hips', 0, TAIL.y, TAIL.z - i * TAIL.len]),
  ...side('L', 1, front), ...side('R', -1, front), ...side('L', 1, back), ...side('R', -1, back), ['earL', 'head', 0.024, 0.326, 0.2], ['earR', 'head', -0.024, 0.326, 0.2]
].map(([name, up, x, y, z]) => ({ name, up, p: [x, y, z] }));
export const BONE = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
export const SOLE = { front: [0.038, 0.014, 0.109], back: [0.04, 0.017, -0.131] };      // where the ball of each foot stands
export const COLLAR = { p: [0, 0.2475, 0.1505], n: [0, 0.655, 0.756], r: 0.0425 };
export const EYE = { x: 0.0192, y: 0.3032, z: 0.2362, r: 0.0124, out: 0.27, up: 0.04 };
