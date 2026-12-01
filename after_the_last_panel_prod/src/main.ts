import './styles/main.css';
import { persistence } from './services/persistence';
import { monetization } from './services/monetization';

// Launch Kit Entry Point — Modular TypeScript Build
// Use persistence.syncToCloud(...) and monetization.openCheckout(...) when env keys are configured.
void persistence;
void monetization;

(() => {
  'use strict';


  /* =========================================================
     1. WEB AUDIO SYNTHESIZER (Zero external sound files)
     ========================================================= */
  const AudioEngine = {
    ctx: null,
    musicEnabled: false,
    sfxEnabled: true,
    volume: 0.45,
    musicTimer: null,
    noteIdx: 0,
    scale: [261.63, 293.66, 311.13, 392.00, 415.30, 523.25, 415.30, 392.00], // C minor melancholic

    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    toggleMusic(force?: boolean) {
      this.init();
      this.musicEnabled = typeof force === 'boolean' ? force : !this.musicEnabled;
      if (this.musicEnabled) {
        this.startMusicLoop();
      } else {
        this.stopMusicLoop();
      }
      this.updateButtons();
    },

    startMusicLoop() {
      this.stopMusicLoop();
      if (!this.ctx || !this.musicEnabled) return;
      const playStep = () => {
        if (!this.musicEnabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const freq = this.scale[this.noteIdx % this.scale.length];
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.05 * this.volume, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 1.4);
        this.noteIdx++;
      };
      playStep();
      this.musicTimer = setInterval(playStep, 1250);
    },

    stopMusicLoop() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    },

    playSFX(type) {
      if (!this.sfxEnabled) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      const v = 0.12 * this.volume;

      if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.06);
        gain.gain.setValueAtTime(v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now); osc.stop(now + 0.08);
      } else if (type === 'page') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
        gain.gain.setValueAtTime(v * 0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now); osc.stop(now + 0.14);
      } else if (type === 'reward') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.09);
        osc.frequency.setValueAtTime(783.99, now + 0.18);
        gain.gain.setValueAtTime(v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now); osc.stop(now + 0.38);
      } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.linearRampToValueAtTime(120, now + 0.16);
        gain.gain.setValueAtTime(v * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now); osc.stop(now + 0.19);
      }
    },

    updateButtons() {
      const btn = document.getElementById('btn-audio-toggle');
      if (btn) btn.textContent = this.musicEnabled ? '🔊' : '🔇';
    }
  };

  /* =========================================================
     2. PERSISTENCE & FUTURE BACKEND/PAYMENT ARCHITECTURE
     ========================================================= */
  const STORAGE_KEY = 'after_the_last_panel_save_v1';

  const BackendAdapter = {
    mode: 'LOCAL_PROTOTYPE',
    saveState(state) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch (e) {
        return false;
      }
    },
    loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },
    clearState() {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
    }
  };

  /* =========================================================
     3. GAME DATA: LOCATIONS, CHARACTERS, QUESTS, ITEMS, SHOP
     ========================================================= */
  const IMAGES = {
    title: './assets/title.webp',
    station: './assets/station.webp',
    alley: './assets/alley.webp',
    bookstore: './assets/bookstore.webp',
    rooftop: './assets/rooftop.webp',
    margin: './assets/margin.webp',
    ren: './assets/ren.webp',
    mio: './assets/mio.webp',
    kuroha: './assets/kuroha.webp',
    sora: './assets/sora.webp'
  };

  const CHARACTERS: Record<string, any> = {
    ren: {
      id: 'ren',
      name: 'Ren',
      title: 'The Timeless Conductor',
      img: IMAGES.ren,
      personality: 'Calm, dryly humorous, quietly carrying the memory of the last train.',
      favGift: 'item_ticket',
      location: 'station'
    },
    mio: {
      id: 'mio',
      name: 'Mio',
      title: 'The Poster Painter',
      img: IMAGES.mio,
      personality: 'Energetic, competitive, believes fresh ink can mend broken chapters.',
      favGift: 'item_soda',
      location: 'alley'
    },
    kuroha: {
      id: 'kuroha',
      name: 'Kuroha',
      title: 'The Midnight Archivist',
      img: IMAGES.kuroha,
      personality: 'Quiet, sharp-eyed, guards unfinished manuscripts with fierce precision.',
      favGift: 'item_sketchbook',
      location: 'bookstore'
    },
    sora: {
      id: 'sora',
      name: 'Sora',
      title: 'The Rooftop Stargazer',
      img: IMAGES.sora,
      personality: 'Poetic, slightly awkward, remembers scenes before they are drawn.',
      favGift: 'item_poem',
      location: 'rooftop'
    }
  };

  const LOCATIONS: Record<string, any> = {
    station: {
      id: 'station',
      name: 'Platform 0: The Unfinished Station',
      shortName: 'Platform 0',
      subtitle: 'Where the 11:59 train stopped mid-sentence.',
      img: IMAGES.station,
      fx: 'rain',
      unlockLevel: 1,
      mapPos: { x: 18, y: 66 },
      hotspots: [
        { id: 'hs_ren', label: 'Ren (Conductor)', icon: '🎩', x: 64, y: 55, type: 'npc', npcId: 'ren' },
        { id: 'hs_booth', label: 'Ticket Booth', icon: '🎫', x: 56, y: 42, type: 'action', action: 'station_booth' },
        { id: 'hs_poster', label: 'Timetable Poster', icon: '📜', x: 86, y: 38, type: 'action', action: 'station_poster' },
        { id: 'hs_bench', label: 'Wooden Bench', icon: '🪑', x: 81, y: 74, type: 'action', action: 'station_bench' }
      ]
    },
    alley: {
      id: 'alley',
      name: 'Inkwell Alley & Poster Wall',
      shortName: 'Inkwell Alley',
      subtitle: 'Peeling flyers from stories that never aired.',
      img: IMAGES.alley,
      fx: 'sparks',
      unlockLevel: 1,
      mapPos: { x: 40, y: 42 },
      hotspots: [
        { id: 'hs_mio', label: 'Mio (Painter)', icon: '🖌️', x: 34, y: 64, type: 'npc', npcId: 'mio' },
        { id: 'hs_vending', label: 'Drink Machine', icon: '🥤', x: 73, y: 56, type: 'action', action: 'alley_vending' },
        { id: 'hs_wall', label: 'Shadow Poster Wall', icon: '🕯️', x: 88, y: 46, type: 'action', action: 'alley_wall' },
        { id: 'hs_cat', label: 'Ink-Spotted Cat', icon: '🐈', x: 22, y: 80, type: 'action', action: 'alley_cat' }
      ]
    },
    bookstore: {
      id: 'bookstore',
      name: "Kuroha's Midnight Bookstore",
      shortName: 'Midnight Books',
      subtitle: 'Every shelf holds a draft someone was afraid to finish.',
      img: IMAGES.bookstore,
      fx: 'dust',
      unlockLevel: 1,
      mapPos: { x: 64, y: 62 },
      hotspots: [
        { id: 'hs_kuroha', label: 'Kuroha (Archivist)', icon: '👓', x: 42, y: 60, type: 'npc', npcId: 'kuroha' },
        { id: 'hs_desk', label: 'Reading Desk', icon: '📖', x: 46, y: 72, type: 'action', action: 'bookstore_desk' },
        { id: 'hs_case', label: 'Locked Glass Case', icon: '🔒', x: 62, y: 69, type: 'action', action: 'bookstore_case' },
        { id: 'hs_ladder', label: 'Upper Shelf', icon: '🪜', x: 18, y: 48, type: 'action', action: 'bookstore_shelf' }
      ]
    },
    rooftop: {
      id: 'rooftop',
      name: 'Rooftop Under Paper Stars',
      shortName: 'Paper Rooftop',
      subtitle: 'Above the inked skyline, constellations still move.',
      img: IMAGES.rooftop,
      fx: 'stars',
      unlockLevel: 2,
      mapPos: { x: 52, y: 20 },
      hotspots: [
        { id: 'hs_sora', label: 'Sora (Stargazer)', icon: '🧣', x: 64, y: 62, type: 'npc', npcId: 'sora' },
        { id: 'hs_telescope', label: 'Brass Telescope', icon: '🔭', x: 42, y: 62, type: 'action', action: 'rooftop_telescope' },
        { id: 'hs_plane', label: 'Paper Airplane', icon: '✈️', x: 56, y: 76, type: 'action', action: 'rooftop_plane' },
        { id: 'hs_tower', label: 'Water Tower', icon: '💧', x: 90, y: 34, type: 'action', action: 'rooftop_tower' }
      ]
    },
    margin: {
      id: 'margin',
      name: 'The Margin (Hidden Sanctum)',
      shortName: 'The Margin',
      subtitle: 'The white space outside the final frame.',
      img: IMAGES.margin,
      fx: 'glyphs',
      unlockLevel: 3,
      requiresSecret: true,
      mapPos: { x: 84, y: 32 },
      hotspots: [
        { id: 'hs_final_page', label: 'The Final Blank Page', icon: '✦', x: 44, y: 58, type: 'action', action: 'margin_finale' },
        { id: 'hs_altar', label: 'Ink River Altar', icon: '🌊', x: 74, y: 68, type: 'action', action: 'margin_altar' },
        { id: 'hs_echoes', label: 'Gathered Companions', icon: '👥', x: 22, y: 66, type: 'action', action: 'margin_companions' }
      ]
    }
  };

  const ITEMS: Record<string, any> = {
    item_ticket: { id: 'item_ticket', name: 'Punched 11:59 Ticket', type: 'Key Item', desc: 'A cardstock train ticket stamped with no destination.', icon: '🎫', rarity: 'rare' },
    item_gear: { id: 'item_gear', name: 'Brass Pocket Gear', type: 'Trinket', desc: 'Stopped ticking the moment the final chapter froze.', icon: '⚙️', rarity: 'common' },
    item_soda: { id: 'item_soda', name: 'Warm Melon Soda', type: 'Gift', desc: 'Sweet, fizzy, and somehow still warm from the alley machine.', icon: '🥤', rarity: 'common' },
    item_sketchbook: { id: 'item_sketchbook', name: 'First Edition Sketchbook', type: 'Relic', desc: 'Contains rough pencil layouts of a city that looks just like this one.', icon: '📓', rarity: 'secret' },
    item_poem: { id: 'item_poem', name: "Sora's Draft Poem", type: 'Gift', desc: 'Folded into a paper airplane. Smells faintly of ozone and ink.', icon: '✈️', rarity: 'rare' },
    item_stamp: { id: 'item_stamp', name: 'Crimson Margin Stamp', type: 'Secret', desc: 'An editor seal used to approve or rewrite unfinished pages.', icon: '🧧', rarity: 'mythic' }
  };

  const COLLECTIONS = [
    { id: 'col_cover', name: 'Beyond the Last Panel', category: 'Illustration', rarity: 'rare', img: IMAGES.title, desc: 'Key visual of the traveler gazing at floating manga frames.', unlockHint: 'Unlocked on starting your journey.' },
    { id: 'col_station', name: 'Platform 0 in Rain', category: 'Illustration', rarity: 'common', img: IMAGES.station, desc: 'The midnight station where every story pauses.', unlockHint: 'Visit Platform 0.' },
    { id: 'col_alley', name: 'Neon & Peeling Ink', category: 'Illustration', rarity: 'common', img: IMAGES.alley, desc: 'Inkwell Alley after a summer downpour.', unlockHint: 'Visit Inkwell Alley.' },
    { id: 'col_bookstore', name: 'The Midnight Stacks', category: 'Illustration', rarity: 'rare', img: IMAGES.bookstore, desc: 'Kuroha’s archive of unpublished chapters.', unlockHint: 'Visit Midnight Bookstore.' },
    { id: 'col_rooftop', name: 'Constellation of Drafts', category: 'Illustration', rarity: 'rare', img: IMAGES.rooftop, desc: 'Where Sora watches unwritten panels drift across the sky.', unlockHint: 'Unlock Rooftop.' },
    { id: 'col_margin', name: 'The White Margin', category: 'Illustration', rarity: 'mythic', img: IMAGES.margin, desc: 'The sanctum beneath the page borders.', unlockHint: 'Unlock The Margin.' },
    { id: 'col_cat_badge', name: 'Keeper of Ink-Cats', category: 'Badge', rarity: 'secret', img: IMAGES.mio, desc: 'Earned by befriending the ink-spotted stray in the alley.', unlockHint: 'Secret interaction in Inkwell Alley.' },
    { id: 'col_unnumbered', name: 'The Unnumbered Page', category: 'Secret', rarity: 'mythic', img: IMAGES.kuroha, desc: 'A lost page proving the author left the ending open for you.', unlockHint: 'Complete Hidden Quest: The Unnumbered Page.' }
  ];

  const SHOP_ITEMS = [
    { id: 'shop_outfit_coat', name: 'Midnight Trench', category: 'Outfits', price: 60, rarity: 'rare', desc: 'A crisp charcoal-and-crimson coat worn by Margin Walkers.', preview: '🧥', type: 'outfit', value: 'trench' },
    { id: 'shop_outfit_archive', name: 'Archivist Vest', category: 'Outfits', price: 85, rarity: 'secret', desc: 'Tailored vest with brass buttons from Kuroha’s collection.', preview: '🦺', type: 'outfit', value: 'archivist' },
    { id: 'shop_acc_glasses', name: 'Round Ink Glasses', category: 'Accessories', price: 45, rarity: 'common', desc: 'Sharpens your silhouette with scholarly focus.', preview: '👓', type: 'accessory', value: 'glasses' },
    { id: 'shop_acc_scarf', name: 'Starlight Scarf', category: 'Accessories', price: 55, rarity: 'rare', desc: 'A woven indigo scarf favored by rooftop stargazers.', preview: '🧣', type: 'accessory', value: 'scarf' },
    { id: 'shop_acc_cap', name: 'Conductor Cap', category: 'Accessories', price: 90, rarity: 'secret', desc: 'Ceremonial peaked cap from Platform 0.', preview: '🎩', type: 'accessory', value: 'cap' },
    { id: 'shop_color_indigo', name: 'Deep Indigo Ink', category: 'Ink Themes', price: 40, rarity: 'common', desc: 'Shifts UI & avatar accents to midnight indigo.', preview: '💠', type: 'accent', value: '#27325B' },
    { id: 'shop_color_gold', name: 'Gilded Margin Ink', category: 'Ink Themes', price: 110, rarity: 'mythic', desc: 'Warm gold-leaf ink accents for collectors.', preview: '✨', type: 'accent', value: '#C28E36' },
    { id: 'shop_gift_soda', name: 'Melon Soda (Gift)', category: 'Consumables', price: 15, rarity: 'common', desc: 'A refreshing gift for characters.', preview: '🥤', type: 'gift', value: 'item_soda' }
  ];

  const QUEST_DEFS = [
    {
      id: 'q_main_1',
      category: 'Main',
      title: 'Ticket to Nowhere',
      desc: 'The 11:59 train is frozen at Platform 0. Speak with Ren, inspect the Ticket Booth, and reconstruct the missing Prologue panels.',
      objectives: [
        { id: 'talk_ren', text: 'Speak with Ren at Platform 0', target: 1 },
        { id: 'inspect_booth', text: 'Inspect the Ticket Booth', target: 1 },
        { id: 'win_pr_1', text: 'Complete Panel Reconstruction (Ch. 1)', target: 1 }
      ],
      rewards: { xp: 80, ink: 50, seals: 1 }
    },
    {
      id: 'q_main_2',
      category: 'Main',
      title: 'Ink in the Stacks',
      desc: 'Kuroha guards the city’s unfinished drafts. Visit the Midnight Bookstore and prove your focus at the Reading Desk.',
      objectives: [
        { id: 'talk_kuroha', text: 'Meet Kuroha in Midnight Bookstore', target: 1 },
        { id: 'win_mf_1', text: 'Clear Memory Fragments (Level 1)', target: 1 }
      ],
      rewards: { xp: 90, ink: 60, seals: 1 }
    },
    {
      id: 'q_main_3',
      category: 'Main',
      title: 'The Painted Alley',
      desc: 'Mio says shadows are swallowing the posters in Inkwell Alley. Shine your lantern across the Shadow Poster Wall.',
      objectives: [
        { id: 'talk_mio', text: 'Speak with Mio in Inkwell Alley', target: 1 },
        { id: 'win_sp_1', text: 'Solve Shadow Puzzle (Stage 1)', target: 1 }
      ],
      rewards: { xp: 100, ink: 70, seals: 1 }
    },
    {
      id: 'q_side_1',
      category: 'Side',
      title: 'Thirst Between Panels',
      desc: 'Grab a Warm Melon Soda from the Inkwell Alley vending machine and share it with Mio or Sora.',
      objectives: [
        { id: 'get_soda', text: 'Obtain Warm Melon Soda', target: 1 },
        { id: 'give_gift', text: 'Give a gift during character dialogue', target: 1 }
      ],
      rewards: { xp: 65, ink: 45, seals: 0 }
    },
    {
      id: 'q_explore_1',
      category: 'Exploration',
      title: 'Streetlight Scavenger',
      desc: 'Explore the city’s illustrated corners. Inspect at least 8 distinct hotspots across any locations.',
      objectives: [
        { id: 'visit_hotspots', text: 'Inspect 8 unique hotspots', target: 8 }
      ],
      rewards: { xp: 85, ink: 60, seals: 1 }
    },
    {
      id: 'q_hidden_1',
      category: 'Hidden',
      title: 'The Unnumbered Page',
      desc: 'A secret thread woven through the city: befriend the Ink-Spotted Cat, search the Bookstore’s Upper Shelf, and inspect the Rooftop Water Tower.',
      objectives: [
        { id: 'cat_clue', text: 'Befriend the Ink-Spotted Cat', target: 1 },
        { id: 'shelf_clue', text: 'Search the Upper Shelf in Bookstore', target: 1 },
        { id: 'tower_clue', text: 'Inspect the Rooftop Water Tower', target: 1 }
      ],
      rewards: { xp: 150, ink: 120, seals: 2, item: 'item_stamp', col: 'col_unnumbered' }
    },
    {
      id: 'q_main_4',
      category: 'Main',
      title: 'After the Last Panel',
      desc: 'Reach Level 3 and collect 3 Starlight Seals to unlock The Margin. Step into the white space and decide the fate of Act I.',
      objectives: [
        { id: 'unlock_margin', text: 'Unlock The Margin (Lv.3 & 3 Seals)', target: 1 },
        { id: 'finish_act1', text: 'Reach the Final Blank Page in The Margin', target: 1 }
      ],
      rewards: { xp: 200, ink: 150, seals: 2 }
    }
  ];

  const ACHIEVEMENTS = [
    { id: 'ach_first_step', name: 'First Ink Stroke', desc: 'Complete your first quest.', icon: '✒️' },
    { id: 'ach_puzzle_trio', name: 'Master of Frames', desc: 'Win all 3 distinct mini-games at least once.', icon: '🎲' },
    { id: 'ach_collector', name: 'Archivist Eye', desc: 'Unlock 5+ items in the Collection Gallery.', icon: '🖼️' },
    { id: 'ach_shopper', name: 'Dressed for the Margin', desc: 'Purchase an item from the Ink Shop.', icon: '🛍️' },
    { id: 'ach_act1', name: 'Beyond the Last Panel', desc: 'Complete Act I in The Margin.', icon: '✦' }
  ];

  /* =========================================================
     4. GAME STATE & INITIALIZATION
     ========================================================= */
  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function createDefaultState(): any {
    const qProgress: Record<string, any> = {};
    QUEST_DEFS.forEach(q => {
      qProgress[q.id] = {
        status: q.category === 'Hidden' ? 'hidden' : 'active',
        steps: {}
      };
      q.objectives.forEach(o => { qProgress[q.id].steps[o.id] = 0; });
    });

    return {
      started: false,
      player: {
        name: 'Haru',
        level: 1,
        xp: 0,
        xpToNext: 100,
        ink: 35,
        seals: 0,
        sp: 1,
        skills: { inkSight: false, silverTongue: false, masterDrafter: false },
        avatar: {
          hair: 'messy',
          outfit: 'student',
          accessory: 'none',
          accent: '#B8293D'
        }
      },
      currentLocation: 'station',
      currentView: 'explore',
      visitedHotspots: [],
      unlockedLocations: ['station', 'alley', 'bookstore'],
      inventory: { item_gear: 0 },
      relationships: { ren: 10, mio: 10, kuroha: 10, sora: 10 },
      quests: qProgress,
      collections: ['col_cover', 'col_station'],
      ownedShop: [],
      achievements: [],
      minigameStats: { prBest: 0, mfBest: 0, spBest: 0, prWins: 0, mfWins: 0, spWins: 0 },
      daily: {
        date: getTodayKey(),
        tasks: [
          { id: 'd_hs', text: 'Inspect 3 hotspots today', progress: 0, target: 3, rewardInk: 30, claimed: false },
          { id: 'd_mg', text: 'Win 1 mini-game today', progress: 0, target: 1, rewardInk: 40, claimed: false },
          { id: 'd_dlg', text: 'Talk to 2 characters today', progress: 0, target: 2, rewardInk: 25, claimed: false }
        ]
      },
      act1Ending: null,
      flags: {}
    };
  }

  let state: any = createDefaultState();

  function syncDailyDate() {
    const today = getTodayKey();
    if (!state.daily || state.daily.date !== today) {
      state.daily = {
        date: today,
        tasks: [
          { id: 'd_hs', text: 'Inspect 3 hotspots today', progress: 0, target: 3, rewardInk: 30, claimed: false },
          { id: 'd_mg', text: 'Win 1 mini-game today', progress: 0, target: 1, rewardInk: 40, claimed: false },
          { id: 'd_dlg', text: 'Talk to 2 characters today', progress: 0, target: 2, rewardInk: 25, claimed: false }
        ]
      };
    }
  }

  function save() {
    BackendAdapter.saveState(state);
    updateHUD();
  }

  /* =========================================================
     5. PROGRESSION, QUESTS, TOASTS & AVATAR SVG
     ========================================================= */
  function toast(msg) {
    const stack = document.getElementById('toast-stack');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function renderAvatarSVG(av, size = 64) {
    const accent = av.accent || '#B8293D';
    const hairPaths = {
      messy: '<path d="M22 38 C18 20, 34 12, 50 14 C68 12, 82 22, 78 38 L74 32 L68 38 L60 28 L50 36 L40 28 L30 37 Z" fill="#111"/>',
      swept: '<path d="M22 40 C20 18, 42 10, 62 15 C78 18, 80 32, 76 42 C66 26, 40 24, 22 40 Z" fill="#111"/>',
      braids: '<path d="M24 38 C22 16, 40 12, 50 12 C60 12, 78 16, 76 38 Z" fill="#111"/><rect x="20" y="38" width="8" height="32" rx="4" fill="#111"/><rect x="72" y="38" width="8" height="32" rx="4" fill="#111"/>',
      undercut: '<path d="M26 34 C28 14, 72 14, 74 34 C65 24, 35 24, 26 34 Z" fill="#111"/>'
    };
    const outfitPaths = {
      student: `<path d="M24 96 L30 68 L70 68 L76 96 Z" fill="#23232A" stroke="#111" stroke-width="2.5"/><path d="M44 68 L50 84 L56 68 Z" fill="#F6F1E7"/><path d="M48 70 L52 70 L50 84 Z" fill="${accent}"/>`,
      trench: `<path d="M20 96 L28 65 L72 65 L80 96 Z" fill="#111" stroke="#111" stroke-width="2.5"/><path d="M34 65 L50 88 L66 65" fill="none" stroke="${accent}" stroke-width="3"/>`,
      archivist: `<path d="M24 96 L30 68 L70 68 L76 96 Z" fill="#F6F1E7" stroke="#111" stroke-width="2.5"/><path d="M34 68 L34 96 M66 68 L66 96" stroke="#111" stroke-width="2.5"/><rect x="38" y="68" width="24" height="28" fill="${accent}" opacity="0.85"/>`
    };
    const accPaths = {
      none: '',
      glasses: '<circle cx="41" cy="46" r="6.5" fill="none" stroke="#111" stroke-width="2"/><circle cx="59" cy="46" r="6.5" fill="none" stroke="#111" stroke-width="2"/><line x1="47.5" y1="46" x2="52.5" y2="46" stroke="#111" stroke-width="2"/>',
      scarf: `<path d="M32 66 Q50 75 68 66 L68 74 Q50 82 32 74 Z" fill="${accent}" stroke="#111" stroke-width="2"/>`,
      cap: `<path d="M24 26 L76 26 L70 12 L30 12 Z" fill="#111"/><rect x="20" y="24" width="60" height="5" rx="2" fill="${accent}" stroke="#111" stroke-width="1.5"/>`
    };
    return `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}" style="background:#EAE2D2;border:2px solid #111;display:block;">
        <circle cx="50" cy="46" r="22" fill="#FFFDF9" stroke="#111" stroke-width="2.5"/>
        <circle cx="41" cy="46" r="2.6" fill="#111"/>
        <circle cx="59" cy="46" r="2.6" fill="#111"/>
        <path d="M44 57 Q50 61 56 57" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round"/>
        ${hairPaths[av.hair] || hairPaths.messy}
        ${outfitPaths[av.outfit] || outfitPaths.student}
        ${accPaths[av.accessory] || ''}
      </svg>
    `;
  }

  function grantRewards({ xp = 0, ink = 0, seals = 0, item = null, col = null }) {
    const mult = state.player.skills.masterDrafter ? 1.3 : 1;
    const actualInk = Math.round(ink * mult);

    state.player.xp += xp;
    state.player.ink += actualInk;
    state.player.seals += seals;

    while (state.player.xp >= state.player.xpToNext) {
      state.player.xp -= state.player.xpToNext;
      state.player.level += 1;
      state.player.sp += 1;
      state.player.xpToNext = Math.round(state.player.xpToNext * 1.35);
      AudioEngine.playSFX('reward');
      toast(`LEVEL UP! You reached Level ${state.player.level} (+1 Skill Point)`);
      if (state.player.level >= 2 && !state.unlockedLocations.includes('rooftop')) {
        state.unlockedLocations.push('rooftop');
        toast('New Location Unlocked: Rooftop Under Paper Stars!');
      }
    }

    if (item && ITEMS[item]) {
      state.inventory[item] = (state.inventory[item] || 0) + 1;
      toast(`Item Acquired: ${ITEMS[item].name}`);
    }
    if (col && !state.collections.includes(col)) {
      state.collections.push(col);
      toast(`Gallery Unlocked: ${COLLECTIONS.find(c => c.id === col)?.name || col}`);
    }

    checkMarginUnlock();
    checkAchievements();
    save();
  }

  function checkMarginUnlock() {
    if (
      !state.unlockedLocations.includes('margin') &&
      state.player.level >= 3 &&
      state.player.seals >= 3
    ) {
      state.unlockedLocations.push('margin');
      advanceQuest('q_main_4', 'unlock_margin', 1);
      toast('THE MARGIN UNLOCKED! Open the World Map to enter.');
    }
  }

  function advanceQuest(questId, objId, amount = 1) {
    const qDef = QUEST_DEFS.find(q => q.id === questId);
    const qState = state.quests[questId];
    if (!qDef || !qState) return;
    if (qState.status === 'completed') return;
    if (qState.status === 'hidden') qState.status = 'active';

    const objDef = qDef.objectives.find(o => o.id === objId);
    if (!objDef) return;
    const prev = qState.steps[objId] || 0;
    if (prev >= objDef.target) return;

    qState.steps[objId] = Math.min(objDef.target, prev + amount);

    // Check completion
    const allDone = qDef.objectives.every(o => (qState.steps[o.id] || 0) >= o.target);
    if (allDone) {
      qState.status = 'completed';
      AudioEngine.playSFX('reward');
      toast(`Quest Complete: ${qDef.title}!`);
      grantRewards(qDef.rewards);
    } else {
      save();
    }
  }

  function advanceDaily(dailyId, amount = 1) {
    syncDailyDate();
    const t = state.daily.tasks.find(x => x.id === dailyId);
    if (!t || t.claimed) return;
    t.progress = Math.min(t.target, t.progress + amount);
    if (t.progress >= t.target && !t.claimed) {
      t.claimed = true;
      state.player.ink += t.rewardInk;
      AudioEngine.playSFX('reward');
      toast(`Daily Challenge Complete! +${t.rewardInk} Ink Drops`);
    }
    save();
  }

  function checkAchievements() {
    const unlock = (id) => {
      if (!state.achievements.includes(id)) {
        state.achievements.push(id);
        const a = ACHIEVEMENTS.find(x => x.id === id);
        if (a) toast(`Achievement: ${a.icon} ${a.name}`);
      }
    };
    const anyCompleted = Object.values(state.quests).some((q: any) => q.status === 'completed');
    if (anyCompleted) unlock('ach_first_step');
    if (state.minigameStats.prWins > 0 && state.minigameStats.mfWins > 0 && state.minigameStats.spWins > 0) unlock('ach_puzzle_trio');
    if (state.collections.length >= 5) unlock('ach_collector');
    if (state.ownedShop.length >= 1) unlock('ach_shopper');
    if (state.act1Ending) unlock('ach_act1');
  }

  function updateHUD() {
    document.getElementById('hud-level').textContent = `LV.${state.player.level}`;
    const pct = Math.min(100, Math.round((state.player.xp / state.player.xpToNext) * 100));
    document.getElementById('hud-xp-fill').style.width = `${pct}%`;
    document.getElementById('hud-ink').textContent = String(state.player.ink);
    document.getElementById('hud-seals').textContent = String(state.player.seals);
    document.getElementById('hud-location-name').textContent = LOCATIONS[state.currentLocation]?.name || '';
    document.getElementById('hud-avatar-mini').innerHTML = renderAvatarSVG(state.player.avatar, 28);
    document.documentElement.style.setProperty('--accent', state.player.avatar.accent || '#B8293D');

    const activeCount = Object.values(state.quests).filter((q: any) => q.status === 'active').length;
    const badge = document.getElementById('badge-quests');
    badge.textContent = String(activeCount);
    badge.style.display = activeCount > 0 ? 'inline-block' : 'none';
  }

  /* =========================================================
     6. MANGA DIALOGUE & BRANCHING STORY ENGINE
     ========================================================= */
  const DialogueEngine = {
    open(config) {
      // config: { label, portrait, sfx, speaker, relCharId, narration, text, choices }
      const modal = document.getElementById('dialogue-modal');
      document.getElementById('dlg-scene-label').textContent = config.label || 'MANGA SCENE';
      (document.getElementById('dlg-portrait-img') as HTMLImageElement).src = config.portrait || IMAGES.title;
      document.getElementById('dlg-sfx').textContent = config.sfx || 'ザワ...';
      document.getElementById('dlg-speaker').textContent = config.speaker || 'Narrator';

      const relBadge = document.getElementById('dlg-rel-badge');
      if (config.relCharId && state.relationships[config.relCharId] !== undefined) {
        const val = state.relationships[config.relCharId];
        const tier = val >= 60 ? 'Inkbound' : val >= 35 ? 'Confidant' : val >= 20 ? 'Acquaintance' : 'Stranger';
        relBadge.textContent = `${tier} (${val})`;
        relBadge.style.display = 'inline-block';
      } else {
        relBadge.style.display = 'none';
      }

      const narEl = document.getElementById('dlg-narration');
      if (config.narration) {
        narEl.textContent = config.narration;
        narEl.style.display = 'block';
      } else {
        narEl.style.display = 'none';
      }

      document.getElementById('dlg-text').textContent = config.text;

      const choicesEl = document.getElementById('dlg-choices');
      choicesEl.innerHTML = '';
      (config.choices || [{ text: 'Continue', onClick: () => this.close() }]).forEach(ch => {
        const btn = document.createElement('button');
        btn.className = `btn-manga choice-btn ${ch.primary ? 'btn-primary' : ''}`;
        btn.textContent = ch.text;
        btn.disabled = !!ch.disabled;
        btn.addEventListener('click', () => {
          AudioEngine.playSFX('page');
          if (ch.onClick) ch.onClick();
        });
        choicesEl.appendChild(btn);
      });

      modal.classList.add('open');
      AudioEngine.playSFX('page');
    },

    close() {
      document.getElementById('dialogue-modal').classList.remove('open');
      renderStage();
    }
  };

  function startPrologue() {
    DialogueEngine.open({
      label: 'PROLOGUE // PAGE 01',
      portrait: IMAGES.title,
      sfx: 'ゴゴゴ...',
      speaker: 'The Margin Voice',
      narration: '11:59 PM. The final page of the manga tore loose—and you fell right into the ink.',
      text: `You wake up on Platform 0 as "${state.player.name}". The sky above is stitched from floating manga panels. Somewhere ahead, a conductor is waiting beside a train that refuses to depart.`,
      choices: [
        {
          text: 'Step onto the platform and look around',
          primary: true,
          onClick: () => {
            DialogueEngine.open({
              label: 'PROLOGUE // PAGE 02',
              portrait: IMAGES.ren,
              sfx: 'チクタク...',
              speaker: 'Ren (Conductor)',
              relCharId: 'ren',
              narration: 'A young man in a conductor coat snaps shut a brass pocket watch.',
              text: '"Another reader who wandered past the last panel? Look around the station, inspect the Ticket Booth, and see if you can piece the prologue back together."',
              choices: [
                {
                  text: 'Accept the mission & explore Platform 0',
                  primary: true,
                  onClick: () => {
                    DialogueEngine.close();
                    toast('Tip: Click glowing circles on the scene or use the quick chips below!');
                  }
                }
              ]
            });
          }
        }
      ]
    });
  }

  function interactNPC(npcId) {
    const ch = CHARACTERS[npcId];
    if (!ch) return;
    advanceDaily('d_dlg', 1);

    const addRel = (amt) => {
      const bonus = state.player.skills.silverTongue ? Math.ceil(amt * 1.25) : amt;
      state.relationships[npcId] = (state.relationships[npcId] || 0) + bonus;
      save();
    };

    // Check giftable items
    const giftChoices = Object.keys(state.inventory)
      .filter(k => state.inventory[k] > 0 && (ITEMS[k]?.type === 'Gift' || k === ch.favGift))
      .map(k => ({
        text: `🎁 Give ${ITEMS[k].name} (x${state.inventory[k]})`,
        onClick: () => {
          state.inventory[k] -= 1;
          const isFav = k === ch.favGift;
          addRel(isFav ? 18 : 10);
          advanceQuest('q_side_1', 'give_gift', 1);
          AudioEngine.playSFX('reward');
          DialogueEngine.open({
            label: `${ch.name.toUpperCase()} // GIFT`,
            portrait: ch.img,
            sfx: isFav ? 'キラッ!' : 'ホッ...',
            speaker: ch.name,
            relCharId: npcId,
            text: isFav
              ? `"Wait—where did you find ${ITEMS[k].name}? That actually means a lot. Maybe this world isn't as frozen as I thought." (+18 Relationship)`
              : `"For me? Thank you, ${state.player.name}. Even small kindnesses keep the ink from drying." (+10 Relationship)`,
            choices: [{ text: 'Back to scene', primary: true, onClick: () => DialogueEngine.close() }]
          });
        }
      }));

    if (npcId === 'ren') {
      advanceQuest('q_main_1', 'talk_ren', 1);
      DialogueEngine.open({
        label: 'PLATFORM 0 // REN',
        portrait: IMAGES.ren,
        sfx: 'シュー...',
        speaker: 'Ren',
        relCharId: 'ren',
        narration: 'Rain patters against the tin roof. Ren’s watch stays fixed at 11:59.',
        text: state.quests.q_main_1.status === 'completed'
          ? '"You’ve already stitched the first panels back together. Keep gathering Starlight Seals—Kuroha and Mio have pieces of the truth too."'
          : '"The train won’t move until the prologue makes sense again. Check the Ticket Booth and reconstruct the missing panels."',
        choices: [
          {
            text: '"Why did the author stop drawing?"',
            onClick: () => {
              addRel(5);
              DialogueEngine.open({
                label: 'PLATFORM 0 // REN',
                portrait: IMAGES.ren,
                sfx: 'シーン...',
                speaker: 'Ren',
                relCharId: 'ren',
                text: '"Maybe they got scared of how it had to end. Characters like us don’t get to choose—unless someone from outside the page steps in."',
                choices: [{ text: 'Leave Ren to watch the tracks', primary: true, onClick: () => DialogueEngine.close() }]
              });
            }
          },
          ...(state.player.skills.silverTongue ? [{
            text: '✦ [Silver Tongue] "You’re afraid of what happens when the train leaves, aren’t you?"',
            onClick: () => {
              addRel(12);
              grantRewards({ xp: 20, ink: 15 });
              DialogueEngine.open({
                label: 'PLATFORM 0 // DEEP BOND',
                portrait: IMAGES.ren,
                sfx: 'ドキッ!',
                speaker: 'Ren',
                relCharId: 'ren',
                text: '"...Sharp eyes. Yes. If the final chapter ends, I don’t know if I’m still needed. Thank you for noticing." (+12 Relationship, +15 Ink)',
                choices: [{ text: 'Nod quietly', primary: true, onClick: () => DialogueEngine.close() }]
              });
            }
          }] : []),
          ...giftChoices,
          { text: 'Step back', onClick: () => DialogueEngine.close() }
        ]
      });
    } else if (npcId === 'mio') {
      advanceQuest('q_main_3', 'talk_mio', 1);
      DialogueEngine.open({
        label: 'INKWELL ALLEY // MIO',
        portrait: IMAGES.mio,
        sfx: 'シャッ!',
        speaker: 'Mio',
        relCharId: 'mio',
        narration: 'Mio flicks a dripping calligraphy brush, sending ink sparks across the cobblestones.',
        text: '"Yo, new traveler! The shadows on that poster wall are eating the city’s memories. Grab a lantern and help me clear Stage 1 of the Shadow Puzzle!"',
        choices: [
          {
            text: 'Launch Shadow Puzzle now!',
            primary: true,
            onClick: () => { DialogueEngine.close(); MiniGames.open('shadow', 0); }
          },
          {
            text: '"Why paint posters if the world is paused?"',
            onClick: () => {
              addRel(5);
              DialogueEngine.open({
                label: 'INKWELL ALLEY // MIO',
                portrait: IMAGES.mio,
                sfx: 'ニヤッ',
                speaker: 'Mio',
                relCharId: 'mio',
                text: '"Because blank walls are depressing! Even if nobody reads this alley, I’m gonna make it loud enough to wake up the sky!"',
                choices: [{ text: 'Smile and step back', primary: true, onClick: () => DialogueEngine.close() }]
              });
            }
          },
          ...giftChoices,
          { text: 'Catch you later', onClick: () => DialogueEngine.close() }
        ]
      });
    } else if (npcId === 'kuroha') {
      advanceQuest('q_main_2', 'talk_kuroha', 1);
      DialogueEngine.open({
        label: 'MIDNIGHT BOOKSTORE // KUROHA',
        portrait: IMAGES.kuroha,
        sfx: 'パラッ...',
        speaker: 'Kuroha',
        relCharId: 'kuroha',
        narration: 'Kuroha adjusts her round glasses without looking up from a leather-bound folio.',
        text: '"Keep your voice low. Unfinished stories are fragile. If you want to earn my trust, test your memory at the Reading Desk."',
        choices: [
          {
            text: 'Play Memory Fragments at the Desk',
            primary: true,
            onClick: () => { DialogueEngine.close(); MiniGames.open('memory', 0); }
          },
          {
            text: '"What’s inside the locked glass case?"',
            onClick: () => {
              addRel(5);
              DialogueEngine.open({
                label: 'MIDNIGHT BOOKSTORE // KUROHA',
                portrait: IMAGES.kuroha,
                sfx: 'カチッ',
                speaker: 'Kuroha',
                relCharId: 'kuroha',
                text: '"The First Edition Sketchbook. Prove your mastery—earn at least 2 Starlight Seals—and I’ll unlock it for you."',
                choices: [{ text: 'Understood', primary: true, onClick: () => DialogueEngine.close() }]
              });
            }
          },
          ...giftChoices,
          { text: 'Leave Kuroha to her archives', onClick: () => DialogueEngine.close() }
        ]
      });
    } else if (npcId === 'sora') {
      DialogueEngine.open({
        label: 'PAPER ROOFTOP // SORA',
        portrait: IMAGES.sora,
        sfx: 'ヒュー...',
        speaker: 'Sora',
        relCharId: 'sora',
        narration: 'Wind tugs at Sora’s scarf as paper constellations drift overhead.',
        text: '"Oh—hi! I was just tracing the panels that haven’t been drawn yet. If you look through the Brass Telescope, you can reconstruct Chapter 2!"',
        choices: [
          {
            text: 'Look through the Brass Telescope',
            primary: true,
            onClick: () => { DialogueEngine.close(); MiniGames.open('panel', 1); }
          },
          ...giftChoices,
          { text: 'Watch the stars together for a moment', onClick: () => { addRel(6); DialogueEngine.close(); } }
        ]
      });
    }
  }

  function handleHotspotAction(hs) {
    if (!state.visitedHotspots.includes(hs.id)) {
      state.visitedHotspots.push(hs.id);
      advanceQuest('q_explore_1', 'visit_hotspots', 1);
      advanceDaily('d_hs', 1);
      grantRewards({ xp: 12, ink: 8 });
    }

    if (hs.type === 'npc') {
      interactNPC(hs.npcId);
      return;
    }

    switch (hs.action) {
      case 'station_booth':
        advanceQuest('q_main_1', 'inspect_booth', 1);
        if (!state.flags.gotTicket) {
          state.flags.gotTicket = true;
          grantRewards({ xp: 20, ink: 15, item: 'item_ticket' });
        }
        DialogueEngine.open({
          label: 'TICKET BOOTH // DISCOVERY',
          portrait: IMAGES.station,
          sfx: 'ガチャン!',
          speaker: 'Ticket Booth',
          narration: 'Behind the dusty glass sits a torn 11:59 ticket and four scattered manga panels.',
          text: 'The ink on the panels is still wet. You can reconstruct the Prologue sequence right here!',
          choices: [
            { text: '🧩 Play Panel Reconstruction (Ch. 1)', primary: true, onClick: () => { DialogueEngine.close(); MiniGames.open('panel', 0); } },
            { text: 'Step away', onClick: () => DialogueEngine.close() }
          ]
        });
        break;

      case 'station_poster':
        DialogueEngine.open({
          label: 'TIMETABLE POSTER',
          portrait: IMAGES.station,
          sfx: 'ペラッ',
          speaker: 'Observation',
          text: state.player.skills.inkSight
            ? '✦ [Ink Sight] Beneath the faded train schedule, faint margin notes read: "Three secrets sleep in Alley, Shelf, and Water Tower."'
            : 'The final departure says 11:59 PM — Destination: [ERASED]. (Unlock "Ink Sight" in your Profile to read hidden margin notes.)',
          choices: [{ text: 'Noted', primary: true, onClick: () => DialogueEngine.close() }]
        });
        break;

      case 'station_bench':
        if (!state.flags.gotBenchGear) {
          state.flags.gotBenchGear = true;
          grantRewards({ xp: 15, ink: 20, item: 'item_gear' });
          toast('Found Brass Pocket Gear & 20 Ink Drops!');
        } else {
          toast('Just a rain-dampened wooden bench.');
        }
        break;

      case 'alley_vending':
        DialogueEngine.open({
          label: 'GLOWING VENDING MACHINE',
          portrait: IMAGES.alley,
          sfx: 'ガコン!',
          speaker: 'Retro Machine',
          text: 'A glowing slot offers Warm Melon Soda for 10 Ink Drops. Great as a gift for characters!',
          choices: [
            {
              text: 'Buy Warm Melon Soda (10 Ink)',
              primary: true,
              disabled: state.player.ink < 10,
              onClick: () => {
                state.player.ink -= 10;
                state.inventory.item_soda = (state.inventory.item_soda || 0) + 1;
                advanceQuest('q_side_1', 'get_soda', 1);
                AudioEngine.playSFX('reward');
                toast('Bought Warm Melon Soda!');
                DialogueEngine.close();
              }
            },
            { text: 'Leave it', onClick: () => DialogueEngine.close() }
          ]
        });
        break;

      case 'alley_wall':
        MiniGames.open('shadow', 0);
        break;

      case 'alley_cat':
        advanceQuest('q_hidden_1', 'cat_clue', 1);
        if (!state.collections.includes('col_cat_badge')) {
          grantRewards({ xp: 30, ink: 25, col: 'col_cat_badge' });
        }
        DialogueEngine.open({
          label: 'HIDDEN CLUE // INK-SPOTTED CAT',
          portrait: IMAGES.mio,
          sfx: 'ニャア',
          speaker: 'Ink-Spotted Cat',
          narration: 'The stray cat rubs against your boots, leaving a pawprint shaped like a page number.',
          text: 'You’ve uncovered 1 of 3 clues for the Hidden Quest: "The Unnumbered Page"!',
          choices: [{ text: 'Pet the cat', primary: true, onClick: () => DialogueEngine.close() }]
        });
        break;

      case 'bookstore_desk':
        MiniGames.open('memory', 0);
        break;

      case 'bookstore_case':
        if (state.player.seals >= 2 && !state.flags.openedCase) {
          state.flags.openedCase = true;
          grantRewards({ xp: 50, ink: 40, item: 'item_sketchbook' });
          DialogueEngine.open({
            label: 'GLASS CASE UNLOCKED',
            portrait: IMAGES.bookstore,
            sfx: 'カチャッ!',
            speaker: 'Kuroha’s Archive',
            text: 'Your Starlight Seals resonate with the lock! Inside rests the First Edition Sketchbook.',
            choices: [{ text: 'Take Sketchbook', primary: true, onClick: () => DialogueEngine.close() }]
          });
        } else if (state.flags.openedCase) {
          toast('The glass display case is already open.');
        } else {
          toast('Locked! Requires 2 Starlight Seals to open.');
        }
        break;

      case 'bookstore_shelf':
        advanceQuest('q_hidden_1', 'shelf_clue', 1);
        DialogueEngine.open({
          label: 'HIDDEN CLUE // UPPER SHELF',
          portrait: IMAGES.kuroha,
          sfx: 'ザザッ...',
          speaker: 'Dusty Folio',
          text: 'Tucked behind an old dictionary is a torn corner of an unnumbered page. (Hidden Quest updated!)',
          choices: [{ text: 'Pocket the clue', primary: true, onClick: () => DialogueEngine.close() }]
        });
        break;

      case 'rooftop_telescope':
        MiniGames.open('panel', 1);
        break;

      case 'rooftop_plane':
        if (!state.flags.gotPoem) {
          state.flags.gotPoem = true;
          grantRewards({ xp: 25, ink: 20, item: 'item_poem' });
        } else {
          toast('The paper airplane rests gently by the fence.');
        }
        break;

      case 'rooftop_tower':
        advanceQuest('q_hidden_1', 'tower_clue', 1);
        DialogueEngine.open({
          label: 'HIDDEN CLUE // WATER TOWER',
          portrait: IMAGES.rooftop,
          sfx: 'キラン!',
          speaker: 'Chalk Sigil',
          text: 'Chalked onto the steel tank is the final symbol of the Unnumbered Page! (Hidden Quest updated!)',
          choices: [{ text: 'Trace the symbol', primary: true, onClick: () => DialogueEngine.close() }]
        });
        break;

      case 'margin_finale':
        DialogueEngine.open({
          label: 'ACT I CLIMAX // THE FINAL BLANK PAGE',
          portrait: IMAGES.margin,
          sfx: 'ドドド...',
          speaker: 'The Margin',
          narration: 'A vast blank manga page floats above the ink river. Four pens hover beside it, waiting for your decision.',
          text: 'How will you conclude Act I of "After the Last Panel"?',
          choices: [
            {
              text: '✒️ Draw a New Chapter Forward (The Rewrite Ending)',
              primary: true,
              onClick: () => completeAct1('The Rewrite Ending — You inked a new track beyond Platform 0, letting the 11:59 train finally depart into tomorrow.')
            },
            {
              text: '🕯️ Preserve Every Unfinished Memory (The Archivist Ending)',
              onClick: () => completeAct1('The Archivist Ending — You bound every lost draft into a living library where no character is ever forgotten.')
            },
            {
              text: '✦ Walk Between Worlds (The Margin Walker Ending)',
              onClick: () => completeAct1('The Margin Walker Ending — You left the final panel open, promising to return whenever a new story needs ink.')
            }
          ]
        });
        break;

      case 'margin_altar':
        MiniGames.open('shadow', 2);
        break;

      case 'margin_companions':
        DialogueEngine.open({
          label: 'THE MARGIN // COMPANIONS',
          portrait: IMAGES.margin,
          sfx: 'フワッ',
          speaker: 'Ren, Mio, Kuroha & Sora',
          text: '"No matter which ending you chose, you turned a frozen page into a living world. Thank you for playing Act I!"',
          choices: [{ text: 'Continue exploring & replaying', primary: true, onClick: () => DialogueEngine.close() }]
        });
        break;
    }
  }

  function completeAct1(endingText) {
    state.act1Ending = endingText;
    advanceQuest('q_main_4', 'finish_act1', 1);
    AudioEngine.playSFX('reward');
    DialogueEngine.open({
      label: 'ACT I COMPLETE // EPILOGUE',
      portrait: IMAGES.title,
      sfx: '完 // FIN?',
      speaker: 'Ending Unlocked',
      narration: endingText,
      text: 'You have completed the Act I Story Arc! You can continue completing quests, maxing character bonds, unlocking all Gallery items, and replaying Master-tier mini-games.',
      choices: [{ text: 'Return to The Margin', primary: true, onClick: () => DialogueEngine.close() }]
    });
  }

  /* =========================================================
     7. THREE PLAYABLE MINI-GAMES
     ========================================================= */
  const MiniGames = {
    activeCleanup: null,

    open(type, levelIdx = 0) {
      const modal = document.getElementById('minigame-modal');
      const titleEl = document.getElementById('mg-title');
      const bodyEl = document.getElementById('mg-body');
      if (this.activeCleanup) { this.activeCleanup(); this.activeCleanup = null; }
      bodyEl.innerHTML = '';

      if (type === 'panel') {
        titleEl.textContent = `PANEL RECONSTRUCTION // CHAPTER ${levelIdx + 1}`;
        this.renderPanelReconstruction(bodyEl, levelIdx);
      } else if (type === 'memory') {
        titleEl.textContent = `MEMORY FRAGMENTS // LEVEL ${levelIdx + 1}`;
        this.renderMemoryFragments(bodyEl, levelIdx);
      } else if (type === 'shadow') {
        titleEl.textContent = `SHADOW PUZZLE: INK LANTERN // STAGE ${levelIdx + 1}`;
        this.renderShadowPuzzle(bodyEl, levelIdx);
      }
      modal.classList.add('open');
      AudioEngine.playSFX('page');
    },

    close() {
      if (this.activeCleanup) { this.activeCleanup(); this.activeCleanup = null; }
      document.getElementById('minigame-modal').classList.remove('open');
      renderStage();
    },

    /* --- MINI-GAME 1: PANEL RECONSTRUCTION --- */
    renderPanelReconstruction(container, chIdx) {
      const chapters = [
        {
          name: 'Ch. 1: The 11:59 Arrival',
          panels: [
            { id: 1, icon: '🕰️', caption: 'A pocket watch stops at 11:59 PM on an empty platform.' },
            { id: 2, icon: '🌧️', caption: 'Raindrops freeze mid-air as a torn manga page drifts down.' },
            { id: 3, icon: '🚂', caption: 'The headlight of a silent train pierces the mist.' },
            { id: 4, icon: '🎩', caption: 'Ren tips his cap: "Right on time—or rather, out of time."' }
          ]
        },
        {
          name: 'Ch. 2: Paper Constellations',
          panels: [
            { id: 1, icon: '🔭', caption: 'Sora aims the brass telescope toward a blank patch of sky.' },
            { id: 2, icon: '✈️', caption: 'A folded paper airplane glides upward into the ink.' },
            { id: 3, icon: '✨', caption: 'Where the plane touches, new star-lines sketch themselves.' },
            { id: 4, icon: '🧣', caption: 'Sora whispers: "Someone is still writing our tomorrow."' }
          ]
        },
        {
          name: 'Ch. 3: The Ink River',
          panels: [
            { id: 1, icon: '🖌️', caption: 'Mio dips her brush into the glowing margin river.' },
            { id: 2, icon: '📖', caption: 'Kuroha opens the First Edition Sketchbook to a blank spread.' },
            { id: 3, icon: '🌊', caption: 'Crimson and indigo ink surge across the borders.' },
            { id: 4, icon: '✦', caption: 'The Last Panel cracks open, revealing a brand-new path.' }
          ]
        }
      ];

      const ch = chapters[chIdx % chapters.length];
      let order = [...ch.panels].sort(() => Math.random() - 0.5);
      if (order.every((p, i) => p.id === i + 1)) order.reverse();
      let selectedIdx = null;
      let moves = 0;

      const draw = () => {
        container.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
            <div>
              <h3 style="font-family:var(--font-serif);font-weight:800;">${ch.name}</h3>
              <p style="font-size:0.8rem;color:var(--muted);">Click/tap two panels to swap them into the correct chronological manga sequence (1 → 4).</p>
            </div>
            <div class="tag">Moves: ${moves}</div>
          </div>
          <div class="pr-grid" id="pr-grid"></div>
          <div style="display:flex;gap:0.5rem;justify-content:flex-end;margin-top:0.75rem;">
            <button class="btn-manga" id="pr-reset">↻ Shuffle</button>
            <button class="btn-manga btn-crimson" id="pr-check">✓ Check Sequence</button>
          </div>
        `;
        const grid = container.querySelector('#pr-grid');
        order.forEach((p, idx) => {
          const card = document.createElement('div');
          card.className = `pr-card ${selectedIdx === idx ? 'selected' : ''}`;
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="tag">Slot #${idx + 1}</span>
              <span style="font-size:1.4rem;">${p.icon}</span>
            </div>
            <div style="font-size:0.82rem;line-height:1.4;flex:1;">${p.caption}</div>
            <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--muted);">
              ${selectedIdx === idx ? 'Selected — tap another' : 'Tap to swap'}
            </div>
          `;
          card.addEventListener('click', () => {
            AudioEngine.playSFX('click');
            if (selectedIdx === null) {
              selectedIdx = idx;
            } else if (selectedIdx === idx) {
              selectedIdx = null;
            } else {
              [order[selectedIdx], order[idx]] = [order[idx], order[selectedIdx]];
              selectedIdx = null;
              moves++;
            }
            draw();
          });
          grid.appendChild(card);
        });

        container.querySelector('#pr-reset').addEventListener('click', () => {
          order = [...ch.panels].sort(() => Math.random() - 0.5);
          selectedIdx = null;
          moves = 0;
          draw();
        });

        container.querySelector('#pr-check').addEventListener('click', () => {
          const correct = order.every((p, i) => p.id === i + 1);
          if (correct) {
            AudioEngine.playSFX('reward');
            state.minigameStats.prWins += 1;
            state.minigameStats.prBest = Math.max(state.minigameStats.prBest, Math.max(10, 100 - moves * 10));
            advanceQuest('q_main_1', 'win_pr_1', 1);
            advanceDaily('d_mg', 1);
            grantRewards({ xp: 45, ink: 35, seals: chIdx === 0 && state.minigameStats.prWins === 1 ? 1 : 0 });
            container.innerHTML = `
              <div class="manga-box" style="padding:1.25rem;text-align:center;">
                <div style="font-size:2rem;margin-bottom:0.4rem;">✦</div>
                <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.4rem;">Sequence Restored!</h3>
                <p style="font-size:0.88rem;margin-bottom:1rem;">The ink settles cleanly into place in ${moves} moves. (+45 XP, +35 Ink Drops)</p>
                <div style="display:flex;gap:0.5rem;justify-content:center;">
                  <button class="btn-manga btn-primary" id="pr-next">Next Chapter</button>
                  <button class="btn-manga" id="pr-done">Close</button>
                </div>
              </div>
            `;
            container.querySelector('#pr-next').addEventListener('click', () => MiniGames.open('panel', (chIdx + 1) % chapters.length));
            container.querySelector('#pr-done').addEventListener('click', () => MiniGames.close());
          } else {
            AudioEngine.playSFX('error');
            const matches = order.filter((p, i) => p.id === i + 1).length;
            toast(`Not quite! ${matches}/4 panels are in their right slot.`);
          }
        });
      };
      draw();
    },

    /* --- MINI-GAME 2: MEMORY FRAGMENTS --- */
    renderMemoryFragments(container, levelIdx) {
      const configs = [
        { cols: 3, pairs: 3, label: 'Level 1 (3 Pairs)' },
        { cols: 4, pairs: 6, label: 'Level 2 (6 Pairs)' },
        { cols: 4, pairs: 8, label: 'Level 3 (8 Pairs)' }
      ];
      const cfg = configs[levelIdx % configs.length];
      const symbols = ['🌙', '🚂', '🖌️', '🗝️', '✦', '👁️', '🪶', '🕰️'].slice(0, cfg.pairs);
      let deck = [...symbols, ...symbols].sort(() => Math.random() - 0.5).map((sym, idx) => ({
        id: idx, sym, flipped: false, matched: false
      }));
      let openCards = [];
      let moves = 0;
      let locked = false;

      const draw = () => {
        container.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.6rem;">
            <div>
              <h3 style="font-family:var(--font-serif);font-weight:800;">${cfg.label}</h3>
              <p style="font-size:0.8rem;color:var(--muted);">Match every pair of ink sigils.</p>
            </div>
            <div class="tag">Moves: ${moves}</div>
          </div>
          <div class="mf-grid" id="mf-grid" style="grid-template-columns:repeat(${cfg.cols}, 1fr);"></div>
        `;
        const grid = container.querySelector('#mf-grid');
        deck.forEach((c, idx) => {
          const btn = document.createElement('button');
          btn.className = `mf-card ${c.flipped ? 'flipped' : ''} ${c.matched ? 'matched' : ''}`;
          btn.textContent = (c.flipped || c.matched) ? c.sym : '❖';
          btn.addEventListener('click', () => {
            if (locked || c.flipped || c.matched) return;
            AudioEngine.playSFX('click');
            c.flipped = true;
            openCards.push(c);
            draw();

            if (openCards.length === 2) {
              moves++;
              const [a, b] = openCards;
              if (a.sym === b.sym) {
                a.matched = true;
                b.matched = true;
                openCards = [];
                AudioEngine.playSFX('reward');
                if (deck.every(x => x.matched)) {
                  state.minigameStats.mfWins += 1;
                  state.minigameStats.mfBest = Math.max(state.minigameStats.mfBest, Math.max(20, 120 - moves * 5));
                  advanceQuest('q_main_2', 'win_mf_1', 1);
                  advanceDaily('d_mg', 1);
                  const inkReward = 30 + levelIdx * 15;
                  grantRewards({ xp: 45 + levelIdx * 15, ink: inkReward, seals: levelIdx === 0 && state.minigameStats.mfWins === 1 ? 1 : 0 });
                  setTimeout(() => {
                    container.innerHTML = `
                      <div class="manga-box" style="padding:1.25rem;text-align:center;">
                        <div style="font-size:2rem;margin-bottom:0.4rem;">📖</div>
                        <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.4rem;">Archive Synchronized!</h3>
                        <p style="font-size:0.88rem;margin-bottom:1rem;">Cleared in ${moves} moves! (+${inkReward} Ink Drops)</p>
                        <div style="display:flex;gap:0.5rem;justify-content:center;">
                          <button class="btn-manga btn-primary" id="mf-next">Next Level</button>
                          <button class="btn-manga" id="mf-done">Close</button>
                        </div>
                      </div>
                    `;
                    container.querySelector('#mf-next').addEventListener('click', () => MiniGames.open('memory', (levelIdx + 1) % configs.length));
                    container.querySelector('#mf-done').addEventListener('click', () => MiniGames.close());
                  }, 320);
                } else {
                  draw();
                }
              } else {
                locked = true;
                setTimeout(() => {
                  a.flipped = false;
                  b.flipped = false;
                  openCards = [];
                  locked = false;
                  draw();
                }, 620);
              }
            }
          });
          grid.appendChild(btn);
        });
      };
      draw();
    },

    /* --- MINI-GAME 3: SHADOW PUZZLE (INK LANTERN) --- */
    renderShadowPuzzle(container, stageIdx) {
      const stages = [
        { name: 'Stage 1: Alley Shadows', target: ['🌙', '👁️', '🗝️'], decoys: ['🕸️', '⚡'], time: 28 },
        { name: 'Stage 2: Midnight Vault', target: ['✦', '🚂', '🖌️', '🕰️'], decoys: ['🕸️', '💀', '⚡'], time: 32 },
        { name: 'Stage 3: Margin Sanctum', target: ['👁️', '🪶', '✦', '🌙'], decoys: ['🕸️', '💀', '⚡', '🔥'], time: 30 }
      ];
      const stg = stages[stageIdx % stages.length];
      const allSyms = [...stg.target, ...stg.decoys];

      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;">
          <div>
            <h3 style="font-family:var(--font-serif);font-weight:800;">${stg.name}</h3>
            <p style="font-size:0.78rem;color:var(--muted);">Sweep your Ink Lantern (move/drag) to reveal hidden glyphs. Click/tap them in this exact order:</p>
          </div>
          <div class="tag" id="sp-timer">Ink: ${stg.time}s</div>
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.6rem;flex-wrap:wrap;" id="sp-clue-strip"></div>
        <canvas id="shadow-canvas"></canvas>
      `;

      const canvas = container.querySelector('#shadow-canvas');
      const ctx = canvas.getContext('2d');
      let width = 640, height = 300;
      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        width = rect.width || 640;
        height = 300;
        canvas.width = width;
        canvas.height = height;
      };
      resize();

      const nodes = allSyms.map((sym, i) => ({
        sym,
        x: 60 + ((i + 0.5) / allSyms.length) * (width - 120) + (Math.random() * 24 - 12),
        y: 65 + Math.random() * (height - 130),
        found: false
      }));

      let step = 0;
      let timeLeft = stg.time;
      let lx = width / 2, ly = height / 2;
      let rafId = null;
      let timerId = null;
      let finished = false;

      const updateClueStrip = () => {
        const strip = container.querySelector('#sp-clue-strip');
        if (!strip) return;
        strip.innerHTML = '<span style="font-size:0.78rem;font-weight:700;">Order:</span>' +
          stg.target.map((s, i) => `<span class="tag" style="font-size:0.9rem;${i < step ? 'background:var(--accent);color:#fff;' : ''}">${i < step ? '✓ ' + s : s}</span>`).join(' → ');
      };
      updateClueStrip();

      const cleanup = () => {
        if (rafId) cancelAnimationFrame(rafId);
        if (timerId) clearInterval(timerId);
      };
      this.activeCleanup = cleanup;

      timerId = setInterval(() => {
        if (finished) return;
        timeLeft--;
        const tEl = container.querySelector('#sp-timer');
        if (tEl) tEl.textContent = `Ink: ${timeLeft}s`;
        if (timeLeft <= 0) {
          finished = true;
          cleanup();
          AudioEngine.playSFX('error');
          container.innerHTML = `
            <div class="manga-box" style="padding:1.25rem;text-align:center;">
              <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.4rem;">Lantern Ink Faded!</h3>
              <p style="font-size:0.86rem;margin-bottom:1rem;">The shadows closed back in. Ready to try again?</p>
              <button class="btn-manga btn-crimson" id="sp-retry">↻ Retry Stage</button>
            </div>
          `;
          container.querySelector('#sp-retry').addEventListener('click', () => MiniGames.open('shadow', stageIdx));
        }
      }, 1000);

      const renderLoop = () => {
        if (finished) return;
        ctx.fillStyle = '#0a0a0e';
        ctx.fillRect(0, 0, width, height);

        // Subtle manga hatching background
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let x = 0; x < width; x += 18) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 40, height); ctx.stroke();
        }

        // Lantern glow
        const grad = ctx.createRadialGradient(lx, ly, 12, lx, ly, 105);
        grad.addColorStop(0, 'rgba(246, 241, 231, 0.92)');
        grad.addColorStop(0.55, 'rgba(184, 41, 61, 0.25)');
        grad.addColorStop(1, 'rgba(10, 10, 14, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, 105, 0, Math.PI * 2);
        ctx.fill();

        // Draw glyphs only when near lantern
        nodes.forEach(n => {
          const dist = Math.hypot(n.x - lx, n.y - ly);
          if (dist < 100 || n.found) {
            ctx.save();
            ctx.globalAlpha = n.found ? 0.35 : Math.max(0.15, 1 - dist / 100);
            ctx.fillStyle = n.found ? '#B8293D' : '#111111';
            ctx.beginPath();
            ctx.arc(n.x, n.y, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#F6F1E7';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.font = '20px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff';
            ctx.fillText(n.sym, n.x, n.y + 1);
            ctx.restore();
          }
        });

        rafId = requestAnimationFrame(renderLoop);
      };
      renderLoop();

      const setPointer = (clientX, clientY) => {
        const rect = canvas.getBoundingClientRect();
        lx = ((clientX - rect.left) / rect.width) * width;
        ly = ((clientY - rect.top) / rect.height) * height;
      };

      const handleTap = (clientX, clientY) => {
        if (finished) return;
        setPointer(clientX, clientY);
        const hit = nodes.find(n => !n.found && Math.hypot(n.x - lx, n.y - ly) < 28);
        if (!hit) return;

        if (hit.sym === stg.target[step]) {
          hit.found = true;
          step++;
          AudioEngine.playSFX('reward');
          updateClueStrip();
          if (step >= stg.target.length) {
            finished = true;
            cleanup();
            state.minigameStats.spWins += 1;
            state.minigameStats.spBest = Math.max(state.minigameStats.spBest, timeLeft * 10);
            advanceQuest('q_main_3', 'win_sp_1', 1);
            advanceDaily('d_mg', 1);
            const inkReward = 40 + stageIdx * 20;
            grantRewards({ xp: 55 + stageIdx * 15, ink: inkReward, seals: stageIdx === 0 && state.minigameStats.spWins === 1 ? 1 : 0 });
            container.innerHTML = `
              <div class="manga-box" style="padding:1.25rem;text-align:center;">
                <div style="font-size:2rem;margin-bottom:0.4rem;">🕯️</div>
                <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.4rem;">Shadows Cleared!</h3>
                <p style="font-size:0.88rem;margin-bottom:1rem;">Solved with ${timeLeft}s remaining! (+${inkReward} Ink Drops)</p>
                <div style="display:flex;gap:0.5rem;justify-content:center;">
                  <button class="btn-manga btn-primary" id="sp-next">Next Stage</button>
                  <button class="btn-manga" id="sp-done">Close</button>
                </div>
              </div>
            `;
            container.querySelector('#sp-next').addEventListener('click', () => MiniGames.open('shadow', (stageIdx + 1) % stages.length));
            container.querySelector('#sp-done').addEventListener('click', () => MiniGames.close());
          }
        } else {
          AudioEngine.playSFX('error');
          timeLeft = Math.max(1, timeLeft - 3);
          toast(`Wrong glyph! (-3s) Look for ${stg.target[step]}`);
        }
      };

      canvas.addEventListener('mousemove', e => setPointer(e.clientX, e.clientY));
      canvas.addEventListener('click', e => handleTap(e.clientX, e.clientY));
      canvas.addEventListener('touchmove', e => {
        if (e.touches[0]) setPointer(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      canvas.addEventListener('touchstart', e => {
        if (e.touches[0]) handleTap(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
    }
  };

  /* =========================================================
     8. ENVIRONMENTAL CANVAS FX (RAIN, DUST, STARS, GLYPHS)
     ========================================================= */
  let fxRaf = null;
  function startSceneFX(canvas, fxType) {
    if (fxRaf) cancelAnimationFrame(fxRaf);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = canvas.offsetWidth || 800;
      canvas.height = canvas.offsetHeight || 450;
    };
    resize();

    const particles = Array.from({ length: 45 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      v: 1 + Math.random() * 4,
      r: 1 + Math.random() * 2.5,
      a: 0.2 + Math.random() * 0.55
    }));

    const loop = () => {
      if (!document.body.contains(canvas)) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        if (fxType === 'rain') {
          ctx.strokeStyle = `rgba(246,241,231,${p.a * 0.6})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 3, p.y + 14); ctx.stroke();
          p.y += p.v * 3.2; p.x -= 1;
          if (p.y > canvas.height) { p.y = -15; p.x = Math.random() * canvas.width; }
        } else {
          ctx.fillStyle = fxType === 'glyphs' ? `rgba(184,41,61,${p.a})` : `rgba(246,241,231,${p.a})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          p.y -= p.v * 0.35;
          p.x += Math.sin(p.y * 0.02) * 0.4;
          if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
        }
      });
      fxRaf = requestAnimationFrame(loop);
    };
    loop();
  }

  /* =========================================================
     9. STAGE RENDERERS (EXPLORE, MAP, JOURNAL, MINI-GAMES, GALLERY, SHOP)
     ========================================================= */
  function renderStage() {
    const stage = document.getElementById('stage');
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = null; }

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.view === state.currentView);
    });

    if (state.currentView === 'explore') renderExplore(stage);
    else if (state.currentView === 'map') renderWorldMap(stage);
    else if (state.currentView === 'journal') renderJournal(stage);
    else if (state.currentView === 'minigames') renderMiniGameHub(stage);
    else if (state.currentView === 'collection') renderCollection(stage);
    else if (state.currentView === 'shop') renderShop(stage);

    updateHUD();
  }

  function renderExplore(stage) {
    const loc = LOCATIONS[state.currentLocation] || LOCATIONS.station;
    stage.innerHTML = `
      <div class="scene-container">
        <div class="scene-frame">
          <img class="scene-img" src="${loc.img}" alt="${loc.name}" />
          <canvas class="scene-fx-canvas" id="scene-fx"></canvas>
          <div class="scene-header-banner">
            <h2>${loc.name}</h2>
            <p>${loc.subtitle}</p>
          </div>
          <div id="hotspots-layer"></div>
          <div class="scene-quick-bar" id="quick-bar"></div>
        </div>
      </div>
    `;

    startSceneFX(stage.querySelector('#scene-fx'), loc.fx);

    const layer = stage.querySelector('#hotspots-layer');
    const qBar = stage.querySelector('#quick-bar');

    loc.hotspots.forEach(hs => {
      const visited = state.visitedHotspots.includes(hs.id);
      const btn = document.createElement('button');
      btn.className = `hotspot ${hs.type === 'npc' ? 'npc' : ''} ${visited ? 'visited' : ''}`;
      btn.style.left = `${hs.x}%`;
      btn.style.top = `${hs.y}%`;
      btn.innerHTML = `<div class="hotspot-node">${hs.icon}</div><span class="hotspot-label">${hs.label}</span>`;
      btn.addEventListener('click', () => handleHotspotAction(hs));
      layer.appendChild(btn);

      const chip = document.createElement('button');
      chip.className = 'quick-chip';
      chip.innerHTML = `<span>${hs.icon}</span><span>${hs.label}</span>`;
      chip.addEventListener('click', () => handleHotspotAction(hs));
      qBar.appendChild(chip);
    });
  }

  function renderWorldMap(stage) {
    const locs = Object.values(LOCATIONS);
    const lines = [
      ['station', 'alley'],
      ['alley', 'bookstore'],
      ['alley', 'rooftop'],
      ['rooftop', 'margin'],
      ['bookstore', 'margin']
    ];

    const svgLines = lines.map(([a, b]) => {
      const la = LOCATIONS[a].mapPos, lb = LOCATIONS[b].mapPos;
      return `<line x1="${la.x}%" y1="${la.y}%" x2="${lb.x}%" y2="${lb.y}%" stroke="#111" stroke-width="3" stroke-dasharray="6,5" />`;
    }).join('');

    const svgNodes = locs.map(l => {
      const unlocked = state.unlockedLocations.includes(l.id);
      const active = state.currentLocation === l.id;
      return `
        <g class="map-svg-node" data-loc="${l.id}" style="cursor:${unlocked ? 'pointer' : 'not-allowed'};">
          <circle cx="${l.mapPos.x}%" cy="${l.mapPos.y}%" r="14" fill="${active ? 'var(--accent)' : unlocked ? '#F6F1E7' : '#888'}" stroke="#111" stroke-width="3" />
          <text x="${l.mapPos.x}%" y="${l.mapPos.y + 8}%" text-anchor="middle" font-size="11" font-weight="700" fill="#111">${l.shortName}</text>
        </g>
      `;
    }).join('');

    stage.innerHTML = `
      <div class="panel-scroll-view paper-bg screentone">
        <div class="map-board">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
            <div>
              <h2 style="font-family:var(--font-serif);font-weight:800;">Illustrated City Map</h2>
              <p style="font-size:0.82rem;color:var(--muted);">Select a district to travel between manga panels.</p>
            </div>
            <span class="tag">${state.unlockedLocations.length} / ${locs.length} Locations Unlocked</span>
          </div>
          <div class="map-svg-wrap">
            <svg width="100%" height="100%" viewBox="0 0 800 450" preserveAspectRatio="none">
              <defs>
                <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(17,17,17,0.08)" stroke-width="1"/>
                </pattern>
              </defs>
              <rect width="800" height="450" fill="url(#grid)" />
              ${svgLines}
              ${svgNodes}
            </svg>
          </div>
          <div class="map-node-card" id="map-cards"></div>
        </div>
      </div>
    `;

    const cardsEl = stage.querySelector('#map-cards');
    locs.forEach(l => {
      const unlocked = state.unlockedLocations.includes(l.id);
      const isCurrent = state.currentLocation === l.id;
      const card = document.createElement('div');
      card.className = 'manga-box-sm';
      card.style.padding = '0.75rem';
      card.style.opacity = unlocked ? '1' : '0.68';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.3rem;">
          <strong style="font-family:var(--font-serif);">${l.shortName}</strong>
          <span class="tag">${isCurrent ? 'Here' : unlocked ? 'Open' : `Lv.${l.unlockLevel}${l.requiresSecret ? ' + 3✦' : ''}`}</span>
        </div>
        <p style="font-size:0.76rem;color:var(--muted);margin-bottom:0.6rem;">${l.subtitle}</p>
        <button class="btn-manga ${isCurrent ? '' : 'btn-primary'}" style="width:100%;font-size:0.78rem;" ${!unlocked ? 'disabled' : ''}>
          ${isCurrent ? 'Currently Here' : unlocked ? 'Travel Here →' : 'Locked'}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (!unlocked) return;
        travelTo(l.id);
      });
      cardsEl.appendChild(card);
    });

    stage.querySelectorAll('.map-svg-node').forEach(g => {
      g.addEventListener('click', () => {
        const id = g.dataset.loc;
        if (state.unlockedLocations.includes(id)) travelTo(id);
        else toast(`Locked! Reach Level ${LOCATIONS[id].unlockLevel}${LOCATIONS[id].requiresSecret ? ' & 3 Starlight Seals' : ''}.`);
      });
    });
  }

  function travelTo(locId) {
    state.currentLocation = locId;
    state.currentView = 'explore';
    const colMap = { station: 'col_station', alley: 'col_alley', bookstore: 'col_bookstore', rooftop: 'col_rooftop', margin: 'col_margin' };
    if (colMap[locId] && !state.collections.includes(colMap[locId])) {
      state.collections.push(colMap[locId]);
    }
    AudioEngine.playSFX('page');
    save();
    renderStage();
  }

  function renderJournal(stage) {
    syncDailyDate();
    const active = QUEST_DEFS.filter(q => state.quests[q.id]?.status === 'active');
    const completed = QUEST_DEFS.filter(q => state.quests[q.id]?.status === 'completed');

    stage.innerHTML = `
      <div class="panel-scroll-view paper-bg screentone">
        <div class="notebook-sheet">
          <h2 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.25rem;">Manga Quest Notebook</h2>
          <p style="font-size:0.82rem;color:var(--muted);margin-bottom:1rem;">Persistent objectives, hidden threads, and date-seeded daily challenges (${state.daily.date}).</p>

          <h3 style="font-family:var(--font-serif);font-weight:700;margin-bottom:0.5rem;">☀ Daily Challenges</h3>
          <div class="grid-cards" style="margin-bottom:1.25rem;">
            ${state.daily.tasks.map(d => `
              <div class="manga-box-sm" style="padding:0.75rem;background:${d.claimed ? '#f2f7f2' : '#fff'};">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;">
                  <span class="tag">${d.claimed ? 'Completed' : 'Daily'}</span>
                  <span style="font-family:var(--font-mono);font-size:0.75rem;font-weight:700;">+${d.rewardInk} 🖋️</span>
                </div>
                <div style="font-size:0.84rem;font-weight:600;margin-bottom:0.35rem;">${d.text}</div>
                <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--muted);">Progress: ${d.progress} / ${d.target}</div>
              </div>
            `).join('')}
          </div>

          <h3 style="font-family:var(--font-serif);font-weight:700;margin-bottom:0.5rem;">📌 Active Quests (${active.length})</h3>
          <div class="grid-cards" style="margin-bottom:1.25rem;">
            ${active.map(q => renderQuestCard(q, state.quests[q.id])).join('') || '<p style="font-size:0.85rem;color:var(--muted);">All visible quests completed! Explore for secrets.</p>'}
          </div>

          <h3 style="font-family:var(--font-serif);font-weight:700;margin-bottom:0.5rem;">✓ Completed Quests (${completed.length})</h3>
          <div class="grid-cards">
            ${completed.map(q => renderQuestCard(q, state.quests[q.id])).join('') || '<p style="font-size:0.85rem;color:var(--muted);">No completed quests yet.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  function renderQuestCard(q, qState) {
    const isDone = qState.status === 'completed';
    return `
      <div class="manga-box-sm" style="padding:0.85rem;background:${isDone ? '#f5f2eb' : '#fff'};">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;">
          <span class="tag">${q.category}</span>
          <span style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;">+${q.rewards.xp} XP · +${q.rewards.ink} 🖋️</span>
        </div>
        <h4 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.3rem;">${q.title}</h4>
        <p style="font-size:0.78rem;color:var(--muted);margin-bottom:0.6rem;line-height:1.45;">${q.desc}</p>
        <div style="display:flex;flex-direction:column;gap:0.25rem;">
          ${q.objectives.map(o => {
            const cur = qState.steps[o.id] || 0;
            const ok = cur >= o.target;
            return `<div style="font-size:0.76rem;font-weight:${ok ? '700' : '500'};color:${ok ? 'var(--accent)' : 'var(--ink)'};">
              ${ok ? '☑' : '☐'} ${o.text} (${cur}/${o.target})
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderMiniGameHub(stage) {
    stage.innerHTML = `
      <div class="panel-scroll-view paper-bg screentone">
        <div class="notebook-sheet">
          <h2 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.25rem;">Interactive Manga Mini-Games</h2>
          <p style="font-size:0.82rem;color:var(--muted);margin-bottom:1rem;">Replay any challenge at higher difficulty to earn XP, Ink Drops, and Starlight Seals.</p>
          <div class="grid-cards">
            <div class="manga-box-sm" style="padding:1rem;background:#fff;">
              <div class="tag" style="margin-bottom:0.4rem;">Wins: ${state.minigameStats.prWins}</div>
              <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.35rem;">1. Panel Reconstruction</h3>
              <p style="font-size:0.8rem;color:var(--muted);margin-bottom:0.8rem;">Arrange shuffled manga frames into the true narrative sequence.</p>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <button class="btn-manga btn-primary" data-mg="panel" data-lv="0">Ch. 1</button>
                <button class="btn-manga" data-mg="panel" data-lv="1">Ch. 2</button>
                <button class="btn-manga" data-mg="panel" data-lv="2">Ch. 3</button>
              </div>
            </div>
            <div class="manga-box-sm" style="padding:1rem;background:#fff;">
              <div class="tag" style="margin-bottom:0.4rem;">Wins: ${state.minigameStats.mfWins}</div>
              <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.35rem;">2. Memory Fragments</h3>
              <p style="font-size:0.8rem;color:var(--muted);margin-bottom:0.8rem;">Match ink sigils across progressively larger archive grids.</p>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <button class="btn-manga btn-primary" data-mg="memory" data-lv="0">Lv. 1</button>
                <button class="btn-manga" data-mg="memory" data-lv="1">Lv. 2</button>
                <button class="btn-manga" data-mg="memory" data-lv="2">Lv. 3</button>
              </div>
            </div>
            <div class="manga-box-sm" style="padding:1rem;background:#fff;">
              <div class="tag" style="margin-bottom:0.4rem;">Wins: ${state.minigameStats.spWins}</div>
              <h3 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.35rem;">3. Shadow Puzzle</h3>
              <p style="font-size:0.8rem;color:var(--muted);margin-bottom:0.8rem;">Sweep your Ink Lantern over dark panels to uncover sigils in order.</p>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <button class="btn-manga btn-crimson" data-mg="shadow" data-lv="0">Stage 1</button>
                <button class="btn-manga" data-mg="shadow" data-lv="1">Stage 2</button>
                <button class="btn-manga" data-mg="shadow" data-lv="2">Stage 3</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    stage.querySelectorAll('button[data-mg]').forEach(b => {
      b.addEventListener('click', () => MiniGames.open(b.dataset.mg, Number(b.dataset.lv)));
    });
  }

  function renderCollection(stage) {
    const ownedInv = Object.entries(state.inventory).filter(([, qty]) => (qty as number) > 0);
    stage.innerHTML = `
      <div class="panel-scroll-view paper-bg screentone">
        <div class="notebook-sheet">
          <h2 style="font-family:var(--font-serif);font-weight:800;margin-bottom:0.25rem;">Illustrated Gallery &amp; Inventory</h2>
          <p style="font-size:0.82rem;color:var(--muted);margin-bottom:1rem;">Unlocked: ${state.collections.length} / ${COLLECTIONS.length} Gallery Pieces · ${state.achievements.length} / ${ACHIEVEMENTS.length} Achievements</p>

          <h3 style="font-family:var(--font-serif);font-weight:700;margin-bottom:0.5rem;">🖼️ Manga Gallery</h3>
          <div class="grid-cards" style="margin-bottom:1.25rem;" id="gal-grid"></div>

          <h3 style="font-family:var(--font-serif);font-weight:700;margin-bottom:0.5rem;">🎒 Inventory (${ownedInv.length})</h3>
          <div class="grid-cards" style="margin-bottom:1.25rem;">
            ${ownedInv.map(([id, qty]) => {
              const it = ITEMS[id];
              return `<div class="manga-box-sm" style="padding:0.75rem;background:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong>${it.icon} ${it.name}</strong>
                  <span class="tag">x${qty}</span>
                </div>
                <p style="font-size:0.76rem;color:var(--muted);margin-top:0.35rem;">${it.desc}</p>
              </div>`;
            }).join('') || '<p style="font-size:0.85rem;color:var(--muted);">Your satchel is empty. Explore locations to find items!</p>'}
          </div>

          <h3 style="font-family:var(--font-serif);font-weight:700;margin-bottom:0.5rem;">🏆 Achievements</h3>
          <div class="grid-cards">
            ${ACHIEVEMENTS.map(a => {
              const has = state.achievements.includes(a.id);
              return `<div class="manga-box-sm" style="padding:0.7rem;opacity:${has ? 1 : 0.45};background:#fff;">
                <strong>${a.icon} ${a.name}</strong>
                <p style="font-size:0.75rem;color:var(--muted);margin-top:0.2rem;">${a.desc}</p>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    const galGrid = stage.querySelector('#gal-grid');
    COLLECTIONS.forEach(c => {
      const unlocked = state.collections.includes(c.id);
      const card = document.createElement('div');
      card.className = 'manga-box-sm';
      card.style.overflow = 'hidden';
      card.style.background = '#fff';
      card.style.cursor = unlocked ? 'pointer' : 'default';
      card.innerHTML = `
        <div style="height:130px;background:#111;position:relative;overflow:hidden;">
          ${unlocked
            ? `<img src="${c.img}" alt="${c.name}" style="width:100%;height:100%;object-fit:cover;" />`
            : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#777;font-family:var(--font-mono);font-size:0.8rem;">🔒 LOCKED</div>`
          }
        </div>
        <div style="padding:0.7rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25rem;">
            <strong style="font-size:0.86rem;">${unlocked ? c.name : '???'}</strong>
            <span class="tag rarity-${c.rarity}">${c.rarity}</span>
          </div>
          <p style="font-size:0.75rem;color:var(--muted);">${unlocked ? c.desc : c.unlockHint}</p>
        </div>
      `;
      if (unlocked) {
        card.addEventListener('click', () => {
          openInfoModal(c.name, `
            <img src="${c.img}" style="width:100%;border:2.5px solid #111;margin-bottom:0.75rem;" />
            <div class="tag rarity-${c.rarity}" style="margin-bottom:0.4rem;">${c.category} · ${c.rarity}</div>
            <p style="font-size:0.9rem;line-height:1.5;">${c.desc}</p>
          `);
        });
      }
      galGrid.appendChild(card);
    });
  }

  let activeShopCat = 'All';
  function renderShop(stage) {
    const cats = ['All', 'Outfits', 'Accessories', 'Ink Themes', 'Consumables'];
    const filtered = activeShopCat === 'All' ? SHOP_ITEMS : SHOP_ITEMS.filter(x => x.category === activeShopCat);

    stage.innerHTML = `
      <div class="panel-scroll-view paper-bg screentone">
        <div class="notebook-sheet">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
            <div>
              <h2 style="font-family:var(--font-serif);font-weight:800;">The Ink Shop</h2>
              <p style="font-size:0.82rem;color:var(--muted);">Spend earned Ink Drops on cosmetics, ink themes, and gifts. Zero pay-to-win.</p>
            </div>
            <div class="hud-currency" style="font-size:0.95rem;">🖋️ ${state.player.ink} Ink Drops</div>
          </div>
          <div class="tabs-row" id="shop-cats">
            ${cats.map(c => `<button class="btn-manga ${activeShopCat === c ? 'btn-primary' : ''}" data-cat="${c}">${c}</button>`).join('')}
          </div>
          <div class="grid-cards" id="shop-grid"></div>

          <div class="manga-box-sm" style="margin-top:1.25rem;padding:0.9rem;background:#fff;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
              <div>
                <strong style="font-family:var(--font-serif);">Future Monetization Architecture (Act II+ &amp; Supporter Pass)</strong>
                <p style="font-size:0.76rem;color:var(--muted);">Server-verified chapters &amp; optional supporter cosmetics — disabled in local prototype (no real payments).</p>
              </div>
              <button class="btn-manga" id="btn-monetization-info">View Architecture</button>
            </div>
          </div>
        </div>
      </div>
    `;

    stage.querySelectorAll('#shop-cats button').forEach(b => {
      b.addEventListener('click', () => { activeShopCat = b.dataset.cat; renderStage(); });
    });

    const grid = stage.querySelector('#shop-grid');
    filtered.forEach(item => {
      const isConsumable = item.type === 'gift';
      const owned = !isConsumable && state.ownedShop.includes(item.id);
      const equipped =
        (item.type === 'outfit' && state.player.avatar.outfit === item.value) ||
        (item.type === 'accessory' && state.player.avatar.accessory === item.value) ||
        (item.type === 'accent' && state.player.avatar.accent === item.value);

      const card = document.createElement('div');
      card.className = 'manga-box-sm';
      card.style.padding = '0.85rem';
      card.style.background = '#fff';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
          <span style="font-size:1.5rem;">${item.preview}</span>
          <span class="tag rarity-${item.rarity}">${item.rarity}</span>
        </div>
        <h4 style="font-family:var(--font-serif);font-weight:800;">${item.name}</h4>
        <p style="font-size:0.76rem;color:var(--muted);margin:0.3rem 0 0.7rem;min-height:32px;">${item.desc}</p>
        <button class="btn-manga ${owned ? (equipped ? '' : 'btn-primary') : 'btn-crimson'}" style="width:100%;" ${!owned && state.player.ink < item.price ? 'disabled' : ''}>
          ${equipped ? '✓ Equipped' : owned ? 'Equip' : `Buy · ${item.price} 🖋️`}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (owned) {
          if (item.type === 'outfit') state.player.avatar.outfit = item.value;
          if (item.type === 'accessory') state.player.avatar.accessory = item.value;
          if (item.type === 'accent') state.player.avatar.accent = item.value;
          AudioEngine.playSFX('click');
          toast(`Equipped ${item.name}!`);
          save();
          renderStage();
        } else if (state.player.ink >= item.price) {
          state.player.ink -= item.price;
          if (isConsumable) {
            state.inventory[item.value] = (state.inventory[item.value] || 0) + 1;
            advanceQuest('q_side_1', 'get_soda', 1);
            toast(`Purchased ${item.name}!`);
          } else {
            state.ownedShop.push(item.id);
            if (item.type === 'outfit') state.player.avatar.outfit = item.value;
            if (item.type === 'accessory') state.player.avatar.accessory = item.value;
            if (item.type === 'accent') state.player.avatar.accent = item.value;
            toast(`Unlocked & Equipped ${item.name}!`);
          }
          AudioEngine.playSFX('reward');
          checkAchievements();
          save();
          renderStage();
        }
      });
      grid.appendChild(card);
    });

    stage.querySelector('#btn-monetization-info').addEventListener('click', () => {
      openInfoModal('MONETIZATION & BACKEND ARCHITECTURE', `
        <p style="font-size:0.86rem;line-height:1.55;margin-bottom:0.75rem;">
          This prototype stores progression locally via <code>BackendAdapter</code>. When hosted online, it is designed to connect to a verified server backend:
        </p>
        <ul style="font-size:0.83rem;line-height:1.6;padding-left:1.2rem;margin-bottom:0.75rem;">
          <li><strong>Fair Free-to-Play Core:</strong> Act I, all 5 locations, and all mini-games are 100% playable free.</li>
          <li><strong>Premium Story Chapters (Act II+):</strong> Substantial episodic expansions validated server-side via Stripe/Paddle webhooks.</li>
          <li><strong>Supporter Membership:</strong> Optional cosmetic badges, profile themes, and bonus illustration packs—no loot boxes or pay-to-win stats.</li>
        </ul>
        <div class="tag">Status: Local Prototype Mode (No Real Payment Processing)</div>
      `);
    });
  }

  /* =========================================================
     10. PROFILE CUSTOMIZATION, SKILLS & SETTINGS MODALS
     ========================================================= */
  function openInfoModal(title, html) {
    document.getElementById('info-modal-title').textContent = title;
    document.getElementById('info-modal-body').innerHTML = html;
    document.getElementById('info-modal').classList.add('open');
  }

  function openProfileModal() {
    const drawProfile = () => {
      const av = state.player.avatar;
      const body = document.getElementById('info-modal-body');
      document.getElementById('info-modal-title').textContent = 'CHARACTER SHEET & CUSTOMIZATION';
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem;align-items:start;">
          <div style="text-align:center;">
            <div style="display:inline-block;">${renderAvatarSVG(av, 132)}</div>
            <div style="margin-top:0.5rem;">
              <input id="prof-name-input" type="text" value="${state.player.name}" maxlength="16" style="border:2px solid #111;padding:4px 8px;font-family:var(--font-serif);font-weight:800;text-align:center;width:160px;" />
            </div>
            <div style="font-family:var(--font-mono);font-size:0.75rem;color:var(--muted);margin-top:0.3rem;">
              Level ${state.player.level} · ${state.player.xp}/${state.player.xpToNext} XP · ${state.player.sp} Skill Pts
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.65rem;">
            <div>
              <strong style="font-size:0.8rem;">Hairstyle</strong>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">
                ${['messy', 'swept', 'braids', 'undercut'].map(h => `<button class="btn-manga ${av.hair === h ? 'btn-primary' : ''}" data-hair="${h}" style="padding:3px 8px;font-size:0.75rem;">${h}</button>`).join('')}
              </div>
            </div>
            <div>
              <strong style="font-size:0.8rem;">Outfit</strong>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">
                <button class="btn-manga ${av.outfit === 'student' ? 'btn-primary' : ''}" data-outfit="student" style="padding:3px 8px;font-size:0.75rem;">Student</button>
                ${state.ownedShop.includes('shop_outfit_coat') ? `<button class="btn-manga ${av.outfit === 'trench' ? 'btn-primary' : ''}" data-outfit="trench" style="padding:3px 8px;font-size:0.75rem;">Trench</button>` : ''}
                ${state.ownedShop.includes('shop_outfit_archive') ? `<button class="btn-manga ${av.outfit === 'archivist' ? 'btn-primary' : ''}" data-outfit="archivist" style="padding:3px 8px;font-size:0.75rem;">Archivist</button>` : ''}
              </div>
            </div>
            <div>
              <strong style="font-size:0.8rem;">Accessory</strong>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">
                <button class="btn-manga ${av.accessory === 'none' ? 'btn-primary' : ''}" data-acc="none" style="padding:3px 8px;font-size:0.75rem;">None</button>
                ${state.ownedShop.includes('shop_acc_glasses') ? `<button class="btn-manga ${av.accessory === 'glasses' ? 'btn-primary' : ''}" data-acc="glasses" style="padding:3px 8px;font-size:0.75rem;">Glasses</button>` : ''}
                ${state.ownedShop.includes('shop_acc_scarf') ? `<button class="btn-manga ${av.accessory === 'scarf' ? 'btn-primary' : ''}" data-acc="scarf" style="padding:3px 8px;font-size:0.75rem;">Scarf</button>` : ''}
                ${state.ownedShop.includes('shop_acc_cap') ? `<button class="btn-manga ${av.accessory === 'cap' ? 'btn-primary' : ''}" data-acc="cap" style="padding:3px 8px;font-size:0.75rem;">Cap</button>` : ''}
              </div>
            </div>
            <div>
              <strong style="font-size:0.8rem;">Ink Mastery Skills (SP: ${state.player.sp})</strong>
              <div style="display:flex;flex-direction:column;gap:0.35rem;margin-top:0.25rem;">
                <button class="btn-manga" id="sk-sight" ${state.player.skills.inkSight || state.player.sp < 1 ? 'disabled' : ''} style="justify-content:space-between;font-size:0.75rem;">
                  <span>👁️ Ink Sight (Hidden Clues)</span><span>${state.player.skills.inkSight ? '✓ Learned' : '1 SP'}</span>
                </button>
                <button class="btn-manga" id="sk-tongue" ${state.player.skills.silverTongue || state.player.sp < 1 ? 'disabled' : ''} style="justify-content:space-between;font-size:0.75rem;">
                  <span>💬 Silver Tongue (+25% Bonds)</span><span>${state.player.skills.silverTongue ? '✓ Learned' : '1 SP'}</span>
                </button>
                <button class="btn-manga" id="sk-draft" ${state.player.skills.masterDrafter || state.player.sp < 2 ? 'disabled' : ''} style="justify-content:space-between;font-size:0.75rem;">
                  <span>🖋️ Master Drafter (+30% Ink)</span><span>${state.player.skills.masterDrafter ? '✓ Learned' : '2 SP'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelector('#prof-name-input').addEventListener('input', e => {
        state.player.name = (e.target as HTMLInputElement).value.trim() || 'Haru';
        save();
      });
      body.querySelectorAll('[data-hair]').forEach(b => b.addEventListener('click', () => { av.hair = (b as HTMLElement).dataset.hair; save(); drawProfile(); }));
      body.querySelectorAll('[data-outfit]').forEach(b => b.addEventListener('click', () => { av.outfit = (b as HTMLElement).dataset.outfit; save(); drawProfile(); }));
      body.querySelectorAll('[data-acc]').forEach(b => b.addEventListener('click', () => { av.accessory = (b as HTMLElement).dataset.acc; save(); drawProfile(); }));

      const learn = (key, cost) => {
        if (state.player.sp >= cost && !state.player.skills[key]) {
          state.player.sp -= cost;
          state.player.skills[key] = true;
          AudioEngine.playSFX('reward');
          save();
          drawProfile();
        }
      };
      body.querySelector('#sk-sight').addEventListener('click', () => learn('inkSight', 1));
      body.querySelector('#sk-tongue').addEventListener('click', () => learn('silverTongue', 1));
      body.querySelector('#sk-draft').addEventListener('click', () => learn('masterDrafter', 2));
    };

    drawProfile();
    document.getElementById('info-modal').classList.add('open');
  }

  function openSettingsModal() {
    openInfoModal('SETTINGS & SAVE DATA', `
      <div style="display:flex;flex-direction:column;gap:0.85rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span>Atmospheric Music</span>
          <button class="btn-manga" id="set-music">${AudioEngine.musicEnabled ? 'ON 🔊' : 'OFF 🔇'}</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span>Sound Effects</span>
          <button class="btn-manga" id="set-sfx">${AudioEngine.sfxEnabled ? 'ON' : 'OFF'}</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span>Volume</span>
          <input type="range" id="set-vol" min="0" max="1" step="0.05" value="${AudioEngine.volume}" />
        </div>
        <hr style="border:none;border-top:2px solid #111;" />
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span>Reset Local Save Data</span>
          <button class="btn-manga btn-crimson" id="set-reset">Reset Progress</button>
        </div>
      </div>
    `);

    const body = document.getElementById('info-modal-body');
    body.querySelector('#set-music').addEventListener('click', e => {
      AudioEngine.toggleMusic();
      (e.target as HTMLElement).textContent = AudioEngine.musicEnabled ? 'ON 🔊' : 'OFF 🔇';
    });
    body.querySelector('#set-sfx').addEventListener('click', e => {
      AudioEngine.sfxEnabled = !AudioEngine.sfxEnabled;
      (e.target as HTMLElement).textContent = AudioEngine.sfxEnabled ? 'ON' : 'OFF';
    });
    body.querySelector('#set-vol').addEventListener('input', e => {
      AudioEngine.volume = Number((e.target as HTMLInputElement).value);
    });
    body.querySelector('#set-reset').addEventListener('click', () => {
      BackendAdapter.clearState();
      state = createDefaultState();
      document.getElementById('info-modal').classList.remove('open');
      document.getElementById('title-screen').style.display = 'flex';
      document.getElementById('btn-continue-game').style.display = 'none';
      toast('Save data cleared.');
    });
  }

  /* =========================================================
     11. BOOTSTRAP & EVENT WIRING
     ========================================================= */
  window.addEventListener('load', () => {
    const saved = BackendAdapter.loadState();
    if (saved && saved.started) {
      state = saved;
      syncDailyDate();
      document.getElementById('btn-continue-game').style.display = 'inline-flex';
    }

    document.getElementById('btn-continue-game').addEventListener('click', () => {
      AudioEngine.playSFX('page');
      document.getElementById('title-screen').style.display = 'none';
      renderStage();
    });

    document.getElementById('btn-new-game').addEventListener('click', () => {
      AudioEngine.playSFX('page');
      state = createDefaultState();
      state.started = true;
      save();
      document.getElementById('title-screen').style.display = 'none';
      renderStage();
      startPrologue();
    });

    document.getElementById('btn-title-sound').addEventListener('click', () => {
      AudioEngine.toggleMusic(true);
      toast('Atmospheric music enabled!');
    });

    document.getElementById('btn-audio-toggle').addEventListener('click', () => AudioEngine.toggleMusic());
    document.getElementById('btn-hud-profile').addEventListener('click', openProfileModal);
    document.getElementById('btn-settings-open').addEventListener('click', openSettingsModal);
    document.getElementById('btn-dlg-close').addEventListener('click', () => DialogueEngine.close());
    document.getElementById('btn-mg-close').addEventListener('click', () => MiniGames.close());
    document.getElementById('btn-info-close').addEventListener('click', () => document.getElementById('info-modal').classList.remove('open'));

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        AudioEngine.playSFX('click');
        state.currentView = (btn as HTMLElement).dataset.view;
        renderStage();
      });
    });

    updateHUD();
  });
})();
