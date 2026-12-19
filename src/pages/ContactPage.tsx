import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Clock,
  ExternalLink,
  Handshake,
  Mail,
  MapPin,
  Phone,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useSite } from '../context/SiteContext.tsx';

export function ContactPage() {
  const { siteInfo } = useSite();

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <header className="bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-10 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
          যোগাযোগ · CONTACT INFORMATION
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#14221C]">
          আমাদের সাথে যোগাযোগ করুন
        </h1>
        <p className="text-sm sm:text-base text-[#4C5E56] max-w-2xl leading-relaxed">
          {siteInfo.companyName}-এর গ্রোসারি সুপার শপ, হোলসেল ডিস্ট্রিবিউশন, ক্যারিয়ার কিংবা ব্যবসায়িক অংশীদারিত্ব সংক্রান্ত যেকোনো তথ্যের জন্য নিচের মাধ্যমে যোগাযোগ করুন।
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#E1EFE6] text-[#20674F] flex items-center justify-center">
            <MapPin className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[#14221C]">অফিস ও শপের ঠিকানা</h2>
          <p className="text-sm text-[#4C5E56] leading-relaxed">{siteInfo.address}</p>
        </div>

        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#E1EFE6] text-[#20674F] flex items-center justify-center">
            <Phone className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[#14221C]">অফিস ফোন</h2>
          <p className="text-sm text-[#14221C] font-medium tabular-nums">{siteInfo.phone}</p>
        </div>

        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#C25B36]/15 text-[#C25B36] flex items-center justify-center">
            <Mail className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[#14221C]">সাধারণ ইমেইল</h2>
          <p className="text-sm text-[#14221C] font-medium break-all">{siteInfo.email}</p>
        </div>

        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#D6A342]/20 text-[#8F6516] flex items-center justify-center">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[#14221C]">অফিস সময়</h2>
          <p className="text-sm text-[#4C5E56] leading-relaxed">
            শনিবার – বৃহস্পতিবার
            <br />
            সকাল ৯:০০ টা – রাত ৮:০০ টা
          </p>
        </div>
      </div>

      {/* Department Contacts & Direct Ordering Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#14221C]">
            বিভাগীয় যোগাযোগ ও আবেদন
          </h2>
          <div className="divide-y divide-[#EFE9DF]">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Briefcase className="w-4 h-4 text-[#20674F] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#14221C]">মানবসম্পদ ও চাকরি (Careers)</p>
                  <p className="text-xs text-[#4C5E56]">{siteInfo.jobContact}</p>
                </div>
              </div>
              <Link
                to="/work-with-us/career"
                className="text-xs font-semibold text-[#20674F] hover:underline inline-flex items-center gap-1"
              >
                আবেদন ফর্ম <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-[#8F6516] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#14221C]">বিনিয়োগ ও শেয়ারহোল্ডার ডেস্ক</p>
                  <p className="text-xs text-[#4C5E56]">{siteInfo.investmentContact}</p>
                </div>
              </div>
              <Link
                to="/work-with-us/invest"
                className="text-xs font-semibold text-[#8F6516] hover:underline inline-flex items-center gap-1"
              >
                প্রস্তাব জমা দিন <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Handshake className="w-4 h-4 text-[#C25B36] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#14221C]">হোলসেল পার্টনারশিপ</p>
                  <p className="text-xs text-[#4C5E56]">{siteInfo.partnershipContact}</p>
                </div>
              </div>
              <Link
                to="/work-with-us/wholesale-partner"
                className="text-xs font-semibold text-[#C25B36] hover:underline inline-flex items-center gap-1"
              >
                পার্টনার আবেদন <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {(siteInfo.socialLinks.facebook || siteInfo.socialLinks.tiktok || siteInfo.socialLinks.instagram || siteInfo.socialLinks.linkedin) && (
            <div className="pt-4 border-t border-[#EFE9DF] flex flex-wrap gap-3">
              {siteInfo.socialLinks.facebook && (
                <a
                  href={siteInfo.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E1EFE6] text-[#20674F] text-xs font-semibold"
                >
                  Facebook Page <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {siteInfo.socialLinks.tiktok && (
                <a
                  href={siteInfo.socialLinks.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14221C] text-[#D6A342] text-xs font-semibold"
                >
                  TikTok <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {siteInfo.socialLinks.instagram && (
                <a
                  href={siteInfo.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4EFE7] text-[#14221C] text-xs font-semibold"
                >
                  Instagram <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {siteInfo.socialLinks.linkedin && (
                <a
                  href={siteInfo.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4EFE7] text-[#14221C] text-xs font-semibold"
                >
                  LinkedIn <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#E1EFE6]/65 border border-[#CFE0D5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-[#14221C]">
              হোয়াটসঅ্যাপে পণ্য অর্ডার করতে চান?
            </h2>
            <p className="text-sm text-[#4C5E56] leading-relaxed">
              ক্রেতার গোপনীয়তা ও সুরক্ষার জন্য বিভাগীয় ম্যানেজারদের নম্বর সরাসরি প্রকাশ করা হয় না। গ্রোসারি অথবা হোলসেল ক্যাটালগ থেকে পণ্য কার্টে যোগ করে অর্ডার সাবমিট করলে স্বয়ংক্রিয়ভাবে সংশ্লিষ্ট ম্যানেজারের হোয়াটসঅ্যাপ ওপেন হবে।
            </p>
          </div>

          <div className="space-y-2.5">
            <Link
              to="/grocery"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[#20674F] hover:bg-[#174D3B] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              গ্রোসারি শপে অর্ডার করুন
            </Link>
            <Link
              to="/wholesale"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[#C25B36] hover:bg-[#A04626] transition-colors"
            >
              <Store className="w-4 h-4" />
              হোলসেল বিভাগে অর্ডার করুন
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
