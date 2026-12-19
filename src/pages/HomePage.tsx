import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Handshake,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShoppingBag,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { useSite } from '../context/SiteContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { SocialVideoFeed } from '../components/SocialVideoFeed.tsx';
import type { Category, Product, SocialVideo } from '../types/index.ts';

interface HomeHighlightsResponse {
  popularCategories: {
    grocery: Category[];
    wholesale: Category[];
  };
  featuredProducts: {
    grocery: Product[];
    wholesale: Product[];
  };
  socialVideos: SocialVideo[];
}

export function HomePage() {
  const { siteInfo } = useSite();
  const { addToCart, getItemQuantity, openDrawer } = useCart();

  const [highlights, setHighlights] = useState<HomeHighlightsResponse>({
    popularCategories: { grocery: [], wholesale: [] },
    featuredProducts: { grocery: [], wholesale: [] },
    socialVideos: [],
  });
  const [loadingHighlights, setLoadingHighlights] = useState(true);
  const [featuredTab, setFeaturedTab] = useState<'grocery' | 'wholesale'>('grocery');

  useEffect(() => {
    let active = true;
    fetch('/api/public/home-highlights')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HomeHighlightsResponse | null) => {
        if (!active || !data) return;
        setHighlights({
          popularCategories: data.popularCategories || { grocery: [], wholesale: [] },
          featuredProducts: data.featuredProducts || { grocery: [], wholesale: [] },
          socialVideos: Array.isArray(data.socialVideos) ? data.socialVideos : [],
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHighlights(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeFeaturedList =
    featuredTab === 'grocery'
      ? highlights.featuredProducts.grocery
      : highlights.featuredProducts.wholesale;

  return (
    <div>
      {/* SECTION 2: Premium Hero Banner with Strong Bengali Headline */}
      <section className="relative overflow-hidden bg-[#20674F] text-white">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 20%, #D6A342 0%, transparent 42%), radial-gradient(circle at 12% 90%, #E1EFE6 0%, transparent 45%)',
          }}
          aria-hidden="true"
        />
        <div className="relative max-w-[1240px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-wide text-[#E1EFE6]">
              <span>বিশুদ্ধ খাদ্যপণ্য ও পাইকারি সরবরাহ</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#D6A342]">GROCERY &amp; WHOLESALE</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] font-bold leading-[1.18] tracking-tight text-white">
              পরিবারের দৈনন্দিন বাজার থেকে ব্যবসার পাইকারি সরবরাহ — এক নির্ভরযোগ্য ঠিকানায়
            </h1>
            <p className="text-sm sm:text-base lg:text-lg text-[#E1EFE6]/90 leading-relaxed max-w-2xl">
              আমাদের গ্রোসারি সুপার শপ থেকে পরিবারের নিত্যপণ্য বাছাই করুন কিংবা হোলসেল বিভাগ থেকে দোকানের বাল্ক পণ্য অর্ডার করুন। কোনো মূল্য প্রদর্শন ছাড়াই সরাসরি বিভাগীয় ম্যানেজারের সাথে হোয়াটসঅ্যাপে মূল্য ও ডেলিভারি নিশ্চিত করুন।
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                to="/grocery"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold bg-[#D6A342] text-[#14221C] hover:bg-[#E2B357] transition-colors shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                গ্রোসারি শপ দেখুন
              </Link>
              <Link
                to="/wholesale"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold bg-white/10 text-white border border-white/25 hover:bg-white/20 transition-colors"
              >
                <Store className="w-4 h-4" />
                হোলসেল ক্যাটালগ দেখুন
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3.5">
            <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4 sm:p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#D6A342] text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>যাচাইকৃত মান</span>
              </div>
              <p className="text-sm text-white font-medium">
                বাছাইকৃত চাল, খাঁটি তেল, মসলা ও নিত্যপ্রয়োজনীয় সামগ্রী
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4 sm:p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#D6A342] text-xs font-semibold">
                <Truck className="w-4 h-4" aria-hidden="true" />
                <span>সরাসরি হোয়াটসঅ্যাপ রাউটিং</span>
              </div>
              <p className="text-sm text-white font-medium">
                গ্রোসারি ও হোলসেল ম্যানেজারের সাথে সরাসরি দরদাম ও দ্রুত ডেলিভারি
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Two Prominent Business Selection Cards */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 -mt-6 relative z-10 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {/* Card 1: Grocery / Alimentary Super Shop */}
          <Link
            to="/grocery"
            className="group bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden flex flex-col shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-[#20674F]"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-[#E1EFE6]">
              <SafeImage
                src="/src/assets/images/grocery_division_card_1797509645269.jpg"
                alt="আলিমেন্টারি ও গ্রোসারি সুপার শপ"
                accent="grocery"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#20674F] mb-2">
                  <span>বিভাগ ০১</span>
                  <span aria-hidden="true">·</span>
                  <span>GROCERY SUPER SHOP</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#14221C]">
                  আলিমেন্টারি / গ্রোসারি সুপার শপ
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#4C5E56] leading-relaxed">
                  পরিবারের দৈনন্দিন ব্যবহারের চাল, ডাল, খাঁটি তেল, মসলা, ঘি, মধু ও নিত্যপ্রয়োজনীয় বাজার বাছাই করে সরাসরি গ্রোসারি ম্যানেজারের হোয়াটসঅ্যাপে অর্ডার পাঠান।
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#EFE9DF]">
                <span className="text-xs font-medium text-[#4C5E56]">
                  স্বতন্ত্র গ্রোসারি কার্ট · খুচরা সেবা
                </span>
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#20674F] group-hover:bg-[#174D3B] transition-colors whitespace-nowrap shrink-0">
                  গ্রোসারি শপে যান
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </Link>

          {/* Card 2: Wholesale */}
          <Link
            to="/wholesale"
            className="group bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden flex flex-col shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-[#C25B36]"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-[#F4EFE7]">
              <SafeImage
                src="/src/assets/images/wholesale_division_card_1797509647260.jpg"
                alt="হোলসেল পাইকারি ডিস্ট্রিবিউশন"
                accent="wholesale"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C25B36] mb-2">
                  <span>বিভাগ ০২</span>
                  <span aria-hidden="true">·</span>
                  <span>WHOLESALE DISTRIBUTION</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#14221C]">
                  হোলসেল (পাইকারি সরবরাহ)
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#4C5E56] leading-relaxed">
                  মুদি দোকান, সুপার স্টোর, হোটেল, রেস্তোরাঁ ও পরিবেশকদের জন্য বস্তা ও কার্টনভিত্তিক বাল্ক পণ্য। অর্ডার পাঠিয়ে হোলসেল ম্যানেজারের সাথে পাইকারি দর আলোচনা করুন।
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#EFE9DF]">
                <span className="text-xs font-medium text-[#4C5E56]">
                  স্বতন্ত্র হোলসেল কার্ট · বিটুবি সরবরাহ
                </span>
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C25B36] group-hover:bg-[#A04626] transition-colors whitespace-nowrap shrink-0">
                  হোলসেল ক্যাটালগে যান
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* SECTION 4: Popular Categories */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
              জনপ্রিয় ক্যাটাগরি · POPULAR CATEGORIES
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C] mt-1">
              বিভাগ অনুযায়ী পণ্যের ধরন
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs sm:text-sm font-semibold">
            <Link to="/grocery" className="text-[#20674F] hover:underline">
              সকল গ্রোসারি →
            </Link>
            <Link to="/wholesale" className="text-[#C25B36] hover:underline">
              সকল হোলসেল →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Grocery Popular Categories */}
          <div className="bg-white border border-[#DFD8CC] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
              <h3 className="text-base font-bold text-[#20674F]">গ্রোসারি ক্যাটাগরি</h3>
              <span className="text-xs text-[#4C5E56]">পরিবারের দৈনন্দিন বাজার</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {highlights.popularCategories.grocery.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/grocery?category=${cat.id}`}
                  className="p-3.5 rounded-xl bg-[#F4EFE7]/65 border border-[#E6DFD3] hover:bg-[#E1EFE6] hover:border-[#20674F]/35 transition-colors flex items-center justify-between gap-2 group"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#14221C] truncate">{cat.name}</p>
                    {cat.description && (
                      <p className="text-xs text-[#4C5E56] truncate mt-0.5">{cat.description}</p>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#20674F] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </div>

          {/* Wholesale Popular Categories */}
          <div className="bg-white border border-[#DFD8CC] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
              <h3 className="text-base font-bold text-[#C25B36]">হোলসেল ক্যাটাগরি</h3>
              <span className="text-xs text-[#4C5E56]">দোকান ও বাণিজ্যিক বাল্ক</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {highlights.popularCategories.wholesale.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/wholesale?category=${cat.id}`}
                  className="p-3.5 rounded-xl bg-[#F4EFE7]/65 border border-[#E6DFD3] hover:bg-[#C25B36]/10 hover:border-[#C25B36]/35 transition-colors flex items-center justify-between gap-2 group"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#14221C] truncate">{cat.name}</p>
                    {cat.description && (
                      <p className="text-xs text-[#4C5E56] truncate mt-0.5">{cat.description}</p>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#C25B36] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Latest Social Media Videos (Official Facebook & TikTok) */}
      <SocialVideoFeed videos={highlights.socialVideos} loading={loadingHighlights} />

      {/* SECTION 6: Featured Products (Zero public prices) */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
              বাছাইকৃত পণ্যসমূহ · FEATURED PRODUCTS
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C] mt-1">
              বিভাগীয় জনপ্রিয় পণ্য
            </h2>
            <p className="text-sm text-[#4C5E56] mt-1">
              সকল পণ্যের মূল্য হোয়াটসঅ্যাপ অর্ডারের পর সংশ্লিষ্ট ম্যানেজারের সাথে আলোচনাসাপেক্ষ।
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0" role="tablist" aria-label="বিভাগীয় বাছাইকৃত পণ্য">
            <button
              type="button"
              role="tab"
              aria-selected={featuredTab === 'grocery'}
              onClick={() => setFeaturedTab('grocery')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                featuredTab === 'grocery'
                  ? 'bg-[#20674F] text-white'
                  : 'bg-white border border-[#DFD8CC] text-[#14221C] hover:bg-[#E1EFE6]'
              }`}
            >
              গ্রোসারি পণ্য
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={featuredTab === 'wholesale'}
              onClick={() => setFeaturedTab('wholesale')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                featuredTab === 'wholesale'
                  ? 'bg-[#C25B36] text-white'
                  : 'bg-white border border-[#DFD8CC] text-[#14221C] hover:bg-[#C25B36]/10'
              }`}
            >
              হোলসেল পণ্য
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {activeFeaturedList.map((product) => {
            const qty = getItemQuantity(product.businessType, product.id);
            const isOutOfStock = product.availability === 'out_of_stock';
            const isGrocery = product.businessType === 'grocery';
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
                    accent={product.businessType}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#4C5E56]">
                      {product.brand || (isGrocery ? 'গ্রোসারি' : 'হোলসেল')} · একক: {product.unit}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-[#14221C] leading-snug">
                      {product.name}
                    </h3>
                  </div>

                  {isOutOfStock ? (
                    <span className="text-xs font-semibold text-red-700">বর্তমানে স্টকে নেই</span>
                  ) : qty > 0 ? (
                    <button
                      type="button"
                      onClick={() => openDrawer(product.businessType)}
                      className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold text-white transition-colors ${
                        isGrocery ? 'bg-[#20674F] hover:bg-[#174D3B]' : 'bg-[#C25B36] hover:bg-[#A04626]'
                      }`}
                    >
                      কার্টে যুক্ত ({qty} টি) · কার্ট দেখুন
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addToCart(product, 1)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold text-white transition-colors ${
                        isGrocery ? 'bg-[#20674F] hover:bg-[#174D3B]' : 'bg-[#C25B36] hover:bg-[#A04626]'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isGrocery ? 'গ্রোসারি কার্টে যোগ করুন' : 'হোলসেল কার্টে যোগ করুন'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="text-center pt-2">
          <Link
            to={featuredTab === 'grocery' ? '/grocery' : '/wholesale'}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold border transition-colors ${
              featuredTab === 'grocery'
                ? 'border-[#20674F] text-[#20674F] hover:bg-[#E1EFE6]'
                : 'border-[#C25B36] text-[#C25B36] hover:bg-[#C25B36]/10'
            }`}
          >
            {featuredTab === 'grocery' ? 'সম্পূর্ণ গ্রোসারি ক্যাটালগ দেখুন' : 'সম্পূর্ণ হোলসেল ক্যাটালগ দেখুন'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* SECTION 7: About the Business */}
      <section className="bg-white border-y border-[#DFD8CC]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
              প্রতিষ্ঠান পরিচিতি · ABOUT US
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C]">
              বিশ্বস্ত মান ও স্বচ্ছ বাণিজ্যিক সেবায় আমাদের অঙ্গীকার
            </h2>
            <p className="text-sm sm:text-base text-[#4C5E56] leading-relaxed">
              {siteInfo.about.intro}
            </p>
            <div className="pt-2">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#20674F] hover:underline"
              >
                আমাদের ইতিহাস, লক্ষ্য ও রূপকল্প পড়ুন
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#F4EFE7] border border-[#DFD8CC] rounded-2xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#20674F]">০১. বিশুদ্ধ পণ্য</p>
              <h3 className="text-base font-bold text-[#14221C]">মাননিয়ন্ত্রিত সংগ্রহ</h3>
              <p className="text-xs sm:text-sm text-[#4C5E56] leading-relaxed">
                সরাসরি উৎপাদক ও অনুমোদিত পরিবেশক থেকে বাছাইকৃত খাদ্যসামগ্রী।
              </p>
            </div>
            <div className="bg-[#E1EFE6]/70 border border-[#CFE0D5] rounded-2xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#20674F]">০২. স্বতন্ত্র সেবা</p>
              <h3 className="text-base font-bold text-[#14221C]">আলাদা গ্রোসারি ও হোলসেল</h3>
              <p className="text-xs sm:text-sm text-[#4C5E56] leading-relaxed">
                খুচরা ও বাণিজ্যিক ক্রেতাদের জন্য আলাদা কার্ট, আলাদা অর্ডার ও নিবেদিত ম্যানেজার।
              </p>
            </div>
            <div className="bg-[#F4EFE7] border border-[#DFD8CC] rounded-2xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#C25B36]">০৩. ন্যায্য দর</p>
              <h3 className="text-base font-bold text-[#14221C]">হোয়াটসঅ্যাপে আলোচনা</h3>
              <p className="text-xs sm:text-sm text-[#4C5E56] leading-relaxed">
                প্রতিদিনের বাজারদর ও পরিমাণ অনুযায়ী সরাসরি ম্যানেজারের মাধ্যমে সেরা মূল্য।
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: Work With Us */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C25B36]">
              ক্যারিয়ার · বিনিয়োগ · পার্টনারশিপ
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C] mt-1">
              আমাদের সাথে কাজ করুন
            </h2>
          </div>
          <Link
            to="/work-with-us"
            className="text-sm font-semibold text-[#20674F] hover:underline whitespace-nowrap"
          >
            সকল সুযোগ দেখুন →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            to="/work-with-us/career"
            className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3 hover:shadow-md transition-all hover:-translate-y-0.5"
          >
            <div className="w-11 h-11 rounded-xl bg-[#E1EFE6] text-[#20674F] flex items-center justify-center">
              <Briefcase className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#14221C]">প্রতিষ্ঠানে যোগ দিন</h3>
            <p className="text-sm text-[#4C5E56] leading-relaxed">
              সেলস, ওয়্যারহাউস ও ডেলিভারি বিভাগে ক্যারিয়ার গড়তে সিভিসহ আবেদন করুন।
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20674F] pt-1">
              চাকরির আবেদন <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/work-with-us/invest"
            className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3 hover:shadow-md transition-all hover:-translate-y-0.5"
          >
            <div className="w-11 h-11 rounded-xl bg-[#D6A342]/20 text-[#8F6516] flex items-center justify-center">
              <Building2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#14221C]">বিনিয়োগকারী / শেয়ারহোল্ডার</h3>
            <p className="text-sm text-[#4C5E56] leading-relaxed">
              সুপার শপ ও হোলসেল নেটওয়ার্ক সম্প্রসারণে আনুষ্ঠানিক বিনিয়োগ প্রস্তাব জমা দিন।
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8F6516] pt-1">
              বিনিয়োগ প্রস্তাব <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/work-with-us/wholesale-partner"
            className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3 hover:shadow-md transition-all hover:-translate-y-0.5"
          >
            <div className="w-11 h-11 rounded-xl bg-[#C25B36]/15 text-[#C25B36] flex items-center justify-center">
              <Handshake className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#14221C]">হোলসেল পার্টনারশিপ</h3>
            <p className="text-sm text-[#4C5E56] leading-relaxed">
              ডিলারশিপ বা নিয়মিত পাইকারি সরবরাহের অংশীদার হতে ব্যবসায়িক আবেদন করুন।
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C25B36] pt-1">
              পার্টনার আবেদন <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* SECTION 9: Contact Information */}
      <section className="bg-[#E1EFE6]/55 border-t border-[#CFE0D5]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-12 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
              সরাসরি যোগাযোগ · CONTACT US
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C]">
              যে কোনো জিজ্ঞাসায় পাশে আছি
            </h2>
            <p className="text-sm text-[#4C5E56] leading-relaxed">
              অর্ডার, পাইকারি সরবরাহ বা ব্যবসায়িক বিষয়ে সরাসরি আমাদের অফিসে যোগাযোগ করুন।
            </p>
            <div className="pt-2">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#20674F] hover:bg-[#174D3B] transition-colors"
              >
                যোগাযোগ পাতা দেখুন <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#DFD8CC] rounded-2xl p-5 space-y-2">
              <MapPin className="w-5 h-5 text-[#20674F]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#4C5E56]">ঠিকানা</h3>
              <p className="text-sm font-medium text-[#14221C] leading-snug">{siteInfo.address}</p>
            </div>
            <div className="bg-white border border-[#DFD8CC] rounded-2xl p-5 space-y-2">
              <Phone className="w-5 h-5 text-[#20674F]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#4C5E56]">অফিস ফোন</h3>
              <p className="text-sm font-medium text-[#14221C] tabular-nums">{siteInfo.phone}</p>
            </div>
            <div className="bg-white border border-[#DFD8CC] rounded-2xl p-5 space-y-2">
              <Mail className="w-5 h-5 text-[#C25B36]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#4C5E56]">অফিস ইমেইল</h3>
              <p className="text-sm font-medium text-[#14221C] break-all">{siteInfo.email}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
