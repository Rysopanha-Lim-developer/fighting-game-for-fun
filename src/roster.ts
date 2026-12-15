import type { FighterDef } from './fighter';

export const ROSTER: FighterDef[] = [
  {
    id: 'longwei', name: 'Long Wei', title: 'Iron Dragon', style: 'Kung fu all-rounder',
    maxHp: 1000, walk: 1.4, jump: 7, dmg: 1, reach: 1, speed: 1, bulk: 10, hair: 'topknot',
    palette: { skin: '#e0a070', hair: '#1a1418', top: '#c8202c', trim: '#f0c040', pants: '#222030', belt: '#f0c040', shoes: '#e8e0d0' },
    altPalette: { skin: '#d89868', hair: '#3a2a20', top: '#2050c0', trim: '#e0e0f0', pants: '#302820', belt: '#e0e0f0', shoes: '#302820' },
    ult: {
      name: 'Dragon Ascends', pose: 'uppercut', startup: 8, active: 20, recovery: 26, damage: 280,
      box: { x: 0, y: -60, w: 20, h: 50 }, hitstun: 40, blockstun: 20, push: 3, heavy: true, vx: 2.2, vy: -7.5, hits: 3,
    },
  },
  {
    id: 'meilin', name: 'Mei Lin', title: 'Jade Viper', style: 'Lightning-fast kicks',
    maxHp: 900, walk: 1.8, jump: 7.4, dmg: 0.8, reach: 0.9, speed: 0.8, bulk: 9, hair: 'buns',
    palette: { skin: '#f0b888', hair: '#141018', top: '#18a070', trim: '#f0d060', pants: '#102820', belt: '#f0d060', shoes: '#f0e8d8' },
    altPalette: { skin: '#e8b080', hair: '#2a1020', top: '#8030a0', trim: '#f0a0d0', pants: '#201028', belt: '#f0a0d0', shoes: '#f0e8d8' },
    ult: {
      name: 'Thousand Fangs', pose: 'barrage', startup: 6, active: 36, recovery: 20, damage: 300,
      box: { x: 4, y: -42, w: 22, h: 32 }, hitstun: 20, blockstun: 12, push: 1.2, heavy: true, vx: 1.6, vy: 0, hits: 6,
    },
  },
  {
    id: 'kane', name: 'Kane Vasko', title: 'The Breaker', style: 'Heavy brawler',
    maxHp: 1200, walk: 1.0, jump: 6.2, dmg: 1.3, reach: 0.95, speed: 1.2, bulk: 14, hair: 'buzz',
    palette: { skin: '#c88858', hair: '#4a3020', top: '#d8d4c8', trim: '#a03020', pants: '#3a4a28', belt: '#201810', shoes: '#201810' },
    altPalette: { skin: '#b07848', hair: '#181010', top: '#282830', trim: '#e0c040', pants: '#702020', belt: '#e0c040', shoes: '#101010' },
    ult: {
      name: 'Earthsplitter', pose: 'slam', startup: 16, active: 10, recovery: 30, damage: 340,
      box: { x: -6, y: -24, w: 64, h: 24 }, hitstun: 45, blockstun: 22, push: 5, heavy: true, vx: 0, vy: 0, hits: 1,
    },
  },
  {
    id: 'nyx', name: 'Nyx Sato', title: 'Crimson', style: 'Long-reach striker',
    maxHp: 850, walk: 1.7, jump: 7.2, dmg: 1, reach: 1.35, speed: 0.95, bulk: 9, hair: 'long',
    palette: { skin: '#f0c8a8', hair: '#e0e0f0', top: '#a01830', trim: '#c8c8d8', pants: '#18141c', belt: '#c8c8d8', shoes: '#18141c' },
    altPalette: { skin: '#e8b898', hair: '#301830', top: '#5020a0', trim: '#40e0d0', pants: '#101018', belt: '#40e0d0', shoes: '#101018' },
    ult: {
      name: 'Crimson Eclipse', pose: 'dash', startup: 10, active: 14, recovery: 24, damage: 300,
      box: { x: -4, y: -44, w: 26, h: 40 }, hitstun: 36, blockstun: 18, push: 4, heavy: true, vx: 6, vy: 0, hits: 2,
    },
  },
  {
    id: 'rook', name: 'Rook Hale', title: 'The Bouncer', style: 'Ring giant, unblockable grab',
    maxHp: 1300, walk: 0.9, jump: 5.8, dmg: 1.35, reach: 0.95, speed: 1.25, bulk: 16, hair: 'mohawk',
    palette: { skin: '#8a5a3a', hair: '#e02070', top: '#1a1a1e', trim: '#d0d0d8', pants: '#3a4058', belt: '#c0a030', shoes: '#101010' },
    altPalette: { skin: '#9a6a48', hair: '#20a8e0', top: '#e0e0e0', trim: '#303038', pants: '#3a2a18', belt: '#303038', shoes: '#2a1a10' },
    ult: {
      name: 'Last Call', pose: 'grab', unblockable: true, startup: 6, active: 5, recovery: 32, damage: 360,
      box: { x: 4, y: -44, w: 18, h: 40 }, hitstun: 50, blockstun: 0, push: 5, heavy: true, vx: 0, vy: 0, hits: 1,
    },
  },
  {
    id: 'sable', name: 'Sable Quinn', title: 'Neon Wraith', style: 'Fastest striker, teleports',
    maxHp: 820, walk: 2.0, jump: 7.6, dmg: 0.85, reach: 0.95, speed: 0.8, bulk: 9, hair: 'hood',
    palette: { skin: '#e8c0a0', hair: '#202838', top: '#2a3244', trim: '#30f0e0', pants: '#181c26', belt: '#30f0e0', shoes: '#101418' },
    altPalette: { skin: '#e0b898', hair: '#3a1430', top: '#4a1c40', trim: '#ff40a0', pants: '#200c1c', belt: '#ff40a0', shoes: '#140810' },
    ult: {
      name: 'Vanishing Strike', pose: 'teleport', startup: 14, active: 8, recovery: 18, damage: 290,
      box: { x: 2, y: -44, w: 22, h: 38 }, hitstun: 40, blockstun: 18, push: 3.5, heavy: true, vx: 0, vy: 0, hits: 2,
    },
  },
  {
    id: 'hushen', name: 'Hu Shen', title: 'Old Tiger', style: 'Old master, full-screen beam',
    maxHp: 950, walk: 1.1, jump: 6.6, dmg: 1.1, reach: 1.1, speed: 1.1, bulk: 11, hair: 'beard',
    palette: { skin: '#d8a878', hair: '#f0f0f0', top: '#e08020', trim: '#8a2010', pants: '#e08020', belt: '#8a2010', shoes: '#3a2a1a' },
    altPalette: { skin: '#c89868', hair: '#c8c8d0', top: '#40608a', trim: '#e0e0e0', pants: '#40608a', belt: '#e0e0e0', shoes: '#1a1a2a' },
    ult: {
      name: 'Tiger Roar', pose: 'beam', startup: 14, active: 24, recovery: 26, damage: 300,
      box: { x: 12, y: -44, w: 190, h: 20 }, hitstun: 24, blockstun: 14, push: 2, heavy: true, vx: 0, vy: 0, hits: 4,
    },
  },
  {
    id: 'ryn', name: 'Ryn Vex', title: 'Hellcat', style: 'Fire dancer, spinning attacks',
    maxHp: 880, walk: 1.6, jump: 7.4, dmg: 1.05, reach: 1.05, speed: 0.9, bulk: 9, hair: 'horns',
    palette: { skin: '#e8b8a0', hair: '#c81e1e', top: '#1c1416', trim: '#ff6a10', pants: '#2a0a0a', belt: '#ff6a10', shoes: '#1c1416' },
    altPalette: { skin: '#e0b098', hair: '#e8e8f4', top: '#2c0c3c', trim: '#b040ff', pants: '#160620', belt: '#b040ff', shoes: '#160620' },
    ult: {
      name: 'Inferno Spiral', pose: 'spin', startup: 6, active: 30, recovery: 22, damage: 300,
      box: { x: -20, y: -46, w: 44, h: 44 }, hitstun: 22, blockstun: 12, push: 1.5, heavy: true, vx: 2.4, vy: 0, hits: 5,
    },
  },
];
