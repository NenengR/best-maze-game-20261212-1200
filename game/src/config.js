// Tideglass Keeper: static configuration. Depths, palette, layout, tuning.
export const VIEW = { w: 1280, h: 720 };
export const MAZE_BOX = { x: 24, y: 20, w: 884, h: 566 };
export const PANEL = { x: 932, y: 20, w: 324, h: 566 };
export const FOOTER = { x: 24, y: 600, w: 1232, h: 100 };

export const PALETTE = {
  deep: '#06222b',
  abyss: '#04161d',
  wall: '#0d4a57',
  wallEdge: '#1b7f8c',
  floorDim: '#0a3038',
  floor: '#bfe8dd',
  floorAlt: '#a9dccf',
  ink: '#07303a',
  cream: '#fff3d6',
  gold: '#ffc93c',
  goldDeep: '#e08a00',
  coral: '#ff6f61',
  coralDeep: '#d64541',
  pool: '#2e9cca',
  poolDeep: '#1b6f9e',
  bell: '#ffe9a8',
  chart: '#f7e3b0',
  panel: '#0a2e3a',
  panelEdge: '#1b7f8c',
  muted: '#9fd4c8',
};

export const DEPTHS = [
  {
    name: 'Depth I',
    title: 'The Flooded Atrium',
    cols: 19, rows: 13, keys: 2, charts: 2, bells: 2,
    gates: 2, pools: 5, crabs: 1, braid: 0.32,
    parTime: 150, parSteps: 260,
  },
  {
    name: 'Depth II',
    title: 'Gearworks Gallery',
    cols: 23, rows: 15, keys: 3, charts: 3, bells: 2,
    gates: 4, pools: 8, crabs: 2, braid: 0.36,
    parTime: 230, parSteps: 420,
  },
  {
    name: 'Depth III',
    title: 'The Drowned Dome',
    cols: 27, rows: 17, keys: 3, charts: 3, bells: 3,
    gates: 6, pools: 11, crabs: 3, braid: 0.4,
    parTime: 320, parSteps: 600,
  },
];

export const TUNING = {
  playerSpeed: 5.6,
  poolSpeed: 2.7,
  crabSpeed: 1.55,
  compassCost: 3,
  compassCooldown: 8,
  compassShow: 1.4,
  crabPenalty: 10,
  gatePeriod: 6.4,
  gateOpenFor: 3.8,
  keyScore: 250,
  chartScore: 400,
  bellScore: 50,
};
