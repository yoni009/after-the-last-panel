export interface AvatarConfig {
  hair: 'messy' | 'swept' | 'braids' | 'undercut';
  outfit: 'student' | 'trench' | 'archivist';
  accessory: 'none' | 'glasses' | 'scarf' | 'cap';
  accent: string;
}

export interface PlayerState {
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  ink: number;
  seals: number;
  sp: number;
  skills: {
    inkSight: boolean;
    silverTongue: boolean;
    masterDrafter: boolean;
  };
  avatar: AvatarConfig;
}

export interface DailyTask {
  id: string;
  text: string;
  progress: number;
  target: number;
  rewardInk: number;
  claimed: boolean;
}

export interface GameState {
  started: boolean;
  player: PlayerState;
  currentLocation: string;
  currentView: string;
  visitedHotspots: string[];
  unlockedLocations: string[];
  inventory: Record<string, number>;
  relationships: Record<string, number>;
  quests: Record<string, { status: 'active' | 'completed' | 'hidden'; steps: Record<string, number> }>;
  collections: string[];
  ownedShop: string[];
  achievements: string[];
  minigameStats: { prBest: number; mfBest: number; spBest: number; prWins: number; mfWins: number; spWins: number };
  daily: { date: string; tasks: DailyTask[] };
  act1Ending: string | null;
  flags: Record<string, boolean>;
}
