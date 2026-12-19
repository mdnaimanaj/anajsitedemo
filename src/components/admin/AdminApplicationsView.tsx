import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Download, Handshake, RefreshCw, TrendingUp } from 'lucide-react';
import type { AdminApplication, SortDirection } from '../../types/admin.ts';
import {
  AdminButton,
  AdminPageHeader,
  EmptyState,
  PaginationBar,
  SearchInput,
  SlideDrawer,
  SortableTh,
  StatusBadge,
  TableSkeleton,
  adminSelectClass,
  adminTextareaClass,
} from './AdminUI.tsx';
import {
  formatAdminDate,
  formatAdminDateTime,
  getApplicationStatusMeta,
} from './adminFormatters.ts';

interface AdminApplicationsViewProps {
  applicationType: 'career' | 'investor' | 'wholesale_partner';
  loading: boolean;
  applications: AdminApplication[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  onDownloadCv: (app: AdminApplication) => void;
  notify: (msg: string) => void;
  notifyErr: (msg: string) => void;
  externalSelectedApp?: AdminApplication | null;
  onClearExternalApp?: () => void;
  initialStatusFilter?: string | null;
  onClearInitialFilter?: () => void;
}

type AppSortKey = 'createdAt' | 'applicationNumber' | 'applicantName' | 'applicationStatus';

const PAGE_SIZE = 12;

const TYPE_META = {
  career: {
    title: 'চাকরির আবেদনসমূহ (Career)',
    subtitle: 'কর্মসংস্থানের জন্য জমা পড়া আবেদন, সিভি ডাউনলোড ও বাছাই প্রক্রিয়া।',
    icon: Briefcase,
  },
  investor: {
    title: 'বিনিয়োগ ও শেয়ারহোল্ডার আবেদন',
    subtitle: 'বিনিয়োগ ও ব্যবসায়িক অংশীদারিত্বের আগ্রহপত্র পর্যালোচনা করুন।',
    icon: TrendingUp,
  },
  wholesale_partner: {
    title: 'হোলসেল পার্টনার আবেদন',
    subtitle: 'পাইকারি পরিবেশক, দোকানদার ও কর্পোরেট সাপ্লাই পার্টনারশিপ আবেদন।',
    icon: Handshake,
  },
};

const FIELD_LABELS: Record<string, string> = {
  position: 'আগ্রহী পদ',
  experience: 'অভিজ্ঞতা',
  education: 'শিক্ষাগত যোগ্যতা',
  expectedSalary: 'প্রত্যাশিত বেতন',
  availability: 'যোগদানের সময়',
  message: 'বার্তা / মন্তব্য',
  investmentRange: 'বিনিয়োগের পরিমাণ / পরিসীমা',
  investmentType: 'বিনিয়োগের ধরন',
  organization: 'প্রতিষ্ঠানের নাম',
  businessName: 'ব্যবসার নাম',
  businessType: 'ব্যবসার ধরন',
  monthlyVolume: 'মাসিক চাহিদা / ভলিউম',
  tradeLicense: 'ট্রেড লাইসেন্স',
};

export function AdminApplicationsView({
  applicationType,
  loading,
  applications,
  apiFetch,
  onRefresh,
  onDownloadCv,
  notify,
  notifyErr,
  externalSelectedApp,
  onClearExternalApp,
  initialStatusFilter,
  onClearInitialFilter,
}: AdminApplicationsViewProps) {
  const meta = TYPE_META[applicationType];
  const HeaderIcon = meta.icon;

  const typedApps = useMemo(
    () => applications.filter((a) => a.applicationType === applicationType),
    [applications, applicationType]
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortKey, setSortKey] = useState<AppSortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  // Review Drawer
  const [selectedApp, setSelectedApp] = useState<AdminApplication | null>(null);
  const [statusDraft, setStatusDraft] = useState('new');
  const [notesDraft, setNotesDraft] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  useEffect(() => {
    setSearch('');
    setStatusFilter(initialStatusFilter || 'all');
    setPage(1);
    setSelectedApp(null);
    if (initialStatusFilter) onClearInitialFilter?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationType]);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      setPage(1);
      onClearInitialFilter?.();
    }
  }, [initialStatusFilter, onClearInitialFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, sortKey, sortDir]);

  useEffect(() => {
    if (externalSelectedApp && externalSelectedApp.applicationType === applicationType) {
      openDrawer(externalSelectedApp);
      onClearExternalApp?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSelectedApp, applicationType, onClearExternalApp]);

  const handleToggleSort = (key: AppSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = typedApps.filter((a) => {
      if (statusFilter !== 'all' && a.applicationStatus !== statusFilter) return false;
      if (q) {
        const hay = `${a.applicationNumber} ${a.applicantName} ${a.phone} ${a.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'createdAt') cmp = a.createdAt.localeCompare(b.createdAt);
      else if (sortKey === 'applicationNumber')
        cmp = a.applicationNumber.localeCompare(b.applicationNumber);
      else if (sortKey === 'applicantName') cmp = a.applicantName.localeCompare(b.applicantName);
      else if (sortKey === 'applicationStatus')
        cmp = a.applicationStatus.localeCompare(b.applicationStatus);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [typedApps, statusFilter, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const pagedApps = filteredApps.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function openDrawer(app: AdminApplication) {
    setSelectedApp(app);
    setStatusDraft(app.applicationStatus);
    setNotesDraft(app.internalNotes || '');
  }

  async function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedApp) return;
    setSavingReview(true);
    try {
      const res = await apiFetch(`/api/admin/applications/${selectedApp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationStatus: statusDraft,
          internalNotes: notesDraft,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notifyErr(data.error || 'আবেদন আপডেট করা যায়নি।');
        return;
      }
      setSelectedApp((prev) =>
        prev
          ? {
              ...prev,
              applicationStatus: statusDraft,
              internalNotes: notesDraft,
            }
          : null
      );
      await onRefresh();
      notify('আবেদন পর্যালোচনা সংরক্ষিত হয়েছে।');
    } catch {
      notifyErr('আবেদন হালনাগাদে সার্ভার সংযোগ ত্রুটি হয়েছে।');
    } finally {
      setSavingReview(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={meta.title}
        description={meta.subtitle}
        actions={
          <AdminButton variant="outline" size="sm" onClick={() => onRefresh()}>
            <RefreshCw className="w-3.5 h-3.5" />
            রিফ্রেশ
          </AdminButton>
        }
      />

      <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#EFE9DF] grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-6">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="আবেদন নম্বর, আবেদনকারীর নাম বা ফোন..."
            />
          </div>
          <div className="sm:col-span-4">
            <select
              aria-label="আবেদন স্ট্যাটাস ফিল্টার"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={adminSelectClass}
            >
              <option value="all">সকল অবস্থা</option>
              <option value="new">নতুন (New)</option>
              <option value="under_review">পর্যালোচনাধীন (Under Review)</option>
              <option value="shortlisted">সংক্ষিপ্ত তালিকাভুক্ত</option>
              <option value="approved">অনুমোদিত (Approved)</option>
              <option value="rejected">প্রত্যাখ্যাত (Rejected)</option>
            </select>
          </div>
          <div className="sm:col-span-2 text-right">
            <span className="text-xs font-semibold text-[#4C5E56] tabular-nums">
              {filteredApps.length} টি আবেদন
            </span>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : pagedApps.length === 0 ? (
          <EmptyState
            icon={HeaderIcon}
            title="কোনো আবেদন পাওয়া যায়নি"
            description="এই বিভাগে এখনও কোনো আবেদন জমা পড়েনি অথবা ফিল্টারে কোনো তথ্য নেই।"
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE9DF] bg-[#FAF8F4]">
                    <SortableTh
                      label="আবেদন আইডি"
                      active={sortKey === 'applicationNumber'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('applicationNumber')}
                      className="pl-5"
                    />
                    <SortableTh
                      label="আবেদনকারী"
                      active={sortKey === 'applicantName'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('applicantName')}
                    />
                    <th className="py-3 px-3 text-[11px] font-semibold text-[#4C5E56]">
                      যোগাযোগ
                    </th>
                    <SortableTh
                      label="জমার তারিখ"
                      active={sortKey === 'createdAt'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('createdAt')}
                    />
                    <SortableTh
                      label="অবস্থা"
                      active={sortKey === 'applicationStatus'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('applicationStatus')}
                    />
                    <th className="py-3 pl-3 pr-5 text-right text-[11px] font-semibold text-[#4C5E56]">
                      পদক্ষেপ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] text-xs">
                  {pagedApps.map((app) => {
                    const statusMeta = getApplicationStatusMeta(app.applicationStatus);
                    return (
                      <tr
                        key={app.id}
                        onClick={() => openDrawer(app)}
                        className="hover:bg-[#FAF7F2] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 font-mono-tabular font-bold text-[#14221C] whitespace-nowrap">
                          {app.applicationNumber}
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-[#14221C]">
                          {app.applicantName}
                        </td>
                        <td className="py-3.5 px-3 text-[#4C5E56] tabular-nums">
                          {app.phone}
                          {app.email ? ` · ${app.email}` : ''}
                        </td>
                        <td className="py-3.5 px-3 text-[#4C5E56] tabular-nums whitespace-nowrap">
                          {formatAdminDate(app.createdAt)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <StatusBadge
                            label={statusMeta.label}
                            tone={statusMeta.tone}
                            icon={statusMeta.icon}
                          />
                        </td>
                        <td
                          className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openDrawer(app)}
                            className="px-3 py-1.5 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] text-xs font-semibold text-[#14221C]"
                          >
                            পর্যালোচনা
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-[#EFE9DF]">
              {pagedApps.map((app) => {
                const statusMeta = getApplicationStatusMeta(app.applicationStatus);
                return (
                  <li key={app.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[#14221C]">
                        {app.applicationNumber}
                      </span>
                      <StatusBadge
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                        icon={statusMeta.icon}
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#14221C]">{app.applicantName}</p>
                      <p className="text-xs text-[#4C5E56] tabular-nums">
                        {app.phone} · {formatAdminDate(app.createdAt)}
                      </p>
                    </div>
                    <AdminButton
                      variant="outline"
                      size="sm"
                      onClick={() => openDrawer(app)}
                      className="w-full"
                    >
                      বিস্তারিত দেখুন
                    </AdminButton>
                  </li>
                );
              })}
            </ul>

            <PaginationBar
              page={page}
              totalPages={totalPages}
              totalItems={filteredApps.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Application Review Drawer */}
      <SlideDrawer
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        title={selectedApp ? selectedApp.applicationNumber : ''}
        subtitle={
          selectedApp ? `জমার সময়: ${formatAdminDateTime(selectedApp.createdAt)}` : undefined
        }
      >
        {selectedApp && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E2DBD0] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE9DF]">
                <span className="font-bold text-[#14221C]">আবেদনকারীর বিবরণ</span>
                <StatusBadge
                  label={getApplicationStatusMeta(selectedApp.applicationStatus).label}
                  tone={getApplicationStatusMeta(selectedApp.applicationStatus).tone}
                  icon={getApplicationStatusMeta(selectedApp.applicationStatus).icon}
                />
              </div>
              <p>
                <span className="text-[#4C5E56]">নাম:</span>{' '}
                <strong className="text-[#14221C]">{selectedApp.applicantName}</strong>
              </p>
              <p className="tabular-nums">
                <span className="text-[#4C5E56]">ফোন:</span>{' '}
                <strong className="text-[#14221C]">{selectedApp.phone}</strong>
              </p>
              {selectedApp.email && (
                <p>
                  <span className="text-[#4C5E56]">ইমেইল:</span>{' '}
                  <span className="text-[#14221C]">{selectedApp.email}</span>
                </p>
              )}
              <p>
                <span className="text-[#4C5E56]">ঠিকানা:</span>{' '}
                <span className="text-[#14221C]">{selectedApp.address}</span>
              </p>

              {selectedApp.cvFilePath && (
                <div className="pt-2">
                  <AdminButton
                    variant="secondary"
                    size="sm"
                    onClick={() => onDownloadCv(selectedApp)}
                    className="w-full"
                  >
                    <Download className="w-3.5 h-3.5" />
                    সংযুক্ত সিভি (CV) ডাউনলোড করুন
                  </AdminButton>
                </div>
              )}
            </div>

            {Object.keys(selectedApp.formDataParsed).length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#14221C]">অতিরিক্ত ফর্ম তথ্য</h3>
                <dl className="divide-y divide-[#EFE9DF] border border-[#E2DBD0] rounded-xl text-xs">
                  {Object.entries(selectedApp.formDataParsed).map(([k, v]) => (
                    <div key={k} className="px-4 py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                      <dt className="text-[#4C5E56] font-medium">
                        {FIELD_LABELS[k] || k}
                      </dt>
                      <dd className="font-semibold text-[#14221C] sm:text-right break-words">
                        {String(v || '—')}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <form
              onSubmit={handleSaveReview}
              className="p-4 rounded-xl border border-[#E2DBD0] bg-white space-y-3"
            >
              <h3 className="text-xs font-bold text-[#14221C]">পর্যালোচনা ও সিদ্ধান্ত</h3>
              <div>
                <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
                  আবেদনের অবস্থা
                </label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value)}
                  className={adminSelectClass}
                >
                  <option value="new">নতুন (New)</option>
                  <option value="under_review">পর্যালোচনাধীন (Under Review)</option>
                  <option value="shortlisted">সংক্ষিপ্ত তালিকাভুক্ত (Shortlisted)</option>
                  <option value="approved">অনুমোদিত (Approved)</option>
                  <option value="rejected">প্রত্যাখ্যাত (Rejected)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
                  অভ্যন্তরীণ নোট (Internal Notes)
                </label>
                <textarea
                  rows={3}
                  placeholder="ইন্টারভিউ বা পর্যালোচনা সংক্রান্ত নোট লিখুন..."
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className={adminTextareaClass}
                />
              </div>

              <AdminButton type="submit" variant="primary" size="sm" disabled={savingReview}>
                {savingReview ? 'সংরক্ষণ হচ্ছে...' : 'আপডেট সংরক্ষণ করুন'}
              </AdminButton>
            </form>
          </div>
        )}
      </SlideDrawer>
    </div>
  );
}
