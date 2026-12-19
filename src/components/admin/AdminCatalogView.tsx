import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  FolderTree,
  Package,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AvailabilityStatus, BusinessType, Category, Product } from '../../types/index.ts';
import type { SortDirection } from '../../types/admin.ts';
import { SafeImage } from '../SafeImage.tsx';
import {
  AdminButton,
  AdminModal,
  AdminPageHeader,
  ConfirmDialog,
  EmptyState,
  PaginationBar,
  SearchInput,
  SortableTh,
  StatusBadge,
  TableSkeleton,
  adminInputClass,
  adminSelectClass,
  adminTextareaClass,
} from './AdminUI.tsx';
import { getAvailabilityMeta } from './adminFormatters.ts';

interface AdminCatalogViewProps {
  businessType: BusinessType;
  mode: 'products' | 'categories';
  loading: boolean;
  categories: Category[];
  products: Product[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
  notifyErr: (msg: string) => void;
  quickEditProduct?: Product | null;
  onClearQuickEdit?: () => void;
  autoOpenAdd?: boolean;
  onClearAutoOpenAdd?: () => void;
}

type ProdSortKey = 'name' | 'category' | 'unit' | 'availability' | 'featured';
type CatSortKey = 'name' | 'count' | 'sortOrder';

const PAGE_SIZE = 12;

export function AdminCatalogView({
  businessType,
  mode,
  loading,
  categories,
  products,
  apiFetch,
  onRefresh,
  notify,
  notifyErr,
  quickEditProduct,
  onClearQuickEdit,
  autoOpenAdd,
  onClearAutoOpenAdd,
}: AdminCatalogViewProps) {
  const isGrocery = businessType === 'grocery';
  const divisionLabel = isGrocery ? 'গ্রোসারি' : 'হোলসেল';

  const divisionCategories = useMemo(
    () => categories.filter((c) => c.businessType === businessType),
    [categories, businessType]
  );

  const divisionProducts = useMemo(
    () => products.filter((p) => p.businessType === businessType),
    [products, businessType]
  );

  const categoryNameMap = useMemo(
    () => new Map(divisionCategories.map((c) => [c.id, c.name])),
    [divisionCategories]
  );

  const productCountByCat = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of divisionProducts) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [divisionProducts]);

  // Product Filters & Sorting
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState<string>('all');
  const [prodStatusFilter, setProdStatusFilter] = useState<string>('all');
  const [prodSortKey, setProdSortKey] = useState<ProdSortKey>('name');
  const [prodSortDir, setProdSortDir] = useState<SortDirection>('asc');
  const [prodPage, setProdPage] = useState(1);

  // Product Modal Form
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodUnit, setProdUnit] = useState('');
  const [prodCatId, setProdCatId] = useState('');
  const [prodAvail, setProdAvail] = useState<AvailabilityStatus>('in_stock');
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodDesc, setProdDesc] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productFormErr, setProductFormErr] = useState('');

  // Category Filters & Sorting
  const [catSearch, setCatSearch] = useState('');
  const [catSortKey, setCatSortKey] = useState<CatSortKey>('sortOrder');
  const [catSortDir, setCatSortDir] = useState<SortDirection>('asc');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('0');
  const [savingCat, setSavingCat] = useState(false);
  const [catFormErr, setCatFormErr] = useState('');

  // Confirm Delete
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: 'product'; id: number; name: string } | { kind: 'category'; id: number; name: string } | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  // Reset filters when switching division
  useEffect(() => {
    setProdSearch('');
    setProdCatFilter('all');
    setProdStatusFilter('all');
    setProdPage(1);
    setCatSearch('');
  }, [businessType, mode]);

  useEffect(() => {
    setProdPage(1);
  }, [prodSearch, prodCatFilter, prodStatusFilter, prodSortKey, prodSortDir]);

  useEffect(() => {
    if (quickEditProduct && quickEditProduct.businessType === businessType && mode === 'products') {
      openEditProductModal(quickEditProduct);
      onClearQuickEdit?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickEditProduct, businessType, mode, onClearQuickEdit]);

  useEffect(() => {
    if (autoOpenAdd && mode === 'products') {
      openAddProductModal();
      onClearAutoOpenAdd?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAdd, mode, onClearAutoOpenAdd]);

  const handleToggleProdSort = (key: ProdSortKey) => {
    if (prodSortKey === key) setProdSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setProdSortKey(key);
      setProdSortDir(key === 'featured' ? 'desc' : 'asc');
    }
  };

  const handleToggleCatSort = (key: CatSortKey) => {
    if (catSortKey === key) setCatSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setCatSortKey(key);
      setCatSortDir(key === 'count' ? 'desc' : 'asc');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    const list = divisionProducts.filter((p) => {
      if (prodCatFilter !== 'all' && String(p.categoryId) !== prodCatFilter) return false;
      if (prodStatusFilter === 'featured' && !p.isFeatured) return false;
      if (
        prodStatusFilter !== 'all' &&
        prodStatusFilter !== 'featured' &&
        p.availability !== prodStatusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.unit} ${categoryNameMap.get(p.categoryId) || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (prodSortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (prodSortKey === 'category')
        cmp = (categoryNameMap.get(a.categoryId) || '').localeCompare(
          categoryNameMap.get(b.categoryId) || ''
        );
      else if (prodSortKey === 'unit') cmp = a.unit.localeCompare(b.unit);
      else if (prodSortKey === 'availability') cmp = a.availability.localeCompare(b.availability);
      else if (prodSortKey === 'featured') cmp = Number(Boolean(a.isFeatured)) - Number(Boolean(b.isFeatured));
      return prodSortDir === 'asc' ? cmp : -cmp;
    });
  }, [divisionProducts, prodCatFilter, prodStatusFilter, prodSearch, categoryNameMap, prodSortKey, prodSortDir]);

  const totalProdPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const pagedProducts = filteredProducts.slice((prodPage - 1) * PAGE_SIZE, prodPage * PAGE_SIZE);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    const list = !q
      ? divisionCategories
      : divisionCategories.filter(
          (c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
        );

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (catSortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (catSortKey === 'count')
        cmp = (productCountByCat.get(a.id) || 0) - (productCountByCat.get(b.id) || 0);
      else cmp = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      return catSortDir === 'asc' ? cmp : -cmp;
    });
  }, [divisionCategories, catSearch, catSortKey, catSortDir, productCountByCat]);

  function openAddProductModal() {
    setEditingProduct(null);
    setProdName('');
    setProdBrand('');
    setProdUnit('');
    setProdCatId(divisionCategories[0] ? String(divisionCategories[0].id) : '');
    setProdAvail('in_stock');
    setProdFeatured(false);
    setProdDesc('');
    setProdImage('');
    setProductFormErr('');
    setProductModalOpen(true);
  }

  function openEditProductModal(p: Product) {
    setEditingProduct(p);
    setProdName(p.name);
    setProdBrand(p.brand);
    setProdUnit(p.unit);
    setProdCatId(String(p.categoryId));
    setProdAvail(p.availability);
    setProdFeatured(Boolean(p.isFeatured));
    setProdDesc(p.description);
    setProdImage(p.image);
    setProductFormErr('');
    setProductModalOpen(true);
  }

  async function handleImageUpload(file: File) {
    setUploadingImg(true);
    setProductFormErr('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiFetch('/api/admin/upload-image', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setProductFormErr(data.error || 'ছবি আপলোড করা যায়নি।');
        return;
      }
      setProdImage(data.imageUrl);
      notify('পণ্যের ছবি সফলভাবে আপলোড হয়েছে।');
    } catch {
      setProductFormErr('ছবি আপলোডের সময় সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setProductFormErr('');
    if (!prodName.trim()) {
      setProductFormErr('পণ্যের নাম প্রদান করুন।');
      return;
    }
    if (!prodCatId) {
      setProductFormErr('অনুগ্রহ করে একটি ক্যাটাগরি নির্বাচন করুন।');
      return;
    }
    if (!prodUnit.trim()) {
      setProductFormErr('একক (যেমন: ১ কেজি, ১ লিটার) প্রদান করুন।');
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        name: prodName.trim(),
        brand: prodBrand.trim(),
        unit: prodUnit.trim(),
        businessType,
        categoryId: Number(prodCatId),
        availability: prodAvail,
        isFeatured: prodFeatured ? 1 : 0,
        description: prodDesc.trim(),
        image: prodImage.trim(),
      };
      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setProductFormErr(data.error || 'পণ্য সংরক্ষণ করা যায়নি।');
        return;
      }
      setProductModalOpen(false);
      await onRefresh();
      notify(editingProduct ? 'পণ্য সফলভাবে হালনাগাদ হয়েছে।' : 'নতুন পণ্য যোগ করা হয়েছে।');
    } catch {
      setProductFormErr('পণ্য সংরক্ষণে ত্রুটি হয়েছে।');
    } finally {
      setSavingProduct(false);
    }
  }

  function openAddCategoryModal() {
    setEditingCat(null);
    setCatName('');
    setCatDesc('');
    setCatSortOrder(String(divisionCategories.length));
    setCatFormErr('');
    setCatModalOpen(true);
  }

  function openEditCategoryModal(cat: Category) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatDesc(cat.description || '');
    setCatSortOrder(String(cat.sortOrder ?? 0));
    setCatFormErr('');
    setCatModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setCatFormErr('');
    if (!catName.trim()) {
      setCatFormErr('ক্যাটাগরির নাম লিখুন।');
      return;
    }

    setSavingCat(true);
    try {
      const payload = {
        name: catName.trim(),
        businessType,
        description: catDesc.trim(),
        sortOrder: Number(catSortOrder) || 0,
      };
      const url = editingCat ? `/api/admin/categories/${editingCat.id}` : '/api/admin/categories';
      const method = editingCat ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setCatFormErr(data.error || 'ক্যাটাগরি সংরক্ষণ করা যায়নি।');
        return;
      }
      setCatModalOpen(false);
      await onRefresh();
      notify(editingCat ? 'ক্যাটাগরি হালনাগাদ হয়েছে।' : 'নতুন ক্যাটাগরি তৈরি হয়েছে।');
    } catch {
      setCatFormErr('ক্যাটাগরি সংরক্ষণে ত্রুটি হয়েছে।');
    } finally {
      setSavingCat(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.kind === 'product'
          ? `/api/admin/products/${deleteTarget.id}`
          : `/api/admin/categories/${deleteTarget.id}`;
      const res = await apiFetch(endpoint, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notifyErr(
          data.error ||
            (deleteTarget.kind === 'category'
              ? 'ক্যাটাগরি মুছে ফেলা যায়নি।'
              : 'পণ্য মুছে ফেলা যায়নি।')
        );
        return;
      }
      setDeleteTarget(null);
      await onRefresh();
      notify(
        deleteTarget.kind === 'category'
          ? 'ক্যাটাগরি মুছে ফেলা হয়েছে।'
          : 'পণ্য মুছে ফেলা হয়েছে।'
      );
    } catch {
      notifyErr('মুছে ফেলার সময় সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
    } finally {
      setDeleting(false);
    }
  }

  /* =========================================================
   * RENDER CATEGORIES VIEW
   * ========================================================= */
  if (mode === 'categories') {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          title={`${divisionLabel} ক্যাটাগরি ব্যবস্থাপনা`}
          description={`শুধুমাত্র ${divisionLabel} ক্যাটালগের ক্যাটাগরিসমূহ। হোলসেল ও গ্রোসারি ক্যাটাগরি সম্পূর্ণ আলাদাভাবে সংরক্ষিত হয়।`}
          actions={
            <AdminButton variant="primary" onClick={openAddCategoryModal}>
              <Plus className="w-4 h-4" />
              নতুন ক্যাটাগরি
            </AdminButton>
          }
        />

        <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#EFE9DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <SearchInput
              value={catSearch}
              onChange={setCatSearch}
              placeholder={`${divisionLabel} ক্যাটাগরি খুঁজুন...`}
              className="sm:max-w-xs w-full"
            />
            <span className="text-xs font-medium text-[#4C5E56] tabular-nums">
              মোট {filteredCategories.length} টি ক্যাটাগরি
            </span>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : filteredCategories.length === 0 ? (
            <EmptyState
              icon={FolderTree}
              title={`কোনো ${divisionLabel} ক্যাটাগরি পাওয়া যায়নি`}
              description="পণ্য সাজিয়ে রাখতে প্রথমে একটি ক্যাটাগরি তৈরি করুন।"
              action={
                <AdminButton variant="primary" size="sm" onClick={openAddCategoryModal}>
                  <Plus className="w-3.5 h-3.5" />
                  প্রথম ক্যাটাগরি যোগ করুন
                </AdminButton>
              }
            />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFE9DF] bg-[#FAF8F4]">
                      <SortableTh
                        label="ক্যাটাগরির নাম"
                        active={catSortKey === 'name'}
                        direction={catSortDir}
                        onClick={() => handleToggleCatSort('name')}
                        className="pl-5"
                      />
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#4C5E56]">বিবরণ</th>
                      <SortableTh
                        label="যুক্ত পণ্য"
                        align="right"
                        active={catSortKey === 'count'}
                        direction={catSortDir}
                        onClick={() => handleToggleCatSort('count')}
                      />
                      <SortableTh
                        label="ক্রম"
                        align="right"
                        active={catSortKey === 'sortOrder'}
                        direction={catSortDir}
                        onClick={() => handleToggleCatSort('sortOrder')}
                      />
                      <th className="py-3 pl-3 pr-5 text-right text-[11px] font-semibold text-[#4C5E56]">
                        পদক্ষেপ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DF] text-xs">
                    {filteredCategories.map((c) => {
                      const prodCnt = productCountByCat.get(c.id) || 0;
                      return (
                        <tr key={c.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                          <td className="py-3.5 pl-5 pr-3 font-bold text-[#14221C]">{c.name}</td>
                          <td className="py-3.5 px-3 text-[#4C5E56] max-w-md truncate">
                            {c.description || '—'}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono-tabular font-semibold text-[#14221C]">
                            {prodCnt}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono-tabular text-[#4C5E56]">
                            {c.sortOrder}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditCategoryModal(c)}
                                className="p-2 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] text-[#14221C]"
                                aria-label={`${c.name} সম্পাদনা`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({ kind: 'category', id: c.id, name: c.name })
                                }
                                className="p-2 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#FDF2EE] text-[#C25B36]"
                                aria-label={`${c.name} মুছুন`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="md:hidden divide-y divide-[#EFE9DF]">
                {filteredCategories.map((c) => {
                  const prodCnt = productCountByCat.get(c.id) || 0;
                  return (
                    <li key={c.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-bold text-[#14221C] truncate">{c.name}</p>
                        <p className="text-xs text-[#4C5E56] tabular-nums">
                          পণ্য: {prodCnt} টি · ক্রম #{c.sortOrder}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditCategoryModal(c)}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#DED7CB]"
                          aria-label={`${c.name} সম্পাদনা`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'category', id: c.id, name: c.name })
                          }
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#DED7CB] text-[#C25B36]"
                          aria-label={`${c.name} মুছুন`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {/* Category Modal */}
        <AdminModal
          open={catModalOpen}
          onClose={() => setCatModalOpen(false)}
          title={editingCat ? 'ক্যাটাগরি সম্পাদনা' : `নতুন ${divisionLabel} ক্যাটাগরি`}
          subtitle={`বিভাগ: ${divisionLabel}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveCategory} className="space-y-4">
            {catFormErr && (
              <div className="p-3 rounded-xl bg-[#FDF2EE] border border-[#C25B36]/30 text-xs text-[#9A3412]">
                {catFormErr}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                ক্যাটাগরির নাম <span className="text-[#C25B36]">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="যেমন: চাল ও ডাল"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className={adminInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                বিবরণ (ঐচ্ছিক)
              </label>
              <textarea
                rows={2}
                placeholder="ক্যাটাগরির সংক্ষিপ্ত বিবরণ..."
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className={adminTextareaClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                প্রদর্শন ক্রম (Sort Order)
              </label>
              <input
                type="number"
                value={catSortOrder}
                onChange={(e) => setCatSortOrder(e.target.value)}
                className={`${adminInputClass} tabular-nums`}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <AdminButton
                type="button"
                variant="outline"
                onClick={() => setCatModalOpen(false)}
              >
                বাতিল
              </AdminButton>
              <AdminButton type="submit" variant="primary" disabled={savingCat}>
                {savingCat ? 'সংরক্ষণ হচ্ছে...' : editingCat ? 'আপডেট করুন' : 'সংরক্ষণ করুন'}
              </AdminButton>
            </div>
          </form>
        </AdminModal>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="ক্যাটাগরি মুছে ফেলুন"
          message={`আপনি কি নিশ্চিতভাবে “${deleteTarget?.name || ''}” ক্যাটাগরিটি মুছে ফেলতে চান? এই ক্যাটাগরিতে কোনো পণ্য থাকলে তা আগে সরাতে হবে।`}
          loading={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  /* =========================================================
   * RENDER PRODUCTS VIEW
   * ========================================================= */
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`${divisionLabel} পণ্য ব্যবস্থাপনা`}
        description={`${divisionLabel} বিভাগের পণ্য যোগ, সম্পাদনা, ছবি আপলোড ও স্টক প্রাপ্যতা নিয়ন্ত্রণ করুন। পাবলিক ওয়েবসাইটে কোনো মূল্য প্রদর্শিত হয় না।`}
        actions={
          <AdminButton variant="primary" onClick={openAddProductModal}>
            <Plus className="w-4 h-4" />
            নতুন {divisionLabel} পণ্য
          </AdminButton>
        }
      />

      <div className="bg-white border border-[#E2DBD0] rounded-2xl overflow-hidden">
        {/* Filter Bar */}
        <div className="p-4 border-b border-[#EFE9DF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-5">
            <SearchInput
              value={prodSearch}
              onChange={setProdSearch}
              placeholder="পণ্যের নাম, ব্র্যান্ড বা একক দিয়ে খুঁজুন..."
            />
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="ক্যাটাগরি ফিল্টার"
              value={prodCatFilter}
              onChange={(e) => setProdCatFilter(e.target.value)}
              className={adminSelectClass}
            >
              <option value="all">সকল ক্যাটাগরি</option>
              {divisionCategories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="স্টক ও স্ট্যাটাস ফিল্টার"
              value={prodStatusFilter}
              onChange={(e) => setProdStatusFilter(e.target.value)}
              className={adminSelectClass}
            >
              <option value="all">সকল স্ট্যাটাস</option>
              <option value="in_stock">স্টকে আছে (In Stock)</option>
              <option value="limited">সীমিত স্টক (Limited)</option>
              <option value="out_of_stock">স্টক নেই (Out of Stock)</option>
              <option value="featured">হোমপেজ ফিচার্ড</option>
            </select>
          </div>

          <div className="lg:col-span-1 text-right">
            <span className="text-xs font-semibold text-[#4C5E56] tabular-nums">
              {filteredProducts.length} টি
            </span>
          </div>
        </div>

        {/* Table / Cards */}
        {loading ? (
          <TableSkeleton rows={6} />
        ) : pagedProducts.length === 0 ? (
          <EmptyState
            icon={Package}
            title={`কোনো ${divisionLabel} পণ্য পাওয়া যায়নি`}
            description={
              divisionProducts.length === 0
                ? `এই বিভাগে এখনও কোনো পণ্য যোগ করা হয়নি।`
                : 'অনুসন্ধান বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
            }
            action={
              divisionProducts.length === 0 ? (
                <AdminButton variant="primary" size="sm" onClick={openAddProductModal}>
                  <Plus className="w-3.5 h-3.5" />
                  প্রথম পণ্য যোগ করুন
                </AdminButton>
              ) : (
                <AdminButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setProdSearch('');
                    setProdCatFilter('all');
                    setProdStatusFilter('all');
                  }}
                >
                  ফিল্টার রিসেট করুন
                </AdminButton>
              )
            }
          />
        ) : (
          <>
            {/* Desktop Responsive Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE9DF] bg-[#FAF8F4]">
                    <SortableTh
                      label="পণ্য"
                      active={prodSortKey === 'name'}
                      direction={prodSortDir}
                      onClick={() => handleToggleProdSort('name')}
                      className="pl-5"
                    />
                    <SortableTh
                      label="ক্যাটাগরি"
                      active={prodSortKey === 'category'}
                      direction={prodSortDir}
                      onClick={() => handleToggleProdSort('category')}
                    />
                    <SortableTh
                      label="একক"
                      active={prodSortKey === 'unit'}
                      direction={prodSortDir}
                      onClick={() => handleToggleProdSort('unit')}
                    />
                    <SortableTh
                      label="স্টক অবস্থা"
                      active={prodSortKey === 'availability'}
                      direction={prodSortDir}
                      onClick={() => handleToggleProdSort('availability')}
                    />
                    <SortableTh
                      label="ফিচার্ড"
                      active={prodSortKey === 'featured'}
                      direction={prodSortDir}
                      onClick={() => handleToggleProdSort('featured')}
                    />
                    <th className="py-3 pl-3 pr-5 text-right text-[11px] font-semibold text-[#4C5E56]">
                      পদক্ষেপ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] text-xs">
                  {pagedProducts.map((p) => {
                    const availMeta = getAvailabilityMeta(p.availability);
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#E2DBD0] bg-[#FAF7F2] shrink-0">
                              <SafeImage
                                src={p.image}
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#14221C] truncate max-w-[260px]">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-[#4C5E56] truncate">
                                {p.brand || 'ব্র্যান্ড উল্লেখ নেই'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#14221C] font-medium whitespace-nowrap">
                          {categoryNameMap.get(p.categoryId) || '—'}
                        </td>
                        <td className="py-3 px-3 text-[#4C5E56] whitespace-nowrap">{p.unit}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge
                            label={availMeta.label}
                            tone={availMeta.tone}
                            icon={availMeta.icon}
                          />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {Boolean(p.isFeatured) ? (
                            <StatusBadge label="ফিচার্ড" tone="gold" icon={Star} />
                          ) : (
                            <span className="text-[#78877F]">সাধারণ</span>
                          )}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(p)}
                              className="p-2 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] text-[#14221C]"
                              aria-label={`${p.name} সম্পাদনা`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ kind: 'product', id: p.id, name: p.name })
                              }
                              className="p-2 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#FDF2EE] text-[#C25B36]"
                              aria-label={`${p.name} মুছুন`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Grid */}
            <ul className="md:hidden divide-y divide-[#EFE9DF]">
              {pagedProducts.map((p) => {
                const availMeta = getAvailabilityMeta(p.availability);
                return (
                  <li key={p.id} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#E2DBD0] bg-[#FAF7F2] shrink-0">
                        <SafeImage
                          src={p.image}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-bold text-[#14221C] leading-snug">{p.name}</p>
                        <p className="text-xs text-[#4C5E56]">
                          {categoryNameMap.get(p.categoryId) || '—'} · {p.unit}
                          {p.brand ? ` · ${p.brand}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={availMeta.label}
                          tone={availMeta.tone}
                          icon={availMeta.icon}
                        />
                        {Boolean(p.isFeatured) && (
                          <StatusBadge label="ফিচার্ড" tone="gold" icon={Star} />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditProductModal(p)}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#DED7CB]"
                          aria-label={`${p.name} সম্পাদনা`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'product', id: p.id, name: p.name })
                          }
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#DED7CB] text-[#C25B36]"
                          aria-label={`${p.name} মুছুন`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <PaginationBar
              page={prodPage}
              totalPages={totalProdPages}
              totalItems={filteredProducts.length}
              onPageChange={setProdPage}
            />
          </>
        )}
      </div>

      {/* Product Add / Edit Modal */}
      <AdminModal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={
          editingProduct
            ? `${divisionLabel} পণ্য সম্পাদনা`
            : `নতুন ${divisionLabel} পণ্য যোগ করুন`
        }
        subtitle={`বিভাগ: ${isGrocery ? 'Grocery Super Shop' : 'Wholesale Distribution'}`}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-5">
          {productFormErr && (
            <div className="p-3 rounded-xl bg-[#FDF2EE] border border-[#C25B36]/30 text-xs text-[#9A3412]">
              {productFormErr}
            </div>
          )}

          {/* Section 1: Basic Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#20674F] border-b border-[#EFE9DF] pb-1.5">
              মৌলিক তথ্য
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                পণ্যের নাম <span className="text-[#C25B36]">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="যেমন: মিনিকেট চাল প্রিমিয়াম"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className={adminInputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                  ক্যাটাগরি <span className="text-[#C25B36]">*</span>
                </label>
                <select
                  required
                  value={prodCatId}
                  onChange={(e) => setProdCatId(e.target.value)}
                  className={adminSelectClass}
                >
                  <option value="">নির্বাচন করুন</option>
                  {divisionCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {divisionCategories.length === 0 && (
                  <p className="text-[11px] text-[#9A3412] mt-1 font-medium">
                    এই বিভাগে কোনো ক্যাটাগরি নেই। আগে “{divisionLabel} ক্যাটাগরি” থেকে ক্যাটাগরি তৈরি করুন।
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                  একক (Unit) <span className="text-[#C25B36]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: ১ কেজি / ৫০ কেজি বস্তা"
                  value={prodUnit}
                  onChange={(e) => setProdUnit(e.target.value)}
                  className={adminInputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                  ব্র্যান্ড (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  placeholder="যেমন: তীর / প্রাণ"
                  value={prodBrand}
                  onChange={(e) => setProdBrand(e.target.value)}
                  className={adminInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                  স্টক প্রাপ্যতা
                </label>
                <select
                  value={prodAvail}
                  onChange={(e) => setProdAvail(e.target.value as AvailabilityStatus)}
                  className={adminSelectClass}
                >
                  <option value="in_stock">স্টকে আছে (In Stock)</option>
                  <option value="limited">সীমিত স্টক (Limited)</option>
                  <option value="out_of_stock">স্টক নেই (Out of Stock)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Media & Visibility */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#20674F] border-b border-[#EFE9DF] pb-1.5">
              ছবি ও প্রদর্শন
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                পণ্যের ছবি আপলোড বা URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={prodImage}
                  onChange={(e) => setProdImage(e.target.value)}
                  placeholder="/uploads/products/..."
                  className={`${adminInputClass} flex-1 text-xs`}
                />
                <label className="inline-flex items-center gap-1.5 h-10 px-3.5 bg-[#E1EFE6] border border-[#C6DFCF] text-[#174D3B] rounded-xl text-xs font-semibold cursor-pointer hover:bg-[#D2E6D9] shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImg ? 'আপলোড...' : 'আপলোড'}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) handleImageUpload(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {prodImage.trim() && (
                <div className="mt-2.5 flex items-center gap-3 p-2 rounded-xl bg-[#FAF8F4] border border-[#E4DDD2]">
                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#DED7CB] bg-white shrink-0">
                    <SafeImage
                      src={prodImage}
                      alt={prodName || 'Product preview'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] text-[#4C5E56] flex-1 truncate">{prodImage}</p>
                  <button
                    type="button"
                    onClick={() => setProdImage('')}
                    aria-label="ছবি সরান"
                    className="p-1.5 rounded-lg border border-[#DED7CB] bg-white text-[#4C5E56] hover:text-[#C25B36] hover:bg-[#FDF2EE]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                বিবরণ (ঐচ্ছিক)
              </label>
              <textarea
                rows={2}
                placeholder="পণ্যের গুণগত মান বা প্যাকেজিং বিবরণ..."
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                className={adminTextareaClass}
              />
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#DED7CB] text-xs font-semibold text-[#14221C] cursor-pointer">
              <input
                type="checkbox"
                checked={prodFeatured}
                onChange={(e) => setProdFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#20674F]"
              />
              হোমপেজ হাইলাইটসে ফিচার করুন
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE9DF]">
            <AdminButton
              type="button"
              variant="outline"
              onClick={() => setProductModalOpen(false)}
            >
              বাতিল
            </AdminButton>
            <AdminButton type="submit" variant="primary" disabled={savingProduct}>
              {savingProduct
                ? 'সংরক্ষণ হচ্ছে...'
                : editingProduct
                  ? 'পণ্য আপডেট করুন'
                  : 'পণ্য যোগ করুন'}
            </AdminButton>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="পণ্য মুছে ফেলুন"
        message={`আপনি কি নিশ্চিতভাবে “${deleteTarget?.name || ''}” পণ্যটি মুছে ফেলতে চান? এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না।`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
