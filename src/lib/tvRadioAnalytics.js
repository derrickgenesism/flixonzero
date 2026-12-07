import { createAdminClient } from '@/utils/supabase/admin';

const PRESENCE_TTL_MS = 75 * 1000; // 75 seconds active window
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000; // Africa/Kampala (UTC+3)

function getEatDayBounds() {
  const nowUtcMs = Date.now();
  const eatNow = new Date(nowUtcMs + EAT_OFFSET_MS);

  const y = eatNow.getUTCFullYear();
  const m = eatNow.getUTCMonth();
  const d = eatNow.getUTCDate();
  const dow = eatNow.getUTCDay();

  const todayStart = new Date(Date.UTC(y, m, d) - EAT_OFFSET_MS);
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
  const weekStart = new Date(todayStart.getTime() - dow * 24 * 60 * 60 * 1000);
  const monthStart = new Date(Date.UTC(y, m, 1) - EAT_OFFSET_MS);

  return { todayStart, yesterdayStart, weekStart, monthStart };
}

function getPresenceMap() {
  if (!globalThis.__flixonBroadcastPresence) {
    globalThis.__flixonBroadcastPresence = new Map();
  }
  return globalThis.__flixonBroadcastPresence;
}

export function pruneAndGetLivePresence() {
  const map = getPresenceMap();
  const cutoff = Date.now() - PRESENCE_TTL_MS;
  for (const [key, entry] of map.entries()) {
    if (!entry?.updatedAtMs || entry.updatedAtMs < cutoff) {
      map.delete(key);
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}

export function detectDeviceLabel(ua = '') {
  const s = String(ua || '').toLowerCase();
  if (/iphone|ipad|ipod/.test(s)) return 'iPhone / iOS';
  if (/android/.test(s)) return 'Android';
  if (/windows/.test(s)) return 'Windows';
  if (/macintosh|mac os/.test(s)) return 'Mac';
  if (/linux/.test(s)) return 'Linux';
  return 'Other';
}

export function updateLivePresence({
  sessionId,
  visitorId,
  userId,
  email,
  mode,
  stationId,
  stationName,
  userAgent,
}) {
  if (!sessionId && !visitorId) return;
  const map = getPresenceMap();
  const key = sessionId || visitorId;
  const existing = map.get(key);

  map.set(key, {
    key,
    sessionId: sessionId || existing?.sessionId || null,
    visitorId: visitorId || existing?.visitorId || null,
    userId: userId || existing?.userId || null,
    email: email || existing?.email || null,
    mode: mode === 'radio' ? 'radio' : 'tv',
    stationId: stationId || existing?.stationId || '',
    stationName: stationName || existing?.stationName || 'Unknown Station',
    device: detectDeviceLabel(userAgent || existing?.userAgent),
    userAgent: userAgent || existing?.userAgent || '',
    startedAtMs: existing?.startedAtMs || Date.now(),
    updatedAtMs: Date.now(),
  });
}

function parseTvPath(path = '') {
  try {
    const qIdx = path.indexOf('?');
    if (qIdx === -1) return { mode: 'tv', station: '', event: 'visit', movie: '' };
    const params = new URLSearchParams(path.slice(qIdx + 1));
    return {
      mode: params.get('mode') === 'radio' ? 'radio' : 'tv',
      station: params.get('station') || '',
      event: params.get('event') || 'play',
      movie: params.get('movie') || '',
    };
  } catch {
    return { mode: 'tv', station: '', event: 'visit', movie: '' };
  }
}

export async function getTvRadioAnalytics() {
  const supabase = createAdminClient();
  const { todayStart, yesterdayStart, weekStart, monthStart } = getEatDayBounds();

  const [
    { data: rows, error },
    { count: allTimeCount },
  ] = await Promise.all([
    supabase
      .from('site_visits')
      .select('id, visitor_id, session_id, user_id, path, user_agent, created_at')
      .ilike('path', '/account/tv%')
      .order('created_at', { ascending: false })
      .limit(5000),
    supabase
      .from('site_visits')
      .select('id', { count: 'exact', head: true })
      .ilike('path', '/account/tv%'),
  ]);

  if (error) {
    console.error('[TV Analytics Error]:', error.message);
  }

  const allRows = rows || [];

  // Live right now from presence map
  const liveListeners = pruneAndGetLivePresence();
  const liveTvList = liveListeners.filter((l) => l.mode === 'tv');
  const liveRadioList = liveListeners.filter((l) => l.mode === 'radio');

  // Unique live people right now (by userId or visitorId)
  const liveUniquePeople = new Set(
    liveListeners.map((l) => (l.userId ? `u:${l.userId}` : `v:${l.visitorId || l.key}`))
  ).size;

  const liveStationBreakdownMap = {};
  liveListeners.forEach((l) => {
    const k = `${l.mode}|${l.stationName}`;
    if (!liveStationBreakdownMap[k]) {
      liveStationBreakdownMap[k] = { mode: l.mode, station: l.stationName, count: 0 };
    }
    liveStationBreakdownMap[k].count += 1;
  });
  const liveStationBreakdown = Object.values(liveStationBreakdownMap).sort((a, b) => b.count - a.count);

  // Person uniqueness (account-level when logged in; device visitor_id when guest)
  const todayUniquePeople = new Set();
  const yesterdayUniquePeople = new Set();
  const weekUniquePeople = new Set();
  const monthUniquePeople = new Set();
  const allUniquePeople = new Set();

  // Device uniqueness (by browser/device visitor_id)
  const todayUniqueDevices = new Set();
  const weekUniqueDevices = new Set();

  let visitsToday = 0;
  let visitsYesterday = 0;
  let visitsWeek = 0;
  let visitsMonth = 0;

  let tvPlaysToday = 0;
  let radioPlaysToday = 0;
  let tvPlaysAll = 0;
  let radioPlaysAll = 0;
  let suggestionClicksToday = 0;
  let suggestionClicksAll = 0;

  const tvStationStats = {};
  const radioStationStats = {};
  const suggestionMovieStats = {};
  const deviceStats = {};

  allRows.forEach((r) => {
    const dt = new Date(r.created_at);
    const deviceId = r.visitor_id || r.session_id || String(r.id);
    const personKey = r.user_id ? `u:${r.user_id}` : `v:${deviceId}`;
    const parsed = parseTvPath(r.path);
    const device = detectDeviceLabel(r.user_agent);

    allUniquePeople.add(personKey);

    const isToday = dt >= todayStart;
    const isYesterday = dt >= yesterdayStart && dt < todayStart;
    const isWeek = dt >= weekStart;
    const isMonth = dt >= monthStart;

    if (isToday) {
      visitsToday++;
      todayUniquePeople.add(personKey);
      todayUniqueDevices.add(deviceId);
    } else if (isYesterday) {
      visitsYesterday++;
      yesterdayUniquePeople.add(personKey);
    }
    if (isWeek) {
      visitsWeek++;
      weekUniquePeople.add(personKey);
      weekUniqueDevices.add(deviceId);
    }
    if (isMonth) {
      visitsMonth++;
      monthUniquePeople.add(personKey);
    }

    if (parsed.event === 'movie_suggestion_click') {
      suggestionClicksAll++;
      if (isToday) suggestionClicksToday++;
      if (parsed.movie) {
        if (!suggestionMovieStats[parsed.movie]) {
          suggestionMovieStats[parsed.movie] = { title: parsed.movie, clicks: 0 };
        }
        suggestionMovieStats[parsed.movie].clicks += 1;
      }
      return;
    }

    // Track device count once per unique device-day (or per event cleanly)
    deviceStats[device] = deviceStats[device] || new Set();
    deviceStats[device].add(deviceId);

    if (parsed.mode === 'radio') {
      radioPlaysAll++;
      if (isToday) radioPlaysToday++;
      if (parsed.station) {
        if (!radioStationStats[parsed.station]) {
          radioStationStats[parsed.station] = { name: parsed.station, plays: 0, viewers: new Set(), playsToday: 0 };
        }
        radioStationStats[parsed.station].plays += 1;
        if (isToday) radioStationStats[parsed.station].playsToday += 1;
        radioStationStats[parsed.station].viewers.add(personKey);
      }
    } else {
      tvPlaysAll++;
      if (isToday) tvPlaysToday++;
      if (parsed.station) {
        if (!tvStationStats[parsed.station]) {
          tvStationStats[parsed.station] = { name: parsed.station, plays: 0, viewers: new Set(), playsToday: 0 };
        }
        tvStationStats[parsed.station].plays += 1;
        if (isToday) tvStationStats[parsed.station].playsToday += 1;
        tvStationStats[parsed.station].viewers.add(personKey);
      }
    }
  });

  // Resolve user emails for recent activity rows
  const recentRows = allRows.slice(0, 60);
  const userIdsToResolve = Array.from(
    new Set(recentRows.map((r) => r.user_id).filter(Boolean))
  ).slice(0, 40);

  const emailMap = {};
  if (userIdsToResolve.length > 0) {
    const lookups = await Promise.allSettled(
      userIdsToResolve.map((uid) => supabase.auth.admin.getUserById(uid))
    );
    lookups.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value?.data?.user?.email) {
        emailMap[userIdsToResolve[idx]] = res.value.data.user.email;
      }
    });
  }

  const recentActivity = recentRows.map((r) => {
    const parsed = parseTvPath(r.path);
    return {
      id: r.id,
      email: r.user_id ? emailMap[r.user_id] || 'Member' : 'Guest',
      visitorId: r.visitor_id ? `${r.visitor_id.slice(0, 8)}...` : '—',
      mode: parsed.mode,
      station: parsed.station || (parsed.event === 'movie_suggestion_click' ? parsed.movie : 'Watch TV Hub'),
      event: parsed.event,
      device: detectDeviceLabel(r.user_agent),
      createdAt: r.created_at,
    };
  });

  const topTvStations = Object.values(tvStationStats)
    .map((s) => ({ name: s.name, plays: s.plays, playsToday: s.playsToday, uniqueViewers: s.viewers.size }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 15);

  const topRadioStations = Object.values(radioStationStats)
    .map((s) => ({ name: s.name, plays: s.plays, playsToday: s.playsToday, uniqueListeners: s.viewers.size }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 15);

  const topSuggestedMovies = Object.values(suggestionMovieStats)
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 10);

  const devices = Object.entries(deviceStats)
    .map(([name, vidSet]) => ({ name, count: vidSet.size }))
    .sort((a, b) => b.count - a.count);

  return {
    live: {
      totalNow: liveListeners.length,
      uniquePeopleNow: liveUniquePeople,
      watchingTvNow: liveTvList.length,
      listeningRadioNow: liveRadioList.length,
      stationBreakdown: liveStationBreakdown,
      activeSessions: liveListeners.slice(0, 30),
    },
    kpis: {
      visitsToday,
      visitsYesterday,
      visitsWeek,
      visitsMonth,
      allTimeTotal: allTimeCount || allRows.length,
      uniqueToday: todayUniquePeople.size,
      uniqueDevicesToday: todayUniqueDevices.size,
      uniqueYesterday: yesterdayUniquePeople.size,
      uniqueWeek: weekUniquePeople.size,
      uniqueDevicesWeek: weekUniqueDevices.size,
      uniqueMonth: monthUniquePeople.size,
      uniqueAllTime: allUniquePeople.size,
      tvPlaysToday,
      radioPlaysToday,
      tvPlaysAll,
      radioPlaysAll,
      suggestionClicksToday,
      suggestionClicksAll,
    },
    topTvStations,
    topRadioStations,
    topSuggestedMovies,
    devices,
    recentActivity,
  };
}
