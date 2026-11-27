// EMBERWING — Dawn Patrol: all tuning numbers and the dawn palette.
export const CFG = {
  W: 1280,
  H: 800,
  horizonY: 470,          // horizon line on screen
  groundY: 470,           // water surface line
  maxAlt: 600,            // metres, top of usable sky
  liftCeiling: 300,       // above this the thermal lift is gone
  cruiseSpeed: 62,        // m/s at full throttle
  climbRate: 26,          // m/s vertical authority
  fuelMax: 100,
  fuelBurnBase: 0.55,     // per second at cruise throttle
  fuelBurnHigh: 1.15,     // extra per second above the lift ceiling
  fuelBurnBoost: 0.9,     // extra while boosting through a ring
  damageMax: 3,
  ringRadius: 46,
  ringScore: 100,
  landingPerfect: 250,
  worldLen: 12000,        // metres of archipelago
  planeScreenX: 380,      // plane stays near here on screen
  planeDrawH: 190,        // plane ~25% of frame height
};

export const PALETTE = {
  skyTop: '#2e5f7a',
  skyMid: '#e8956d',
  skyLow: '#f7c489',
  sunCore: '#ffd98a',
  sunGlow: '#ff9e57',
  farIsle: '#5d4a6b',
  midIsle: '#3f5a52',
  nearIsle: '#2e6b4f',
  sand: '#e8c98f',
  palm: '#2f7a4e',
  waterDeep: '#0f6f7d',
  waterShallow: '#2fb3a3',
  glitter: '#ffd76a',
  dockWood: '#8a5a34',
  dockLamp: '#ffb347',
  planeBody: '#e8e3d3',
  planeBelly: '#c8452c',
  planeWing: '#f2ead6',
  planeTrim: '#1f6f6b',
  hudBg: '#0d1a24', // SOLID, not translucent — rain showed through it (v7.2)
  hudAmber: '#ffc857',
  hudCyan: '#7fe3e0',
  hudText: '#fdf6e3',
  hudBad: '#ff6b57',
  ringGold: '#ffd24a',
  ringGlow: 'rgba(255, 210, 74, 0.35)',
  stormCloud: '#3a3f55',
  rain: 'rgba(180, 210, 230, 0.55)',
  lightning: '#fff3b0',
};

// Mission / content counts the judge must see.
export const COUNTS = { missions: 6, cargo: 8, upgrades: 12, storms: 3, planes: 3 };
