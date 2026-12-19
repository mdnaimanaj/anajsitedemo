import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Building2, Handshake } from 'lucide-react';
import { useSite } from '../context/SiteContext.tsx';

export function WorkWithUsPage() {
  const { siteInfo } = useSite();

  const opportunities = [
    {
      kicker: 'সুযোগ ০১ · CAREER',
      title: 'আমাদের প্রতিষ্ঠানে যোগ দিন (Join Our Company)',
      description:
        'বিক্রয়, ওয়্যারহাউস ম্যানেজমেন্ট, ডেলিভারি অপারেশন এবং প্রশাসনিক বিভাগে দক্ষ ও পরিশ্রমী কর্মীদের জন্য ক্যারিয়ার গড়ার সুযোগ।',
      cta: 'চাকরির আবেদন করুন',
      to: '/work-with-us/career',
      contact: siteInfo.jobContact,
      icon: Briefcase,
      iconBg: 'text-[#20674F] bg-[#E1EFE6]',
      btnBg: 'bg-[#20674F] hover:bg-[#174D3B]',
    },
    {
      kicker: 'সুযোগ ০২ · INVESTMENT',
      title: 'শেয়ারহোল্ডার বা বিনিয়োগকারী হোন (Become a Shareholder / Investor)',
      description:
        'আমাদের সুপার শপ ও হোলসেল ডিস্ট্রিবিউশন নেটওয়ার্ক সম্প্রসারণে অংশীদার হিসেবে বিনিয়োগ প্রস্তাব জমা দিন। প্রতিটি প্রস্তাব আনুষ্ঠানিক পর্যালোচনার মাধ্যমে বিবেচিত হয়।',
      cta: 'বিনিয়োগ প্রস্তাব জমা দিন',
      to: '/work-with-us/invest',
      contact: siteInfo.investmentContact,
      icon: Building2,
      iconBg: 'text-[#8F6516] bg-[#D6A342]/20',
      btnBg: 'bg-[#14221C] hover:bg-[#243A30]',
    },
    {
      kicker: 'সুযোগ ০৩ · WHOLESALE PARTNER',
      title: 'হোলসেল পার্টনার হোন (Become a Wholesale Partner)',
      description:
        'আপনার মুদি দোকান, সুপার স্টোর, হোটেল বা আঞ্চলিক ডিস্ট্রিবিউশন ব্যবসার জন্য সরাসরি আমাদের পাইকারি সরবরাহ নেটওয়ার্কের অংশীদার হোন।',
      cta: 'পার্টনারশিপের আবেদন করুন',
      to: '/work-with-us/wholesale-partner',
      contact: siteInfo.partnershipContact,
      icon: Handshake,
      iconBg: 'text-[#C25B36] bg-[#C25B36]/15',
      btnBg: 'bg-[#C25B36] hover:bg-[#A04626]',
    },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <header className="bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-10 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
          ক্যারিয়ার ও ব্যবসায়িক অংশীদারিত্ব · Work With Us
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#14221C]">
          আমাদের সাথে কাজ করুন
        </h1>
        <p className="text-base text-[#4C5E56] leading-relaxed max-w-2xl">
          কর্মসংস্থান, বিনিয়োগ কিংবা পাইকারি ব্যবসায়িক অংশীদারিত্ব—আপনার আগ্রহ অনুযায়ী নিচের উপযুক্ত বিভাগ নির্বাচন করে আবেদন ফরম পূরণ করুন।
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {opportunities.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.to}
              className="bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="space-y-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.iconBg}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#4C5E56]">{item.kicker}</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#14221C] leading-snug">
                    {item.title}
                  </h2>
                </div>
                <p className="text-sm text-[#4C5E56] leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="pt-4 border-t border-[#EFE9DF] space-y-3">
                {item.contact && (
                  <p className="text-xs text-[#4C5E56] truncate">
                    যোগাযোগ: {item.contact}
                  </p>
                )}
                <Link
                  to={item.to}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap ${item.btnBg}`}
                >
                  {item.cta}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
