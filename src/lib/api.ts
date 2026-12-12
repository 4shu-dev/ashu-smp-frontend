export const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ||
  'https://smp-api.4shu.dev';

export interface OnlinePlayer {
  uuid: string;
  username: string;
  level: number;
  staff_rank: string | null;
  dimension: string | null;
  biome_name: string | null;
}

export interface MayorState {
  mayor_uuid: string | null;
  mayor_name: string | null;
  term_start: number;
  term_end: number;
  tax_rate: number;
  perk_data: string | null;
  gems_enabled: boolean;
}

export interface ServerSummary {
  onlineCount: number;
  totalPlayers: number;
  onlinePlayers: OnlinePlayer[];
  mayor: MayorState | null;
  gemsEnabled: boolean;
}

export interface PlayerProfileData {
  uuid: string;
  username: string;
  level: number;
  level_xp: number;
  wallet_coins: number;
  bank_balance: number;
  gem_id: number;
  gem_mastery: number;
  playtime_seconds: number;
  kills: number;
  deaths: number;
  staff_rank: string | null;
  created_at: number;
  last_seen: number;
  is_online: boolean;
  mc_xp_level: number;
  mc_xp_progress: number;
  health: number;
  food_level: number;
  world_name: string | null;
  dimension: string | null;
  biome_name: string | null;
  pos_x: number | null;
  pos_y: number | null;
  pos_z: number | null;
  vanilla_stats?: Record<string, number>;
}

export interface InventorySlotItem {
  storage_type: string;
  slot_index: number;
  material: string;
  amount: number;
  display_name: string | null;
  lore_json: string | string[];
  enchants_json: string | Record<string, number>;
  updated_at: number;
}

export interface MeResponse {
  authenticated: boolean;
  linked?: boolean;
  discord?: {
    id: string;
    username: string;
    avatar: string | null;
  };
  gemsEnabled?: boolean;
  wealthRank?: number | null;
  player?: PlayerProfileData | null;
  inventory?: InventorySlotItem[];
}

export interface LeaderboardEntry {
  uuid: string;
  username: string;
  level?: number;
  level_xp?: number;
  wallet_coins?: number;
  bank_balance?: number;
  total_wealth?: number;
  kills?: number;
  deaths?: number;
  kd?: number;
  playtime_seconds?: number;
  staff_rank: string | null;
  is_online: boolean;
}

export interface LeaderboardsResponse {
  richest: LeaderboardEntry[];
  topLevel: LeaderboardEntry[];
  topPvp: LeaderboardEntry[];
  topPlaytime: LeaderboardEntry[];
}

export interface AuctionItem {
  auction_id: string;
  seller_uuid: string;
  seller_name: string;
  material: string;
  display_name: string | null;
  amount: number;
  start_price: number;
  current_bid: number;
  highest_bidder_name: string | null;
  buyout_price: number;
  status: string;
  created_at: number;
  expires_at: number;
}

export async function fetchServerSummary(): Promise<ServerSummary> {
  const res = await fetch(`${API_BASE}/api/server`);
  if (!res.ok) throw new Error('Failed to load server status');
  return res.json();
}

export async function fetchMe(): Promise<MeResponse> {
  const res = await fetch(`${API_BASE}/api/me`, { credentials: 'include' });
  if (res.status === 401) return { authenticated: false };
  if (!res.ok) throw new Error('Failed to load profile');
  return res.json();
}

export async function fetchLeaderboards(): Promise<LeaderboardsResponse> {
  const res = await fetch(`${API_BASE}/api/leaderboards`);
  if (!res.ok) throw new Error('Failed to load leaderboards');
  return res.json();
}

export async function fetchAuctions(): Promise<{ auctions: AuctionItem[] }> {
  const res = await fetch(`${API_BASE}/api/auctions`);
  if (!res.ok) throw new Error('Failed to load auctions');
  return res.json();
}

export async function logoutDiscord(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
}
