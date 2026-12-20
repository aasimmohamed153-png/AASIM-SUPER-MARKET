export type StoreMode = '3d' | 'video';

export type StoreViewPhase = 'exterior' | 'entering' | 'interior';

export interface StoreCameraStop {
  id: string;
  label: string;
  labelTa: string;
  categoryId?: string;
  position: [number, number, number];
  lookAt: [number, number, number];
  hotspotPos?: [number, number, number];
}

export const REAL_STORE_VIDEO_SRC = '/assets/aistudio/asm_video_16633cf4.mp4';
export const REAL_STORE_VIDEO_POSTER = '/assets/aistudio/asm_video_poster.jpg';

export const EXTERIOR_VIEW: {
  position: [number, number, number];
  target: [number, number, number];
} = {
  position: [0.4, 2.35, 11.4],
  target: [0, 2.15, 0],
};

export const ENTRY_WAYPOINT: {
  position: [number, number, number];
  target: [number, number, number];
} = {
  position: [0, 1.65, -2.4],
  target: [0, 1.55, -10.5],
};

export const STORE_STOPS: StoreCameraStop[] = [
  {
    id: 'entrance',
    label: 'Main Aisle',
    labelTa: 'முதன்மை பகுதி',
    position: [0, 1.65, -2.4],
    lookAt: [0, 1.5, -11.5],
  },
  {
    id: 'fresh-produce',
    label: 'Fresh Produce',
    labelTa: 'புதிய காய்கறி',
    categoryId: 'fresh-produce',
    position: [-2.6, 1.6, -3.9],
    lookAt: [-5.3, 1.35, -5.0],
    hotspotPos: [-4.65, 2.35, -5.2],
  },
  {
    id: 'pantry-spices',
    label: 'Pantry & Spices',
    labelTa: 'மளிகை & மசாலா',
    categoryId: 'pantry-spices',
    position: [2.5, 1.6, -4.1],
    lookAt: [5.3, 1.35, -5.4],
    hotspotPos: [4.65, 2.35, -5.2],
  },
  {
    id: 'dairy-bakery',
    label: 'Dairy & Bakery',
    labelTa: 'பால் & பேக்கரி',
    categoryId: 'dairy-bakery',
    position: [-2.4, 1.6, -8.5],
    lookAt: [-5.3, 1.35, -9.8],
    hotspotPos: [-4.65, 2.35, -9.8],
  },
  {
    id: 'beverages-coffee',
    label: 'Beverages & Coffee',
    labelTa: 'காபி & பானங்கள்',
    categoryId: 'beverages-coffee',
    position: [2.4, 1.6, -8.6],
    lookAt: [5.3, 1.35, -9.8],
    hotspotPos: [4.65, 2.35, -9.8],
  },
  {
    id: 'dry-fruits-nuts',
    label: 'Dry Fruits & Nuts',
    labelTa: 'உலர் பழங்கள்',
    categoryId: 'dry-fruits-nuts',
    position: [-1.5, 1.6, -10.8],
    lookAt: [-2.2, 1.45, -14.2],
    hotspotPos: [-2.4, 2.3, -13.6],
  },
  {
    id: 'daily-essentials',
    label: 'Daily Essentials',
    labelTa: 'அன்றாட தேவைகள்',
    categoryId: 'daily-essentials',
    position: [1.5, 1.6, -10.8],
    lookAt: [2.4, 1.45, -14.2],
    hotspotPos: [2.4, 2.3, -13.6],
  },
];

export const CATEGORY_HOTSPOTS = STORE_STOPS.filter(
  (s): s is StoreCameraStop & { categoryId: string; hotspotPos: [number, number, number] } =>
    Boolean(s.categoryId && s.hotspotPos)
);
