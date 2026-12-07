'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';

// ── Helpers ──────────────────────────────────────────────────────────────────
function fmt(n) { return Number(n || 0).toLocaleString(); }
function fmtDate(d) { return new Date(d).toLocaleDateString('en-UG', { day: '2-digit', month: 'short', year: 'numeric' }); }

function GrowthBadge({ value }) {
  if (value === null || value === undefined || isNaN(value)) return null;
  const num = Number(value);
  const isPos = num >= 0;
  const color = isPos ? '#4ade80' : '#ff6b6b';
  const icon = isPos ? '↑' : '↓';
  
  return (
    <span style={{ 
      color, fontSize: '11px', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', 
      gap: '2px', background: `${color}20`, padding: '2px 6px', borderRadius: '4px',
      marginLeft: '8px'
    }}>
      {icon} {Math.abs(num)}%
    </span>
  );
}

function KpiCard({ label, value, unit, sub, subColor, accent, icon, growth }) {
  return (
    <div style={{
      background: 'var(--bg2)', padding: '22px 24px', borderRadius: '16px',
      border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px',
      position: 'relative', overflowX: 'auto', overflowY: 'hidden', WebkitOverflowScrolling: 'touch',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ color: 'var(--text2)', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{label}</div>
        <div style={{ fontSize: '20px', opacity: 0.4 }}>{icon}</div>
      </div>
      <div style={{ fontSize: '30px', fontWeight: '900', color: accent || '#fff', lineHeight: 1, display: 'flex', alignItems: 'center' }}>
        {value} 
        {unit && <span style={{ fontSize: '13px', color: 'var(--text2)', fontWeight: '600', marginLeft: '4px' }}>{unit}</span>}
        {growth !== undefined && <GrowthBadge value={growth} />}
      </div>
      {sub && <div style={{ fontSize: '12px', color: subColor || 'var(--text3)', fontWeight: '500' }}>{sub}</div>}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '2px', background: accent || 'transparent', opacity: 0.4 }} />
    </div>
  );
}

function SectionHeading({ title }) {
  return (
    <div style={{ marginBottom: '16px', marginTop: '32px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
      <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#fff', margin: 0 }}>{title}</h2>
    </div>
  );
}

function SortableTable({ columns, data, defaultSort, defaultDir = 'desc' }) {
  const [sort, setSort] = useState(defaultSort || columns[0].key);
  const [dir, setDir] = useState(defaultDir);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const PAGE = 10;

  const filtered = useMemo(() => {
    if (!search) return data;
    const q = search.toLowerCase();
    return data.filter(row =>
      columns.some(col => String(row[col.key] ?? '').toLowerCase().includes(q))
    );
  }, [data, search, columns]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const av = a[sort]; const bv = b[sort];
      if (av == null) return 1; if (bv == null) return -1;
      const diff = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv));
      return dir === 'asc' ? diff : -diff;
    });
  }, [filtered, sort, dir]);

  const paged = sorted.slice(page * PAGE, (page + 1) * PAGE);
  const totalPages = Math.ceil(sorted.length / PAGE);

  const toggle = (key) => {
    if (sort === key) setDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSort(key); setDir('desc'); }
    setPage(0);
  };

  return (
    <div>
      <div style={{ padding: '12px 16px 12px', borderBottom: '1px solid var(--border)' }}>
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(0); }}
          placeholder="Search..."
          style={{
            width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border)',
            borderRadius: '8px', padding: '8px 12px', color: '#fff', fontSize: '13px', outline: 'none',
          }}
        />
      </div>
      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {columns.map(col => (
                <th
                  key={col.key}
                  onClick={() => toggle(col.key)}
                  style={{
                    padding: '12px 16px', color: sort === col.key ? 'var(--acc)' : 'var(--text2)',
                    fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap', userSelect: 'none',
                    fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px',
                  }}
                >
                  {col.label} {sort === col.key ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 && (
              <tr><td colSpan={columns.length} style={{ padding: '30px', textAlign: 'center', color: 'var(--text3)' }}>No data found</td></tr>
            )}
            {paged.map((row, i) => (
              <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                {columns.map(col => (
                  <td key={col.key} style={{ padding: '12px 16px', color: '#fff' }}>
                    {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid var(--border)', fontSize: '12px', color: 'var(--text2)' }}>
          <span>{sorted.length} results · Page {page + 1} of {totalPages}</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} style={{ padding: '4px 12px', borderRadius: '6px', background: 'rgba(255,255,255,0.08)', color: '#fff', border: 'none', cursor: 'pointer', opacity: page === 0 ? 0.4 : 1 }}>Prev</button>
            <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page === totalPages - 1} style={{ padding: '4px 12px', borderRadius: '6px', background: 'rgba(255,255,255,0.08)', color: '#fff', border: 'none', cursor: 'pointer', opacity: page === totalPages - 1 ? 0.4 : 1 }}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({ title, badge, children }) {
  return (
    <div style={{ background: 'var(--bg2)', borderRadius: '16px', border: '1px solid var(--border)', overflowX: 'auto', overflowY: 'hidden', WebkitOverflowScrolling: 'touch' }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.25)' }}>
        <h2 style={{ fontSize: '15px', fontWeight: '700', margin: 0 }}>{title}</h2>
        {badge && <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '20px', background: 'rgba(255,255,255,0.08)', color: 'var(--text2)' }}>{badge}</span>}
      </div>
      {children}
    </div>
  );
}

// ── Main Client Component ─────────────────────────────────────────────────────
export default function DashboardClient({ stats, transactions, recentSignups, topMovies, topUsers, liveActiveUsers = [] }) {
  const {
    totalUsers, activeSubscribers, conversionRate,
    totalRevenue, monthlyRevenue, revenueGrowth,
    totalViews, librarySize, premiumCount,
    
    // Transactions
    totalTxs, successfulTxs, pendingTxs, failedTxs, txConversionOverall,
    txsToday, txConversionToday,
    txsThisWeek, txConversionThisWeek,
    txsThisMonth,
    
    // Signups
    signupsToday, signupsYesterday, signupGrowthDaily,
    signupsThisWeek, signupGrowthWeekly,
    signupsThisMonth, signupGrowthMonthly,

    expiringIn7, expiringIn30,
    ppvRevenue, ppvMonthly,
    activePromos, comingSoonCount,
    
    // Web Analytics
    totalPageViews,
    visitsToday, visitsYesterday, visitsGrowthDaily,
    visitsThisWeek, visitsThisMonth,
    uniqueToday, uniqueYesterday, uniqueGrowthDaily,
    uniqueThisWeek, uniqueThisMonth,
    pagesPerVisitorToday, pagesPerVisitorThisWeek, pagesPerVisitorThisMonth,

    // Free Movies Analytics
    freeVisitsToday, freeVisitsYesterday, freeVisitsGrowthDaily,
    freeVisitsThisWeek, freeVisitsThisMonth, freeVisitsLastMonth, freeVisitsGrowthMonthly,
    freeVisitsAllTime,
    freeUniqueToday, freeUniqueYesterday, freeUniqueGrowthDaily,
    freeUniqueThisWeek, freeUniqueThisMonth,
    freeReturningToday, freeReturningThisWeek, freeReturningThisMonth,
    freeNewToday, freeNewThisWeek, freeNewThisMonth,
    freeReturnRateToday, freeReturnRateThisWeek, freeReturnRateThisMonth,
    freePagesPerVisitorToday, freePagesPerVisitorThisWeek, freePagesPerVisitorThisMonth,
    freeTrafficShareToday, freeTrafficShareThisMonth
  } = stats;

  const txColumns = [
    { key: 'created_at', label: 'Date', render: v => fmtDate(v) },
    { key: 'user_email', label: 'User' },
    { key: 'amount', label: 'Amount', render: v => fmt(v) },
    {
      key: 'status', label: 'Status', render: v => {
        const isSuccess = v === 'successful' || v === 'success';
        const isPending = v === 'pending';
        return (
          <span style={{
            padding: '3px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: '700', textTransform: 'uppercase',
            background: isSuccess ? 'rgba(74,222,128,0.12)' : (isPending ? 'rgba(255,165,0,0.12)' : 'rgba(239,68,68,0.12)'),
            color: isSuccess ? '#4ade80' : (isPending ? '#ffa500' : '#ef4444'),
          }}>{v}</span>
        );
      }
    },
    { key: 'tx_ref', label: 'Reference', render: v => <span style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text3)' }}>{v}</span> },
  ];

  const movieColumns = [
    { key: 'title', label: 'Title' },
    {
      key: 'type', label: 'Type', render: v => (
        <span style={{
          padding: '3px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: '700',
          background: v === 'genesis_free_movie' ? 'rgba(74,222,128,0.1)' : 'rgba(229,9,20,0.1)',
          color: v === 'genesis_free_movie' ? '#4ade80' : 'var(--acc)',
        }}>{v === 'genesis_free_movie' ? 'Free' : 'Premium'}</span>
      )
    },
    { key: 'views', label: 'Total Views', render: v => <strong style={{ color: '#f472b6' }}>{fmt(v)}</strong> },
  ];

  const userColumns = [
    { key: 'email', label: 'Email' },
    { key: 'watchCount', label: 'Watches', render: v => <strong style={{ color: '#60a5fa' }}>{fmt(v)}</strong> },
    {
      key: 'isSubscribed', label: 'Plan', render: v => (
        <span style={{
          padding: '3px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: '700',
          background: v ? 'rgba(74,222,128,0.1)' : 'rgba(255,255,255,0.05)',
          color: v ? '#4ade80' : 'var(--text3)',
        }}>{v ? 'Premium' : 'Free'}</span>
      )
    },
  ];

  const signupColumns = [
    { key: 'email', label: 'Email' },
    { key: 'subscription_end_date', label: 'Sub Ends', render: v => v ? fmtDate(v) : <span style={{ color: 'var(--text3)' }}>No plan</span> },
    { key: 'created_at', label: 'Joined', render: v => fmtDate(v) },
  ];

  return (
    <div style={{ padding: '28px', maxWidth: '1500px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '900', margin: '0 0 4px' }}>Analytics Dashboard</h1>
        <p style={{ margin: 0, color: 'var(--text2)', fontSize: '14px' }}>Detailed live insights for user growth and engagement.</p>
      </div>

      {/* Alerts Row */}
      {(expiringIn7 > 0 || pendingTxs > 0) && (
        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
          {expiringIn7 > 0 && (
            <div style={{ background: 'rgba(255,165,0,0.1)', border: '1px solid rgba(255,165,0,0.3)', borderRadius: '10px', padding: '10px 16px', display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px' }}>
              ⚠️ <strong style={{ color: '#ffa500' }}>{expiringIn7}</strong> subscriptions expiring within 7 days
            </div>
          )}
          {pendingTxs > 0 && (
            <div style={{ background: 'rgba(229,9,20,0.1)', border: '1px solid rgba(229,9,20,0.2)', borderRadius: '10px', padding: '10px 16px', display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px' }}>
              💳 <strong style={{ color: 'var(--acc)' }}>{pendingTxs}</strong> pending transactions all-time
            </div>
          )}
        </div>
      )}

      {/* Real-Time Active Users Section */}
      <SectionHeading title="🔴 Real-Time Active Users & Live Feed" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
        <KpiCard
          label="Online Right Now"
          value={stats.onlineNowCount || 0}
          sub="Active on site in last 30 minutes"
          accent="#10b981"
          icon="🟢"
        />
        <KpiCard
          label="Active Users Today"
          value={stats.activeTodayCount || 0}
          sub="Logged-in members active today"
          accent="#fbbf24"
          icon="🟡"
        />
        <KpiCard
          label="Total Registered Users"
          value={fmt(totalUsers)}
          sub="Platform user database"
          accent="#fff"
          icon="👥"
        />
        <KpiCard
          label="Active Subscribers"
          value={fmt(activeSubscribers)}
          sub={`${conversionRate}% platform conversion`}
          accent="#60a5fa"
          icon="⭐"
        />
      </div>

      {stats.tvRadioSummary && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(229,9,20,0.12), rgba(20,20,24,0.9))',
          border: '1px solid rgba(229,9,20,0.3)',
          borderRadius: '14px',
          padding: '16px 20px',
          marginBottom: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <strong style={{ color: '#fff', fontSize: '14px' }}>📺 Live TV &amp; Radio Today:</strong>
            <span style={{ fontSize: '13px', color: '#4ade80' }}>
              Watching TV Now: <strong>{stats.tvRadioSummary.watchingTvNow}</strong>
            </span>
            <span style={{ fontSize: '13px', color: '#38bdf8' }}>
              Listening Radio Now: <strong>{stats.tvRadioSummary.listeningRadioNow}</strong>
            </span>
            <span style={{ fontSize: '13px', color: 'var(--text2)' }}>
              Today: <strong>{stats.tvRadioSummary.visitsToday}</strong> visits ({stats.tvRadioSummary.uniqueToday} unique) · Top: <strong>{stats.tvRadioSummary.topStation}</strong>
            </span>
          </div>
          <Link href="/admin/tv-analytics" className="gms-btn gms-btn--primary" style={{ padding: '7px 14px', fontSize: '12px' }}>
            Full TV &amp; Radio Report →
          </Link>
        </div>
      )}

      {liveActiveUsers && liveActiveUsers.length > 0 && (
        <div style={{ background: 'var(--bg2)', borderRadius: '14px', border: '1px solid var(--border)', overflowX: 'auto', marginBottom: '28px' }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block', boxShadow: '0 0 8px #10b981' }}></span>
              <strong style={{ fontSize: '14px', color: '#fff' }}>Live User Activity Feed (Today)</strong>
            </div>
            <Link href="/admin/users?filter=online" style={{ fontSize: '12px', color: 'var(--acc)', textDecoration: 'none', fontWeight: '600' }}>
              View All Users &rarr;
            </Link>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.02)', color: 'var(--text3)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Member</th>
                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Status</th>
                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Current / Last Page</th>
                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Time</th>
              </tr>
            </thead>
            <tbody>
              {liveActiveUsers.slice(0, 10).map((u, i) => (
                <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ fontWeight: '600', color: '#fff' }}>{u.email}</span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {u.isOnline ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block', boxShadow: '0 0 6px #10b981' }}></span>
                        Online Now
                      </span>
                    ) : (
                      <span style={{ background: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                        Active Today
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '12px', color: 'var(--text2)' }}>
                    {u.path}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text3)' }}>
                    {new Date(u.lastActive).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SectionHeading title="Revenue & Content KPIs" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
        <KpiCard label="Total Revenue" value={fmt(totalRevenue)} unit="UGX" sub={`PPV: ${fmt(ppvRevenue)} UGX`} accent="#4ade80" icon="💰" />
        <KpiCard label="This Month" value={fmt(monthlyRevenue)} unit="UGX" growth={revenueGrowth} sub={`PPV: ${fmt(ppvMonthly)} UGX`} accent="#a78bfa" icon="📅" />
        <KpiCard label="Active Subscribers" value={fmt(activeSubscribers)} sub={`${conversionRate}% conversion rate`} accent="#60a5fa" icon="👥" />
        <KpiCard label="Content Library" value={fmt(librarySize)} sub={`${premiumCount} premium movies`} accent="#fb923c" icon="🎬" />
      </div>

      <SectionHeading title="User Growth & Signups" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
        <KpiCard label="Total Users" value={fmt(totalUsers)} sub="All-time registered users" accent="#fff" icon="👤" />
        <KpiCard label="Signups Today" value={fmt(signupsToday)} growth={signupGrowthDaily} sub={`vs ${signupsYesterday} yesterday`} accent="#0ea5e9" icon="✨" />
        <KpiCard label="Signups This Week" value={fmt(signupsThisWeek)} growth={signupGrowthWeekly} sub="Sunday to present" accent="#6366f1" icon="📈" />
        <KpiCard label="Signups This Month" value={fmt(signupsThisMonth)} growth={signupGrowthMonthly} sub="Current calendar month" accent="#c084fc" icon="🚀" />
      </div>

      <SectionHeading title="Transaction Analytics (Success / Pending / Failed)" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
        <KpiCard label="Total Txs (All Time)" value={fmt(totalTxs)} sub={`${fmt(successfulTxs)} S / ${fmt(pendingTxs)} P / ${fmt(failedTxs)} F`} accent="#34d399" icon="💳" />
        <KpiCard label="Transactions Today" value={fmt(txsToday.tried)} sub={`${txConversionToday}% success rate (${txsToday.successful} S / ${txsToday.pending} P)`} accent="#34d399" icon="📅" />
        <KpiCard label="Transactions This Week" value={fmt(txsThisWeek.tried)} sub={`${txConversionThisWeek}% success rate (${txsThisWeek.successful} S / ${txsThisWeek.pending} P)`} accent="#34d399" icon="📊" />
        <KpiCard label="Transactions This Month" value={fmt(txsThisMonth.tried)} sub={`${txsThisMonth.successful} S / ${txsThisMonth.pending} P / ${txsThisMonth.tried - txsThisMonth.successful - txsThisMonth.pending} F`} accent="#34d399" icon="📈" />
      </div>

      <SectionHeading title="Visitor Engagement & Web Traffic" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
        <KpiCard
          label="Total Visits Today"
          value={fmt(visitsToday)}
          growth={visitsGrowthDaily}
          sub={`${fmt(uniqueToday)} unique visitors (${pagesPerVisitorToday} pages/visitor)`}
          accent="#10b981"
          icon="⚡"
        />
        <KpiCard
          label="Unique Visitors Today"
          value={fmt(uniqueToday)}
          growth={uniqueGrowthDaily}
          sub={`vs ${fmt(uniqueYesterday)} people yesterday`}
          accent="#0ea5e9"
          icon="👥"
        />
        <KpiCard
          label="Visits This Week"
          value={fmt(visitsThisWeek)}
          sub={`${fmt(uniqueThisWeek)} unique people (${pagesPerVisitorThisWeek} pages/visitor)`}
          accent="#14b8a6"
          icon="📈"
        />
        <KpiCard
          label="Visits This Month"
          value={fmt(visitsThisMonth)}
          sub={`${fmt(uniqueThisMonth)} unique people (${pagesPerVisitorThisMonth} pages/visitor)`}
          accent="#a78bfa"
          icon="🗓️"
        />
        <KpiCard
          label="All-Time Page Views"
          value={fmt(totalPageViews)}
          sub="Total content views recorded"
          accent="#f472b6"
          icon="👁️"
        />
      </div>

      {/* Traffic Summary Breakdown Table */}
      <div style={{
        background: 'var(--bg2)', borderRadius: '16px', border: '1px solid var(--border)',
        padding: '20px 24px', marginBottom: '28px', display: 'flex', flexDirection: 'column', gap: '14px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: '#fff' }}>📊 Daily & Weekly Traffic Overview</h3>
            <p style={{ margin: '4px 0 0', color: 'var(--text2)', fontSize: '12px' }}>
              Comparison of total page visits versus unique visitors with average user engagement.
            </p>
          </div>
          <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '12px', background: 'rgba(74,222,128,0.1)', color: '#4ade80', fontWeight: '600' }}>
            ⚡ Low-Latency Serverless Tracking
          </span>
        </div>

        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text2)', fontSize: '11px', textTransform: 'uppercase' }}>
                <th style={{ padding: '10px 14px' }}>Time Period</th>
                <th style={{ padding: '10px 14px' }}>Total Visits (Page Views)</th>
                <th style={{ padding: '10px 14px' }}>Unique Visitors</th>
                <th style={{ padding: '10px 14px' }}>Avg Pages / Person</th>
                <th style={{ padding: '10px 14px' }}>Day-over-Day</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>Today</td>
                <td style={{ padding: '12px 14px', color: '#10b981', fontWeight: '700', fontSize: '14px' }}>{fmt(visitsToday)} visits</td>
                <td style={{ padding: '12px 14px', color: '#0ea5e9', fontWeight: '600' }}>{fmt(uniqueToday)} people</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{pagesPerVisitorToday} pages / person</td>
                <td style={{ padding: '12px 14px' }}><GrowthBadge value={visitsGrowthDaily} /></td>
              </tr>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '600', color: 'var(--text2)' }}>Yesterday</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(visitsYesterday)} visits</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(uniqueYesterday)} people</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>{uniqueYesterday > 0 ? (visitsYesterday / uniqueYesterday).toFixed(1) : '1.0'} pages / person</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>Baseline</td>
              </tr>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>This Week</td>
                <td style={{ padding: '12px 14px', color: '#14b8a6', fontWeight: '700' }}>{fmt(visitsThisWeek)} visits</td>
                <td style={{ padding: '12px 14px', color: '#0ea5e9', fontWeight: '600' }}>{fmt(uniqueThisWeek)} people</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{pagesPerVisitorThisWeek} pages / person</td>
                <td style={{ padding: '12px 14px', color: '#4ade80' }}>Active</td>
              </tr>
              <tr>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>This Month</td>
                <td style={{ padding: '12px 14px', color: '#a78bfa', fontWeight: '700' }}>{fmt(visitsThisMonth)} visits</td>
                <td style={{ padding: '12px 14px', color: '#0ea5e9', fontWeight: '600' }}>{fmt(uniqueThisMonth)} people</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{pagesPerVisitorThisMonth} pages / person</td>
                <td style={{ padding: '12px 14px', color: '#4ade80' }}>Month to Date</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── FREE MOVIES TRAFFIC & AUDIENCE INSIGHTS ── */}
      <SectionHeading title="🎟️ Free Movies Traffic & Audience Insights" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
        <KpiCard
          label="Free Visits Today"
          value={fmt(freeVisitsToday)}
          growth={freeVisitsGrowthDaily}
          sub={`${fmt(freeUniqueToday)} unique viewers (${freePagesPerVisitorToday} pages/visitor)`}
          accent="#4ade80"
          icon="🎟️"
        />
        <KpiCard
          label="Unique Free Viewers Today"
          value={fmt(freeUniqueToday)}
          growth={freeUniqueGrowthDaily}
          sub={`${fmt(freeNewToday)} new · ${fmt(freeReturningToday)} returning (${freeReturnRateToday}% return rate)`}
          accent="#38bdf8"
          icon="👥"
        />
        <KpiCard
          label="Free Visits This Month"
          value={fmt(freeVisitsThisMonth)}
          growth={freeVisitsGrowthMonthly}
          sub={`${fmt(freeUniqueThisMonth)} unique viewers (${freeTrafficShareThisMonth}% of all traffic)`}
          accent="#a78bfa"
          icon="📅"
        />
        <KpiCard
          label="Returning Viewers (Month)"
          value={fmt(freeReturningThisMonth)}
          sub={`${freeReturnRateThisMonth}% retention rate (${fmt(freeNewThisMonth)} first-timers)`}
          accent="#f59e0b"
          icon="🔄"
        />
        <KpiCard
          label="All-Time Free Page Views"
          value={fmt(freeVisitsAllTime)}
          sub="Gateway funnel to subscription checkout"
          accent="#f472b6"
          icon="🎯"
        />
      </div>

      {/* Free Movies Breakdown Table */}
      <div style={{
        background: 'var(--bg2)', borderRadius: '16px', border: '1px solid var(--border)',
        padding: '20px 24px', marginBottom: '28px', display: 'flex', flexDirection: 'column', gap: '14px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: '#fff' }}>🎬 Free Movies Audience & Retention Breakdown</h3>
            <p style={{ margin: '4px 0 0', color: 'var(--text2)', fontSize: '12px' }}>
              Breakdown of free movies visits, unique vs returning audience, retention rate, and traffic engagement.
            </p>
          </div>
          <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '12px', background: 'rgba(74,222,128,0.1)', color: '#4ade80', fontWeight: '600' }}>
            ⚡ Zero-Compute Serverless Queries
          </span>
        </div>

        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text2)', fontSize: '11px', textTransform: 'uppercase' }}>
                <th style={{ padding: '10px 14px' }}>Time Period</th>
                <th style={{ padding: '10px 14px' }}>Free Page Views</th>
                <th style={{ padding: '10px 14px' }}>Unique Viewers</th>
                <th style={{ padding: '10px 14px' }}>Returning Viewers</th>
                <th style={{ padding: '10px 14px' }}>First-Time Viewers</th>
                <th style={{ padding: '10px 14px' }}>Retention Rate</th>
                <th style={{ padding: '10px 14px' }}>Avg Views / Viewer</th>
                <th style={{ padding: '10px 14px' }}>Growth / Status</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>Today</td>
                <td style={{ padding: '12px 14px', color: '#4ade80', fontWeight: '700', fontSize: '14px' }}>{fmt(freeVisitsToday)} views</td>
                <td style={{ padding: '12px 14px', color: '#38bdf8', fontWeight: '600' }}>{fmt(freeUniqueToday)} people</td>
                <td style={{ padding: '12px 14px', color: '#f59e0b', fontWeight: '600' }}>{fmt(freeReturningToday)} returning</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(freeNewToday)} new</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{freeReturnRateToday}%</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{freePagesPerVisitorToday} views/person</td>
                <td style={{ padding: '12px 14px' }}><GrowthBadge value={freeVisitsGrowthDaily} /></td>
              </tr>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '600', color: 'var(--text2)' }}>Yesterday</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(freeVisitsYesterday)} views</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(freeUniqueYesterday)} people</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>{freeUniqueYesterday > 0 ? (freeVisitsYesterday / freeUniqueYesterday).toFixed(1) : '1.0'} views/person</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>Baseline</td>
              </tr>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>This Week</td>
                <td style={{ padding: '12px 14px', color: '#14b8a6', fontWeight: '700' }}>{fmt(freeVisitsThisWeek)} views</td>
                <td style={{ padding: '12px 14px', color: '#38bdf8', fontWeight: '600' }}>{fmt(freeUniqueThisWeek)} people</td>
                <td style={{ padding: '12px 14px', color: '#f59e0b', fontWeight: '600' }}>{fmt(freeReturningThisWeek)} returning</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(freeNewThisWeek)} new</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{freeReturnRateThisWeek}%</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{freePagesPerVisitorThisWeek} views/person</td>
                <td style={{ padding: '12px 14px', color: '#4ade80' }}>Active</td>
              </tr>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>This Month</td>
                <td style={{ padding: '12px 14px', color: '#a78bfa', fontWeight: '700' }}>{fmt(freeVisitsThisMonth)} views</td>
                <td style={{ padding: '12px 14px', color: '#38bdf8', fontWeight: '600' }}>{fmt(freeUniqueThisMonth)} people</td>
                <td style={{ padding: '12px 14px', color: '#f59e0b', fontWeight: '600' }}>{fmt(freeReturningThisMonth)} returning</td>
                <td style={{ padding: '12px 14px', color: '#ccc' }}>{fmt(freeNewThisMonth)} new</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{freeReturnRateThisMonth}%</td>
                <td style={{ padding: '12px 14px', color: '#fff' }}>{freePagesPerVisitorThisMonth} views/person</td>
                <td style={{ padding: '12px 14px' }}><GrowthBadge value={freeVisitsGrowthMonthly} /></td>
              </tr>
              <tr>
                <td style={{ padding: '12px 14px', fontWeight: '700', color: '#fff' }}>All Time</td>
                <td style={{ padding: '12px 14px', color: '#f472b6', fontWeight: '700' }}>{fmt(freeVisitsAllTime)} views</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: '#4ade80' }}>Funnel Gateway</td>
                <td style={{ padding: '12px 14px', color: 'var(--text3)' }}>—</td>
                <td style={{ padding: '12px 14px', color: '#4ade80' }}>All-Time</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Tables Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))', gap: '20px', marginBottom: '20px' }}>
        <Panel title="User Sign-ups" badge={`${recentSignups.length} recent`}>
          <SortableTable columns={signupColumns} data={recentSignups} defaultSort="created_at" />
        </Panel>
        <Panel title="Most Active Viewers" badge={`${topUsers.length} users`}>
          <SortableTable columns={userColumns} data={topUsers} defaultSort="watchCount" />
        </Panel>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))', gap: '20px' }}>
        <Panel title="All Transactions" badge={`${transactions.length} records`}>
          <SortableTable columns={txColumns} data={transactions} defaultSort="created_at" />
        </Panel>
        <Panel title="Trending Content" badge={`${topMovies.length} titles`}>
          <SortableTable columns={movieColumns} data={topMovies} defaultSort="views" />
        </Panel>
      </div>
    </div>
  );
}
