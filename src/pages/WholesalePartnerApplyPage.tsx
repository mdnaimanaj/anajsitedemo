import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

export function WholesalePartnerApplyPage() {
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [currentActivities, setCurrentActivities] = useState('');
  const [partnershipInterest, setPartnershipInterest] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [applicationNumber, setApplicationNumber] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/applications/wholesale-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          ownerName,
          phone,
          whatsappNumber,
          address,
          businessType,
          currentActivities,
          partnershipInterest,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'আবেদন জমা দেওয়া যায়নি।');
        return;
      }
      setApplicationNumber(data.applicationNumber);
    } catch {
      setError('সার্ভারে সংযোগ করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  }

  if (applicationNumber) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-8 space-y-5 text-center">
          <CheckCircle2 className="w-12 h-12 text-[#C25B36] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[#14221C]">
            হোলসেল পার্টনার আবেদন জমা হয়েছে
          </h1>
          <div className="bg-[#F4EFE7] border border-[#DFD8CC] rounded-xl p-4">
            <p className="text-xs text-[#4C5E56]">আবেদন নম্বর (Application ID)</p>
            <p className="font-mono-tabular text-lg font-bold text-[#14221C] mt-0.5">
              {applicationNumber}
            </p>
          </div>
          <p className="text-sm text-[#4C5E56] leading-relaxed">
            আমাদের হোলসেল পার্টনারশিপ টিম আপনার ব্যবসায়িক তথ্য যাচাই করে শীঘ্রই হোয়াটসঅ্যাপ বা ফোনে যোগাযোগ করবে।
          </p>
          <Link
            to="/work-with-us"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C25B36] hover:bg-[#A04626]"
          >
            আমাদের সাথে কাজ করুন পাতায় ফিরুন
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <Link
        to="/work-with-us"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4C5E56] hover:text-[#14221C] mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        সুযোগসমূহে ফিরে যান
      </Link>

      <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C25B36]">
            পাইকারি পার্টনারশিপ · WHOLESALE PARTNER
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C] mt-1">
            হোলসেল পার্টনার হওয়ার আবেদন
          </h1>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                প্রতিষ্ঠানের নাম (Business Name) *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                মালিকের নাম (Owner Name) *
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                ফোন নম্বর (Phone) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#C25B36]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                হোয়াটসঅ্যাপ নম্বর (WhatsApp Number) *
              </label>
              <input
                type="tel"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#C25B36]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                ব্যবসার ধরন (Business Type) *
              </label>
              <input
                type="text"
                required
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                placeholder="যেমন: সুপার স্টোর / ডিলার / রেস্তোরাঁ"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                ব্যবসায়িক ঠিকানা (Address) *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              বর্তমান ব্যবসায়িক কার্যক্রম (Current Business Activities)
            </label>
            <textarea
              rows={2}
              value={currentActivities}
              onChange={(e) => setCurrentActivities(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              পার্টনারশিপ আগ্রহ (Partnership Interest)
            </label>
            <textarea
              rows={3}
              value={partnershipInterest}
              onChange={(e) => setPartnershipInterest(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              অতিরিক্ত বার্তা (Additional Message)
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#C25B36]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 rounded-xl text-sm font-semibold text-white bg-[#C25B36] hover:bg-[#A04626] transition-colors disabled:opacity-60"
          >
            {submitting ? 'আবেদন জমা হচ্ছে...' : 'পার্টনারশিপ আবেদন জমা দিন'}
          </button>
        </form>
      </div>
    </div>
  );
}
