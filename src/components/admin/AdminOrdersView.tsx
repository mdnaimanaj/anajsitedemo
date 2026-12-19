import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import type { BusinessType } from '../../types/index.ts';
import type { AdminOrder, AdminOrderEvent, SortDirection } from '../../types/admin.ts';
import {
  AdminButton,
  AdminPageHeader,
  EmptyState,
  MetricCard,
  PaginationBar,
  SearchInput,
  SlideDrawer,
  SortableTh,
  StatusBadge,
  TableSkeleton,
  adminInputClass,
  adminSelectClass,
} from './AdminUI.tsx';
import {
  formatAdminDateTime,
  getOrderStatusMeta,
  normalizeWhatsappPhone,
} from './adminFormatters.ts';

interface AdminOrdersViewProps {
  businessType: BusinessType;
  loading: boolean;
  orders: AdminOrder[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
  notifyErr: (msg: string) => void;
  externalSelectedOrder?: AdminOrder | null;
  onClearExternalOrder?: () => void;
  initialStatusFilter?: string | null;
  onClearInitialFilter?: () => void;
}

type OrderSortKey = 'createdAt' | 'orderNumber' | 'items' | 'orderStatus';

const PAGE_SIZE = 12;

export function AdminOrdersView({
  businessType,
  loading,
  orders,
  apiFetch,
  onRefresh,
  notify,
  notifyErr,
  externalSelectedOrder,
  onClearExternalOrder,
  initialStatusFilter,
  onClearInitialFilter,
}: AdminOrdersViewProps) {
  const isGrocery = businessType === 'grocery';
  const divisionLabel = isGrocery ? 'গ্রোসারি' : 'হোলসেল';

  const divisionOrders = useMemo(
    () => orders.filter((o) => o.businessType === businessType),
    [orders, businessType]
  );

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortKey, setSortKey] = useState<OrderSortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  // Drawer state
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [orderEvents, setOrderEvents] = useState<AdminOrderEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [statusDraft, setStatusDraft] = useState('new');
  const [noteDraft, setNoteDraft] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    setSearch('');
    setStatusFilter(initialStatusFilter || 'all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    setSelectedOrder(null);
    if (initialStatusFilter) {
      onClearInitialFilter?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessType]);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      setPage(1);
      onClearInitialFilter?.();
    }
  }, [initialStatusFilter, onClearInitialFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, dateFrom, dateTo, sortKey, sortDir]);

  useEffect(() => {
    if (externalSelectedOrder && externalSelectedOrder.businessType === businessType) {
      openOrderDrawer(externalSelectedOrder);
      onClearExternalOrder?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSelectedOrder, businessType, onClearExternalOrder]);

  const handleToggleSort = (key: OrderSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = divisionOrders.filter((o) => {
      if (statusFilter === 'pending') {
        if (
          o.orderStatus !== 'new' &&
          o.orderStatus !== 'contacted' &&
          o.orderStatus !== 'confirmed'
        ) {
          return false;
        }
      } else if (statusFilter !== 'all' && o.orderStatus !== statusFilter) {
        return false;
      }
      if (dateFrom && o.createdAt < `${dateFrom}T00:00:00.000Z`) return false;
      if (dateTo && o.createdAt > `${dateTo}T23:59:59.999Z`) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'createdAt') cmp = a.createdAt.localeCompare(b.createdAt);
      else if (sortKey === 'orderNumber') cmp = a.orderNumber.localeCompare(b.orderNumber);
      else if (sortKey === 'items') cmp = a.items.length - b.items.length;
      else if (sortKey === 'orderStatus') cmp = a.orderStatus.localeCompare(b.orderStatus);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [divisionOrders, statusFilter, dateFrom, dateTo, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const pagedOrders = filteredOrders.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const newCount = divisionOrders.filter((o) => o.orderStatus === 'new').length;
  const activeCount = divisionOrders.filter(
    (o) => o.orderStatus === 'contacted' || o.orderStatus === 'confirmed'
  ).length;
  const completedCount = divisionOrders.filter((o) => o.orderStatus === 'completed').length;

  async function openOrderDrawer(order: AdminOrder) {
    setSelectedOrder(order);
    setStatusDraft(order.orderStatus);
    setNoteDraft('');
    setOrderEvents([]);
    setEventsLoading(true);
    try {
      const res = await apiFetch(`/api/admin/orders/${order.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.order) {
          setSelectedOrder(data.order);
          setStatusDraft(data.order.orderStatus);
          setOrderEvents(data.order.events || []);
        }
      } else {
        notifyErr('অর্ডারের বিস্তারিত ইতিহাস লোড করা যায়নি।');
      }
    } catch {
      notifyErr('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
    } finally {
      setEventsLoading(false);
    }
  }

  async function handleSaveOrderUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdatingStatus(true);
    try {
      const res = await apiFetch(`/api/admin/orders/${selectedOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderStatus: statusDraft,
          note: noteDraft.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notifyErr(data.error || 'অর্ডারের অবস্থা হালনাগাদ করা যায়নি।');
        return;
      }
      setNoteDraft('');
      await onRefresh();
      await openOrderDrawer({ ...selectedOrder, orderStatus: statusDraft });
      notify('অর্ডারের অবস্থা সফলভাবে হালনাগাদ হয়েছে।');
    } catch {
      notifyErr('অর্ডার হালনাগাদ করতে সার্ভার সংযোগে ত্রুটি হয়েছে।');
    } finally {
      setUpdatingStatus(false);
    }
  }

  const buildCustomerWhatsappUrl = (order: AdminOrder) => {
    const phone = normalizeWhatsappPhone(order.customerPhone);
    const itemsSummary = order.items
      .map((it) => `• ${it.productNameSnapshot} (${it.unitSnapshot}) × ${it.quantity}`)
      .join('\n');
    const text = `আসসালামু আলাইকুম ${order.customerName},\nআপনার ${divisionLabel} অর্ডার (${order.orderNumber}) সম্পর্কে যোগাযোগ করছি।\n\nপণ্য তালিকা:\n${itemsSummary}\n\nধন্যবাদ।`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`${divisionLabel} অর্ডার ব্যবস্থাপনা`}
        description={`শুধুমাত্র ${divisionLabel} বিভাগের অর্ডারসমূহ। প্রতিটি অর্ডারের বিস্তারিত, অবস্থা পরিবর্তন এবং গ্রাহকের সাথে হোয়াটসঅ্যাপে যোগাযোগ করুন।`}
        actions={
          <AdminButton variant="outline" size="sm" onClick={() => onRefresh()}>
            <RefreshCw className="w-3.5 h-3.5" />
            রিফ্রেশ
          </AdminButton>
        }
      />

      {/* Summary Strip (Clickable filter shortcuts) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard
          compact
          label={`মোট ${divisionLabel} অর্ডার`}
          value={divisionOrders.length}
          icon={isGrocery ? ShoppingBag : ShoppingCart}
          tone="neutral"
          onClick={() => setStatusFilter('all')}
        />
        <MetricCard
          compact
          label="নতুন (New)"
          value={newCount}
          icon={Clock}
          tone="gold"
          onClick={() => setStatusFilter('new')}
        />
        <MetricCard
          compact
          label="অপেক্ষমাণ (Pending)"
          value={newCount + activeCount}
          icon={PackageCheck}
          tone={isGrocery ? 'emerald' : 'terracotta'}
          onClick={() => setStatusFilter('pending')}
        />
        <MetricCard
          compact
          label="সম্পন্ন (Completed)"
          value={completedCount}
          icon={CheckCircle2}
          tone="mint"
          onClick={() => setStatusFilter('completed')}
        />
      </div>

      {/* Main Orders Panel */}
      <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
        {/* Filter Bar */}
        <div className="p-4 border-b border-[#EFE9DF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
              অনুসন্ধান
            </label>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Order ID, গ্রাহকের নাম বা মোবাইল..."
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
              অর্ডারের অবস্থা
            </label>
            <select
              aria-label="অর্ডারের অবস্থা ফিল্টার"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={adminSelectClass}
            >
              <option value="all">সকল অবস্থা</option>
              <option value="pending">অপেক্ষমাণ (Pending — সকল সক্রিয়)</option>
              <option value="new">নতুন (New)</option>
              <option value="contacted">যোগাযোগ করা হয়েছে</option>
              <option value="confirmed">নিশ্চিতকৃত (Confirmed)</option>
              <option value="completed">সম্পন্ন (Completed)</option>
              <option value="cancelled">বাতিল (Cancelled)</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
              শুরুর তারিখ
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className={adminInputClass}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
              শেষ তারিখ
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className={adminInputClass}
            />
          </div>

          <div className="lg:col-span-1 flex justify-end">
            {(search || statusFilter !== 'all' || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="h-10 px-3 rounded-xl border border-[#DED7CB] text-xs font-semibold text-[#4C5E56] hover:bg-[#F4EFE7] whitespace-nowrap"
              >
                রিসেট
              </button>
            )}
          </div>
        </div>

        {/* Orders List */}
        {loading ? (
          <TableSkeleton rows={6} />
        ) : pagedOrders.length === 0 ? (
          <EmptyState
            icon={isGrocery ? ShoppingBag : ShoppingCart}
            title={`কোনো ${divisionLabel} অর্ডার পাওয়া যায়নি`}
            description={
              divisionOrders.length === 0
                ? 'গ্রাহকরা অর্ডার জমা দিলে এখানে তালিকা প্রদর্শিত হবে।'
                : 'ফিল্টার বা তারিখ পরিবর্তন করে দেখুন।'
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE9DF] bg-[#FAF8F4]">
                    <SortableTh
                      label="অর্ডার আইডি"
                      active={sortKey === 'orderNumber'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('orderNumber')}
                      className="pl-5"
                    />
                    <th className="py-3 px-3 text-[11px] font-semibold text-[#4C5E56]">
                      গ্রাহকের তথ্য
                    </th>
                    <SortableTh
                      label="পণ্য সংখ্যা"
                      active={sortKey === 'items'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('items')}
                    />
                    <SortableTh
                      label="তারিখ ও সময়"
                      active={sortKey === 'createdAt'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('createdAt')}
                    />
                    <SortableTh
                      label="অবস্থা"
                      active={sortKey === 'orderStatus'}
                      direction={sortDir}
                      onClick={() => handleToggleSort('orderStatus')}
                    />
                    <th className="py-3 pl-3 pr-5 text-right text-[11px] font-semibold text-[#4C5E56]">
                      পদক্ষেপ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] text-xs">
                  {pagedOrders.map((o) => {
                    const statusMeta = getOrderStatusMeta(o.orderStatus);
                    const totalUnits = o.items.reduce((s, it) => s + it.quantity, 0);
                    return (
                      <tr
                        key={o.id}
                        onClick={() => openOrderDrawer(o)}
                        className="hover:bg-[#FAF7F2] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 font-mono-tabular font-bold text-[#14221C] whitespace-nowrap">
                          {o.orderNumber}
                        </td>
                        <td className="py-3.5 px-3 min-w-0">
                          <p className="font-semibold text-[#14221C] truncate max-w-[200px]">
                            {o.customerName}
                          </p>
                          <p className="text-[11px] text-[#4C5E56] tabular-nums">
                            {o.customerPhone}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 tabular-nums text-[#14221C] whitespace-nowrap">
                          {o.items.length} আইটেম ({totalUnits} একক)
                        </td>
                        <td className="py-3.5 px-3 text-[#4C5E56] tabular-nums whitespace-nowrap">
                          {formatAdminDateTime(o.createdAt)}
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
                            onClick={() => openOrderDrawer(o)}
                            className="px-3 py-1.5 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] text-xs font-semibold text-[#14221C]"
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

            {/* Mobile Cards */}
            <ul className="md:hidden divide-y divide-[#EFE9DF]">
              {pagedOrders.map((o) => {
                const statusMeta = getOrderStatusMeta(o.orderStatus);
                return (
                  <li key={o.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[#14221C]">
                        {o.orderNumber}
                      </span>
                      <StatusBadge
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                        icon={statusMeta.icon}
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#14221C]">{o.customerName}</p>
                      <p className="text-xs text-[#4C5E56] tabular-nums">
                        {o.customerPhone} · {o.items.length} আইটেম
                      </p>
                      <p className="text-[11px] text-[#4C5E56] tabular-nums mt-0.5">
                        {formatAdminDateTime(o.createdAt)}
                      </p>
                    </div>
                    <AdminButton
                      variant="outline"
                      size="sm"
                      onClick={() => openOrderDrawer(o)}
                      className="w-full"
                    >
                      অর্ডার বিস্তারিত দেখুন
                    </AdminButton>
                  </li>
                );
              })}
            </ul>

            <PaginationBar
              page={page}
              totalPages={totalPages}
              totalItems={filteredOrders.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Order Details Slide Drawer */}
      <SlideDrawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? selectedOrder.orderNumber : ''}
        subtitle={
          selectedOrder
            ? `${divisionLabel} অর্ডার · ${formatAdminDateTime(selectedOrder.createdAt)}`
            : undefined
        }
      >
        {selectedOrder && (
          <div className="space-y-5">
            {/* Customer Contact Card */}
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E2DBD0] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE9DF]">
                <span className="font-bold text-[#14221C]">গ্রাহকের তথ্য</span>
                <StatusBadge
                  label={getOrderStatusMeta(selectedOrder.orderStatus).label}
                  tone={getOrderStatusMeta(selectedOrder.orderStatus).tone}
                  icon={getOrderStatusMeta(selectedOrder.orderStatus).icon}
                />
              </div>
              <p>
                <span className="text-[#4C5E56]">নাম:</span>{' '}
                <strong className="text-[#14221C]">{selectedOrder.customerName}</strong>
              </p>
              <p className="tabular-nums">
                <span className="text-[#4C5E56]">ফোন:</span>{' '}
                <strong className="text-[#14221C]">{selectedOrder.customerPhone}</strong>
              </p>
              <p>
                <span className="text-[#4C5E56]">ঠিকানা:</span>{' '}
                <span className="text-[#14221C]">{selectedOrder.customerAddress}</span>
              </p>
              {selectedOrder.notes && (
                <p>
                  <span className="text-[#4C5E56]">অতিরিক্ত নোট:</span>{' '}
                  <span className="text-[#14221C]">{selectedOrder.notes}</span>
                </p>
              )}

              {normalizeWhatsappPhone(selectedOrder.customerPhone).length >= 8 && (
                <div className="pt-2">
                  <a
                    href={buildCustomerWhatsappUrl(selectedOrder)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full h-10 px-4 rounded-xl bg-[#20674F] hover:bg-[#174D3B] text-white text-xs font-semibold transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    হোয়াটসঅ্যাপে গ্রাহককে মেসেজ পাঠান
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            {/* Ordered Items */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#14221C]">
                অর্ডারকৃত পণ্য তালিকা ({selectedOrder.items.length} টি)
              </h3>
              <ul className="divide-y divide-[#EFE9DF] border border-[#E2DBD0] rounded-xl overflow-hidden text-xs">
                {selectedOrder.items.map((it) => (
                  <li key={it.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#14221C] truncate">
                        {it.productNameSnapshot}
                      </p>
                      <p className="text-[11px] text-[#4C5E56]">{it.unitSnapshot}</p>
                    </div>
                    <span className="font-mono-tabular font-bold text-[#20674F] shrink-0">
                      × {it.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Status Update Form */}
            <form
              onSubmit={handleSaveOrderUpdate}
              className="p-4 rounded-xl border border-[#E2DBD0] bg-white space-y-3"
            >
              <h3 className="text-xs font-bold text-[#14221C]">অবস্থা হালনাগাদ করুন</h3>
              <div>
                <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
                  অর্ডারের অবস্থা
                </label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value)}
                  className={adminSelectClass}
                >
                  <option value="new">নতুন (New)</option>
                  <option value="contacted">যোগাযোগ করা হয়েছে (Contacted)</option>
                  <option value="confirmed">নিশ্চিতকৃত (Confirmed)</option>
                  <option value="completed">সম্পন্ন (Completed)</option>
                  <option value="cancelled">বাতিল (Cancelled)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4C5E56] mb-1">
                  অভ্যন্তরীণ নোট (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  placeholder="যেমন: ফোনে মূল্য ও ডেলিভারি নিশ্চিত করা হয়েছে"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className={adminInputClass}
                />
              </div>
              <AdminButton type="submit" variant="primary" size="sm" disabled={updatingStatus}>
                {updatingStatus ? 'সংরক্ষণ হচ্ছে...' : 'অবস্থা সংরক্ষণ করুন'}
              </AdminButton>
            </form>

            {/* Order Events Audit History */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#14221C]">অর্ডার কার্যক্রম ইতিহাস</h3>
              {eventsLoading ? (
                <p className="text-xs text-[#4C5E56]">ইতিহাস লোড হচ্ছে...</p>
              ) : orderEvents.length === 0 ? (
                <p className="text-xs text-[#4C5E56]">কোনো রেকর্ডকৃত ইভেন্ট নেই।</p>
              ) : (
                <ul className="divide-y divide-[#EFE9DF] border border-[#E2DBD0] rounded-xl text-xs">
                  {orderEvents.map((ev) => (
                    <li key={ev.id} className="px-3.5 py-2.5 space-y-0.5">
                      <p className="font-semibold text-[#14221C]">{ev.note || ev.eventType}</p>
                      <p className="text-[11px] text-[#4C5E56] tabular-nums">
                        {ev.actor} · {formatAdminDateTime(ev.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </SlideDrawer>
    </div>
  );
}
