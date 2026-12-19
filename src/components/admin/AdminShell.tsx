import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Film,
  FolderTree,
  Globe,
  Handshake,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Share2,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext.tsx';
import { SafeImage } from '../SafeImage.tsx';
import type {
  AdminApplication,
  AdminNotificationItem,
  AdminOrder,
  AdminSectionId,
} from '../../types/admin.ts';
import type { Product } from '../../types/index.ts';

interface NavGroupConfig {
  id: string;
  label: string;
  items: Array<{
    id: AdminSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }>;
}

interface AdminShellProps {
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId, filter?: string) => void;
  adminUser: string;
  onLogout: () => void;
  notifications: AdminNotificationItem[];
  counts: {
    newGroceryOrders: number;
    newWholesaleOrders: number;
    newCareerApps: number;
    newInvestorApps: number;
    newPartnerApps: number;
    socialIssueAccounts: number;
  };
  searchableOrders: AdminOrder[];
  searchableProducts: Product[];
  searchableApplications: AdminApplication[];
  onQuickJumpOrder: (order: AdminOrder) => void;
  onQuickJumpProduct: (product: Product) => void;
  onQuickJumpApplication: (app: AdminApplication) => void;
  children: React.ReactNode;
}

const SECTION_BREADCRUMBS: Record<AdminSectionId, { group: string; title: string }> = {
  dashboard: { group: 'সারসংক্ষেপ', title: 'ড্যাশবোর্ড ওভারভিউ' },
  'grocery-products': { group: 'গ্রোসারি ব্যবস্থাপনা', title: 'গ্রোসারি পণ্যসমূহ' },
  'grocery-categories': { group: 'গ্রোসারি ব্যবস্থাপনা', title: 'গ্রোসারি ক্যাটাগরি' },
  'grocery-orders': { group: 'গ্রোসারি ব্যবস্থাপনা', title: 'গ্রোসারি অর্ডারসমূহ' },
  'wholesale-products': { group: 'হোলসেল ব্যবস্থাপনা', title: 'হোলসেল পণ্যসমূহ' },
  'wholesale-categories': { group: 'হোলসেল ব্যবস্থাপনা', title: 'হোলসেল ক্যাটাগরি' },
  'wholesale-orders': { group: 'হোলসেল ব্যবস্থাপনা', title: 'হোলসেল অর্ডারসমূহ' },
  'social-accounts': { group: 'সোশ্যাল মিডিয়া', title: 'সংযুক্ত অ্যাকাউন্টসমূহ' },
  'social-videos': { group: 'সোশ্যাল মিডিয়া', title: 'সোশ্যাল ভিডিও ফিড' },
  'social-logs': { group: 'সোশ্যাল মিডিয়া', title: 'সিঙ্ক্রোনাইজেশন লগ' },
  'applications-career': { group: 'আবেদনসমূহ', title: 'চাকরির আবেদন' },
  'applications-investor': { group: 'আবেদনসমূহ', title: 'বিনিয়োগ ও শেয়ারহোল্ডার' },
  'applications-partner': { group: 'আবেদনসমূহ', title: 'হোলসেল পার্টনার আবেদন' },
  'settings-whatsapp': { group: 'সেটিংস', title: 'হোয়াটসঅ্যাপ রাউটিং' },
  'settings-company': { group: 'সেটিংস', title: 'প্রতিষ্ঠানের তথ্য' },
  'settings-website': { group: 'সেটিংস', title: 'ওয়েবসাইট ও About Us' },
};

export function AdminShell({
  activeSection,
  onSelectSection,
  adminUser,
  onLogout,
  notifications,
  counts,
  searchableOrders,
  searchableProducts,
  searchableApplications,
  onQuickJumpOrder,
  onQuickJumpProduct,
  onQuickJumpApplication,
  children,
}: AdminShellProps) {
  const { siteInfo } = useSite();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setSearchFocused(false);
        setMobileSearchOpen(false);
        setMobileNavOpen(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth >= 768) {
          desktopSearchInputRef.current?.focus();
          setSearchFocused(true);
        } else {
          setMobileSearchOpen(true);
          window.setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const navGroups: NavGroupConfig[] = useMemo(
    () => [
      {
        id: 'overview',
        label: 'সারসংক্ষেপ',
        items: [{ id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard }],
      },
      {
        id: 'grocery',
        label: 'গ্রোসারি ব্যবস্থাপনা',
        items: [
          { id: 'grocery-products', label: 'গ্রোসারি পণ্য', icon: Package },
          { id: 'grocery-categories', label: 'গ্রোসারি ক্যাটাগরি', icon: FolderTree },
          {
            id: 'grocery-orders',
            label: 'গ্রোসারি অর্ডার',
            icon: ShoppingBag,
            badgeCount: counts.newGroceryOrders,
          },
        ],
      },
      {
        id: 'wholesale',
        label: 'হোলসেল ব্যবস্থাপনা',
        items: [
          { id: 'wholesale-products', label: 'হোলসেল পণ্য', icon: Package },
          { id: 'wholesale-categories', label: 'হোলসেল ক্যাটাগরি', icon: FolderTree },
          {
            id: 'wholesale-orders',
            label: 'হোলসেল অর্ডার',
            icon: ShoppingCart,
            badgeCount: counts.newWholesaleOrders,
          },
        ],
      },
      {
        id: 'social',
        label: 'সোশ্যাল মিডিয়া',
        items: [
          {
            id: 'social-accounts',
            label: 'সংযুক্ত অ্যাকাউন্ট',
            icon: Share2,
            badgeCount: counts.socialIssueAccounts,
          },
          { id: 'social-videos', label: 'ভিডিও ফিড', icon: Film },
          { id: 'social-logs', label: 'সিঙ্ক লগ', icon: History },
        ],
      },
      {
        id: 'applications',
        label: 'আবেদনসমূহ',
        items: [
          {
            id: 'applications-career',
            label: 'চাকরির আবেদন',
            icon: Briefcase,
            badgeCount: counts.newCareerApps,
          },
          {
            id: 'applications-investor',
            label: 'বিনিয়োগ আবেদন',
            icon: TrendingUp,
            badgeCount: counts.newInvestorApps,
          },
          {
            id: 'applications-partner',
            label: 'হোলসেল পার্টনার',
            icon: Handshake,
            badgeCount: counts.newPartnerApps,
          },
        ],
      },
      {
        id: 'settings',
        label: 'সেটিংস',
        items: [
          { id: 'settings-whatsapp', label: 'হোয়াটসঅ্যাপ সেটিংস', icon: MessageSquare },
          { id: 'settings-company', label: 'প্রতিষ্ঠানের তথ্য', icon: Building2 },
          { id: 'settings-website', label: 'ওয়েবসাইট সেটিংস', icon: Globe },
        ],
      },
    ],
    [counts]
  );

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return { orders: [], products: [], applications: [] };

    return {
      orders: searchableOrders
        .filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.customerPhone.toLowerCase().includes(q)
        )
        .slice(0, 4),
      products: searchableProducts
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
        )
        .slice(0, 4),
      applications: searchableApplications
        .filter(
          (a) =>
            a.applicationNumber.toLowerCase().includes(q) ||
            a.applicantName.toLowerCase().includes(q) ||
            a.phone.toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [globalQuery, searchableOrders, searchableProducts, searchableApplications]);

  const hasSearchResults =
    searchResults.orders.length > 0 ||
    searchResults.products.length > 0 ||
    searchResults.applications.length > 0;

  const breadcrumb = SECTION_BREADCRUMBS[activeSection];

  const handleSelectNav = (id: AdminSectionId) => {
    onSelectSection(id);
    setMobileNavOpen(false);
  };

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white border-r border-[#E2DBD0]">
      {/* Brand Lockup */}
      <div className="h-16 px-4 border-b border-[#EFE9DF] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-[#20674F] rounded-lg"
        >
          {siteInfo.logoUrl ? (
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-[#E2DBD0] bg-[#F4EFE7] shrink-0">
              <SafeImage
                src={siteInfo.logoUrl}
                alt={siteInfo.companyName}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <span className="w-8 h-8 rounded-lg bg-[#20674F] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
              {(siteInfo.companyName || 'A').trim().charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#14221C] truncate">
              {siteInfo.companyName}
            </p>
            <p className="text-[11px] text-[#4C5E56] truncate">অ্যাডমিন প্যানেল</p>
          </div>
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4C5E56] hover:bg-[#F4EFE7]"
            aria-label="মেনু বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-4"
        aria-label="অ্যাডমিন নেভিগেশন"
      >
        {navGroups.map((group) => {
          const isCollapsed = Boolean(collapsedGroups[group.id]);
          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full px-2.5 py-1 flex items-center justify-between text-[11px] font-bold tracking-wide text-[#4C5E56] hover:text-[#14221C] transition-colors"
                aria-expanded={!isCollapsed}
              >
                <span>{group.label}</span>
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {!isCollapsed && (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        className={`relative w-full min-h-[40px] lg:min-h-[38px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs sm:text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#20674F] ${
                          active
                            ? 'bg-[#E1EFE6] text-[#174D3B] font-semibold'
                            : 'text-[#31413A] hover:bg-[#F5F1EA] hover:text-[#14221C] font-medium'
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#20674F]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#20674F]' : 'text-[#5A6B63]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>

                        {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono-tabular font-semibold shrink-0 ${
                              active
                                ? 'bg-[#20674F] text-white'
                                : 'bg-[#C25B36]/12 text-[#9B4222]'
                            }`}
                          >
                            {item.badgeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Storefront Link */}
      <div className="p-3 border-t border-[#EFE9DF] space-y-2 shrink-0 bg-[#FAF7F2]">
        <Link
          to="/"
          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED7CB] bg-white hover:bg-[#E1EFE6]/50 text-xs font-semibold text-[#14221C] flex items-center justify-between gap-2 transition-colors"
        >
          <span>পাবলিক ওয়েবসাইট দেখুন</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#20674F]" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4EFE7] text-[#14221C] flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#14221C]/45 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E2DBD0] px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Mobile Trigger + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-[#DED7CB] text-[#14221C] hover:bg-[#F4EFE7]"
              aria-label="নেভিগেশন মেনু খুলুন"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="ব্রেডক্রাম্ব" className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-[#4C5E56] truncate">
                <span className="hidden sm:inline truncate">{breadcrumb.group}</span>
                <span className="hidden sm:inline text-[#A2ACA6]" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-[#14221C] truncate">
                  {breadcrumb.title}
                </span>
              </div>
            </nav>
          </div>

          {/* Right: Global Search + Notifications + Profile Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Mobile Global Search Trigger */}
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((v) => {
                  const next = !v;
                  if (next) {
                    window.setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
                  }
                  return next;
                });
              }}
              className="md:hidden min-w-[40px] min-h-[40px] rounded-xl border border-[#DED7CB] bg-white hover:bg-[#FAF7F2] flex items-center justify-center text-[#14221C] transition-colors"
              aria-label="গ্লোবাল সার্চ খুলুন"
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {/* Global Search (Desktop/Tablet) */}
            <div ref={searchRef} className="relative hidden md:block w-64 lg:w-80">
              <Search
                className="w-4 h-4 text-[#5A6B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={desktopSearchInputRef}
                type="text"
                role="searchbox"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="অর্ডার, পণ্য বা আবেদন খুঁজুন..."
                aria-label="গ্লোবাল সার্চ"
                className="w-full h-9 pl-9 pr-14 bg-[#F7F4EE] border border-[#E2DBD0] rounded-xl text-xs text-[#14221C] placeholder:text-[#78877F] focus:bg-white focus:border-[#20674F] focus:ring-2 focus:ring-[#20674F]/15 focus:outline-none transition-all"
              />
              {globalQuery ? (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="অনুসন্ধান মুছুন"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[#4C5E56] hover:bg-[#EFE9DF] absolute right-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded border border-[#DED7CB] bg-white text-[10px] font-mono-tabular text-[#6B7A72] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                  ⌘K
                </span>
              )}

              {searchFocused && globalQuery.trim().length > 0 && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E2DBD0] rounded-2xl shadow-xl overflow-hidden z-40">
                  {!hasSearchResults ? (
                    <p className="p-4 text-xs text-[#4C5E56] text-center">
                      “{globalQuery}” এর সাথে মিল কোনো ফলাফল নেই।
                    </p>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EFE9DF] text-xs">
                      {searchResults.orders.map((o) => (
                        <button
                          key={`so-${o.id}`}
                          type="button"
                          onClick={() => {
                            onQuickJumpOrder(o);
                            setGlobalQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#F4EFE7] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-mono-tabular font-bold text-[#14221C] truncate">
                              {o.orderNumber} · {o.customerName}
                            </p>
                            <p className="text-[11px] text-[#4C5E56] truncate">
                              {o.businessType === 'grocery' ? 'গ্রোসারি অর্ডার' : 'হোলসেল অর্ডার'} · {o.customerPhone}
                            </p>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-[#4C5E56] shrink-0" />
                        </button>
                      ))}

                      {searchResults.products.map((p) => (
                        <button
                          key={`sp-${p.id}`}
                          type="button"
                          onClick={() => {
                            onQuickJumpProduct(p);
                            setGlobalQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#F4EFE7] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#14221C] truncate">{p.name}</p>
                            <p className="text-[11px] text-[#4C5E56] truncate">
                              {p.businessType === 'grocery' ? 'গ্রোসারি পণ্য' : 'হোলসেল পণ্য'} · {p.unit}
                            </p>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-[#4C5E56] shrink-0" />
                        </button>
                      ))}

                      {searchResults.applications.map((a) => (
                        <button
                          key={`sa-${a.id}`}
                          type="button"
                          onClick={() => {
                            onQuickJumpApplication(a);
                            setGlobalQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#F4EFE7] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#14221C] truncate">
                              {a.applicantName} ({a.applicationNumber})
                            </p>
                            <p className="text-[11px] text-[#4C5E56] truncate">
                              আবেদন · {a.phone}
                            </p>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-[#4C5E56] shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Real Notifications Indicator */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative min-w-[40px] min-h-[40px] rounded-xl border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] flex items-center justify-center text-[#14221C] transition-colors"
                aria-label="নোটিফিকেশন দেখুন"
                aria-expanded={notifOpen}
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C25B36] text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E2DBD0] rounded-2xl shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#EFE9DF] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14221C]">
                      মনোযোগ প্রয়োজন ({notifications.length})
                    </span>
                    <span className="text-[11px] text-[#4C5E56]">বাস্তব ডেটা</span>
                  </div>

                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-xs text-[#4C5E56]">
                      কোনো অমীমাংসিত সতর্কতা বা নতুন অনুরোধ নেই।
                    </p>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-[#EFE9DF]">
                      {notifications.map((n) => (
                        <li key={n.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSection(n.targetSection, n.targetFilter);
                              setNotifOpen(false);
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-[#FAF7F2] transition-colors space-y-0.5"
                          >
                            <p className="text-xs font-semibold text-[#14221C]">{n.title}</p>
                            <p className="text-[11px] text-[#4C5E56]">{n.subtitle}</p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Admin Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="h-10 px-2.5 sm:px-3 rounded-xl border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] flex items-center gap-2 text-xs font-semibold text-[#14221C] transition-colors"
                aria-expanded={profileOpen}
              >
                <span className="w-6 h-6 rounded-lg bg-[#E1EFE6] text-[#20674F] flex items-center justify-center shrink-0">
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{adminUser}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#4C5E56]" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E2DBD0] rounded-2xl shadow-xl py-1.5 z-40 text-xs">
                  <div className="px-4 py-2.5 border-b border-[#EFE9DF]">
                    <p className="font-bold text-[#14221C] truncate">{adminUser}</p>
                    <p className="text-[11px] text-[#4C5E56]">সিস্টেম অ্যাডমিনিস্ট্রেটর</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection('settings-whatsapp');
                      setProfileOpen(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-[#14221C] hover:bg-[#F4EFE7] flex items-center gap-2"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#20674F]" />
                    হোয়াটসঅ্যাপ সেটিংস
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection('settings-company');
                      setProfileOpen(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-[#14221C] hover:bg-[#F4EFE7] flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#20674F]" />
                    প্রতিষ্ঠানের তথ্য
                  </button>
                  <div className="border-t border-[#EFE9DF] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full px-4 py-2.5 text-left text-[#C25B36] hover:bg-[#FDF2EE] font-semibold flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      লগআউট করুন
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Global Search Bar */}
        {mobileSearchOpen && (
          <div className="md:hidden sticky top-16 z-20 bg-white border-b border-[#E2DBD0] px-4 py-3 shadow-sm space-y-2">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#5A6B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={mobileSearchInputRef}
                type="text"
                role="searchbox"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="অর্ডার, পণ্য বা আবেদন খুঁজুন..."
                aria-label="মোবাইল গ্লোবাল সার্চ"
                className="w-full h-10 pl-9 pr-8 bg-[#F7F4EE] border border-[#E2DBD0] rounded-xl text-sm text-[#14221C] placeholder:text-[#78877F] focus:bg-white focus:border-[#20674F] focus:outline-none"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="অনুসন্ধান মুছুন"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[#4C5E56] hover:bg-[#EFE9DF] absolute right-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {globalQuery.trim().length > 0 && (
              <div className="max-h-64 overflow-y-auto border border-[#E2DBD0] rounded-xl divide-y divide-[#EFE9DF] text-xs bg-white">
                {!hasSearchResults ? (
                  <p className="p-4 text-[#4C5E56] text-center">
                    “{globalQuery}” এর সাথে মিল কোনো ফলাফল নেই।
                  </p>
                ) : (
                  <>
                    {searchResults.orders.map((o) => (
                      <button
                        key={`mso-${o.id}`}
                        type="button"
                        onClick={() => {
                          onQuickJumpOrder(o);
                          setGlobalQuery('');
                          setMobileSearchOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular font-bold text-[#14221C] truncate">
                            {o.orderNumber} · {o.customerName}
                          </p>
                          <p className="text-[11px] text-[#4C5E56] truncate">
                            {o.businessType === 'grocery' ? 'গ্রোসারি অর্ডার' : 'হোলসেল অর্ডার'} · {o.customerPhone}
                          </p>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#4C5E56] shrink-0" />
                      </button>
                    ))}
                    {searchResults.products.map((p) => (
                      <button
                        key={`msp-${p.id}`}
                        type="button"
                        onClick={() => {
                          onQuickJumpProduct(p);
                          setGlobalQuery('');
                          setMobileSearchOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14221C] truncate">{p.name}</p>
                          <p className="text-[11px] text-[#4C5E56] truncate">
                            {p.businessType === 'grocery' ? 'গ্রোসারি পণ্য' : 'হোলসেল পণ্য'} · {p.unit}
                          </p>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#4C5E56] shrink-0" />
                      </button>
                    ))}
                    {searchResults.applications.map((a) => (
                      <button
                        key={`msa-${a.id}`}
                        type="button"
                        onClick={() => {
                          onQuickJumpApplication(a);
                          setGlobalQuery('');
                          setMobileSearchOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14221C] truncate">
                            {a.applicantName} ({a.applicationNumber})
                          </p>
                          <p className="text-[11px] text-[#4C5E56] truncate">
                            আবেদন · {a.phone}
                          </p>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#4C5E56] shrink-0" />
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
