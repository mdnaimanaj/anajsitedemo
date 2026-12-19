import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ShoppingBag, ArrowUpRight, Phone, Mail, MapPin } from 'lucide-react';
import { useSite } from '../context/SiteContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { CartDrawer } from './CartDrawer.tsx';
import { SafeImage } from './SafeImage.tsx';

export function Layout({ children }: { children: React.ReactNode }) {
  const { siteInfo } = useSite();
  const { groceryTotalItems, wholesaleTotalItems, openDrawer } = useCart();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'হোম', to: '/' },
    { label: 'গ্রোসারি শপ', to: '/grocery' },
    { label: 'হোলসেল', to: '/wholesale' },
    { label: 'আমাদের সম্পর্কে', to: '/about' },
    { label: 'যোগাযোগ', to: '/contact' },
  ];

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const isWholesaleRoute = location.pathname.startsWith('/wholesale');
  const activeCartDivision = isWholesaleRoute ? 'wholesale' : 'grocery';
  const activeCartCount = isWholesaleRoute ? wholesaleTotalItems : groceryTotalItems;

  const isAdminRoute = location.pathname.startsWith('/admin');
  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4EFE7] text-[#14221C]">
      {/* Modern 3-Zone Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#DFD8CC]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Identity */}
          <Link
            to="/"
            className="flex items-center gap-2.5 min-w-0 shrink-0 group"
          >
            {siteInfo.logoUrl ? (
              <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#DFD8CC] bg-[#F4EFE7] shrink-0">
                <SafeImage
                  src={siteInfo.logoUrl}
                  alt={siteInfo.companyName}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <span
                className="w-9 h-9 rounded-xl bg-[#20674F] text-white font-display font-bold text-base flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105"
                aria-hidden="true"
              >
                স
              </span>
            )}
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#14221C] whitespace-nowrap truncate max-w-[190px] sm:max-w-[260px]">
              {siteInfo.companyName}
            </span>
          </Link>

          {/* Zone 2: Primary Nav Links */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="প্রধান নেভিগেশন">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                  isActive(item.to)
                    ? 'text-[#20674F] border-[#20674F] font-semibold'
                    : 'text-[#4C5E56] border-transparent hover:text-[#14221C]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Cart Access + Primary Action + Mobile Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            {(groceryTotalItems > 0 || wholesaleTotalItems > 0) && (
              <button
                type="button"
                onClick={() => openDrawer(activeCartDivision)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  isWholesaleRoute
                    ? 'border-[#C25B36]/30 bg-[#C25B36]/10 text-[#A04626] hover:bg-[#C25B36]/15'
                    : 'border-[#20674F]/25 bg-[#E1EFE6] text-[#20674F] hover:bg-[#D2E7D9]'
                }`}
                aria-label="শপিং কার্ট খুলুন"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">{isWholesaleRoute ? 'হোলসেল' : 'গ্রোসারি'}</span>
                <span className="font-mono-tabular">({activeCartCount})</span>
              </button>
            )}

            <Link
              to="/work-with-us"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#20674F] hover:bg-[#174D3B] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              আমাদের সাথে কাজ করুন
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#14221C] hover:bg-[#F4EFE7] transition-colors"
              aria-label="মেনু খুলুন"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DFD8CC] bg-white px-4 py-4 space-y-1.5 shadow-lg">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive(item.to)
                    ? 'bg-[#E1EFE6] text-[#20674F] font-semibold'
                    : 'text-[#14221C] hover:bg-[#F4EFE7]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/terms"
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive('/terms')
                  ? 'bg-[#E1EFE6] text-[#20674F] font-semibold'
                  : 'text-[#14221C] hover:bg-[#F4EFE7]'
              }`}
            >
              শর্তাবলী ও নীতিমালা
            </Link>
            <div className="pt-2">
              <Link
                to="/work-with-us"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center px-4 py-3 rounded-xl text-sm font-semibold text-white bg-[#20674F] hover:bg-[#174D3B] transition-colors"
              >
                আমাদের সাথে কাজ করুন
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <CartDrawer />

      {/* Modern Footer */}
      <footer className="bg-[#14221C] text-[#E1EFE6] border-t border-[#20352C]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#20674F] text-[#D6A342] font-display font-bold flex items-center justify-center">
                স
              </span>
              <h2 className="font-display text-lg font-bold text-white">
                {siteInfo.companyName}
              </h2>
            </div>
            <p className="text-sm text-[#B7C9C0] leading-relaxed max-w-md">
              দৈনন্দিন পারিবারিক গ্রোসারি সুপার শপ এবং ব্যবসায়িক পাইকারি সরবরাহের বিশ্বস্ত সমন্বিত প্ল্যাটফর্ম। প্রতিটি অর্ডার সরাসরি বিভাগীয় ম্যানেজারের সাথে হোয়াটসঅ্যাপে নিশ্চিত হয়।
            </p>
            <div className="pt-2 text-xs text-[#9DB3A8] space-y-2">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#D6A342] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{siteInfo.address}</span>
              </p>
              <p className="flex items-center gap-2 tabular-nums">
                <Phone className="w-4 h-4 text-[#D6A342] shrink-0" aria-hidden="true" />
                <span>{siteInfo.phone}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#D6A342] shrink-0" aria-hidden="true" />
                <span>{siteInfo.email}</span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D6A342]">
              ব্যবসায়িক বিভাগ
            </h3>
            <ul className="space-y-2.5 text-sm text-[#C8D8D0]">
              <li>
                <Link to="/grocery" className="hover:text-white transition-colors">
                  গ্রোসারি সুপার শপ
                </Link>
              </li>
              <li>
                <Link to="/wholesale" className="hover:text-white transition-colors">
                  হোলসেল ডিস্ট্রিবিউশন
                </Link>
              </li>
              <li>
                <Link to="/grocery/checkout" className="hover:text-white transition-colors">
                  গ্রোসারি চেকআউট
                </Link>
              </li>
              <li>
                <Link to="/wholesale/checkout" className="hover:text-white transition-colors">
                  হোলসেল চেকআউট
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D6A342]">
              প্রতিষ্ঠান ও যোগাযোগ
            </h3>
            <ul className="space-y-2.5 text-sm text-[#C8D8D0]">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  আমাদের সম্পর্কে
                </Link>
              </li>
              <li>
                <Link to="/work-with-us" className="hover:text-white transition-colors">
                  আমাদের সাথে কাজ করুন
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  যোগাযোগের ঠিকানা
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  শর্তাবলী ও নীতিমালা
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  অ্যাডমিন প্যানেল
                </Link>
              </li>
            </ul>

            {(siteInfo.socialLinks.facebook || siteInfo.socialLinks.tiktok || siteInfo.socialLinks.instagram) && (
              <div className="pt-3 flex flex-wrap gap-3 text-xs">
                {siteInfo.socialLinks.facebook && (
                  <a
                    href={siteInfo.socialLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#E1EFE6] hover:text-[#D6A342] transition-colors"
                  >
                    Facebook <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
                {siteInfo.socialLinks.tiktok && (
                  <a
                    href={siteInfo.socialLinks.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#E1EFE6] hover:text-[#D6A342] transition-colors"
                  >
                    TikTok <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
                {siteInfo.socialLinks.instagram && (
                  <a
                    href={siteInfo.socialLinks.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#E1EFE6] hover:text-[#D6A342] transition-colors"
                  >
                    Instagram <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[#20352C]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9DB3A8]">
            <p>© {new Date().getFullYear()} {siteInfo.companyName}। সর্বস্বত্ব সংরক্ষিত।</p>
            <p>সকল অর্ডার সংশ্লিষ্ট বিভাগীয় ম্যানেজারের মাধ্যমে হোয়াটসঅ্যাপে চূড়ান্ত হয়।</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
