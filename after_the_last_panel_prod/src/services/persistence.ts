import type { GameState } from '../types/game';

const STORAGE_KEY = 'after_the_last_panel_save_v1';

export class PersistenceService {
  private supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  private supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  get isCloudConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseKey);
  }

  saveLocal(state: GameState): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  loadLocal(): GameState | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GameState) : null;
    } catch {
      return null;
    }
  }

  clearLocal(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  async syncToCloud(userId: string, accessToken: string, state: GameState): Promise<boolean> {
    if (!this.isCloudConfigured) return false;
    try {
      const res = await fetch(`${this.supabaseUrl}/rest/v1/player_saves`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseKey!,
          Authorization: `Bearer ${accessToken}`,
          Prefer: 'resolution=merge-duplicates'
        },
        body: JSON.stringify({ user_id: userId, save_data: state, updated_at: new Date().toISOString() })
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const persistence = new PersistenceService();
