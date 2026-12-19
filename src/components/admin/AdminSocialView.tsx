import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  History,
  Plus,
  RefreshCw,
  Share2,
  Star,
  Trash2,
  Unlink,
} from 'lucide-react';
import type {
  SocialAccountInfo,
  SocialPlatform,
  SocialSyncLogItem,
  SocialVideo,
} from '../../types/index.ts';
import {
  AdminButton,
  AdminPageHeader,
  ConfirmDialog,
  EmptyState,
  PaginationBar,
  SearchInput,
  StatusBadge,
  TableSkeleton,
  adminSelectClass,
} from './AdminUI.tsx';
import { formatAdminDate, formatAdminDateTime } from './adminFormatters.ts';

interface EnvStatus {
  metaOAuthConfigured: boolean;
  metaWebhookConfigured: boolean;
  tiktokOAuthConfigured: boolean;
}

interface CallbackUrls {
  appBaseUrl?: string;
  facebookRedirectUri: string;
  tiktokRedirectUri: string;
  facebookWebhookUrl?: string;
  facebookWebhookPath: string;
}

interface AdminSocialViewProps {
  mode: 'accounts' | 'videos' | 'logs';
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  notify: (msg: string) => void;
  notifyErr: (msg: string) => void;
  onDataUpdated?: () => void;
}

const PAGE_SIZE = 12;

function getAccountStatusMeta(status: string) {
  if (status === 'connected') {
    return { label: 'সংযুক্ত', tone: 'emerald' as const, icon: CheckCircle2 };
  }
  if (status === 'expired') {
    return { label: 'টোকেন মেয়াদোত্তীর্ণ', tone: 'terracotta' as const, icon: AlertTriangle };
  }
  if (status === 'error') {
    return { label: 'সিঙ্ক ত্রুটি', tone: 'danger' as const, icon: AlertTriangle };
  }
  return { label: 'সংযোগ বিচ্ছিন্ন', tone: 'neutral' as const, icon: Unlink };
}

export function AdminSocialView({
  mode,
  apiFetch,
  notify,
  notifyErr,
  onDataUpdated,
}: AdminSocialViewProps) {
  const [accounts, setAccounts] = useState<SocialAccountInfo[]>([]);
  const [videos, setVideos] = useState<SocialVideo[]>([]);
  const [syncLogs, setSyncLogs] = useState<SocialSyncLogItem[]>([]);
  const [envStatus, setEnvStatus] = useState<EnvStatus>({
    metaOAuthConfigured: false,
    metaWebhookConfigured: false,
    tiktokOAuthConfigured: false,
  });
  const [callbackUrls, setCallbackUrls] = useState<CallbackUrls>({
    appBaseUrl: '',
    facebookRedirectUri: '',
    tiktokRedirectUri: '',
    facebookWebhookUrl: '',
    facebookWebhookPath: '/api/webhooks/facebook',
  });
  const [loading, setLoading] = useState(true);
  const [connectingProvider, setConnectingProvider] = useState<SocialPlatform | null>(null);
  const [syncingTarget, setSyncingTarget] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SocialAccountInfo | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [drafts, setDrafts] = useState<
    Record<number, { autoSyncEnabled: boolean; syncIntervalMinutes: number }>
  >({});

  // Videos filters & pagination
  const [videoSearch, setVideoSearch] = useState('');
  const [videoSourceFilter, setVideoSourceFilter] = useState<string>('all');
  const [videoStateFilter, setVideoStateFilter] = useState<string>('all');
  const [videoPage, setVideoPage] = useState(1);

  // Logs filters & pagination
  const [logStatusFilter, setLogStatusFilter] = useState<'all' | 'success' | 'error'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [logPage, setLogPage] = useState(1);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadSocialStatus = useCallback(
    async (notifyParent = false) => {
      try {
        const res = await apiFetch('/api/admin/social/status');
        if (!res.ok) return;
        const data = await res.json();
        const loadedAccounts = (data.accounts || []) as SocialAccountInfo[];
        setAccounts(loadedAccounts);
        setVideos((data.videos || []) as SocialVideo[]);
        setSyncLogs((data.syncLogs || []) as SocialSyncLogItem[]);
        if (data.envStatus) setEnvStatus(data.envStatus);
        if (data.callbackUrls) setCallbackUrls(data.callbackUrls);

        const nextDrafts: Record<
          number,
          { autoSyncEnabled: boolean; syncIntervalMinutes: number }
        > = {};
        for (const acc of loadedAccounts) {
          nextDrafts[acc.id] = {
            autoSyncEnabled: Boolean(acc.autoSyncEnabled),
            syncIntervalMinutes: acc.syncIntervalMinutes || 30,
          };
        }
        setDrafts(nextDrafts);
        if (notifyParent) {
          onDataUpdated?.();
        }
      } catch {
        notifyErr('সোশ্যাল মিডিয়া তথ্য লোড করতে ব্যর্থ হয়েছে।');
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, onDataUpdated, notifyErr]
  );

  useEffect(() => {
    loadSocialStatus(false);
  }, [loadSocialStatus]);

  useEffect(() => {
    setVideoPage(1);
  }, [videoSearch, videoSourceFilter, videoStateFilter]);

  useEffect(() => {
    setLogPage(1);
  }, [logStatusFilter, logSearch]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const providerLabel =
        event.data?.provider === 'facebook' ? 'Facebook Page' : 'TikTok অ্যাকাউন্ট';
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        notify(`${providerLabel} সফলভাবে সংযুক্ত এবং ভিডিও সিঙ্ক সম্পন্ন হয়েছে।`);
        loadSocialStatus(true);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        notifyErr(event.data.error || `${providerLabel} সংযোগ ব্যর্থ হয়েছে।`);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [loadSocialStatus, notify, notifyErr, stopPolling]);

  async function handleStartOAuth(provider: SocialPlatform) {
    setConnectingProvider(provider);
    const endpoint =
      provider === 'facebook'
        ? '/api/admin/social/facebook/auth-url'
        : '/api/admin/social/tiktok/auth-url';
    const providerLabel = provider === 'facebook' ? 'Facebook' : 'TikTok';

    try {
      const res = await apiFetch(endpoint, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setConnectingProvider(null);
        notifyErr(data.error || `${providerLabel} অনুমোদন লিংক তৈরি করা যায়নি।`);
        return;
      }

      const popup = window.open(data.url, `${provider}_oauth_popup`, 'width=620,height=740');
      if (!popup) {
        setConnectingProvider(null);
        notifyErr('অনুগ্রহ করে এই সাইটের জন্য ব্রাউজারে পপআপ (Popup) অনুমতি দিয়ে আবার চেষ্টা করুন।');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        await loadSocialStatus(true);
      }, 500);
    } catch {
      setConnectingProvider(null);
      notifyErr(`${providerLabel} সংযোগ প্রক্রিয়ায় ত্রুটি হয়েছে।`);
    }
  }

  async function handleSaveAccountConfig(accountId: number) {
    const draft = drafts[accountId];
    if (!draft) return;

    const clampedMinutes = Math.min(1440, Math.max(5, Math.round(draft.syncIntervalMinutes || 30)));
    try {
      const res = await apiFetch(`/api/admin/social/accounts/${accountId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoSyncEnabled: draft.autoSyncEnabled,
          syncIntervalMinutes: clampedMinutes,
        }),
      });

      if (res.ok) {
        notify('অ্যাকাউন্টের স্বয়ংক্রিয় সিঙ্ক সেটিংস সংরক্ষিত হয়েছে।');
        await loadSocialStatus(true);
      } else {
        notifyErr('অ্যাকাউন্টের সেটিংস সংরক্ষণ করা যায়নি।');
      }
    } catch {
      notifyErr('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
    }
  }

  async function handleSyncSingleAccount(account: SocialAccountInfo) {
    const key = `account:${account.id}`;
    setSyncingTarget(key);
    try {
      const res = await apiFetch(`/api/admin/social/accounts/${account.id}/sync`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        notifyErr(data.error || 'ভিডিও সিঙ্ক ব্যর্থ হয়েছে।');
        return;
      }
      const r = data.result;
      if (r?.error) {
        notifyErr(`${account.accountName || account.accountId}: ${r.error}`);
      } else {
        notify(`${account.accountName || account.accountId}: ${r?.synced ?? 0} টি ভিডিও সিঙ্ক হয়েছে।`);
      }
      await loadSocialStatus(true);
    } catch {
      notifyErr('সার্ভারের সাথে সংযোগ করতে ব্যর্থ হয়েছে।');
    } finally {
      setSyncingTarget(null);
    }
  }

  async function handleSyncAll() {
    setSyncingTarget('all');
    try {
      const res = await apiFetch('/api/admin/social/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: 'all' }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyErr(data.error || 'সিঙ্ক সম্পন্ন করা যায়নি।');
        return;
      }

      const results = (data.results || []) as Array<{
        accountName: string;
        synced: number;
        error?: string;
      }>;
      if (results.length === 0) {
        notifyErr('কোনো সক্রিয় বা সংযুক্ত অ্যাকাউন্ট পাওয়া যায়নি।');
        return;
      }

      const okCount = results.filter((r) => !r.error).length;
      const totalSynced = results.reduce((sum, r) => sum + (r.synced || 0), 0);
      const errCount = results.filter((r) => Boolean(r.error)).length;

      if (errCount > 0 && okCount === 0) {
        notifyErr(`সকল অ্যাকাউন্ট সিঙ্ক ব্যর্থ হয়েছে (${errCount} টি ত্রুটি)।`);
      } else if (errCount > 0) {
        notify(
          `${okCount} টি অ্যাকাউন্ট থেকে ${totalSynced} টি ভিডিও সিঙ্ক হয়েছে; ${errCount} টি অ্যাকাউন্টে ত্রুটি ছিল।`
        );
      } else {
        notify(`${okCount} টি অ্যাকাউন্ট থেকে মোট ${totalSynced} টি ভিডিও সিঙ্ক হয়েছে।`);
      }
      await loadSocialStatus(true);
    } catch {
      notifyErr('সার্ভারের সাথে সংযোগ করতে ব্যর্থ হয়েছে।');
    } finally {
      setSyncingTarget(null);
    }
  }

  async function handleDisconnectAccount(account: SocialAccountInfo) {
    try {
      const res = await apiFetch(`/api/admin/social/accounts/${account.id}/disconnect`, {
        method: 'POST',
      });
      if (res.ok) {
        notify(
          `${account.accountName || account.accountId} সংযোগ বিচ্ছিন্ন করা হয়েছে (আগের ভিডিও সংরক্ষিত আছে)।`
        );
        await loadSocialStatus(true);
      } else {
        notifyErr('অ্যাকাউন্ট বিচ্ছিন্ন করা যায়নি।');
      }
    } catch {
      notifyErr('অ্যাকাউন্ট বিচ্ছিন্ন করতে সার্ভার সংযোগে ত্রুটি হয়েছে।');
    }
  }

  async function handleConfirmDeleteAccount() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/admin/social/accounts/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDeleteTarget(null);
        notify('অ্যাকাউন্ট ও এর সিঙ্ককৃত ভিডিওগুলো তালিকা থেকে অপসারণ করা হয়েছে।');
        await loadSocialStatus(true);
      } else {
        notifyErr('অ্যাকাউন্ট অপসারণ করা যায়নি।');
      }
    } catch {
      notifyErr('অ্যাকাউন্ট অপসারণে সার্ভার সংযোগ ত্রুটি হয়েছে।');
    } finally {
      setDeleting(false);
    }
  }

  async function handlePatchVideo(
    videoId: number,
    patch: { isVisible?: number; isFeatured?: number; displayOrder?: number }
  ) {
    try {
      const res = await apiFetch(`/api/admin/social/videos/${videoId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = await res.json();
        setVideos((prev) => prev.map((v) => (v.id === videoId ? data.video : v)));
        onDataUpdated?.();
        notify('ভিডিও প্রদর্শনের তথ্য হালনাগাদ হয়েছে।');
      } else {
        notifyErr('ভিডিও আপডেট করা যায়নি।');
      }
    } catch {
      notifyErr('ভিডিও আপডেটে সার্ভার সংযোগ ত্রুটি হয়েছে।');
    }
  }

  const filteredVideos = useMemo(() => {
    const q = videoSearch.trim().toLowerCase();
    return videos.filter((v) => {
      if (videoSourceFilter === 'facebook' || videoSourceFilter === 'tiktok') {
        if (v.platform !== videoSourceFilter) return false;
      } else if (videoSourceFilter.startsWith('account:')) {
        const id = Number(videoSourceFilter.replace('account:', ''));
        if (v.socialAccountId !== id) return false;
      }
      if (videoStateFilter === 'featured' && v.isFeatured !== 1) return false;
      if (videoStateFilter === 'visible' && v.isVisible !== 1) return false;
      if (videoStateFilter === 'hidden' && v.isVisible !== 0) return false;
      if (q) {
        const hay = `${v.title} ${v.description} ${v.accountName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, videoSourceFilter, videoStateFilter, videoSearch]);

  const totalVideoPages = Math.max(1, Math.ceil(filteredVideos.length / PAGE_SIZE));
  const pagedVideos = filteredVideos.slice(
    (videoPage - 1) * PAGE_SIZE,
    videoPage * PAGE_SIZE
  );

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return syncLogs.filter((l) => {
      if (logStatusFilter === 'success' && l.status !== 'success') return false;
      if (logStatusFilter === 'error' && l.status === 'success') return false;
      if (q) {
        const hay = `${l.platform} ${l.accountName} ${l.syncType} ${l.errorMessage || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [syncLogs, logStatusFilter, logSearch]);

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const pagedLogs = filteredLogs.slice((logPage - 1) * PAGE_SIZE, logPage * PAGE_SIZE);

  /* =========================================================
   * MODE 1: CONNECTED ACCOUNTS
   * ========================================================= */
  if (mode === 'accounts') {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          title="সংযুক্ত সোশ্যাল অ্যাকাউন্টসমূহ"
          description="একাধিক অফিসিয়াল Facebook Page এবং TikTok অ্যাকাউন্ট আলাদাভাবে সংযুক্ত করুন, টোকেন স্ট্যাটাস দেখুন এবং স্বয়ংক্রিয় সিঙ্ক শিডিউল পরিচালনা করুন।"
          actions={
            <>
              <AdminButton
                variant="primary"
                size="sm"
                onClick={() => handleStartOAuth('facebook')}
                disabled={connectingProvider !== null}
              >
                <Plus className="w-4 h-4" />
                {connectingProvider === 'facebook' ? 'সংযোগ হচ্ছে...' : 'Facebook Page যুক্ত করুন'}
              </AdminButton>

              <AdminButton
                variant="secondary"
                size="sm"
                onClick={() => handleStartOAuth('tiktok')}
                disabled={connectingProvider !== null}
              >
                <Plus className="w-4 h-4" />
                {connectingProvider === 'tiktok' ? 'সংযোগ হচ্ছে...' : 'TikTok অ্যাকাউন্ট যুক্ত করুন'}
              </AdminButton>

              <AdminButton
                variant="outline"
                size="sm"
                onClick={handleSyncAll}
                disabled={syncingTarget !== null || accounts.length === 0}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncingTarget === 'all' ? 'animate-spin' : ''}`}
                />
                {syncingTarget === 'all' ? 'সিঙ্ক হচ্ছে...' : 'সব সিঙ্ক'}
              </AdminButton>
            </>
          }
        />

        {/* OAuth & Webhook Readiness Reference */}
        <div className="bg-white border border-[#E2DBD0] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#14221C]">Meta / Facebook OAuth &amp; Webhooks</span>
              <StatusBadge
                label={envStatus.metaOAuthConfigured ? 'কী সেট আছে' : 'META_APP_ID/SECRET প্রয়োজন'}
                tone={envStatus.metaOAuthConfigured ? 'emerald' : 'terracotta'}
              />
            </div>
            <p className="text-[#4C5E56] font-mono-tabular break-all">
              Redirect: {callbackUrls.facebookRedirectUri || `${window.location.origin}/auth/facebook/callback`}
            </p>
            <p className="text-[#4C5E56] font-mono-tabular break-all">
              Webhook: {callbackUrls.facebookWebhookUrl || `${window.location.origin}${callbackUrls.facebookWebhookPath}`}{' '}
              ({envStatus.metaWebhookConfigured ? 'সিগনেচার সক্রিয়' : 'Verify/Secret সেট নেই'})
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#14221C]">TikTok Login Kit &amp; Display API</span>
              <StatusBadge
                label={envStatus.tiktokOAuthConfigured ? 'কী সেট আছে' : 'TIKTOK_CLIENT_KEY/SECRET প্রয়োজন'}
                tone={envStatus.tiktokOAuthConfigured ? 'emerald' : 'terracotta'}
              />
            </div>
            <p className="text-[#4C5E56] font-mono-tabular break-all">
              Redirect: {callbackUrls.tiktokRedirectUri || `${window.location.origin}/auth/tiktok/callback`}
            </p>
            <p className="text-[#4C5E56] tabular-nums">
              সংযুক্ত: Facebook ({accounts.filter((a) => a.platform === 'facebook').length}) · TikTok (
              {accounts.filter((a) => a.platform === 'tiktok').length})
            </p>
          </div>
        </div>

        {/* Connected Account Cards */}
        {loading ? (
          <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
            <TableSkeleton rows={4} />
          </div>
        ) : accounts.length === 0 ? (
          <div className="bg-white border border-[#E2DBD0] rounded-2xl">
            <EmptyState
              icon={Share2}
              title="এখনও কোনো Facebook Page বা TikTok অ্যাকাউন্ট সংযুক্ত হয়নি"
              description="উপরের বাটন থেকে অফিসিয়াল OAuth অনুমোদন দিয়ে আপনার পেজ ও অ্যাকাউন্ট যুক্ত করুন।"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {accounts.map((acc) => {
              const draft = drafts[acc.id] ?? {
                autoSyncEnabled: Boolean(acc.autoSyncEnabled),
                syncIntervalMinutes: acc.syncIntervalMinutes || 30,
              };
              const isSyncingThis = syncingTarget === `account:${acc.id}` || syncingTarget === 'all';
              const isFacebook = acc.platform === 'facebook';
              const statusMeta = getAccountStatusMeta(acc.authStatus);

              return (
                <article
                  key={acc.id}
                  className="bg-white border border-[#E2DBD0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top Row: Avatar + Name + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl border border-[#E2DBD0] bg-[#FAF7F2] overflow-hidden shrink-0 flex items-center justify-center">
                          {acc.avatarUrl ? (
                            <img
                              src={acc.avatarUrl}
                              alt={acc.accountName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display text-sm font-bold text-[#20674F]">
                              {isFacebook ? 'FB' : 'TT'}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#20674F]">
                            <span>{isFacebook ? 'Facebook Page' : 'TikTok Account'}</span>
                            <span className="text-[#DED7CB]" aria-hidden="true">·</span>
                            <span className="text-[#4C5E56] tabular-nums">{acc.videoCount} ভিডিও</span>
                          </div>
                          <h3 className="text-base font-bold text-[#14221C] truncate">
                            {acc.accountName || (isFacebook ? 'Facebook Page' : 'TikTok Account')}
                          </h3>
                          <p className="text-[11px] text-[#4C5E56] font-mono-tabular truncate">
                            {acc.accountHandle ? `${acc.accountHandle} · ` : ''}ID: {acc.accountId}
                          </p>
                        </div>
                      </div>

                      <StatusBadge
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                        icon={statusMeta.icon}
                      />
                    </div>

                    {/* Sync timestamps */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4C5E56] pt-1 border-t border-[#EFE9DF]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        সর্বশেষ সিঙ্ক:{' '}
                        {acc.lastSyncedAt ? formatAdminDateTime(acc.lastSyncedAt) : 'এখনও হয়নি'}
                      </span>
                      {acc.tokenExpiresAt && (
                        <span className="tabular-nums">
                          টোকেন মেয়াদ: {formatAdminDate(acc.tokenExpiresAt)}
                        </span>
                      )}
                    </div>

                    {acc.lastSyncError && (
                      <div className="p-2.5 rounded-xl bg-[#FDF2EE] border border-[#C25B36]/25 text-xs text-[#9A3412]">
                        {acc.lastSyncError}
                      </div>
                    )}
                  </div>

                  {/* Controls Footer */}
                  <div className="pt-3 border-t border-[#EFE9DF] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label className="inline-flex items-center gap-2 font-medium text-[#14221C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.autoSyncEnabled}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [acc.id]: { ...draft, autoSyncEnabled: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 accent-[#20674F]"
                        />
                        স্বয়ংক্রিয় সিঙ্ক
                      </label>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={5}
                          max={1440}
                          aria-label="সিঙ্ক বিরতি মিনিট"
                          value={draft.syncIntervalMinutes}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [acc.id]: {
                                ...draft,
                                syncIntervalMinutes: Number(e.target.value) || 30,
                              },
                            }))
                          }
                          className="w-16 h-8 bg-[#FAF7F2] border border-[#DED7CB] rounded-lg px-2 text-xs tabular-nums"
                        />
                        <span className="text-[#4C5E56]">মি.</span>
                        <button
                          type="button"
                          onClick={() => handleSaveAccountConfig(acc.id)}
                          className="h-8 px-3 rounded-lg bg-[#14221C] text-white font-semibold hover:bg-[#243A30] transition-colors"
                        >
                          সেভ
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {acc.authStatus !== 'disconnected' ? (
                          <>
                            <AdminButton
                              variant="secondary"
                              size="sm"
                              onClick={() => handleSyncSingleAccount(acc)}
                              disabled={syncingTarget !== null}
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${isSyncingThis ? 'animate-spin' : ''}`}
                              />
                              সিঙ্ক করুন
                            </AdminButton>
                            <AdminButton
                              variant="outline"
                              size="sm"
                              onClick={() => handleDisconnectAccount(acc)}
                              className="text-[#A04626]"
                            >
                              <Unlink className="w-3.5 h-3.5" />
                              বিচ্ছিন্ন
                            </AdminButton>
                          </>
                        ) : (
                          <AdminButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleStartOAuth(acc.platform)}
                            disabled={connectingProvider !== null}
                          >
                            পুনরায় সংযোগ করুন
                          </AdminButton>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(acc)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#DED7CB] text-[#4C5E56] hover:text-[#C25B36] hover:bg-[#FDF2EE]"
                        aria-label={`${acc.accountName} মুছুন`}
                        title="অ্যাকাউন্ট মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="সোশ্যাল অ্যাকাউন্ট অপসারণ"
          message={`আপনি কি নিশ্চিতভাবে “${deleteTarget?.accountName || deleteTarget?.accountId || ''}” অ্যাকাউন্টটি এবং এর সিঙ্ককৃত ভিডিওগুলো তালিকা থেকে মুছে ফেলতে চান?`}
          loading={deleting}
          onConfirm={handleConfirmDeleteAccount}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  /* =========================================================
   * MODE 2: SOCIAL VIDEO FEED MANAGEMENT
   * ========================================================= */
  if (mode === 'videos') {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          title="সোশ্যাল ভিডিও ফিড পরিচালনা"
          description="সকল সংযুক্ত Facebook Page ও TikTok অ্যাকাউন্ট থেকে সিঙ্ক হওয়া ভিডিও ফিচার্ড, দৃশ্যমান বা লুকানো করুন এবং ক্রম নির্ধারণ করুন।"
          actions={
            <AdminButton
              variant="primary"
              size="sm"
              onClick={handleSyncAll}
              disabled={syncingTarget !== null || accounts.length === 0}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncingTarget === 'all' ? 'animate-spin' : ''}`}
              />
              সব অ্যাকাউন্ট সিঙ্ক
            </AdminButton>
          }
        />

        <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#EFE9DF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-5">
              <SearchInput
                value={videoSearch}
                onChange={setVideoSearch}
                placeholder="ভিডিওর শিরোনাম, ক্যাপশন বা অ্যাকাউন্ট খুঁজুন..."
              />
            </div>

            <div className="lg:col-span-4">
              <select
                aria-label="প্ল্যাটফর্ম বা অ্যাকাউন্ট ফিল্টার"
                value={videoSourceFilter}
                onChange={(e) => setVideoSourceFilter(e.target.value)}
                className={adminSelectClass}
              >
                <option value="all">সকল অ্যাকাউন্ট ({videos.length})</option>
                <option value="facebook">শুধুমাত্র Facebook Pages</option>
                <option value="tiktok">শুধুমাত্র TikTok অ্যাকাউন্ট</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={`account:${acc.id}`}>
                    {acc.platform === 'facebook' ? 'FB' : 'TT'} · {acc.accountName || acc.accountId}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label="প্রদর্শন অবস্থা ফিল্টার"
                value={videoStateFilter}
                onChange={(e) => setVideoStateFilter(e.target.value)}
                className={adminSelectClass}
              >
                <option value="all">সকল ভিডিও</option>
                <option value="featured">ফিচার্ড ভিডিও</option>
                <option value="visible">হোমপেজে দৃশ্যমান</option>
                <option value="hidden">লুকানো ভিডিও</option>
              </select>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : pagedVideos.length === 0 ? (
            <EmptyState
              icon={Film}
              title="কোনো ভিডিও পাওয়া যায়নি"
              description="ফিল্টার পরিবর্তন করুন অথবা সংযুক্ত অ্যাকাউন্ট থেকে ভিডিও সিঙ্ক করুন।"
              action={
                videoSearch || videoSourceFilter !== 'all' || videoStateFilter !== 'all' ? (
                  <AdminButton
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setVideoSearch('');
                      setVideoSourceFilter('all');
                      setVideoStateFilter('all');
                    }}
                  >
                    ফিল্টার রিসেট করুন
                  </AdminButton>
                ) : undefined
              }
            />
          ) : (
            <>
              <ul className="divide-y divide-[#EFE9DF]">
                {pagedVideos.map((v) => (
                  <li
                    key={v.id}
                    className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF7F2]/60 transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div className="w-14 h-20 rounded-xl overflow-hidden bg-[#14221C] shrink-0 border border-[#E2DBD0]">
                        {v.thumbnailUrl ? (
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#D6A342]">
                            <Film className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4C5E56]">
                          <StatusBadge
                            label={v.platform === 'facebook' ? 'Facebook' : 'TikTok'}
                            tone={v.platform === 'facebook' ? 'emerald' : 'neutral'}
                          />
                          <span className="font-semibold text-[#14221C]">{v.accountName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatAdminDate(v.publishedAt)}</span>
                          {v.isFeatured === 1 && (
                            <StatusBadge label="ফিচার্ড" tone="gold" icon={Star} />
                          )}
                          {v.isVisible === 0 && (
                            <StatusBadge label="লুকানো" tone="danger" icon={EyeOff} />
                          )}
                        </div>

                        <p className="text-sm font-bold text-[#14221C] line-clamp-1">
                          {v.title || v.platformVideoId}
                        </p>

                        {v.permalinkUrl && (
                          <a
                            href={v.permalinkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#20674F] hover:underline"
                          >
                            মূল পোস্ট দেখুন <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-pressed={Boolean(v.isFeatured)}
                        onClick={() => handlePatchVideo(v.id, { isFeatured: v.isFeatured ? 0 : 1 })}
                        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          v.isFeatured
                            ? 'bg-[#D6A342]/18 border-[#D6A342] text-[#7C5710]'
                            : 'border-[#DED7CB] bg-white text-[#4C5E56] hover:bg-[#F4EFE7]'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${v.isFeatured ? 'fill-current' : ''}`} />
                        {v.isFeatured ? 'ফিচার্ড' : 'ফিচার করুন'}
                      </button>

                      <button
                        type="button"
                        aria-pressed={Boolean(v.isVisible)}
                        onClick={() => handlePatchVideo(v.id, { isVisible: v.isVisible ? 0 : 1 })}
                        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          v.isVisible
                            ? 'border-[#DED7CB] bg-white text-[#14221C] hover:bg-[#F4EFE7]'
                            : 'bg-[#FDF2EE] border-[#C25B36]/30 text-[#A04626]'
                        }`}
                      >
                        {v.isVisible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        {v.isVisible ? 'দৃশ্যমান' : 'লুকানো'}
                      </button>

                      <div className="inline-flex items-center h-9 border border-[#DED7CB] rounded-xl bg-[#FAF7F2]">
                        <button
                          type="button"
                          onClick={() =>
                            handlePatchVideo(v.id, {
                              displayOrder: Math.max(0, v.displayOrder - 1),
                            })
                          }
                          className="h-full px-2 hover:bg-[#E1EFE6] rounded-l-xl"
                          aria-label="ক্রম আগে আনুন"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 text-xs font-mono-tabular font-semibold">
                          #{v.displayOrder}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handlePatchVideo(v.id, { displayOrder: v.displayOrder + 1 })
                          }
                          className="h-full px-2 hover:bg-[#E1EFE6] rounded-r-xl"
                          aria-label="ক্রম পরে নিন"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <PaginationBar
                page={videoPage}
                totalPages={totalVideoPages}
                totalItems={filteredVideos.length}
                onPageChange={setVideoPage}
              />
            </>
          )}
        </div>
      </div>
    );
  }

  /* =========================================================
   * MODE 3: SYNCHRONIZATION LOGS
   * ========================================================= */
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="সিঙ্ক্রোনাইজেশন লগ (Sync Logs)"
        description="সকল ম্যানুয়াল, স্বয়ংক্রিয়, OAuth এবং Webhook সিঙ্ক কার্যক্রমের রেকর্ড।"
        actions={
          <AdminButton variant="outline" size="sm" onClick={() => loadSocialStatus()}>
            <RefreshCw className="w-3.5 h-3.5" />
            রিফ্রেশ
          </AdminButton>
        }
      />

      <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#EFE9DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#DED7CB] self-start sm:self-auto">
            {[
              { id: 'all', label: `সকল (${syncLogs.length})` },
              {
                id: 'success',
                label: `সফল (${syncLogs.filter((l) => l.status === 'success').length})`,
              },
              {
                id: 'error',
                label: `ত্রুটি (${syncLogs.filter((l) => l.status !== 'success').length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLogStatusFilter(tab.id as typeof logStatusFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  logStatusFilter === tab.id
                    ? 'bg-white text-[#14221C] shadow-xs'
                    : 'text-[#4C5E56] hover:text-[#14221C]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <SearchInput
            value={logSearch}
            onChange={setLogSearch}
            placeholder="অ্যাকাউন্ট বা ত্রুটির বার্তা খুঁজুন..."
            className="sm:w-72 w-full"
          />
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : pagedLogs.length === 0 ? (
          <EmptyState
            icon={History}
            title="কোনো সিঙ্ক লগ রেকর্ড হয়নি"
            description="সোশ্যাল অ্যাকাউন্ট সিঙ্ক করলে প্রতিটি কার্যক্রমের বিস্তারিত লগ এখানে সংরক্ষিত হবে।"
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE9DF] bg-[#FAF8F4] text-[11px] font-semibold text-[#4C5E56]">
                    <th className="py-3 pl-5 pr-3">অ্যাকাউন্ট</th>
                    <th className="py-3 px-3">সিঙ্ক ধরন</th>
                    <th className="py-3 px-3">অবস্থা</th>
                    <th className="py-3 px-3 text-right">সিঙ্ককৃত ভিডিও</th>
                    <th className="py-3 px-3">সম্পন্নের সময়</th>
                    <th className="py-3 pl-3 pr-5">বার্তা / ত্রুটি</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] text-xs">
                  {pagedLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF7F2]/80">
                      <td className="py-3 pl-5 pr-3 font-semibold text-[#14221C] whitespace-nowrap">
                        {log.platform === 'facebook' ? 'Facebook' : 'TikTok'} · {log.accountName}
                      </td>
                      <td className="py-3 px-3 text-[#4C5E56] whitespace-nowrap">{log.syncType}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge
                          label={log.status === 'success' ? 'সফল' : 'ত্রুটি'}
                          tone={log.status === 'success' ? 'emerald' : 'danger'}
                          icon={log.status === 'success' ? CheckCircle2 : AlertTriangle}
                        />
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-[#14221C]">
                        {log.videosSynced}
                      </td>
                      <td className="py-3 px-3 text-[#4C5E56] tabular-nums whitespace-nowrap">
                        {formatAdminDateTime(log.finishedAt)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-[#4C5E56] max-w-xs truncate">
                        {log.errorMessage || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-[#EFE9DF]">
              {pagedLogs.map((log) => (
                <li key={log.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#14221C]">
                      {log.platform === 'facebook' ? 'Facebook' : 'TikTok'} · {log.accountName}
                    </span>
                    <StatusBadge
                      label={log.status === 'success' ? 'সফল' : 'ত্রুটি'}
                      tone={log.status === 'success' ? 'emerald' : 'danger'}
                    />
                  </div>
                  <p className="text-[#4C5E56] tabular-nums">
                    ধরন: {log.syncType} · ভিডিও: {log.videosSynced} ·{' '}
                    {formatAdminDateTime(log.finishedAt)}
                  </p>
                  {log.errorMessage && (
                    <p className="text-[#9A3412]">{log.errorMessage}</p>
                  )}
                </li>
              ))}
            </ul>

            <PaginationBar
              page={logPage}
              totalPages={totalLogPages}
              totalItems={filteredLogs.length}
              onPageChange={setLogPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
