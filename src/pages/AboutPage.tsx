import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ArrowRight } from 'lucide-react';
import { useSite } from '../context/SiteContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';

export function AboutPage() {
  const { siteInfo } = useSite();
  const { about } = siteInfo;

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-12 space-y-12">
      {/* Header & Company Introduction */}
      <section className="bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-10 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
          প্রতিষ্ঠান পরিচিতি · About Us
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#14221C]">
          {siteInfo.companyName}
        </h1>
        <p className="text-base text-[#4C5E56] leading-relaxed max-w-3xl">
          {about.intro}
        </p>
      </section>

      {/* Company History, Mission & Vision */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-2.5">
          <p className="text-xs font-bold text-[#20674F]">০১ · HISTORY</p>
          <h2 className="text-lg font-bold text-[#14221C]">আমাদের ইতিহাস</h2>
          <p className="text-sm text-[#4C5E56] leading-relaxed">{about.history}</p>
        </div>

        <div className="bg-[#E1EFE6]/70 border border-[#CFE0D5] rounded-2xl p-6 space-y-2.5">
          <p className="text-xs font-bold text-[#20674F]">০২ · MISSION</p>
          <h2 className="text-lg font-bold text-[#14221C]">আমাদের লক্ষ্য</h2>
          <p className="text-sm text-[#4C5E56] leading-relaxed">{about.mission}</p>
        </div>

        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-2.5">
          <p className="text-xs font-bold text-[#C25B36]">০৩ · VISION</p>
          <h2 className="text-lg font-bold text-[#14221C]">ভবিষ্যৎ রূপকল্প</h2>
          <p className="text-sm text-[#4C5E56] leading-relaxed">{about.vision}</p>
        </div>
      </section>

      {/* Grocery Business & Wholesale Business */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden flex flex-col">
          <div className="aspect-[16/10] bg-[#E1EFE6]">
            <SafeImage
              src="/src/assets/images/grocery_division_card_1797509645269.jpg"
              alt="গ্রোসারি সুপার শপ বিভাগ"
              accent="grocery"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold text-[#14221C]">
                গ্রোসারি সুপার শপ ব্যবসা (Grocery Business)
              </h2>
              <p className="text-sm text-[#4C5E56] leading-relaxed">{about.grocery}</p>
            </div>
            <div>
              <Link
                to="/grocery"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#20674F] hover:underline"
              >
                গ্রোসারি শপ দেখুন <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden flex flex-col">
          <div className="aspect-[16/10] bg-[#F4EFE7]">
            <SafeImage
              src="/src/assets/images/wholesale_division_card_1797509647260.jpg"
              alt="হোলসেল ডিস্ট্রিবিউশন বিভাগ"
              accent="wholesale"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold text-[#14221C]">
                পাইকারি সরবরাহ ব্যবসা (Wholesale Business)
              </h2>
              <p className="text-sm text-[#4C5E56] leading-relaxed">{about.wholesale}</p>
            </div>
            <div>
              <Link
                to="/wholesale"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C25B36] hover:underline"
              >
                হোলসেল ক্যাটালগ দেখুন <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us & Contact Information */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-8 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#14221C]">
            কেন আমাদের বেছে নেবেন (Why Choose Us)
          </h2>
          <p className="text-sm sm:text-base text-[#4C5E56] leading-relaxed">
            {about.whyUs}
          </p>
        </div>

        <div className="lg:col-span-5 bg-[#E1EFE6]/70 border border-[#CFE0D5] rounded-2xl p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#14221C]">
            যোগাযোগের তথ্য
          </h2>
          <div className="space-y-3 text-sm text-[#14221C]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#20674F] shrink-0 mt-1" aria-hidden="true" />
              <span>{siteInfo.address}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#20674F] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{siteInfo.phone}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#20674F] shrink-0" aria-hidden="true" />
              <span>{siteInfo.email}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
