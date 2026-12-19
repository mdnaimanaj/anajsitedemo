import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileText,
  Film,
  Package,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Unlink,
} from 'lucide-react';
import type {
  AdminApplication,
  AdminOrder,
  AdminSectionId,
  BackupEntry,
  DashboardStats,
  SortDirection,
} from '../../types/admin.ts';
import type {
  SocialAccountInfo,
  SocialSyncLogItem,
  SocialVideo,
} from '../../types/index.ts';
import {
  AdminButton,
  EmptyState,
  MetricCard,
  SearchInput,
  SortableTh,
  StatusBadge,
  TableSkeleton,
} from './AdminUI.tsx';
import {
  formatAdminDate,
  formatAdminDateTime,
  getApplicationStatusMeta,
  getApplicationTypeLabel,
  getOrderStatusMeta,
  normalizeWhatsappPhone,
} from './adminFormatters.ts';

interface AdminDashboardViewProps {
  loading: boolean;
  adminUser: string;
  stats: DashboardStats | null;
  orders: AdminOrder[];
  applications: AdminApplication[];
  backups: BackupEntry[];
  settings: Record<string, string>;
  socialAccounts: SocialAccountInfo[];
  socialVideos: SocialVideo[];
  socialLogs: SocialSyncLogItem[];
  backingUp: boolean;
  syncingAccountId: number | null;
  onRefresh: () => void;
  onNavigate: (section: AdminSectionId, filter?: string) => void;
  onQuickAddProduct: (division: 'grocery' | 'wholesale') => void;
  onOpenOrder: (order: AdminOrder) => void;
  onOpenApplication: (app: AdminApplication) => void;
  onSyncSocialAccount: (account: SocialAccountInfo) => void;
  onTriggerBackup: () => void;
  onDownloadBackup: (filename: string) => void;
}

type OrderSortKey = 'createdAt' | 'orderNumber' | 'items' | 'orderStatus';

function getGreetingLabel(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'সুপ্রভাত';
  if (hour < 16) return 'শুভ দুপুর';
  if (hour < 19) return 'শুভ বিকাল';
  return 'শুভ সন্ধ্যা';
}

function getFormattedToday(): string {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getAccountStatusMeta(status: string) {
  if (status === 'connected') {
    return { label: 'সংযুক্ত', tone: 'emerald' as const, icon: CheckCircle2 };
  }
  if (status === 'expired') {
    return { label: 'মেয়াদোত্তীর্ণ', tone: 'terracotta' as const, icon: AlertTriangle };
  }
  if (status === 'error') {
    return { label: 'সিঙ্ক ত্রুটি', tone: 'danger' as const, icon: AlertTriangle };
  }
  return { label: 'বিচ্ছিন্ন', tone: 'neutral' as const, icon: Unlink };
}

export function AdminDashboardView({
  loading,
  adminUser,
  stats,
  orders,
  applications,
  backups,
  settings,
  socialAccounts,
  socialVideos,
  socialLogs,
  backingUp,
  syncingAccountId,
  onRefresh,
  onNavigate,
  onQuickAddProduct,
  onOpenOrder,
  onOpenApplication,
  onSyncSocialAccount,
  onTriggerBackup,
  onDownloadBackup,
}: AdminDashboardViewProps) {
  // Recent Orders local search, division filter & sort controls
  const [orderSearch, setOrderSearch] = useState('');
  const [orderDivision, setOrderDivision] = useState<'all' | 'grocery' | 'wholesale'>('all');
  const [orderSortKey, setOrderSortKey] = useState<OrderSortKey>('createdAt');
  const [orderSortDir, setOrderSortDir] = useState<SortDirection>('desc');

  const groceryOrders = useMemo(
    () => orders.filter((o) => o.businessType === 'grocery'),
    [orders]
  );
  const wholesaleOrders = useMemo(
    () => orders.filter((o) => o.businessType === 'wholesale'),
    [orders]
  );
  const isPendingStatus = (s: string) =>
    s === 'new' || s === 'contacted' || s === 'confirmed';

  const pendingOrders = useMemo(
    () => orders.filter((o) => isPendingStatus(o.orderStatus)),
    [orders]
  );
  const pendingGroceryCount = useMemo(
    () => groceryOrders.filter((o) => isPendingStatus(o.orderStatus)).length,
    [groceryOrders]
  );
  const pendingWholesaleCount = useMemo(
    () => wholesaleOrders.filter((o) => isPendingStatus(o.orderStatus)).length,
    [wholesaleOrders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.orderStatus === 'completed'),
    [orders]
  );
  const completedGroceryCount = useMemo(
    () => groceryOrders.filter((o) => o.orderStatus === 'completed').length,
    [groceryOrders]
  );
  const completedWholesaleCount = useMemo(
    () => wholesaleOrders.filter((o) => o.orderStatus === 'completed').length,
    [wholesaleOrders]
  );

  const newApps = useMemo(
    () => applications.filter((a) => a.applicationStatus === 'new'),
    [applications]
  );
  const newCareerCount = newApps.filter((a) => a.applicationType === 'career').length;
  const newInvestorCount = newApps.filter((a) => a.applicationType === 'investor').length;
  const newPartnerCount = newApps.filter((a) => a.applicationType === 'wholesale_partner').length;

  const groceryProductsCount = stats?.groceryProducts ?? 0;
  const wholesaleProductsCount = stats?.wholesaleProducts ?? 0;

  // Important Operational Alerts (100% real data)
  const alerts = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      cta: string;
      tone: 'terracotta' | 'gold';
      onAction: () => void;
    }> = [];

    const hasLoadedSettings = Object.keys(settings).length > 0;
    const groceryWaOk = normalizeWhatsappPhone(settings.grocery_whatsapp || '').length >= 8;
    const wholesaleWaOk = normalizeWhatsappPhone(settings.wholesale_whatsapp || '').length >= 8;

    if (hasLoadedSettings && (!groceryWaOk || !wholesaleWaOk)) {
      const missing = [
        !groceryWaOk ? 'গ্রোসারি' : '',
        !wholesaleWaOk ? 'হোলসেল' : '',
      ]
        .filter(Boolean)
        .join(' ও ');
      items.push({
        id: 'alert-wa',
        title: `${missing} হোয়াটসঅ্যাপ নম্বর সেট করা নেই`,
        detail: 'চেকআউট থেকে সঠিক ম্যানেজারের কাছে অর্ডার রাউটিং নিশ্চিত করতে নম্বর যুক্ত করুন।',
        cta: 'সেটিংস খুলুন',
        tone: 'terracotta',
        onAction: () => onNavigate('settings-whatsapp'),
      });
    }

    const socialIssues = socialAccounts.filter(
      (a) => a.authStatus === 'expired' || a.authStatus === 'error'
    );
    if (socialIssues.length > 0) {
      items.push({
        id: 'alert-social',
        title: `${socialIssues.length} টি সোশ্যাল অ্যাকাউন্টে পুনরায় সংযোগ বা সিঙ্ক ত্রুটি`,
        detail: socialIssues
          .slice(0, 2)
          .map((a) => a.accountName || a.accountId)
          .join(', '),
        cta: 'অ্যাকাউন্ট দেখুন',
        tone: 'terracotta',
        onAction: () => onNavigate('social-accounts'),
      });
    }

    const newGrocery = groceryOrders.filter((o) => o.orderStatus === 'new').length;
    const newWholesale = wholesaleOrders.filter((o) => o.orderStatus === 'new').length;
    if (newGrocery > 0 || newWholesale > 0) {
      items.push({
        id: 'alert-new-orders',
        title: `${newGrocery + newWholesale} টি নতুন অর্ডার নিশ্চিতকরণের অপেক্ষায়`,
        detail: `গ্রোসারি: ${newGrocery} টি · হোলসেল: ${newWholesale} টি`,
        cta: 'অর্ডার দেখুন',
        tone: 'gold',
        onAction: () =>
          onNavigate(newGrocery >= newWholesale ? 'grocery-orders' : 'wholesale-orders', 'new'),
      });
    }

    if (newApps.length > 0) {
      items.push({
        id: 'alert-new-apps',
        title: `${newApps.length} টি নতুন আবেদন পর্যালোচনার অপেক্ষায়`,
        detail: `চাকরি: ${newCareerCount} · বিনিয়োগ: ${newInvestorCount} · পার্টনার: ${newPartnerCount}`,
        cta: 'আবেদন দেখুন',
        tone: 'gold',
        onAction: () =>
          onNavigate(
            newCareerCount >= newInvestorCount && newCareerCount >= newPartnerCount
              ? 'applications-career'
              : newInvestorCount >= newPartnerCount
                ? 'applications-investor'
                : 'applications-partner',
            'new'
          ),
      });
    }

    return items;
  }, [
    settings,
    socialAccounts,
    groceryOrders,
    wholesaleOrders,
    newApps.length,
    newCareerCount,
    newInvestorCount,
    newPartnerCount,
    onNavigate,
  ]);

  const handleToggleOrderSort = (key: OrderSortKey) => {
    if (orderSortKey === key) {
      setOrderSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrderSortKey(key);
      setOrderSortDir(key === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const filteredRecentOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (orderDivision !== 'all' && o.businessType !== orderDivision) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (orderSortKey === 'createdAt') {
        cmp = a.createdAt.localeCompare(b.createdAt);
      } else if (orderSortKey === 'orderNumber') {
        cmp = a.orderNumber.localeCompare(b.orderNumber);
      } else if (orderSortKey === 'items') {
        cmp = a.items.length - b.items.length;
      } else if (orderSortKey === 'orderStatus') {
        cmp = a.orderStatus.localeCompare(b.orderStatus);
      }
      return orderSortDir === 'asc' ? cmp : -cmp;
    });

    return sorted.slice(0, 7);
  }, [orders, orderDivision, orderSearch, orderSortKey, orderSortDir]);

  const recentApplications = useMemo(() => applications.slice(0, 5), [applications]);
  const fbAccounts = socialAccounts.filter((a) => a.platform === 'facebook');
  const ttAccounts = socialAccounts.filter((a) => a.platform === 'tiktok');
  const latestVideos = socialVideos.slice(0, 4);
  const latestSync = socialLogs[0];

  // Real Recent Activity Timeline (synthesized solely from live database records)
  const activityFeed = useMemo(() => {
    type ActivityItem = {
      id: string;
      timestamp: string;
      title: string;
      subtitle: string;
      tone: 'emerald' | 'terracotta' | 'gold' | 'neutral';
      onClick?: () => void;
    };
    const items: ActivityItem[] = [];

    for (const o of orders.slice(0, 4)) {
      items.push({
        id: `act-order-${o.id}`,
        timestamp: o.updatedAt || o.createdAt,
        title: `${o.businessType === 'grocery' ? 'গ্রোসারি' : 'হোলসেল'} অর্ডার ${o.orderNumber}`,
        subtitle: `${o.customerName} · ${getOrderStatusMeta(o.orderStatus).label}`,
        tone: o.businessType === 'grocery' ? 'emerald' : 'terracotta',
        onClick: () => onOpenOrder(o),
      });
    }

    for (const a of applications.slice(0, 3)) {
      items.push({
        id: `act-app-${a.id}`,
        timestamp: a.updatedAt || a.createdAt,
        title: `${getApplicationTypeLabel(a.applicationType)} আবেদন`,
        subtitle: `${a.applicantName} · ${getApplicationStatusMeta(a.applicationStatus).label}`,
        tone: 'gold',
        onClick: () => onOpenApplication(a),
      });
    }

    for (const log of socialLogs.slice(0, 3)) {
      items.push({
        id: `act-sync-${log.id}`,
        timestamp: log.finishedAt,
        title: `${log.platform === 'facebook' ? 'Facebook' : 'TikTok'} সিঙ্ক (${log.status === 'success' ? 'সফল' : 'ত্রুটি'})`,
        subtitle: `${log.accountName} · ${log.videosSynced} টি ভিডিও`,
        tone: log.status === 'success' ? 'emerald' : 'terracotta',
        onClick: () => onNavigate('social-logs'),
      });
    }

    for (const b of backups.slice(0, 2)) {
      items.push({
        id: `act-bkp-${b.filename}`,
        timestamp: b.createdAt,
        title: 'SQLite ডাটাবেস ব্যাকআপ সম্পন্ন',
        subtitle: `${b.filename} (${(b.sizeBytes / 1024).toFixed(1)} KB)`,
        tone: 'neutral',
      });
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 7);
  }, [orders, applications, socialLogs, backups, onOpenOrder, onOpenApplication, onNavigate]);

  const quickActions = [
    {
      id: 'qa-grocery-add',
      label: 'গ্রোসারি পণ্য যোগ',
      subtext: 'নতুন আইটেম যুক্ত করুন',
      icon: Plus,
      tone: 'bg-[#E1EFE6] text-[#20674F]',
      onClick: () => onQuickAddProduct('grocery'),
    },
    {
      id: 'qa-wholesale-add',
      label: 'হোলসেল পণ্য যোগ',
      subtext: 'পাইকারি ক্যাটালগে যোগ',
      icon: Plus,
      tone: 'bg-[#C25B36]/12 text-[#C25B36]',
      onClick: () => onQuickAddProduct('wholesale'),
    },
    {
      id: 'qa-grocery-orders',
      label: 'গ্রোসারি অর্ডার',
      subtext: `${groceryOrders.length} টি মোট অর্ডার`,
      icon: ShoppingBag,
      tone: 'bg-[#E1EFE6] text-[#174D3B]',
      onClick: () => onNavigate('grocery-orders', 'all'),
    },
    {
      id: 'qa-wholesale-orders',
      label: 'হোলসেল অর্ডার',
      subtext: `${wholesaleOrders.length} টি মোট অর্ডার`,
      icon: ShoppingCart,
      tone: 'bg-[#C25B36]/12 text-[#A04626]',
      onClick: () => onNavigate('wholesale-orders', 'all'),
    },
    {
      id: 'qa-social',
      label: 'সোশ্যাল অ্যাকাউন্ট',
      subtext: `${socialAccounts.length} টি সংযুক্ত`,
      icon: Share2,
      tone: 'bg-[#F4EFE7] text-[#20674F]',
      onClick: () => onNavigate('social-accounts'),
    },
    {
      id: 'qa-apps',
      label: 'আবেদনসমূহ দেখুন',
      subtext: `${newApps.length} টি নতুন আবেদন`,
      icon: FileText,
      tone: 'bg-[#D6A342]/18 text-[#7C5710]',
      onClick: () => onNavigate('applications-career', 'all'),
    },
    {
      id: 'qa-settings',
      label: 'ওয়েবসাইট সেটিংস',
      subtext: 'হোয়াটসঅ্যাপ ও তথ্য',
      icon: Settings,
      tone: 'bg-[#F4EFE7] text-[#35463E]',
      onClick: () => onNavigate('settings-whatsapp'),
    },
  ];

  const handlePendingCardClick = () => {
    const targetSection: AdminSectionId =
      pendingGroceryCount >= pendingWholesaleCount ? 'grocery-orders' : 'wholesale-orders';
    onNavigate(targetSection, 'pending');
  };

  const handleCompletedCardClick = () => {
    const targetSection: AdminSectionId =
      completedGroceryCount >= completedWholesaleCount ? 'grocery-orders' : 'wholesale-orders';
    onNavigate(targetSection, 'completed');
  };

  const handleNewAppsCardClick = () => {
    const target: AdminSectionId =
      newCareerCount >= newInvestorCount && newCareerCount >= newPartnerCount
        ? 'applications-career'
        : newInvestorCount >= newPartnerCount
          ? 'applications-investor'
          : 'applications-partner';
    onNavigate(target, 'new');
  };

  return (
    <div className="space-y-6">
      {/* =========================================================
       * 1. WELCOME BANNER (NodeX Apps-inspired crisp hero header)
       * ========================================================= */}
      <section className="bg-white border border-[#E4DDD2] rounded-2xl p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C5E56]">
              <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-[#20674F]" aria-hidden="true" />
                {getFormattedToday()}
              </span>
              <span className="text-[#D4CCC0]" aria-hidden="true">·</span>
              <span className="font-medium text-[#20674F]">অপারেশনাল ড্যাশবোর্ড</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#14221C] tracking-tight">
              {getGreetingLabel()}, {adminUser || 'Admin'}
            </h1>
            <p className="text-xs sm:text-sm text-[#4C5E56] leading-relaxed max-w-2xl">
              গ্রোসারি সুপার শপ, হোলসেল ডিস্ট্রিবিউশন, আবেদন ও সোশ্যাল মিডিয়া ফিডের সকল কার্যক্রম এক নজরে পরিচালনা করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <AdminButton variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </AdminButton>
            <AdminButton
              variant="secondary"
              size="sm"
              onClick={() => onQuickAddProduct('wholesale')}
            >
              <Plus className="w-3.5 h-3.5" />
              হোলসেল পণ্য
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => onQuickAddProduct('grocery')}
            >
              <Plus className="w-3.5 h-3.5" />
              গ্রোসারি পণ্য
            </AdminButton>
          </div>
        </div>
      </section>

      {/* =========================================================
       * 2. IMPORTANT ALERTS (Only rendered when real alerts exist)
       * ========================================================= */}
      {alerts.length > 0 && (
        <section
          aria-label="গুরুত্বপূর্ণ সতর্কতা"
          className="grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          {alerts.map((alert) => {
            const isDanger = alert.tone === 'terracotta';
            return (
              <div
                key={alert.id}
                className={`rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-3 ${
                  isDanger
                    ? 'bg-[#FDF4F0] border-[#C25B36]/30'
                    : 'bg-[#FCF8EE] border-[#D6A342]/45'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      isDanger ? 'text-[#C25B36]' : 'text-[#9E7015]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold truncate ${
                        isDanger ? 'text-[#8C3719]' : 'text-[#6B4B0D]'
                      }`}
                    >
                      {alert.title}
                    </p>
                    <p className="text-[11px] text-[#4C5E56] truncate mt-0.5">
                      {alert.detail}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={alert.onAction}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    isDanger
                      ? 'bg-white border-[#C25B36]/30 text-[#9B4222] hover:bg-[#FCECE5]'
                      : 'bg-white border-[#D6A342]/45 text-[#6B4B0D] hover:bg-[#F7EED7]'
                  }`}
                >
                  {alert.cta}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* =========================================================
       * 3. 7 BUSINESS OVERVIEW METRIC CARDS
       * ========================================================= */}
      <section aria-label="ব্যবসায়িক পরিসংখ্যান" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
          <MetricCard
            compact
            label="গ্রোসারি অর্ডার"
            value={groceryOrders.length}
            subtext={`নতুন: ${stats?.newGroceryOrders ?? groceryOrders.filter((o) => o.orderStatus === 'new').length} টি · অপেক্ষমাণ: ${pendingGroceryCount} টি`}
            icon={ShoppingBag}
            tone="emerald"
            onClick={() => onNavigate('grocery-orders', 'all')}
          />
          <MetricCard
            compact
            label="হোলসেল অর্ডার"
            value={wholesaleOrders.length}
            subtext={`নতুন: ${stats?.newWholesaleOrders ?? wholesaleOrders.filter((o) => o.orderStatus === 'new').length} টি · অপেক্ষমাণ: ${pendingWholesaleCount} টি`}
            icon={ShoppingCart}
            tone="terracotta"
            onClick={() => onNavigate('wholesale-orders', 'all')}
          />
          <MetricCard
            compact
            label="অপেক্ষমাণ অর্ডার (Pending)"
            value={pendingOrders.length}
            subtext={`গ্রোসারি ${pendingGroceryCount} · হোলসেল ${pendingWholesaleCount}`}
            icon={Clock}
            tone="gold"
            onClick={handlePendingCardClick}
          />
          <MetricCard
            compact
            label="সম্পন্ন অর্ডার (Completed)"
            value={completedOrders.length}
            subtext={`মোট ${orders.length} টি অর্ডারের মধ্যে`}
            icon={CheckCircle2}
            tone="mint"
            onClick={handleCompletedCardClick}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
          <MetricCard
            compact
            label="গ্রোসারি পণ্য ক্যাটালগ"
            value={groceryProductsCount}
            subtext="সুপার শপ বিভাগের সক্রিয় পণ্য"
            icon={Package}
            tone="neutral"
            onClick={() => onNavigate('grocery-products')}
          />
          <MetricCard
            compact
            label="হোলসেল পণ্য ক্যাটালগ"
            value={wholesaleProductsCount}
            subtext="পাইকারি বিভাগের সক্রিয় পণ্য"
            icon={Package}
            tone="neutral"
            onClick={() => onNavigate('wholesale-products')}
          />
          <MetricCard
            compact
            label="নতুন আবেদনসমূহ"
            value={newApps.length}
            subtext={`মোট: ${applications.length} (চাকরি ${stats?.jobApplications ?? 0}, বিনিয়োগ ${stats?.investorApplications ?? 0}, পার্টনার ${stats?.partnerApplications ?? 0})`}
            icon={FileText}
            tone="neutral"
            onClick={handleNewAppsCardClick}
          />
        </div>
      </section>

      {/* =========================================================
       * 4. QUICK ACTIONS GRID (7 Interactive Shortcuts)
       * ========================================================= */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#14221C]">
            দ্রুত পদক্ষেপ (Quick Actions)
          </h2>
          <span className="text-[11px] text-[#4C5E56]">এক ক্লিকে প্রধান কার্যক্রম</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.id}
                type="button"
                onClick={qa.onClick}
                className="group bg-white border border-[#E4DDD2] hover:border-[#20674F]/50 rounded-2xl p-3.5 text-left transition-all duration-150 shadow-2xs hover:shadow-xs focus-visible:outline-2 focus-visible:outline-[#20674F] flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${qa.tone}`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[#9AA6A0] group-hover:text-[#20674F] transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#14221C] truncate">{qa.label}</p>
                  <p className="text-[11px] text-[#4C5E56] truncate mt-0.5 tabular-nums">
                    {qa.subtext}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =========================================================
       * 5. RECENT ORDERS + RECENT APPLICATIONS
       * ========================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Recent Orders */}
        <section className="xl:col-span-7 bg-white border border-[#E4DDD2] rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-[#EFE9DF] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#14221C]">
                  সাম্প্রতিক অর্ডারসমূহ
                </h2>
                <p className="text-xs text-[#4C5E56]">
                  গ্রোসারি ও হোলসেল বিভাগের সর্বশেষ অর্ডার — খুঁজুন, সাজান ও বিস্তারিত দেখুন
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('grocery-orders', 'all')}
                  className="font-semibold text-[#20674F] hover:underline whitespace-nowrap"
                >
                  গ্রোসারি সব
                </button>
                <span className="text-[#DED7CB]" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('wholesale-orders', 'all')}
                  className="font-semibold text-[#C25B36] hover:underline whitespace-nowrap"
                >
                  হোলসেল সব
                </button>
              </div>
            </div>

            {/* Inline search & division filter */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <SearchInput
                value={orderSearch}
                onChange={setOrderSearch}
                placeholder="Order ID, গ্রাহক বা ফোন খুঁজুন..."
                className="flex-1"
              />
              <div
                role="tablist"
                aria-label="বিভাগ ফিল্টার"
                className="inline-flex items-center p-1 rounded-xl bg-[#F5F1EA] border border-[#E2DBD0] shrink-0 self-start sm:self-auto"
              >
                {(
                  [
                    { id: 'all', label: 'সকল' },
                    { id: 'grocery', label: 'গ্রোসারি' },
                    { id: 'wholesale', label: 'হোলসেল' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={orderDivision === tab.id}
                    onClick={() => setOrderDivision(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      orderDivision === tab.id
                        ? 'bg-white text-[#14221C] shadow-2xs'
                        : 'text-[#4C5E56] hover:text-[#14221C]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : filteredRecentOrders.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="কোনো অর্ডার পাওয়া যায়নি"
              description={
                orders.length === 0
                  ? 'গ্রাহকরা গ্রোসারি বা হোলসেল চেকআউট থেকে অর্ডার করলে এখানে তালিকা দেখা যাবে।'
                  : 'অনুসন্ধান বা বিভাগ ফিল্টার পরিবর্তন করে দেখুন।'
              }
              action={
                orders.length > 0 ? (
                  <AdminButton
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setOrderSearch('');
                      setOrderDivision('all');
                    }}
                  >
                    ফিল্টার রিসেট করুন
                  </AdminButton>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFE9DF] bg-[#FAF8F4]">
                      <SortableTh
                        label="অর্ডার আইডি"
                        active={orderSortKey === 'orderNumber'}
                        direction={orderSortDir}
                        onClick={() => handleToggleOrderSort('orderNumber')}
                        className="pl-5"
                      />
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#4C5E56]">
                        গ্রাহক ও বিভাগ
                      </th>
                      <SortableTh
                        label="পণ্য"
                        active={orderSortKey === 'items'}
                        direction={orderSortDir}
                        onClick={() => handleToggleOrderSort('items')}
                      />
                      <SortableTh
                        label="তারিখ"
                        active={orderSortKey === 'createdAt'}
                        direction={orderSortDir}
                        onClick={() => handleToggleOrderSort('createdAt')}
                      />
                      <SortableTh
                        label="অবস্থা"
                        active={orderSortKey === 'orderStatus'}
                        direction={orderSortDir}
                        onClick={() => handleToggleOrderSort('orderStatus')}
                      />
                      <th className="py-3 pl-3 pr-5 text-right text-[11px] font-semibold text-[#4C5E56]">
                        পদক্ষেপ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DF] text-xs">
                    {filteredRecentOrders.map((order) => {
                      const statusMeta = getOrderStatusMeta(order.orderStatus);
                      return (
                        <tr
                          key={order.id}
                          onClick={() => onOpenOrder(order)}
                          className="hover:bg-[#FAF8F4] cursor-pointer transition-colors"
                        >
                          <td className="py-3 pl-5 pr-3 font-mono-tabular font-bold text-[#14221C] whitespace-nowrap">
                            {order.orderNumber}
                          </td>
                          <td className="py-3 px-3 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-[#14221C] truncate max-w-[140px]">
                                {order.customerName}
                              </p>
                              <StatusBadge
                                label={order.businessType === 'grocery' ? 'গ্রোসারি' : 'হোলসেল'}
                                tone={order.businessType === 'grocery' ? 'emerald' : 'terracotta'}
                              />
                            </div>
                            <p className="text-[11px] text-[#4C5E56] tabular-nums mt-0.5">
                              {order.customerPhone}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono-tabular text-[#14221C] whitespace-nowrap">
                            {order.items.length} টি
                          </td>
                          <td className="py-3 px-3 text-[#4C5E56] tabular-nums whitespace-nowrap">
                            {formatAdminDate(order.createdAt)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              label={statusMeta.label}
                              tone={statusMeta.tone}
                              icon={statusMeta.icon}
                            />
                          </td>
                          <td
                            className="py-3 pl-3 pr-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onOpenOrder(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] text-xs font-semibold text-[#14221C]"
                            >
                              বিস্তারিত
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <ul className="sm:hidden divide-y divide-[#EFE9DF]">
                {filteredRecentOrders.map((order) => {
                  const statusMeta = getOrderStatusMeta(order.orderStatus);
                  return (
                    <li key={order.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-bold text-[#14221C]">
                          {order.orderNumber}
                        </span>
                        <StatusBadge
                          label={order.businessType === 'grocery' ? 'গ্রোসারি' : 'হোলসেল'}
                          tone={order.businessType === 'grocery' ? 'emerald' : 'terracotta'}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14221C] truncate">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-[#4C5E56] tabular-nums">
                            {formatAdminDate(order.createdAt)} · {order.items.length} আইটেম
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenOrder(order)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#DED7CB] bg-white text-xs font-semibold text-[#14221C] shrink-0"
                        >
                          দেখুন
                        </button>
                      </div>
                      <StatusBadge
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                        icon={statusMeta.icon}
                      />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        {/* Recent Applications */}
        <section className="xl:col-span-5 bg-white border border-[#E4DDD2] rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#14221C]">
                সাম্প্রতিক আবেদনসমূহ
              </h2>
              <p className="text-xs text-[#4C5E56]">চাকরি, বিনিয়োগ ও হোলসেল পার্টনার</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('applications-career', 'all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#20674F] hover:underline whitespace-nowrap"
            >
              সব দেখুন <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : recentApplications.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="কোনো আবেদন জমা পড়েনি"
              description="Work With Us ফর্মের মাধ্যমে আবেদন জমা হলে এখানে তালিকা দেখা যাবে।"
            />
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {recentApplications.map((app) => {
                const statusMeta = getApplicationStatusMeta(app.applicationStatus);
                return (
                  <li
                    key={app.id}
                    className="px-5 py-3.5 hover:bg-[#FAF8F4] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4C5E56]">
                        <span className="font-semibold text-[#20674F]">
                          {getApplicationTypeLabel(app.applicationType)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatAdminDate(app.createdAt)}</span>
                      </div>
                      <p className="text-sm font-semibold text-[#14221C] truncate">
                        {app.applicantName}
                      </p>
                      <StatusBadge
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                        icon={statusMeta.icon}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenApplication(app)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] text-xs font-semibold text-[#14221C] shrink-0"
                    >
                      পর্যালোচনা
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* =========================================================
       * 6. SOCIAL MEDIA OVERVIEW (With live connected account rows & inline Sync)
       * ========================================================= */}
      <section className="bg-white border border-[#E4DDD2] rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#14221C]">
              সোশ্যাল মিডিয়া ইন্টিগ্রেশন ওভারভিউ
            </h2>
            <p className="text-xs text-[#4C5E56] mt-0.5">
              সংযুক্ত Facebook Page ও TikTok অ্যাকাউন্টের অবস্থা, সর্বশেষ সিঙ্ক এবং সরাসরি সিঙ্ক অ্যাকশন
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <AdminButton
              variant="outline"
              size="sm"
              onClick={() => onNavigate('social-videos')}
            >
              <Film className="w-3.5 h-3.5" />
              ভিডিও ফিড ({socialVideos.length})
            </AdminButton>
            <AdminButton
              variant="secondary"
              size="sm"
              onClick={() => onNavigate('social-accounts')}
            >
              <Share2 className="w-3.5 h-3.5" />
              অ্যাকাউন্ট পরিচালনা
            </AdminButton>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E4DDD2]">
            <p className="text-[11px] font-medium text-[#4C5E56]">Facebook Pages</p>
            <p className="font-mono-tabular text-xl font-bold text-[#14221C] mt-1">
              {fbAccounts.length}
            </p>
            <p className="text-[11px] text-[#4C5E56] mt-1 tabular-nums">
              সক্রিয়: {fbAccounts.filter((a) => a.authStatus === 'connected').length} টি
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E4DDD2]">
            <p className="text-[11px] font-medium text-[#4C5E56]">TikTok Accounts</p>
            <p className="font-mono-tabular text-xl font-bold text-[#14221C] mt-1">
              {ttAccounts.length}
            </p>
            <p className="text-[11px] text-[#4C5E56] mt-1 tabular-nums">
              সক্রিয়: {ttAccounts.filter((a) => a.authStatus === 'connected').length} টি
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E4DDD2]">
            <p className="text-[11px] font-medium text-[#4C5E56]">সর্বশেষ সিঙ্ক কার্যক্রম</p>
            <p className="text-xs font-bold text-[#14221C] mt-1.5 tabular-nums truncate">
              {latestSync ? formatAdminDateTime(latestSync.finishedAt) : 'এখনও সিঙ্ক হয়নি'}
            </p>
            <p className="text-[11px] text-[#4C5E56] mt-1 truncate">
              {latestSync
                ? `${latestSync.status === 'success' ? 'সফল' : 'ত্রুটি'} · ${latestSync.videosSynced} ভিডিও`
                : 'লগ পাওয়া যায়নি'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Connected accounts list with working inline Sync */}
          <div className="lg:col-span-6 space-y-2.5">
            <h3 className="text-xs font-bold text-[#14221C]">সংযুক্ত অ্যাকাউন্ট তালিকা</h3>
            {socialAccounts.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#FAF8F4] border border-dashed border-[#DED7CB] text-center space-y-2">
                <Share2 className="w-5 h-5 text-[#20674F]/60 mx-auto" aria-hidden="true" />
                <p className="text-xs text-[#4C5E56]">
                  এখনও কোনো Facebook Page বা TikTok অ্যাকাউন্ট সংযুক্ত নেই।
                </p>
                <AdminButton
                  variant="primary"
                  size="sm"
                  onClick={() => onNavigate('social-accounts')}
                >
                  অ্যাকাউন্ট যুক্ত করুন
                </AdminButton>
              </div>
            ) : (
              <ul className="divide-y divide-[#EFE9DF] border border-[#E4DDD2] rounded-xl overflow-hidden">
                {socialAccounts.map((acc) => {
                  const statusMeta = getAccountStatusMeta(acc.authStatus);
                  const isSyncing = syncingAccountId === acc.id;
                  return (
                    <li
                      key={acc.id}
                      className="px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs hover:bg-[#FAF8F4]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge
                            label={acc.platform === 'facebook' ? 'Facebook' : 'TikTok'}
                            tone={acc.platform === 'facebook' ? 'emerald' : 'neutral'}
                          />
                          <StatusBadge
                            label={statusMeta.label}
                            tone={statusMeta.tone}
                            icon={statusMeta.icon}
                          />
                        </div>
                        <p className="font-bold text-[#14221C] truncate">
                          {acc.accountName || acc.accountId}
                        </p>
                        <p className="text-[11px] text-[#4C5E56] tabular-nums">
                          সিঙ্ক: {acc.lastSyncedAt ? formatAdminDateTime(acc.lastSyncedAt) : 'হয়নি'} ·{' '}
                          {acc.videoCount} ভিডিও
                        </p>
                      </div>

                      <AdminButton
                        variant="outline"
                        size="sm"
                        disabled={isSyncing || acc.authStatus === 'disconnected'}
                        onClick={() => onSyncSocialAccount(acc)}
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                        />
                        {isSyncing ? 'সিঙ্ক...' : 'সিঙ্ক'}
                      </AdminButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Latest Videos Preview */}
          <div className="lg:col-span-6 space-y-2.5">
            <h3 className="text-xs font-bold text-[#14221C]">সর্বশেষ সিঙ্ককৃত ভিডিও</h3>
            {latestVideos.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#FAF8F4] border border-dashed border-[#DED7CB] text-center space-y-1.5">
                <Film className="w-5 h-5 text-[#20674F]/60 mx-auto" aria-hidden="true" />
                <p className="text-xs text-[#4C5E56]">
                  এখনও কোনো ভিডিও সিঙ্ক হয়নি। অ্যাকাউন্ট সংযুক্ত করে সিঙ্ক শুরু করুন।
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {latestVideos.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-xl border border-[#E4DDD2] bg-[#FAF8F4]/70 flex items-center gap-3 min-w-0"
                  >
                    <div className="w-11 h-14 rounded-lg bg-[#14221C] overflow-hidden shrink-0">
                      {v.thumbnailUrl ? (
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#D6A342]">
                          <Film className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-[11px] text-[#4C5E56] truncate">
                        <span className="font-semibold text-[#20674F]">
                          {v.platform === 'facebook' ? 'Facebook' : 'TikTok'}
                        </span>{' '}
                        · {v.accountName}
                      </p>
                      <p className="text-xs font-semibold text-[#14221C] truncate">
                        {v.title || v.platformVideoId}
                      </p>
                      {v.permalinkUrl && (
                        <a
                          href={v.permalinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#20674F] hover:underline"
                        >
                          মূল লিংক <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================
       * 7. RECENT ACTIVITY TIMELINE + SQLITE BACKUPS
       * ========================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Recent Activity */}
        <section className="xl:col-span-7 bg-white border border-[#E4DDD2] rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F4EFE7] text-[#20674F] flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#14221C]">
                  সাম্প্রতিক কার্যক্রম (Recent Activity)
                </h2>
                <p className="text-xs text-[#4C5E56]">
                  অর্ডার, আবেদন, সিঙ্ক লগ ও ব্যাকআপের বাস্তব টাইমলাইন
                </p>
              </div>
            </div>
          </div>

          {activityFeed.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="এখনও কোনো কার্যক্রম রেকর্ড হয়নি"
              description="অর্ডার, আবেদন বা সিঙ্ক সম্পন্ন হলে এখানে বাস্তব ইতিহাস দেখা যাবে।"
            />
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {activityFeed.map((item) => {
                const dotClass =
                  item.tone === 'emerald'
                    ? 'bg-[#20674F]'
                    : item.tone === 'terracotta'
                      ? 'bg-[#C25B36]'
                      : item.tone === 'gold'
                        ? 'bg-[#D6A342]'
                        : 'bg-[#78877F]';
                const rowContent = (
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotClass}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#14221C] truncate">{item.title}</p>
                        <p className="text-[11px] text-[#4C5E56] truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-[#6B7A72] tabular-nums whitespace-nowrap shrink-0">
                      {formatAdminDateTime(item.timestamp)}
                    </span>
                  </div>
                );
                return (
                  <li key={item.id}>
                    {item.onClick ? (
                      <button
                        type="button"
                        onClick={item.onClick}
                        className="w-full px-5 py-3 text-left hover:bg-[#FAF8F4] transition-colors"
                      >
                        {rowContent}
                      </button>
                    ) : (
                      <div className="px-5 py-3">{rowContent}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* SQLite Backups */}
        <section className="xl:col-span-5 bg-white border border-[#E4DDD2] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E1EFE6] text-[#20674F] flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#14221C]">
                  SQLite ডাটাবেস ব্যাকআপ
                </h2>
                <p className="text-xs text-[#4C5E56]">
                  WAL মোড সক্রিয় · প্রতি ২৪ ঘণ্টায় স্বয়ংক্রিয় ব্যাকআপ
                </p>
              </div>
            </div>

            <AdminButton
              variant="primary"
              size="sm"
              onClick={onTriggerBackup}
              disabled={backingUp}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${backingUp ? 'animate-spin' : ''}`} />
              {backingUp ? 'তৈরি হচ্ছে...' : 'এখনই ব্যাকআপ'}
            </AdminButton>
          </div>

          {backups.length === 0 ? (
            <p className="text-xs text-[#4C5E56] py-6 text-center bg-[#FAF8F4] rounded-xl border border-dashed border-[#DED7CB]">
              এখনও কোনো ব্যাকআপ ফাইল তৈরি হয়নি।
            </p>
          ) : (
            <ul className="divide-y divide-[#EFE9DF] border border-[#E4DDD2] rounded-xl overflow-hidden">
              {backups.map((b) => (
                <li
                  key={b.filename}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[#FAF8F4]"
                >
                  <div className="min-w-0">
                    <p className="font-mono-tabular font-semibold text-[#14221C] truncate">
                      {b.filename}
                    </p>
                    <p className="text-[11px] text-[#4C5E56] tabular-nums">
                      {(b.sizeBytes / 1024).toFixed(1)} KB · {formatAdminDateTime(b.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDownloadBackup(b.filename)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#DED7CB] rounded-lg bg-white hover:bg-[#F4EFE7] font-semibold text-[#14221C] shrink-0"
                    aria-label={`${b.filename} ডাউনলোড`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    ডাউনলোড
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
