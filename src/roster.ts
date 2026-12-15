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
];
