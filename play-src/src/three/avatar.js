// Pixel map of the GitHub avatar (title_icon2.png), cleaned up by hand.
// One character per pixel; "." is empty.
export const AVATAR = [
  "....HHHHHH....",
  "...HHHHHHHHH..",
  "..HHHHHHHHHHH.",
  "..HHHHHHHSHHH.",
  "..HSSHHSSSSHH.",
  "..HSSSSSSSSHH.",
  "..HHHHSSHHHHH.",
  "..HSSSSSSSSSH.",
  ".DHSKKSNSKKSHD",
  ".DSSSSSSSSSSSD",
  "..SSSSNNSSSS..",
  "..DSSSSSSSSD..",
  "...SSLLLLSS...",
  "...DSSSSSSD...",
  "....DSSSSD....",
];

// Glasses are not pixels: thin frames float in front of the face (see Astronaut.jsx),
// so the skin and eyes show through like the icon. Lens rects in pixel units:
// [left col, top row, right col, bottom row], inclusive.
export const LENSES = [
  [3, 7, 6, 9],
  [8, 7, 11, 9],
];

export const PALETTE = {
  H: "#16110f", // hair
  S: "#e2914f", // skin
  D: "#b9622f", // skin shade / ears
  K: "#2b1a12", // eyes
  N: "#9a5a2b", // nose
  L: "#d8403f", // lips
};

// Builds a voxel list: the pixel map is the front face, and the back of the
// head is filled with hair so it reads as a solid head from any angle.
export function buildVoxels(depth = 5) {
  const rows = AVATAR.length;
  const cols = AVATAR[0].length;
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = AVATAR[r][c];
      if (ch === ".") continue;
      for (let z = 0; z < depth; z++) {
        const back = z > 0;
        // Interior voxels are never seen; skip them to keep the count low.
        const edge =
          z === 0 || z === depth - 1 ||
          r === 0 || c === 0 || c === cols - 1 || r === rows - 1 ||
          AVATAR[r - 1]?.[c] === "." || AVATAR[r + 1]?.[c] === "." ||
          AVATAR[r][c - 1] === "." || AVATAR[r][c + 1] === ".";
        if (!edge) continue;
        let color = PALETTE[ch];
        if (back) color = r < 11 || ch === "H" ? PALETTE.H : PALETTE.D;
        if (back && ch === "D") color = PALETTE.D;
        out.push({ x: c - (cols - 1) / 2, y: (rows - 1) / 2 - r, z: -z, color });
      }
    }
  }
  return out;
}
