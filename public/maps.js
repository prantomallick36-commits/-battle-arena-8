const WEAPONS_3D = {
  PISTOL: { id: 'PISTOL', name: 'Pistol',     cost: 0,    cd: 260,  dmg: 22, hs: 48,  clip: 12, rld: 1200, spread: 0.015, auto: false, range: 70 },
  SMG:    { id: 'SMG',    name: 'MP5 SMG',    cost: 1200, cd: 95,   dmg: 18, hs: 36,  clip: 30, rld: 1400, spread: 0.032, auto: true,  range: 60 },
  AK47:   { id: 'AK47',   name: 'AK-47',      cost: 2400, cd: 125,  dmg: 32, hs: 100, clip: 25, rld: 1600, spread: 0.022, auto: true,  range: 90 },
  SNIPER: { id: 'SNIPER', name: 'AWP Sniper', cost: 4200, cd: 1100, dmg: 95, hs: 200, clip: 5,  rld: 2000, spread: 0.002, auto: false, range: 140 }
};

// x, y, z হলো বক্সের কেন্দ্রবিন্দু; w, h, d হলো প্রস্থ, উচ্চতা ও গভীরতা
const MAP_3D = {
  name: 'Chowrasta & Press Road',
  size: 76,
  sites: [
    { id: 'A', name: 'Site A: Press Gate', x: -18, y: 0, z: -18, r: 4.5 },
    { id: 'B', name: 'Site B: Chowrasta',  x: 18,  y: 0, z: 16,  r: 4.5 }
  ],
  spawns: {
    red:  [{ x: -28, y: 0, z: 26 }, { x: -25, y: 0, z: 28 }, { x: -30, y: 0, z: 22 }, { x: -22, y: 0, z: 28 }],
    blue: [{ x: 28,  y: 0, z: -26 }, { x: 25,  y: 0, z: -28 }, { x: 30,  y: 0, z: -22 }, { x: 22,  y: 0, z: -28 }]
  },
  boxes: [
    // সীমানা দেয়াল
    { x: 0,   y: 3, z: -38, w: 76, h: 6, d: 2, color: 0x52525b },
    { x: 0,   y: 3, z: 38,  w: 76, h: 6, d: 2, color: 0x52525b },
    { x: -38, y: 3, z: 0,   w: 2,  h: 6, d: 76, color: 0x52525b },
    { x: 38,  y: 3, z: 0,   w: 2,  h: 6, d: 76, color: 0x52525b },

    // মাঝের বড় বিল্ডিং (Press Club & Metro)
    { x: 0,   y: 3.5, z: 0,   w: 10, h: 7, d: 8,  color: 0xd97706, label: 'PRESS CLUB' },
    { x: -12, y: 2.5, z: 0,   w: 4,  h: 5, d: 10, color: 0x64748b },
    { x: 12,  y: 2.5, z: 0,   w: 4,  h: 5, d: 10, color: 0x64748b },

    // Site A (Press Gate) এলাকা
    { x: -20, y: 3,   z: -8,  w: 8,  h: 6, d: 3,  color: 0x0f766e, label: 'METRO GATE' },
    { x: -26, y: 2,   z: -18, w: 3,  h: 4, d: 8,  color: 0x991b1b },
    { x: -15, y: 0.9, z: -15, w: 2.2,h: 1.8,d: 2.2,color: 0xb45309 },
    { x: -18, y: 0.9, z: -24, w: 3,  h: 1.8,d: 1.6,color: 0x475569 },

    // Site B (Chowrasta) এলাকা
    { x: 20,  y: 3,   z: 6,   w: 8,  h: 6, d: 3,  color: 0x1d4ed8, label: 'CHOWRASTA' },
    { x: 26,  y: 2,   z: 16,  w: 3,  h: 4, d: 8,  color: 0x15803d, label: 'CHAA STALL' },
    { x: 14,  y: 0.9, z: 14,  w: 2.4,h: 1.8,d: 2.4,color: 0xb45309 },
    { x: 18,  y: 0.9, z: 22,  w: 3,  h: 1.8,d: 1.6,color: 0x475569 },

    // রাস্তার কভার ও ক্রেট (যেগুলোর ওপর লাফ দিয়ে ওঠা যাবে)
    { x: 0,   y: 0.7, z: -14, w: 4,  h: 1.4, d: 1.6, color: 0xdc2626 },
    { x: 0,   y: 0.7, z: 14,  w: 4,  h: 1.4, d: 1.6, color: 0xdc2626 },
    { x: -12, y: 0.8, z: 18,  w: 2.5,h: 1.6, d: 2.5, color: 0xa16207 },
    { x: 12,  y: 0.8, z: -18, w: 2.5,h: 1.6, d: 2.5, color: 0xa16207 },
    { x: -6,  y: 1.5, z: -6,  w: 2.2,h: 3.0, d: 2.2, color: 0x334155 },
    { x: 6,   y: 1.5, z: 6,   w: 2.2,h: 3.0, d: 2.2, color: 0x334155 }
  ]
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { WEAPONS_3D, MAP_3D };
}