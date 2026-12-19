import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

export function InvestApplyPage() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [investmentInterest, setInvestmentInterest] = useState('');
  const [proposedAmount, setProposedAmount] = useState('');
  const [businessExperience, setBusinessExperience] = useState('');
  const [investmentProposal, setInvestmentProposal] = useState('');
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
      const res = await fetch('/api/applications/investor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          address,
          email,
          investmentInterest,
          proposedAmount,
          businessExperience,
          investmentProposal,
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
          <CheckCircle2 className="w-12 h-12 text-[#20674F] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[#14221C]">
            বিনিয়োগ প্রস্তাব সফলভাবে সংরক্ষিত হয়েছে
          </h1>
          <div className="bg-[#F4EFE7] border border-[#DFD8CC] rounded-xl p-4">
            <p className="text-xs text-[#4C5E56]">আবেদন নম্বর (Application ID)</p>
            <p className="font-mono-tabular text-lg font-bold text-[#14221C] mt-0.5">
              {applicationNumber}
            </p>
          </div>
          <p className="text-sm text-[#4C5E56] leading-relaxed">
            আপনার বিনিয়োগ প্রস্তাবটি প্রতিষ্ঠানের পরিচালনা পর্ষদ কর্তৃক আনুষ্ঠানিকভাবে পর্যালোচনা করা হবে এবং পরবর্তী বৈঠকের জন্য যোগাযোগ করা হবে।
          </p>
          <Link
            to="/work-with-us"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#14221C] hover:bg-[#243A30]"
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
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8F6516]">
            বিনিয়োগ ও শেয়ারহোল্ডার · SHAREHOLDER / INVESTOR
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C] mt-1">
            শেয়ারহোল্ডার বা বিনিয়োগকারী হওয়ার আবেদন
          </h1>
        </div>

        <div className="bg-[#D6A342]/15 border border-[#D6A342]/40 rounded-xl p-4 text-xs sm:text-sm text-[#14221C] leading-relaxed">
          গুরুত্বপূর্ণ নীতিমালা: এই ফর্মের মাধ্যমে কোনো নির্দিষ্ট মুনাফা বা মালিকানার শতাংশের নিশ্চয়তা প্রদান করা হয় না। সকল বিনিয়োগ প্রস্তাব প্রতিষ্ঠানের আনুষ্ঠানিক পর্যালোচনা, আইনি যাচাই এবং লিখিত চুক্তির ওপর নির্ভরশীল।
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
                নাম (Name) *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                ফোন নম্বর (Phone) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                ইমেইল (Email) *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                ঠিকানা (Address) *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                বিনিয়োগের আগ্রহ (Investment Interest) *
              </label>
              <input
                type="text"
                required
                value={investmentInterest}
                onChange={(e) => setInvestmentInterest(e.target.value)}
                placeholder="যেমন: গ্রোসারি শাখা / হোলসেল ডিপো"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                প্রস্তাবিত বিনিয়োগ পরিমাণ (Proposed Amount — BDT) *
              </label>
              <input
                type="text"
                required
                value={proposedAmount}
                onChange={(e) => setProposedAmount(e.target.value)}
                placeholder="যেমন: ১০ লক্ষ টাকা"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              ব্যবসায়িক অভিজ্ঞতা (Business Experience)
            </label>
            <textarea
              rows={2}
              value={businessExperience}
              onChange={(e) => setBusinessExperience(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              বিনিয়োগ প্রস্তাবের বিবরণ (Investment Proposal) *
            </label>
            <textarea
              rows={4}
              required
              value={investmentProposal}
              onChange={(e) => setInvestmentProposal(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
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
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 rounded-xl text-sm font-semibold text-white bg-[#14221C] hover:bg-[#243A30] transition-colors disabled:opacity-60"
          >
            {submitting ? 'প্রস্তাব জমা হচ্ছে...' : 'বিনিয়োগ প্রস্তাব জমা দিন'}
          </button>
        </form>
      </div>
    </div>
  );
}
