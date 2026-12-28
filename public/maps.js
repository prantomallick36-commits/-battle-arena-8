const WEAPONS = {
  AR:      { id: 'AR',      name: 'Assault Rifle', cd: 10, spd: 14.5, dmg: 14, count: 1, spread: 0.04, clip: 28, rld: 65, range: 65, color: '#fde047', exp: false },
  SMG:     { id: 'SMG',     name: 'Dual SMG',      cd: 6,  spd: 13.5, dmg: 9,  count: 1, spread: 0.11, clip: 40, rld: 60, range: 52, color: '#fb923c', exp: false },
  SHOTGUN: { id: 'SHOTGUN', name: 'Shotgun',       cd: 34, spd: 13.0, dmg: 10, count: 5, spread: 0.24, clip: 6,  rld: 75, range: 28, color: '#facc15', exp: false },
  SNIPER:  { id: 'SNIPER',  name: 'Sniper Rifle',  cd: 48, spd: 23.0, dmg: 68, count: 1, spread: 0.0,  clip: 5,  rld: 85, range: 85, color: '#38bdf8', exp: false },
  LMG:     { id: 'LMG',     name: 'Machine Gun',   cd: 7,  spd: 14.0, dmg: 12, count: 1, spread: 0.08, clip: 50, rld: 95, range: 62, color: '#f87171', exp: false },
  ROCKET:  { id: 'ROCKET',  name: 'Rocket Launcher',cd: 56, spd: 9.5,  dmg: 68, count: 1, spread: 0.02, clip: 3,  rld: 95, range: 80, color: '#ef4444', exp: true  }
};

const MAPS = {
  military: {
    id: 'military',
    name: 'Military Base',
    width: 2200,
    height: 1100,
    sky: ['#1b2821', '#354f3c', '#698269'],
    groundColor: '#3a2f25',
    wallColor: '#455047',
    trimColor: '#768779',
    walls: [
      { x: 0, y: 1056, w: 2200, h: 44, kind: 'dirt' },
      { x: 0, y: 0, w: 2200, h: 28, kind: 'dirt' },
      { x: 0, y: 0, w: 28, h: 1100, kind: 'dirt' },
      { x: 2172, y: 0, w: 28, h: 1100, kind: 'dirt' },
      // ভূগর্ভস্থ সুড়ঙ্গ
      { x: 28, y: 860, w: 320, h: 26, kind: 'stone' },
      { x: 500, y: 860, w: 480, h: 26, kind: 'stone' },
      { x: 1220, y: 860, w: 480, h: 26, kind: 'stone' },
      { x: 1852, y: 860, w: 320, h: 26, kind: 'stone' },
      // বাম ও ডান বেস
      { x: 120, y: 660, w: 260, h: 22 }, { x: 120, y: 470, w: 210, h: 22 }, { x: 330, y: 470, w: 24, h: 120 }, { x: 140, y: 290, w: 180, h: 20 },
      { x: 1820, y: 660, w: 260, h: 22 }, { x: 1870, y: 470, w: 210, h: 22 }, { x: 1846, y: 470, w: 24, h: 120 }, { x: 1880, y: 290, w: 180, h: 20 },
      // মাঝের টাওয়ার
      { x: 560, y: 620, w: 220, h: 22 }, { x: 1420, y: 620, w: 220, h: 22 },
      { x: 930, y: 540, w: 340, h: 24 }, { x: 830, y: 340, w: 540, h: 24 },
      { x: 1060, y: 170, w: 80, h: 170, kind: 'stone' },
      { x: 560, y: 390, w: 160, h: 20 }, { x: 1480, y: 390, w: 160, h: 20 },
      // ক্রেট
      { x: 700, y: 986, w: 66, h: 70, kind: 'crate' }, { x: 1434, y: 986, w: 66, h: 70, kind: 'crate' }, { x: 1070, y: 790, w: 60, h: 70, kind: 'crate' }
    ],
    pickups: [
      { x: 230, y: 635, kind: 'SHOTGUN' }, { x: 1970, y: 635, kind: 'SHOTGUN' },
      { x: 1100, y: 315, kind: 'SNIPER' }, { x: 640, y: 365, kind: 'SMG' },
      { x: 1560, y: 365, kind: 'LMG' }, { x: 1100, y: 1030, kind: 'ROCKET' },
      { x: 220, y: 445, kind: 'MEDKIT' }, { x: 1980, y: 445, kind: 'MEDKIT' },
      { x: 1100, y: 515, kind: 'ARMOR' }, { x: 733, y: 960, kind: 'NADE' }, { x: 1467, y: 960, kind: 'NADE' }
    ],
    spawns: [
      { x: 180, y: 1040, team: 'red' }, { x: 230, y: 650, team: 'red' }, { x: 220, y: 460, team: 'red' }, { x: 650, y: 610, team: 'red' },
      { x: 2020, y: 1040, team: 'blue' }, { x: 1970, y: 650, team: 'blue' }, { x: 1980, y: 460, team: 'blue' }, { x: 1550, y: 610, team: 'blue' }
    ]
  },

  desert: {
    id: 'desert',
    name: 'Desert Battlefield',
    width: 2200,
    height: 1100,
    sky: ['#2b1a4a', '#7a2e6b', '#ffad6b'],
    groundColor: '#c4824a',
    wallColor: '#7c4d3a',
    trimColor: '#ffd166',
    walls: [
      { x: 0, y: 1056, w: 2200, h: 44, kind: 'dirt' },
      { x: 0, y: 0, w: 2200, h: 28, kind: 'dirt' },
      { x: 0, y: 0, w: 28, h: 1100, kind: 'dirt' },
      { x: 2172, y: 0, w: 28, h: 1100, kind: 'dirt' },
      // মরুভূমির মেসা ও ব্রিজ
      { x: 160, y: 780, w: 300, h: 26 }, { x: 1740, y: 780, w: 300, h: 26 },
      { x: 240, y: 540, w: 260, h: 24 }, { x: 1700, y: 540, w: 260, h: 24 },
      { x: 620, y: 680, w: 320, h: 24 }, { x: 1260, y: 680, w: 320, h: 24 },
      { x: 860, y: 460, w: 480, h: 26 }, { x: 1070, y: 486, w: 60, h: 320, kind: 'stone' },
      { x: 560, y: 310, w: 220, h: 22 }, { x: 1420, y: 310, w: 220, h: 22 },
      { x: 960, y: 210, w: 280, h: 22 },
      { x: 480, y: 986, w: 70, h: 70, kind: 'crate' }, { x: 1650, y: 986, w: 70, h: 70, kind: 'crate' },
      { x: 1065, y: 966, w: 70, h: 90, kind: 'crate' }
    ],
    pickups: [
      { x: 310, y: 755, kind: 'SMG' }, { x: 1890, y: 755, kind: 'SMG' },
      { x: 1100, y: 185, kind: 'SNIPER' }, { x: 670, y: 285, kind: 'LMG' }, { x: 1530, y: 285, kind: 'SHOTGUN' },
      { x: 1100, y: 435, kind: 'ROCKET' }, { x: 370, y: 515, kind: 'MEDKIT' }, { x: 1830, y: 515, kind: 'MEDKIT' },
      { x: 780, y: 655, kind: 'ARMOR' }, { x: 1420, y: 655, kind: 'NADE' }
    ],
    spawns: [
      { x: 200, y: 1040, team: 'red' }, { x: 310, y: 760, team: 'red' }, { x: 370, y: 520, team: 'red' }, { x: 700, y: 660, team: 'red' },
      { x: 2000, y: 1040, team: 'blue' }, { x: 1890, y: 760, team: 'blue' }, { x: 1830, y: 520, team: 'blue' }, { x: 1500, y: 660, team: 'blue' }
    ]
  },

  industrial: {
    id: 'industrial',
    name: 'Industrial Zone',
    width: 2200,
    height: 1100,
    sky: ['#141b29', '#25324a', '#485b7a'],
    groundColor: '#333b48',
    wallColor: '#4b5563',
    trimColor: '#38bdf8',
    walls: [
      { x: 0, y: 1056, w: 2200, h: 44, kind: 'stone' },
      { x: 0, y: 0, w: 2200, h: 28, kind: 'stone' },
      { x: 0, y: 0, w: 28, h: 1100, kind: 'stone' },
      { x: 2172, y: 0, w: 28, h: 1100, kind: 'stone' },
      // ফ্যাক্টরি ক্যাটওয়াক
      { x: 80, y: 820, w: 340, h: 22 }, { x: 1780, y: 820, w: 340, h: 22 },
      { x: 120, y: 580, w: 280, h: 22 }, { x: 1800, y: 580, w: 280, h: 22 },
      { x: 160, y: 340, w: 240, h: 22 }, { x: 1800, y: 340, w: 240, h: 22 },
      { x: 520, y: 700, w: 300, h: 22 }, { x: 1380, y: 700, w: 300, h: 22 },
      { x: 540, y: 440, w: 260, h: 22 }, { x: 1400, y: 440, w: 260, h: 22 },
      { x: 900, y: 580, w: 400, h: 24 }, { x: 920, y: 280, w: 360, h: 24 },
      { x: 940, y: 820, w: 320, h: 24 },
      { x: 440, y: 976, w: 80, h: 80, kind: 'crate' }, { x: 1680, y: 976, w: 80, h: 80, kind: 'crate' }
    ],
    pickups: [
      { x: 250, y: 795, kind: 'SHOTGUN' }, { x: 1950, y: 795, kind: 'SHOTGUN' },
      { x: 1100, y: 255, kind: 'SNIPER' }, { x: 670, y: 415, kind: 'LMG' }, { x: 1530, y: 415, kind: 'SMG' },
      { x: 1100, y: 555, kind: 'ROCKET' }, { x: 260, y: 555, kind: 'MEDKIT' }, { x: 1940, y: 555, kind: 'MEDKIT' },
      { x: 1100, y: 795, kind: 'ARMOR' }, { x: 670, y: 675, kind: 'NADE' }, { x: 1530, y: 675, kind: 'NADE' }
    ],
    spawns: [
      { x: 180, y: 1040, team: 'red' }, { x: 250, y: 800, team: 'red' }, { x: 260, y: 560, team: 'red' }, { x: 650, y: 680, team: 'red' },
      { x: 2020, y: 1040, team: 'blue' }, { x: 1950, y: 800, team: 'blue' }, { x: 1940, y: 560, team: 'blue' }, { x: 1550, y: 680, team: 'blue' }
    ]
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MAPS, WEAPONS };
}