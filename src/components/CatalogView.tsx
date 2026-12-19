import { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Minus, Plus, Search, ShoppingBag, ArrowRight, PackageCheck } from 'lucide-react';
import type { BusinessType, Category, Product } from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';
import { SafeImage } from './SafeImage.tsx';

interface CatalogViewProps {
  businessType: BusinessType;
}

export function CatalogView({ businessType }: CatalogViewProps) {
  const isGrocery = businessType === 'grocery';
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    openDrawer,
    addToCart,
    updateQuantity,
    getItemQuantity,
    groceryTotalItems,
    wholesaleTotalItems,
  } = useCart();

  const totalItems = isGrocery ? groceryTotalItems : wholesaleTotalItems;

  const initialCatParam = searchParams.get('category');
  const parsedInitialCat = initialCatParam && Number.isInteger(Number(initialCatParam))
    ? Number(initialCatParam)
    : null;

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(parsedInitialCat);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramVal = searchParams.get('category');
    if (paramVal && Number.isInteger(Number(paramVal))) {
      setSelectedCategoryId(Number(paramVal));
    } else if (!paramVal) {
      setSelectedCategoryId(null);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch(`/api/public/catalog?businessType=${businessType}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('ক্যাটালগ লোড করা যায়নি');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch(() => {
        if (!active) return;
        setError('পণ্য তালিকা লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে পৃষ্ঠাটি রিফ্রেশ করুন।');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [businessType]);

  function handleSelectCategory(catId: number | null) {
    setSelectedCategoryId(catId);
    if (catId === null) {
      searchParams.delete('category');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ category: String(catId) }, { replace: true });
    }
  }

  const categoryMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of categories) m.set(c.id, c.name);
    return m;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId !== null && p.categoryId !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategoryId, searchQuery]);

  const accentBg = isGrocery
    ? 'bg-[#20674F] hover:bg-[#174D3B]'
    : 'bg-[#C25B36] hover:bg-[#A04626]';
  const accentText = isGrocery ? 'text-[#20674F]' : 'text-[#C25B36]';
  const heroSurface = isGrocery
    ? 'bg-[#E1EFE6]/70 border-b border-[#CFE0D5]'
    : 'bg-white border-b border-[#DFD8CC]';

  const availabilityLabel = (status: Product['availability']) => {
    if (status === 'in_stock') return 'স্টকে আছে';
    if (status === 'limited') return 'সীমিত স্টক';
    return 'স্টক নেই';
  };

  const availabilityTextColor = (status: Product['availability']) => {
    if (status === 'in_stock') return 'text-[#20674F]';
    if (status === 'limited') return 'text-[#9D6B15]';
    return 'text-red-700';
  };

  return (
    <div className="pb-24">
      {/* Division Header */}
      <section className={heroSurface}>
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 sm:py-11 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${accentText} mb-2`}>
              <span>{isGrocery ? 'বিভাগ ০১ · গ্রোসারি সুপার শপ' : 'বিভাগ ০২ · হোলসেল ডিস্ট্রিবিউশন'}</span>
              <span aria-hidden="true">·</span>
              <span>{isGrocery ? 'GROCERY CATALOG' : 'WHOLESALE CATALOG'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#14221C]">
              {isGrocery ? 'আলিমেন্টারি ও গ্রোসারি পণ্য তালিকা' : 'হোলসেল ও পাইকারি পণ্য তালিকা'}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#4C5E56] leading-relaxed">
              {isGrocery
                ? 'দৈনন্দিন পারিবারিক প্রয়োজনীয় পণ্য নির্বাচন করে গ্রোসারি কার্টে যোগ করুন। মূল্য প্রকাশ করা হয় না — অর্ডার পাঠানোর পর গ্রোসারি ম্যানেজার হোয়াটসঅ্যাপে মূল্য নিশ্চিত করবেন।'
                : 'দোকান, রেস্তোরাঁ ও বাণিজ্যিক ক্রেতাদের জন্য বাল্ক পণ্য নির্বাচন করুন। অর্ডার পাঠানোর পর হোলসেল ম্যানেজার হোয়াটসঅ্যাপে পাইকারি দর আলোচনা করবেন।'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openDrawer(businessType)}
              className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 shadow-xs ${accentBg}`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{isGrocery ? 'গ্রোসারি কার্ট' : 'হোলসেল কার্ট'}</span>
              <span className="font-mono-tabular">({totalItems})</span>
            </button>
          </div>
        </div>
      </section>

      {/* Search & Category Filter Toolbar */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-8 pb-6 space-y-5">
        <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#4C5E56] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isGrocery
                  ? 'পণ্যের নাম বা ব্র্যান্ড খুঁজুন...'
                  : 'পাইকারি পণ্য বা ব্র্যান্ড খুঁজুন...'
              }
              aria-label="পণ্য অনুসন্ধান"
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DFD8CC] rounded-xl text-sm text-[#14221C] placeholder:text-[#7E8C85] focus:outline-none focus:border-[#20674F]"
            />
          </div>

          <p className="text-xs font-medium text-[#4C5E56] tabular-nums">
            মোট {filteredProducts.length} টি পণ্য প্রদর্শিত হচ্ছে
          </p>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="পণ্য ক্যাটাগরি">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === null}
            onClick={() => handleSelectCategory(null)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategoryId === null
                ? `${isGrocery ? 'bg-[#20674F]' : 'bg-[#C25B36]'} text-white shadow-xs`
                : 'bg-white border border-[#DFD8CC] text-[#14221C] hover:bg-[#E1EFE6]/60'
            }`}
          >
            সকল ক্যাটাগরি
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === cat.id}
              onClick={() => handleSelectCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategoryId === cat.id
                  ? `${isGrocery ? 'bg-[#20674F]' : 'bg-[#C25B36]'} text-white shadow-xs`
                  : 'bg-white border border-[#DFD8CC] text-[#14221C] hover:bg-[#E1EFE6]/60'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {/* Product Grid */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EAE3D7]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-[#EAE3D7] rounded w-1/3" />
                  <div className="h-5 bg-[#EAE3D7] rounded w-3/4" />
                  <div className="h-10 bg-[#EAE3D7] rounded w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white border border-red-200 rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-red-700">{error}</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#DFD8CC] rounded-2xl p-12 text-center">
            <PackageCheck className="w-10 h-10 text-[#4C5E56] mx-auto mb-3 opacity-70" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#14221C]">কোনো পণ্য পাওয়া যায়নি</h2>
            <p className="text-sm text-[#4C5E56] mt-1">
              অনুগ্রহ করে অনুসন্ধান শব্দ বা ক্যাটাগরি পরিবর্তন করে চেষ্টা করুন।
            </p>
            {(searchQuery || selectedCategoryId !== null) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  handleSelectCategory(null);
                }}
                className="mt-4 px-5 py-2.5 text-xs font-semibold bg-[#14221C] text-white rounded-xl hover:bg-[#23372E] transition-colors"
              >
                ফিল্টার রিসেট করুন
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const qtyInCart = getItemQuantity(businessType, product.id);
              const isOutOfStock = product.availability === 'out_of_stock';
              const categoryName = categoryMap.get(product.categoryId) || '';

              return (
                <article
                  key={product.id}
                  className="bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="aspect-[4/3] w-full bg-[#F4EFE7] overflow-hidden">
                    <SafeImage
                      src={product.image}
                      alt={product.name}
                      fallbackLabel={product.name}
                      accent={businessType}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4C5E56]">
                        {product.brand && <span className="font-medium">{product.brand}</span>}
                        {product.brand && categoryName && <span aria-hidden="true">·</span>}
                        {categoryName && <span>{categoryName}</span>}
                      </div>

                      <h2 className="mt-1.5 text-base font-bold text-[#14221C] leading-snug">
                        {product.name}
                      </h2>

                      {product.description && (
                        <p className="mt-1.5 text-xs text-[#4C5E56] line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-[#EFE9DF]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#14221C]">
                          একক: {product.unit}
                        </span>
                        <span className={`font-semibold ${availabilityTextColor(product.availability)}`}>
                          {availabilityLabel(product.availability)}
                        </span>
                      </div>

                      {isOutOfStock ? (
                        <button
                          type="button"
                          disabled
                          className="w-full py-2.5 px-4 rounded-xl text-sm font-medium bg-[#EAE3D7] text-[#6B7871] cursor-not-allowed"
                        >
                          বর্তমানে স্টকে নেই
                        </button>
                      ) : qtyInCart > 0 ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#DFD8CC] rounded-xl bg-[#F4EFE7]">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(businessType, product.id, qtyInCart - 1)
                              }
                              className="w-10 h-10 flex items-center justify-center text-[#14221C] hover:bg-[#E1EFE6] rounded-l-xl transition-colors"
                              aria-label="পরিমাণ কমান"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-11 text-center text-sm font-semibold tabular-nums text-[#14221C]">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(businessType, product.id, qtyInCart + 1)
                              }
                              className="w-10 h-10 flex items-center justify-center text-[#14221C] hover:bg-[#E1EFE6] rounded-r-xl transition-colors"
                              aria-label="পরিমাণ বাড়ান"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => openDrawer(businessType)}
                            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap ${accentBg}`}
                          >
                            কার্ট দেখুন
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToCart(product, 1)}
                          className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap ${accentBg}`}
                        >
                          কার্টে যোগ করুন
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Slim Sticky Bottom Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#DFD8CC] shadow-lg">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#14221C] truncate">
              <ShoppingBag className={`w-4 h-4 shrink-0 ${accentText}`} aria-hidden="true" />
              <span className="truncate">
                {isGrocery ? 'গ্রোসারি কার্ট' : 'হোলসেল কার্ট'} ·{' '}
                <strong className="tabular-nums">{totalItems} টি</strong> ইউনিট নির্বাচিত
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openDrawer(businessType)}
                className="px-3 py-1.5 text-xs font-semibold text-[#14221C] border border-[#DFD8CC] rounded-xl hover:bg-[#F4EFE7] transition-colors whitespace-nowrap"
              >
                কার্ট সম্পাদনা
              </button>
              <Link
                to={isGrocery ? '/grocery/checkout' : '/wholesale/checkout'}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap ${accentBg}`}
              >
                অর্ডার করুন
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
