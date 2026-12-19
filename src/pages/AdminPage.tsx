import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Category,
  Product,
  SocialAccountInfo,
  SocialSyncLogItem,
  SocialVideo,
} from '../types/index.ts';
import type {
  AdminApplication,
  AdminNotificationItem,
  AdminOrder,
  AdminSectionId,
  BackupEntry,
  DashboardStats,
  ToastMessage,
} from '../types/admin.ts';
import { useSite } from '../context/SiteContext.tsx';
import { AdminAuthView } from '../components/admin/AdminAuthView.tsx';
import { AdminShell } from '../components/admin/AdminShell.tsx';
import { AdminDashboardView } from '../components/admin/AdminDashboardView.tsx';
import { AdminCatalogView } from '../components/admin/AdminCatalogView.tsx';
import { AdminOrdersView } from '../components/admin/AdminOrdersView.tsx';
import { AdminApplicationsView } from '../components/admin/AdminApplicationsView.tsx';
import { AdminSocialView } from '../components/admin/AdminSocialView.tsx';
import { AdminSettingsView } from '../components/admin/AdminSettingsView.tsx';
import { ToastViewport } from '../components/admin/AdminUI.tsx';
import { normalizeWhatsappPhone } from '../components/admin/adminFormatters.ts';

export function AdminPage() {
  const { refreshSiteInfo } = useSite();

  // Bearer token held strictly in React state memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string>('');
  const [adminUser, setAdminUser] = useState<string>('');
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);

  // Auth form state
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeSection, setActiveSection] = useState<AdminSectionId>('dashboard');
  const [loadingData, setLoadingData] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [syncingAccountId, setSyncingAccountId] = useState<number | null>(null);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  // Core data states (all sourced from existing REST endpoints)
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [savedSettings, setSavedSettings] = useState<Record<string, string>>({});
  const [socialAccounts, setSocialAccounts] = useState<SocialAccountInfo[]>([]);
  const [socialVideos, setSocialVideos] = useState<SocialVideo[]>([]);
  const [socialLogs, setSocialLogs] = useState<SocialSyncLogItem[]>([]);

  // Cross-section quick-jump state (from Dashboard or Global Search)
  const [pendingOrderToOpen, setPendingOrderToOpen] = useState<AdminOrder | null>(null);
  const [pendingProductToEdit, setPendingProductToEdit] = useState<Product | null>(null);
  const [pendingAppToOpen, setPendingAppToOpen] = useState<AdminApplication | null>(null);
  const [pendingQuickAddDivision, setPendingQuickAddDivision] = useState<
    'grocery' | 'wholesale' | null
  >(null);
  const [pendingOrderStatusFilter, setPendingOrderStatusFilter] = useState<string | null>(null);
  const [pendingAppStatusFilter, setPendingAppStatusFilter] = useState<string | null>(null);

  const pushToast = useCallback((variant: ToastMessage['variant'], message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, variant, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const notify = useCallback((msg: string) => pushToast('success', msg), [pushToast]);
  const notifyErr = useCallback((msg: string) => pushToast('error', msg), [pushToast]);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        setToken('');
        setAdminUser('');
      }
      return res;
    },
    [token]
  );

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((data) => {
        setNeedsSetup(Boolean(data.needsSetup));
        setHasEnvPasscode(Boolean(data.hasEnvPasscode));
      })
      .catch(() => {})
      .finally(() => setAuthStatusLoading(false));
  }, []);

  const loadDashboardAndSocial = useCallback(async () => {
    const [dashRes, socialRes] = await Promise.all([
      apiFetch('/api/admin/dashboard'),
      apiFetch('/api/admin/social/status'),
    ]);
    if (dashRes.ok) {
      const d = await dashRes.json();
      setStats(d.stats || null);
      setBackups(d.backups || []);
    }
    if (socialRes.ok) {
      const s = await socialRes.json();
      setSocialAccounts(s.accounts || []);
      setSocialVideos(s.videos || []);
      setSocialLogs(s.syncLogs || []);
    }
  }, [apiFetch]);

  const loadCatalogAdmin = useCallback(async () => {
    const [catRes, prodRes] = await Promise.all([
      apiFetch('/api/admin/categories'),
      apiFetch('/api/admin/products'),
    ]);
    if (catRes.ok) {
      const cData = await catRes.json();
      setCategories(cData.categories || []);
    }
    if (prodRes.ok) {
      const pData = await prodRes.json();
      setProducts(pData.products || []);
    }
  }, [apiFetch]);

  const loadOrders = useCallback(async () => {
    const res = await apiFetch('/api/admin/orders');
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
  }, [apiFetch]);

  const loadApplications = useCallback(async () => {
    const res = await apiFetch('/api/admin/applications');
    if (res.ok) {
      const data = await res.json();
      setApplications(data.applications || []);
    }
  }, [apiFetch]);

  const loadSettings = useCallback(async () => {
    const res = await apiFetch('/api/admin/settings');
    if (res.ok) {
      const data = await res.json();
      const loaded = (data.settings || {}) as Record<string, string>;
      setSettings(loaded);
      setSavedSettings(loaded);
    }
  }, [apiFetch]);

  const refreshAllAdminData = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      await Promise.all([
        loadDashboardAndSocial(),
        loadCatalogAdmin(),
        loadOrders(),
        loadApplications(),
        loadSettings(),
      ]);
    } finally {
      setLoadingData(false);
    }
  }, [
    token,
    loadDashboardAndSocial,
    loadCatalogAdmin,
    loadOrders,
    loadApplications,
    loadSettings,
  ]);

  useEffect(() => {
    if (!token) return;
    refreshAllAdminData();
  }, [token, refreshAllAdminData]);

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername,
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'অ্যাডমিন সেটআপ সম্পন্ন করা যায়নি।');
        return;
      }
      setNeedsSetup(false);
      setToken(data.token);
      setAdminUser(data.username);
      setLoginPassword('');
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'লগইন ব্যর্থ হয়েছে।');
        return;
      }
      setToken(data.token);
      setAdminUser(data.username);
      setLoginPassword('');
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleAuthenticatedDownload(url: string, fallbackName: string) {
    try {
      const res = await apiFetch(url);
      if (!res.ok) {
        notifyErr('ফাইল ডাউনলোড করা যায়নি।');
        return;
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      notifyErr('ফাইল ডাউনলোডের সময় সংযোগ ত্রুটি হয়েছে।');
    }
  }

  async function handleTriggerBackup() {
    setBackingUp(true);
    try {
      const res = await apiFetch('/api/admin/backups', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setBackups(data.backups || []);
        notify('নতুন SQLite ব্যাকআপ তৈরি হয়েছে।');
      } else {
        notifyErr('ব্যাকআপ তৈরি ব্যর্থ হয়েছে।');
      }
    } catch {
      notifyErr('ব্যাকআপ তৈরির সময় সার্ভার সংযোগ ত্রুটি হয়েছে।');
    } finally {
      setBackingUp(false);
    }
  }

  async function handleSyncSocialAccountFromDashboard(account: SocialAccountInfo) {
    setSyncingAccountId(account.id);
    try {
      const res = await apiFetch(`/api/admin/social/accounts/${account.id}/sync`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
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
      await loadDashboardAndSocial();
    } catch {
      notifyErr('সিঙ্ক করার সময় সার্ভার সংযোগ ত্রুটি হয়েছে।');
    } finally {
      setSyncingAccountId(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      if (res.ok) {
        const data = await res.json();
        const saved = (data.settings || {}) as Record<string, string>;
        setSettings(saved);
        setSavedSettings(saved);
        await refreshSiteInfo();
        notify('সকল সেটিংস সফলভাবে সংরক্ষিত হয়েছে।');
      } else {
        const data = await res.json().catch(() => ({}));
        notifyErr(data.error || 'সেটিংস সংরক্ষণ করা যায়নি।');
      }
    } catch {
      notifyErr('সেটিংস সংরক্ষণে সার্ভার সংযোগ ত্রুটি হয়েছে।');
    }
  }

  const sidebarCounts = useMemo(() => {
    const newGroceryOrders = orders.filter(
      (o) => o.businessType === 'grocery' && o.orderStatus === 'new'
    ).length;
    const newWholesaleOrders = orders.filter(
      (o) => o.businessType === 'wholesale' && o.orderStatus === 'new'
    ).length;
    const newCareerApps = applications.filter(
      (a) => a.applicationType === 'career' && a.applicationStatus === 'new'
    ).length;
    const newInvestorApps = applications.filter(
      (a) => a.applicationType === 'investor' && a.applicationStatus === 'new'
    ).length;
    const newPartnerApps = applications.filter(
      (a) => a.applicationType === 'wholesale_partner' && a.applicationStatus === 'new'
    ).length;
    const socialIssueAccounts = socialAccounts.filter(
      (a) => a.authStatus === 'expired' || a.authStatus === 'error'
    ).length;

    return {
      newGroceryOrders,
      newWholesaleOrders,
      newCareerApps,
      newInvestorApps,
      newPartnerApps,
      socialIssueAccounts,
    };
  }, [orders, applications, socialAccounts]);

  const notifications: AdminNotificationItem[] = useMemo(() => {
    const list: AdminNotificationItem[] = [];
    if (sidebarCounts.newGroceryOrders > 0) {
      list.push({
        id: 'notif-grocery-orders',
        title: `${sidebarCounts.newGroceryOrders} টি নতুন গ্রোসারি অর্ডার`,
        subtitle: 'গ্রাহকের সাথে যোগাযোগ ও নিশ্চিতকরণ অপেক্ষমাণ',
        targetSection: 'grocery-orders',
        targetFilter: 'new',
        tone: 'emerald',
      });
    }
    if (sidebarCounts.newWholesaleOrders > 0) {
      list.push({
        id: 'notif-wholesale-orders',
        title: `${sidebarCounts.newWholesaleOrders} টি নতুন হোলসেল অর্ডার`,
        subtitle: 'পাইকারি অর্ডার পর্যালোচনা করুন',
        targetSection: 'wholesale-orders',
        targetFilter: 'new',
        tone: 'terracotta',
      });
    }
    if (sidebarCounts.newCareerApps + sidebarCounts.newInvestorApps + sidebarCounts.newPartnerApps > 0) {
      const totalNewApps =
        sidebarCounts.newCareerApps +
        sidebarCounts.newInvestorApps +
        sidebarCounts.newPartnerApps;
      list.push({
        id: 'notif-apps',
        title: `${totalNewApps} টি নতুন আবেদন জমা হয়েছে`,
        subtitle: `চাকরি ${sidebarCounts.newCareerApps} · বিনিয়োগ ${sidebarCounts.newInvestorApps} · পার্টনার ${sidebarCounts.newPartnerApps}`,
        targetSection:
          sidebarCounts.newCareerApps > 0
            ? 'applications-career'
            : sidebarCounts.newInvestorApps > 0
              ? 'applications-investor'
              : 'applications-partner',
        targetFilter: 'new',
        tone: 'gold',
      });
    }
    if (sidebarCounts.socialIssueAccounts > 0) {
      list.push({
        id: 'notif-social',
        title: `${sidebarCounts.socialIssueAccounts} টি সোশ্যাল অ্যাকাউন্টে ত্রুটি`,
        subtitle: 'টোকেন পুনরায় সংযোগ বা সিঙ্ক লগ পরীক্ষা করুন',
        targetSection: 'social-accounts',
        tone: 'terracotta',
      });
    }
    if (Object.keys(savedSettings).length > 0) {
      const groceryOk = normalizeWhatsappPhone(savedSettings.grocery_whatsapp || '').length >= 8;
      const wholesaleOk = normalizeWhatsappPhone(savedSettings.wholesale_whatsapp || '').length >= 8;
      if (!groceryOk || !wholesaleOk) {
        list.push({
          id: 'notif-whatsapp',
          title: 'হোয়াটসঅ্যাপ নম্বর কনফিগারেশন অসম্পূর্ণ',
          subtitle: `${!groceryOk ? 'গ্রোসারি ' : ''}${!wholesaleOk ? 'হোলসেল' : ''} নম্বর সেট করুন`,
          targetSection: 'settings-whatsapp',
          tone: 'terracotta',
        });
      }
    }
    return list;
  }, [sidebarCounts, savedSettings]);

  const handleNavigateSection = useCallback((section: AdminSectionId, filter?: string) => {
    setPendingQuickAddDivision(null);
    if (section === 'grocery-orders' || section === 'wholesale-orders') {
      setPendingOrderStatusFilter(filter || 'all');
    } else {
      setPendingOrderStatusFilter(null);
    }
    if (
      section === 'applications-career' ||
      section === 'applications-investor' ||
      section === 'applications-partner'
    ) {
      setPendingAppStatusFilter(filter || 'all');
    } else {
      setPendingAppStatusFilter(null);
    }
    setActiveSection(section);
  }, []);

  const handleQuickAddProduct = useCallback((division: 'grocery' | 'wholesale') => {
    setPendingProductToEdit(null);
    setPendingQuickAddDivision(division);
    setActiveSection(division === 'grocery' ? 'grocery-products' : 'wholesale-products');
  }, []);

  const handleOpenOrderSection = useCallback((order: AdminOrder) => {
    setPendingOrderStatusFilter(null);
    setPendingOrderToOpen(order);
    setActiveSection(order.businessType === 'grocery' ? 'grocery-orders' : 'wholesale-orders');
  }, []);

  const handleOpenProductSection = useCallback((product: Product) => {
    setPendingQuickAddDivision(null);
    setPendingProductToEdit(product);
    setActiveSection(
      product.businessType === 'grocery' ? 'grocery-products' : 'wholesale-products'
    );
  }, []);

  const handleOpenApplicationSection = useCallback((app: AdminApplication) => {
    setPendingAppStatusFilter(null);
    setPendingAppToOpen(app);
    if (app.applicationType === 'career') setActiveSection('applications-career');
    else if (app.applicationType === 'investor') setActiveSection('applications-investor');
    else setActiveSection('applications-partner');
  }, []);

  if (authStatusLoading) {
    return (
      <div className="min-h-screen bg-[#F4EFE7] flex items-center justify-center p-6 text-sm font-medium text-[#4C5E56]">
        অ্যাডমিন প্যানেল লোড হচ্ছে...
      </div>
    );
  }

  if (!token) {
    return (
      <AdminAuthView
        needsSetup={needsSetup}
        hasEnvPasscode={hasEnvPasscode}
        loginUsername={loginUsername}
        setLoginUsername={setLoginUsername}
        loginEmail={loginEmail}
        setLoginEmail={setLoginEmail}
        loginPassword={loginPassword}
        setLoginPassword={setLoginPassword}
        authError={authError}
        authSubmitting={authSubmitting}
        onSubmit={needsSetup ? handleSetupSubmit : handleLoginSubmit}
      />
    );
  }

  return (
    <>
      <AdminShell
        activeSection={activeSection}
        onSelectSection={handleNavigateSection}
        adminUser={adminUser}
        onLogout={() => {
          setToken('');
          setAdminUser('');
        }}
        notifications={notifications}
        counts={sidebarCounts}
        searchableOrders={orders}
        searchableProducts={products}
        searchableApplications={applications}
        onQuickJumpOrder={handleOpenOrderSection}
        onQuickJumpProduct={handleOpenProductSection}
        onQuickJumpApplication={handleOpenApplicationSection}
      >
        {activeSection === 'dashboard' && (
          <AdminDashboardView
            loading={loadingData}
            adminUser={adminUser}
            stats={stats}
            orders={orders}
            applications={applications}
            backups={backups}
            settings={savedSettings}
            socialAccounts={socialAccounts}
            socialVideos={socialVideos}
            socialLogs={socialLogs}
            backingUp={backingUp}
            syncingAccountId={syncingAccountId}
            onRefresh={refreshAllAdminData}
            onNavigate={handleNavigateSection}
            onQuickAddProduct={handleQuickAddProduct}
            onOpenOrder={handleOpenOrderSection}
            onOpenApplication={handleOpenApplicationSection}
            onSyncSocialAccount={handleSyncSocialAccountFromDashboard}
            onTriggerBackup={handleTriggerBackup}
            onDownloadBackup={(filename) =>
              handleAuthenticatedDownload(`/api/admin/backups/${filename}`, filename)
            }
          />
        )}

        {activeSection === 'grocery-products' && (
          <AdminCatalogView
            businessType="grocery"
            mode="products"
            loading={loadingData}
            categories={categories}
            products={products}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadCatalogAdmin(), loadDashboardAndSocial()]);
            }}
            notify={notify}
            notifyErr={notifyErr}
            quickEditProduct={pendingProductToEdit}
            onClearQuickEdit={() => setPendingProductToEdit(null)}
            autoOpenAdd={pendingQuickAddDivision === 'grocery'}
            onClearAutoOpenAdd={() => setPendingQuickAddDivision(null)}
          />
        )}

        {activeSection === 'grocery-categories' && (
          <AdminCatalogView
            businessType="grocery"
            mode="categories"
            loading={loadingData}
            categories={categories}
            products={products}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadCatalogAdmin(), loadDashboardAndSocial()]);
            }}
            notify={notify}
            notifyErr={notifyErr}
          />
        )}

        {activeSection === 'wholesale-products' && (
          <AdminCatalogView
            businessType="wholesale"
            mode="products"
            loading={loadingData}
            categories={categories}
            products={products}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadCatalogAdmin(), loadDashboardAndSocial()]);
            }}
            notify={notify}
            notifyErr={notifyErr}
            quickEditProduct={pendingProductToEdit}
            onClearQuickEdit={() => setPendingProductToEdit(null)}
            autoOpenAdd={pendingQuickAddDivision === 'wholesale'}
            onClearAutoOpenAdd={() => setPendingQuickAddDivision(null)}
          />
        )}

        {activeSection === 'wholesale-categories' && (
          <AdminCatalogView
            businessType="wholesale"
            mode="categories"
            loading={loadingData}
            categories={categories}
            products={products}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadCatalogAdmin(), loadDashboardAndSocial()]);
            }}
            notify={notify}
            notifyErr={notifyErr}
          />
        )}

        {activeSection === 'grocery-orders' && (
          <AdminOrdersView
            businessType="grocery"
            loading={loadingData}
            orders={orders}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadOrders(), loadDashboardAndSocial()]);
            }}
            notify={notify}
            notifyErr={notifyErr}
            externalSelectedOrder={pendingOrderToOpen}
            onClearExternalOrder={() => setPendingOrderToOpen(null)}
            initialStatusFilter={pendingOrderStatusFilter}
            onClearInitialFilter={() => setPendingOrderStatusFilter(null)}
          />
        )}

        {activeSection === 'wholesale-orders' && (
          <AdminOrdersView
            businessType="wholesale"
            loading={loadingData}
            orders={orders}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadOrders(), loadDashboardAndSocial()]);
            }}
            notify={notify}
            notifyErr={notifyErr}
            externalSelectedOrder={pendingOrderToOpen}
            onClearExternalOrder={() => setPendingOrderToOpen(null)}
            initialStatusFilter={pendingOrderStatusFilter}
            onClearInitialFilter={() => setPendingOrderStatusFilter(null)}
          />
        )}

        {activeSection === 'social-accounts' && (
          <AdminSocialView
            mode="accounts"
            apiFetch={apiFetch}
            notify={notify}
            notifyErr={notifyErr}
            onDataUpdated={loadDashboardAndSocial}
          />
        )}

        {activeSection === 'social-videos' && (
          <AdminSocialView
            mode="videos"
            apiFetch={apiFetch}
            notify={notify}
            notifyErr={notifyErr}
            onDataUpdated={loadDashboardAndSocial}
          />
        )}

        {activeSection === 'social-logs' && (
          <AdminSocialView
            mode="logs"
            apiFetch={apiFetch}
            notify={notify}
            notifyErr={notifyErr}
            onDataUpdated={loadDashboardAndSocial}
          />
        )}

        {activeSection === 'applications-career' && (
          <AdminApplicationsView
            applicationType="career"
            loading={loadingData}
            applications={applications}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadApplications(), loadDashboardAndSocial()]);
            }}
            onDownloadCv={(app) =>
              handleAuthenticatedDownload(
                `/api/admin/applications/${app.id}/cv`,
                `${app.applicationNumber}-CV`
              )
            }
            notify={notify}
            notifyErr={notifyErr}
            externalSelectedApp={pendingAppToOpen}
            onClearExternalApp={() => setPendingAppToOpen(null)}
            initialStatusFilter={pendingAppStatusFilter}
            onClearInitialFilter={() => setPendingAppStatusFilter(null)}
          />
        )}

        {activeSection === 'applications-investor' && (
          <AdminApplicationsView
            applicationType="investor"
            loading={loadingData}
            applications={applications}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadApplications(), loadDashboardAndSocial()]);
            }}
            onDownloadCv={(app) =>
              handleAuthenticatedDownload(
                `/api/admin/applications/${app.id}/cv`,
                `${app.applicationNumber}-CV`
              )
            }
            notify={notify}
            notifyErr={notifyErr}
            externalSelectedApp={pendingAppToOpen}
            onClearExternalApp={() => setPendingAppToOpen(null)}
            initialStatusFilter={pendingAppStatusFilter}
            onClearInitialFilter={() => setPendingAppStatusFilter(null)}
          />
        )}

        {activeSection === 'applications-partner' && (
          <AdminApplicationsView
            applicationType="wholesale_partner"
            loading={loadingData}
            applications={applications}
            apiFetch={apiFetch}
            onRefresh={async () => {
              await Promise.all([loadApplications(), loadDashboardAndSocial()]);
            }}
            onDownloadCv={(app) =>
              handleAuthenticatedDownload(
                `/api/admin/applications/${app.id}/cv`,
                `${app.applicationNumber}-CV`
              )
            }
            notify={notify}
            notifyErr={notifyErr}
            externalSelectedApp={pendingAppToOpen}
            onClearExternalApp={() => setPendingAppToOpen(null)}
            initialStatusFilter={pendingAppStatusFilter}
            onClearInitialFilter={() => setPendingAppStatusFilter(null)}
          />
        )}

        {activeSection === 'settings-whatsapp' && (
          <AdminSettingsView
            mode="whatsapp"
            settings={settings}
            savedSettings={savedSettings}
            onChangeField={(k, v) => setSettings((prev) => ({ ...prev, [k]: v }))}
            onDiscard={() => setSettings({ ...savedSettings })}
            onSave={handleSaveSettings}
          />
        )}

        {activeSection === 'settings-company' && (
          <AdminSettingsView
            mode="company"
            settings={settings}
            savedSettings={savedSettings}
            onChangeField={(k, v) => setSettings((prev) => ({ ...prev, [k]: v }))}
            onDiscard={() => setSettings({ ...savedSettings })}
            onSave={handleSaveSettings}
          />
        )}

        {activeSection === 'settings-website' && (
          <AdminSettingsView
            mode="website"
            settings={settings}
            savedSettings={savedSettings}
            onChangeField={(k, v) => setSettings((prev) => ({ ...prev, [k]: v }))}
            onDiscard={() => setSettings({ ...savedSettings })}
            onSave={handleSaveSettings}
          />
        )}
      </AdminShell>

      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
