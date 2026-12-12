import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  Coins,
  Compass,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Gavel,
  Heart,
  HelpCircle,
  LogOut,
  Package,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import {
  API_BASE,
  AuctionItem,
  InventorySlotItem,
  LeaderboardsResponse,
  MeResponse,
  ServerSummary,
  fetchAuctions,
  fetchLeaderboards,
  fetchMe,
  fetchServerSummary,
  logoutDiscord,
} from './lib/api';

type TabKey = 'home' | 'profile' | 'leaderboards' | 'auctions' | 'faq';

const SERVER_IP = 'play.4shu.dev';
const DISCORD_INVITE = 'https://discord.gg/YOUR_INVITE_CODE';

const FAQS = [
  {
    q: 'How do I join the SMP and link my account to this website?',
    a: 'Join the server on Minecraft Java 26.2, complete /register and /verify with the Eyeshu Discord bot DM flow so your Discord ID is linked to your UUID, then click "Login with Discord" at the top right.',
  },
  {
    q: 'How do Fahh Coins (FC), Bank, and Auctions work?',
    a: 'Fahh Coins are earned through Eyeshu level milestones, combat, trading, and player auctions. Your profile tracks both Wallet Coins and Bank Balance alongside your live wealth rank.',
  },
  {
    q: 'What happened to the 21-Gem system?',
    a: 'The 21-Gem system is currently toggled off in server configuration for core survival gameplay. Your profile includes a built-in Gem slot that automatically unlocks whenever gems are enabled.',
  },
  {
    q: 'What player data is synced to the web portal?',
    a: 'Only safe gameplay metadata is synced: your username, level/XP, Fahh Coins, K/D, playtime, online status, dimension/biome, and decoded inventory items. Passwords, IPs, and private /h home coordinates stay strictly on the game server.',
  },
  {
    q: 'What are the core in-game commands in Eyeshu 2.0?',
    a: 'Use /profile to open your in-game GUI, /shop and /buy for the server shop, /pt for playtime, /tpa & /tpaaccept for player teleports, /h for homes, and /settings (/u) for personal preferences.',
  },
];

function formatPlaytime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function formatItemName(material: string, displayName: string | null): string {
  if (displayName && displayName.trim()) return displayName.trim();
  return material
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function parseJsonArray(val: string | string[]): string[] {
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseJsonObject(val: string | Record<string, number>): Record<string, number> {
  if (val && typeof val === 'object' && !Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function formatDimension(dim: string | null): string {
  if (!dim) return 'Overworld';
  if (dim === 'NETHER') return 'The Nether';
  if (dim === 'THE_END') return 'The End';
  return 'Overworld';
}

export default function App() {
  const initialTab: TabKey =
    window.location.pathname === '/profile' ? 'profile' : 'home';

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [server, setServer] = useState<ServerSummary | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [boards, setBoards] = useState<LeaderboardsResponse | null>(null);
  const [auctions, setAuctions] = useState<AuctionItem[]>([]);
  const [lbCategory, setLbCategory] = useState<'richest' | 'topLevel' | 'topPvp' | 'topPlaytime'>('richest');
  const [selectedItem, setSelectedItem] = useState<InventorySlotItem | null>(null);
  const [storageFilter, setStorageFilter] = useState<string>('ALL');
  const [loadingMe, setLoadingMe] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [copiedIp, setCopiedIp] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadAllData = async () => {
    setRefreshing(true);
    try {
      const [srvRes, meRes, lbRes, aucRes] = await Promise.allSettled([
        fetchServerSummary(),
        fetchMe(),
        fetchLeaderboards(),
        fetchAuctions(),
      ]);

      if (srvRes.status === 'fulfilled') setServer(srvRes.value);
      if (meRes.status === 'fulfilled') setMe(meRes.value);
      if (lbRes.status === 'fulfilled') setBoards(lbRes.value);
      if (aucRes.status === 'fulfilled') setAuctions(aucRes.value.auctions || []);
    } finally {
      setLoadingMe(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get('auth_error');
    if (err) {
      setAuthError(`Discord login failed (${err.replace(/_/g, ' ')}). Please try again.`);
      window.history.replaceState({}, '', window.location.pathname);
    }
    loadAllData();
  }, []);

  const switchTab = (next: TabKey) => {
    setTab(next);
    setSelectedItem(null);
    const targetPath = next === 'profile' ? '/profile' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const copyServerIp = () => {
    navigator.clipboard.writeText(SERVER_IP);
    setCopiedIp(true);
    setTimeout(() => setCopiedIp(false), 2000);
  };

  const handleLogout = async () => {
    await logoutDiscord();
    setMe({ authenticated: false });
  };

  const player = me?.player ?? null;
  const kdRatio =
    player && player.deaths > 0
      ? (player.kills / player.deaths).toFixed(2)
      : player
      ? `${player.kills}.00`
      : '0.00';

  const storageTypes = Array.from(
    new Set((me?.inventory || []).map((i) => i.storage_type))
  );
  const filteredInventory = (me?.inventory || []).filter(
    (item) => storageFilter === 'ALL' || item.storage_type === storageFilter
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#090c10]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => switchTab('home')}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center font-display font-bold text-emerald-400 text-lg shadow-inner group-hover:bg-emerald-500/25 transition">
              E2
            </div>
            <div>
              <div className="font-display font-bold tracking-wider text-white text-base sm:text-lg leading-none">
                ASHUSMP
              </div>
              <div className="text-[11px] text-emerald-400/90 font-mono-stat mt-1">
                EYESHU 2.0 • 4SHU.DEV
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {(
              [
                ['home', 'Home', Compass],
                ['profile', 'My Profile', User],
                ['leaderboards', 'Leaderboards', Trophy],
                ['auctions', 'Auctions', Gavel],
                ['faq', 'FAQ & Rules', HelpCircle],
              ] as [TabKey, string, React.ElementType][]
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => switchTab(key)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                  tab === key
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={loadAllData}
              title="Refresh live data"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
            </button>

            {me?.authenticated && me.discord ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => switchTab('profile')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="max-w-[110px] truncate">{me.discord.username}</span>
                </button>
                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <a
                href={`${API_BASE}/auth/discord`}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-indigo-600/25 transition"
              >
                Login with Discord
              </a>
            )}
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="flex md:hidden overflow-x-auto px-3 py-2 gap-1.5 border-t border-slate-800/70">
          {(
            [
              ['home', 'Home'],
              ['profile', 'Profile'],
              ['leaderboards', 'Top'],
              ['auctions', 'Auctions'],
              ['faq', 'FAQ'],
            ] as [TabKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              className={`px-3 py-1 rounded-md text-xs font-medium shrink-0 ${
                tab === key
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 bg-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
        {authError && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
            {authError}
          </div>
        )}

        {/* ==================== HOME TAB ==================== */}
        {tab === 'home' && (
          <div className="space-y-6">
            {/* Hero Banner */}
            <section className="smp-card rounded-2xl p-6 sm:p-10 relative overflow-hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="space-y-4 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono-stat">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    SEASON 5 • JAVA 26.2 • LIVE SYNCED
                  </div>

                  <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
                    Survive, Trade &amp; Rule the <span className="text-emerald-400">Eyeshu SMP</span>
                  </h1>

                  <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
                    Custom economy powered by Fahh Coins, player auctions, Mayor politics, and real-time web profiles. Sign in with Discord to inspect your stats and inventory anywhere.
                  </p>

                  {/* Server IP & Discord Quick Bar */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      onClick={copyServerIp}
                      className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer shadow-lg shadow-emerald-500/20"
                    >
                      {copiedIp ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span className="font-mono-stat">{copiedIp ? 'COPIED IP!' : SERVER_IP}</span>
                    </button>

                    <button
                      onClick={() => switchTab('profile')}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold text-sm transition cursor-pointer"
                    >
                      View My Profile
                    </button>

                    <a
                      href={DISCORD_INVITE}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-sm font-medium transition"
                    >
                      <span>Discord</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {/* Live Server Status Widget */}
                <div className="bg-[#090c10]/90 border border-slate-800 rounded-2xl p-5 min-w-[260px] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-stat uppercase text-slate-400">Server Status</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-mono-stat">
                      ONLINE
                    </span>
                  </div>
                  <div>
                    <div className="text-3xl font-bold font-mono-stat text-white">
                      {server ? server.onlineCount : '—'}{' '}
                      <span className="text-sm font-normal text-slate-400">players online</span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono-stat mt-1">
                      {server ? `${server.totalPlayers} total registered profiles` : 'Connecting to Neon...'}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono-stat">
                    <span className="text-slate-400">Mayor Tax</span>
                    <span className="text-amber-300">{server?.mayor ? `${server.mayor.tax_rate}%` : '0%'}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Server Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="smp-card rounded-xl p-5 flex items-start gap-3.5">
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400">Current Mayor</div>
                  <div className="text-lg font-bold font-display text-white mt-0.5">
                    {server?.mayor?.mayor_name || 'Election Pending'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {server?.mayor?.perk_data || 'Standard SMP economy perks active'}
                  </div>
                </div>
              </div>

              <div className="smp-card rounded-xl p-5 flex items-start gap-3.5">
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400">Economy &amp; Market</div>
                  <div className="text-lg font-bold font-display text-white mt-0.5">
                    Fahh Coins (FC)
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {auctions.length} active auctions on the market
                  </div>
                </div>
              </div>

              <div className="smp-card rounded-xl p-5 flex items-start gap-3.5">
                <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-300">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400">Gameplay Mode</div>
                  <div className="text-lg font-bold font-display text-white mt-0.5">
                    {server?.gemsEnabled ? '21-Gem Power Mode' : 'Classic Survival + RPG'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Levels, Vaults, TPA, Homes &amp; PvP Tracking
                  </div>
                </div>
              </div>
            </div>

            {/* Online Roster */}
            <section className="smp-card rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-400" />
                  <span>Online Players</span>
                </h2>
                <span className="text-xs font-mono-stat text-slate-400">
                  {server?.onlineCount ?? 0} active
                </span>
              </div>

              {!server || server.onlinePlayers.length === 0 ? (
                <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-6 text-center text-sm text-slate-400">
                  No players are currently online. Log in with Discord to view your offline profile, bank, and items!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {server.onlinePlayers.map((op) => (
                    <div
                      key={op.uuid}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-emerald-500/40 transition"
                    >
                      <img
                        src={`https://mc-heads.net/avatar/${op.uuid}/44`}
                        alt={op.username}
                        className="w-11 h-11 rounded-lg bg-slate-900"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-white truncate">
                            {op.username}
                          </span>
                          {op.staff_rank && (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono-stat rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              {op.staff_rank}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 font-mono-stat truncate mt-0.5">
                          Lv.{op.level} • {formatDimension(op.dimension)} • {op.biome_name || 'plains'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== PROFILE TAB ==================== */}
        {tab === 'profile' && (
          <div className="space-y-6">
            {loadingMe ? (
              <div className="smp-card rounded-2xl p-10 text-center text-slate-400 text-sm">
                Checking your Discord session and loading Eyeshu profile...
              </div>
            ) : !me?.authenticated ? (
              <div className="smp-card rounded-2xl p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 flex items-center justify-center mx-auto">
                  <Shield className="w-6 h-6" />
                </div>
                <h2 className="text-2xl font-bold text-white">Connect Your Discord Account</h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Log in with the Discord account linked to your Minecraft character to view your Fahh Coins, Eyeshu level, K/D stats, live location, and inventory items.
                </p>
                <a
                  href={`${API_BASE}/auth/discord`}
                  className="inline-block px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition"
                >
                  Login with Discord
                </a>
              </div>
            ) : !me.linked || !player ? (
              <div className="smp-card rounded-2xl p-8 text-center space-y-3 max-w-xl mx-auto">
                <h2 className="text-2xl font-bold text-amber-300">Minecraft Account Not Linked</h2>
                <p className="text-sm text-slate-300">
                  Logged in as <span className="font-semibold text-white">{me.discord?.username}</span>, but no linked Minecraft UUID was found in Eyeshu yet.
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Join <span className="font-mono-stat text-emerald-300">{SERVER_IP}</span>, complete <span className="font-mono-stat text-white">/register</span> and <span className="font-mono-stat text-white">/verify</span> via the Discord bot, wait ~45 seconds for Neon sync, and click Refresh.
                </p>
              </div>
            ) : (
              <>
                {/* Player Identity & Wealth Banner */}
                <section className="smp-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                    <img
                      src={`https://mc-heads.net/body/${player.uuid}/90`}
                      alt={player.username}
                      className="h-24 w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)]"
                    />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl sm:text-3xl font-bold text-white">
                          {player.username}
                        </h1>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-mono-stat border ${
                            player.is_online
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {player.is_online ? 'ONLINE NOW' : 'OFFLINE'}
                        </span>
                        {player.staff_rank && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono-stat bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {player.staff_rank}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-300 font-mono-stat">
                        Eyeshu Level <span className="text-emerald-400 font-bold">{player.level}</span> ({player.level_xp.toLocaleString()} XP) • Playtime:{' '}
                        <span className="text-white">{formatPlaytime(player.playtime_seconds)}</span>
                      </div>

                      <div className="text-xs text-slate-400 font-mono-stat">
                        {formatDimension(player.dimension)} ({player.world_name || 'world'}) • Biome:{' '}
                        <span className="text-slate-200">{player.biome_name || 'plains'}</span>
                        {player.is_online && player.pos_x !== null && (
                          <span className="text-emerald-300">
                            {' '}
                            @ {player.pos_x}, {player.pos_y}, {player.pos_z}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Fahh Coins Card */}
                  <div className="bg-slate-950/90 border border-amber-500/25 rounded-xl p-4 min-w-[240px]">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Total Fahh Coins</span>
                      {me.wealthRank && (
                        <span className="font-mono-stat text-emerald-400">Rank #{me.wealthRank}</span>
                      )}
                    </div>
                    <div className="text-2xl sm:text-3xl font-bold font-mono-stat text-amber-300 mt-1">
                      {(player.wallet_coins + player.bank_balance).toLocaleString()} FC
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-stat mt-1.5 flex justify-between">
                      <span>Wallet: {player.wallet_coins.toLocaleString()}</span>
                      <span>Bank: {player.bank_balance.toLocaleString()}</span>
                    </div>
                  </div>
                </section>

                {/* Combat & Vanilla Stats Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="smp-card rounded-xl p-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Swords className="w-3.5 h-3.5 text-rose-400" />
                      <span>PvP K/D Ratio</span>
                    </div>
                    <div className="text-2xl font-bold font-mono-stat text-white mt-1.5">{kdRatio}</div>
                    <div className="text-[11px] text-slate-400 font-mono-stat mt-0.5">
                      {player.kills} Kills / {player.deaths} Deaths
                    </div>
                  </div>

                  <div className="smp-card rounded-xl p-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Award className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Vanilla XP Level</span>
                    </div>
                    <div className="text-2xl font-bold font-mono-stat text-emerald-300 mt-1.5">
                      Lv.{player.mc_xp_level}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-stat mt-0.5">
                      Bar: {Math.round((player.mc_xp_progress || 0) * 100)}%
                    </div>
                  </div>

                  <div className="smp-card rounded-xl p-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Heart className="w-3.5 h-3.5 text-rose-400" />
                      <span>Vitals</span>
                    </div>
                    <div className="text-2xl font-bold font-mono-stat text-rose-300 mt-1.5">
                      {player.health} HP
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-stat mt-0.5">
                      Food: {player.food_level}/20
                    </div>
                  </div>

                  <div className="smp-card rounded-xl p-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Activity className="w-3.5 h-3.5 text-sky-400" />
                      <span>Vanilla Activity</span>
                    </div>
                    <div className="text-2xl font-bold font-mono-stat text-sky-300 mt-1.5">
                      {(player.vanilla_stats?.walk_m ?? 0).toLocaleString()}m
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-stat mt-0.5">
                      Mobs: {player.vanilla_stats?.mob_kills ?? 0} • Fish: {player.vanilla_stats?.fish_caught ?? 0}
                    </div>
                  </div>
                </div>

                {/* Gem Slot (Automatically renders if gemsEnabled becomes true) */}
                {me.gemsEnabled && (
                  <section className="smp-card rounded-2xl p-5 border border-fuchsia-500/35 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-fuchsia-500/15 text-fuchsia-300">
                      <Flame className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-xs font-mono-stat uppercase text-fuchsia-300">
                        Active Soul Gem
                      </div>
                      <div className="text-lg font-bold font-display text-white">
                        {player.gem_id === 0
                          ? 'Aetherion Gem (Mythic #0)'
                          : player.gem_id > 0
                          ? `Gem #${player.gem_id}`
                          : 'No Gem Bound'}
                        {player.gem_mastery > 0 && ` • Mastery Tier ${player.gem_mastery}`}
                      </div>
                    </div>
                  </section>
                )}

                {/* Inventory & Vault Viewer */}
                <section className="smp-card rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Package className="w-5 h-5 text-emerald-400" />
                      <span>Synced Inventory &amp; Storage</span>
                    </h2>

                    {storageTypes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {['ALL', ...storageTypes].map((st) => (
                          <button
                            key={st}
                            onClick={() => setStorageFilter(st)}
                            className={`px-2.5 py-1 rounded-md text-xs font-mono-stat uppercase cursor-pointer ${
                              storageFilter === st
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-slate-900 text-slate-400 border border-slate-800'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {filteredInventory.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No inventory items synced for this filter yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      <div className="lg:col-span-2 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                        {filteredInventory.map((item, idx) => {
                          const title = formatItemName(item.material, item.display_name);
                          const isSelected = selectedItem === item;
                          const hasEnch = Object.keys(parseJsonObject(item.enchants_json)).length > 0;
                          return (
                            <button
                              key={`${item.storage_type}-${item.slot_index}-${idx}`}
                              onClick={() => setSelectedItem(item)}
                              className={`mc-inv-slot rounded-lg p-2.5 text-left transition cursor-pointer flex flex-col justify-between min-h-[82px] ${
                                isSelected ? 'ring-2 ring-emerald-400 border-emerald-400' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-mono-stat text-slate-500 uppercase truncate">
                                  {item.storage_type}
                                </span>
                                <span className="text-xs font-mono-stat font-bold text-amber-300">
                                  x{item.amount}
                                </span>
                              </div>
                              <div
                                className={`text-xs font-medium line-clamp-2 mt-1 ${
                                  hasEnch ? 'text-sky-300' : 'text-slate-100'
                                }`}
                              >
                                {title}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Minecraft-style Item Tooltip Box */}
                      <div className="rounded-xl bg-[#070a0e] border-2 border-indigo-500/30 p-4 h-fit">
                        {selectedItem ? (
                          <div className="space-y-2.5">
                            <div className="text-[11px] font-mono-stat text-emerald-400 uppercase">
                              {selectedItem.storage_type} • Slot #{selectedItem.slot_index}
                            </div>
                            <div className="text-base font-bold text-white">
                              {formatItemName(selectedItem.material, selectedItem.display_name)}
                            </div>
                            <div className="text-xs font-mono-stat text-slate-400">
                              ID: {selectedItem.material} • Count: {selectedItem.amount}
                            </div>

                            {Object.keys(parseJsonObject(selectedItem.enchants_json)).length > 0 && (
                              <div className="pt-2 border-t border-slate-800 space-y-1">
                                <div className="text-[11px] text-sky-300 font-semibold">
                                  Enchantments
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {Object.entries(parseJsonObject(selectedItem.enchants_json)).map(
                                    ([ench, lvl]) => (
                                      <span
                                        key={ench}
                                        className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-[11px] font-mono-stat text-sky-200"
                                      >
                                        {ench} {lvl}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>
                            )}

                            {parseJsonArray(selectedItem.lore_json).length > 0 && (
                              <div className="pt-2 border-t border-slate-800 space-y-1">
                                <div className="text-[11px] text-slate-400 font-semibold">Lore</div>
                                {parseJsonArray(selectedItem.lore_json).map((line, i) => (
                                  <p key={i} className="text-xs text-purple-300/90">
                                    {line}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Select any item slot on the left to inspect its custom name, enchantments, and lore.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* ==================== LEADERBOARDS TAB ==================== */}
        {tab === 'leaderboards' && (
          <section className="smp-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span>SMP Hall of Fame</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['richest', 'Fahh Coins'],
                    ['topLevel', 'Eyeshu Level'],
                    ['topPvp', 'Kills & K/D'],
                    ['topPlaytime', 'Playtime'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setLbCategory(key)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
                      lbCategory === key
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400 font-mono-stat">
                    <th className="py-3 px-3">Rank</th>
                    <th className="py-3 px-3">Player</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Stat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(boards?.[lbCategory] || []).map((entry, idx) => {
                    let metricText = '';
                    if (lbCategory === 'richest') {
                      metricText = `${(entry.total_wealth ?? 0).toLocaleString()} FC`;
                    } else if (lbCategory === 'topLevel') {
                      metricText = `Lv.${entry.level ?? 1} (${(entry.level_xp ?? 0).toLocaleString()} XP)`;
                    } else if (lbCategory === 'topPvp') {
                      metricText = `${entry.kills ?? 0} Kills • ${entry.kd ?? 0} K/D`;
                    } else {
                      metricText = formatPlaytime(entry.playtime_seconds ?? 0);
                    }

                    return (
                      <tr key={entry.uuid} className="hover:bg-slate-900/50">
                        <td className="py-3 px-3 font-mono-stat text-slate-400">#{idx + 1}</td>
                        <td className="py-3 px-3 font-medium text-white flex items-center gap-2.5">
                          <img
                            src={`https://mc-heads.net/avatar/${entry.uuid}/28`}
                            alt={entry.username}
                            className="w-7 h-7 rounded"
                          />
                          <span>{entry.username}</span>
                          {entry.staff_rank && (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono-stat rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              {entry.staff_rank}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono-stat text-xs">
                          <span className={entry.is_online ? 'text-emerald-400' : 'text-slate-500'}>
                            {entry.is_online ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono-stat text-amber-300 font-semibold">
                          {metricText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==================== AUCTIONS TAB ==================== */}
        {tab === 'auctions' && (
          <section className="smp-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Gavel className="w-5 h-5 text-amber-400" />
                <span>Live Auction House</span>
              </h2>
              <span className="text-xs font-mono-stat text-slate-400">
                {auctions.length} active listings
              </span>
            </div>

            {auctions.length === 0 ? (
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-6 text-center text-sm text-slate-400">
                No active auctions right now. List items in-game to see them appear here automatically!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {auctions.map((a) => (
                  <div
                    key={a.auction_id}
                    className="rounded-xl bg-slate-950/85 border border-slate-800 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white truncate">
                        {formatItemName(a.material, a.display_name)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 text-xs font-mono-stat">
                        x{a.amount}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Seller: <span className="text-slate-200">{a.seller_name}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-mono-stat">
                      <span className="text-emerald-300">
                        Bid: {(a.current_bid > 0 ? a.current_bid : a.start_price).toLocaleString()} FC
                      </span>
                      {a.buyout_price > 0 && (
                        <span className="text-amber-300">
                          Buyout: {a.buyout_price.toLocaleString()} FC
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ==================== FAQ TAB ==================== */}
        {tab === 'faq' && (
          <section className="smp-card rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-emerald-400" />
              <span>Eyeshu 2.0 &amp; Server Guide</span>
            </h2>
            <div className="space-y-3">
              {FAQS.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-1.5"
                >
                  <h3 className="font-semibold text-emerald-300 text-sm sm:text-base">{item.q}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500 font-mono-stat">
        ASHUSMP • Powered by Eyeshu 2.0 &amp; 4shu.dev
      </footer>
    </div>
  );
}
