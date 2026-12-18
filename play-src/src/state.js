// Shared mutable state read inside the render loop (no React re-renders).
export const state = {
  progress: 0,        // 0..1 scroll progress, set by Lenis
  smooth: 0,          // eased progress used by the camera
  velocity: 0,        // Lenis scroll velocity, for tilt and stretch
  pointer: { x: 0, y: 0 }, // -1..1
  paused: false,
  mobile: false,
  poke: 0,            // clock time of the last click on the astronaut
  astroScreen: { x: 0, y: 0, visible: false }, // for the speech bubble
};

// Camera stops, one per page section, in order.
// pos/look: camera position and target. look/lookMobile are offset from the focus
// object so it lands on the side opposite the text card.
// astro/astroMobile: where the guide astronaut floats, in camera space.
export const STOPS = [
  { // hero
    pos: [0, 0.2, 7.5], look: [0, 0, 0], lookMobile: [0, -0.6, 0],
    astro: [0, 0, -4], astroMobile: [0, 0, -4],
  },
  { // mission log: station at (1, 0, -18), card on the left
    pos: [3.5, 1.2, -7], look: [-1.8, 0, -18], lookMobile: [1, -2.5, -18],
    astro: [1.95, -1.2, -4.6], astroMobile: [0.55, 1.2, -4.8],
  },
  { // project 1: planet at (5, -0.5, -34), card left
    pos: [-1.5, 0.6, -22], look: [2.2, -0.5, -34], lookMobile: [5, -3.5, -34],
    astro: [1.95, -1.25, -4.6], astroMobile: [-0.55, 1.2, -4.8],
  },
  { // project 2: planet at (-6, 1, -52), card right
    pos: [1.5, -0.2, -40], look: [-3.2, 1, -52], lookMobile: [-6, -2, -52],
    astro: [-1.95, -1.25, -4.6], astroMobile: [0.55, 1.2, -4.8],
  },
  { // project 3: planet at (5, 0, -70), card left
    pos: [-1, 0.5, -58], look: [2.4, 0, -70], lookMobile: [5, -3, -70],
    astro: [1.95, -1.25, -4.6], astroMobile: [-0.55, 1.2, -4.8],
  },
  { // skills: belt around (0, 0, -92), centered card
    pos: [0, 3, -78], look: [0, -1, -92], lookMobile: [0, -3, -92],
    astro: [-2.4, -1.15, -4.6], astroMobile: [-0.8, 1.45, -4.6],
  },
  { // contact: home planet at (0, -7.5, -122)
    pos: [0, 4, -104], look: [0, -1, -122], lookMobile: [0, -2.5, -122],
    astro: [2.3, -1.1, -4.6], astroMobile: [0.8, 1.45, -4.6],
  },
];
