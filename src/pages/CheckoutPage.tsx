import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, MessageCircle, ShoppingBag, Copy, Check } from 'lucide-react';
import type { BusinessType, OrderConfirmation } from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';

interface CheckoutPageProps {
  businessType: BusinessType;
}

export function CheckoutPage({ businessType }: CheckoutPageProps) {
  const isGrocery = businessType === 'grocery';
  const { groceryCart, wholesaleCart, clearCart } = useCart();
  const items = isGrocery ? groceryCart : wholesaleCart;

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Stable idempotency key per checkout session to block duplicate clicks
  const idempotencyKey = useMemo(() => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${businessType}-${crypto.randomUUID()}`;
    }
    return `${businessType}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }, [businessType]);

  const hiddenWaAnchorRef = useRef<HTMLAnchorElement | null>(null);

  const accentBg = isGrocery
    ? 'bg-[#20674F] hover:bg-[#174D3B]'
    : 'bg-[#C25B36] hover:bg-[#A04626]';
  const accentText = isGrocery ? 'text-[#20674F]' : 'text-[#C25B36]';
  const catalogPath = isGrocery ? '/grocery' : '/wholesale';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || confirmation) return;

    setError('');
    if (items.length === 0) {
      setError('অর্ডার করার জন্য কার্টে কমপক্ষে একটি পণ্য থাকতে হবে।');
      return;
    }
    if (fullName.trim().length < 2) {
      setError('অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।');
      return;
    }
    if (phone.replace(/[^\d+]/g, '').length < 7) {
      setError('অনুগ্রহ করে একটি সঠিক মোবাইল নম্বর লিখুন।');
      return;
    }
    if (address.trim().length < 5) {
      setError('অনুগ্রহ করে আপনার ডেলিভারির সম্পূর্ণ ঠিকানা লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessType,
          customerName: fullName.trim(),
          customerPhone: phone.trim(),
          customerAddress: address.trim(),
          notes: notes.trim(),
          idempotencyKey,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        // Order was NOT saved in SQLite — do NOT open WhatsApp and do NOT show confirmation
        setError(data.error || 'অর্ডার সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        setSubmitting(false);
        return;
      }

      const confirmed = data as OrderConfirmation;
      clearCart(businessType);
      setConfirmation(confirmed);

      setTimeout(() => {
        hiddenWaAnchorRef.current?.click();
      }, 150);
    } catch {
      setError('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyOrderNumber() {
    if (!confirmation) return;
    navigator.clipboard?.writeText(confirmation.orderNumber).then(() => {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    });
  }

  if (confirmation) {
    const safeWhatsappUrl = confirmation.whatsappUrl.startsWith('https://wa.me/')
      ? confirmation.whatsappUrl
      : 'https://wa.me/';

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <a
          ref={hiddenWaAnchorRef}
          href={safeWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden"
          aria-hidden="true"
        >
          WhatsApp
        </a>

        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="w-9 h-9 text-[#20674F] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className={`text-xs font-semibold ${accentText}`}>
                {isGrocery ? 'গ্রোসারি অর্ডার সংরক্ষিত হয়েছে' : 'হোলসেল অর্ডার সংরক্ষিত হয়েছে'}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#14221C] mt-1">
                আপনার অর্ডার সফলভাবে রেকর্ড করা হয়েছে
              </h1>
            </div>
          </div>

          <div className="bg-[#F4EFE7] border border-[#DFD8CC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#4C5E56]">অর্ডার আইডি (Order ID)</p>
              <p className="font-mono-tabular text-lg font-bold text-[#14221C] mt-0.5">
                {confirmation.orderNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyOrderNumber}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#DFD8CC] rounded-xl text-xs font-semibold text-[#14221C] hover:bg-[#E1EFE6] transition-colors self-start sm:self-center"
            >
              {copiedId ? <Check className="w-3.5 h-3.5 text-[#20674F]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId ? 'কপি হয়েছে' : 'আইডি কপি করুন'}
            </button>
          </div>

          <div className="bg-[#E1EFE6] border border-[#CFE0D5] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold text-[#20674F] flex items-center gap-2">
              <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              পরবর্তী জরুরি ধাপ: হোয়াটসঅ্যাপে Send চাপুন
            </h2>
            <p className="text-sm text-[#14221C] leading-relaxed">
              আপনার অর্ডারটি আমাদের সিস্টেমে সংরক্ষিত হয়েছে, তবে হোয়াটসঅ্যাপে বার্তাটি স্বয়ংক্রিয়ভাবে পাঠানো হয় না। নিচের বাটনে ক্লিক করে হোয়াটসঅ্যাপ ওপেন করুন এবং <strong>Send (সেন্ড)</strong> বাটনে চাপুন যাতে সরাসরি{' '}
              {isGrocery ? 'গ্রোসারি ম্যানেজারের' : 'হোলসেল ম্যানেজারের'} কাছে আপনার অর্ডার পৌঁছে যায়।
            </p>
            {!confirmation.destinationConfigured && (
              <p className="text-xs text-[#20674F]">
                দ্রষ্টব্য: অ্যাডমিন প্যানেল থেকে ম্যানেজারের নম্বর যুক্ত না থাকলে হোয়াটসঅ্যাপ ওপেন হলে কাঙ্ক্ষিত কন্টাক্ট নির্বাচন করে মেসেজটি পাঠান।
              </p>
            )}
            <div className="pt-1">
              <a
                href={safeWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold text-white transition-colors ${accentBg}`}
              >
                হোয়াটসঅ্যাপ খুলুন এবং Send চাপুন
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#14221C]">অর্ডারকৃত পণ্যের তালিকা</h3>
            <ul className="divide-y divide-[#EFE9DF] border border-[#DFD8CC] rounded-xl bg-white">
              {confirmation.items.map((item, idx) => (
                <li key={idx} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="font-semibold text-[#14221C]">{item.productName}</span>
                    <span className="text-xs text-[#4C5E56] block">একক: {item.unit}</span>
                  </div>
                  <span className="font-mono-tabular font-semibold text-[#14221C] shrink-0">
                    পরিমাণ: {item.quantity}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFE9DF]">
            <Link
              to={catalogPath}
              className="text-sm font-semibold text-[#20674F] hover:underline inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              ক্যাটালগে ফিরে যান
            </Link>
            <Link
              to="/"
              className="text-sm font-medium text-[#4C5E56] hover:text-[#14221C]"
            >
              হোমপেজে যান
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <Link
          to={catalogPath}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4C5E56] hover:text-[#14221C] mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          {isGrocery ? 'গ্রোসারি ক্যাটালগে ফিরে যান' : 'হোলসেল ক্যাটালগে ফিরে যান'}
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C]">
          {isGrocery ? 'গ্রোসারি অর্ডার চেকআউট' : 'হোলসেল অর্ডার চেকআউট'}
        </h1>
        <p className="mt-1.5 text-sm text-[#4C5E56]">
          আপনার তথ্য পূরণ করে অর্ডার জমা দিন। অর্ডার সংরক্ষিত হওয়ার পর সরাসরি{' '}
          {isGrocery ? 'গ্রোসারি ম্যানেজারের' : 'হোলসেল ম্যানেজারের'} হোয়াটসঅ্যাপে পাঠানো হবে।
        </p>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-[#DFD8CC] rounded-2xl p-12 text-center max-w-xl mx-auto">
          <ShoppingBag className="w-12 h-12 text-[#20674F]/40 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#14221C]">
            {isGrocery ? 'আপনার গ্রোসারি কার্ট খালি' : 'আপনার হোলসেল কার্ট খালি'}
          </h2>
          <p className="text-sm text-[#4C5E56] mt-1">
            চেকআউট করার আগে অনুগ্রহ করে ক্যাটালগ থেকে প্রয়োজনীয় পণ্য নির্বাচন করুন।
          </p>
          <Link
            to={catalogPath}
            className={`mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors ${accentBg}`}
          >
            পণ্য নির্বাচন করুন
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white border border-[#DFD8CC] rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="text-lg font-bold text-[#14221C] pb-3 border-b border-[#EFE9DF]">
              ক্রেতার তথ্য
            </h2>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="fullName" className="block text-sm font-semibold text-[#14221C] mb-1.5">
                সম্পূর্ণ নাম (Full Name) <span className="text-red-600">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="আপনার সম্পূর্ণ নাম লিখুন"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm text-[#14221C] focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-semibold text-[#14221C] mb-1.5">
                মোবাইল নম্বর (Mobile Number) <span className="text-red-600">*</span>
              </label>
              <input
                id="phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="উদাহরণ: 017XXXXXXXX"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm text-[#14221C] tabular-nums focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>

            <div>
              <label htmlFor="address" className="block text-sm font-semibold text-[#14221C] mb-1.5">
                সম্পূর্ণ ঠিকানা (Full Address) <span className="text-red-600">*</span>
              </label>
              <textarea
                id="address"
                required
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="বাড়ি/দোকানের নাম, রোড, এলাকা ও জেলার নাম লিখুন"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm text-[#14221C] focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>

            <div>
              <label htmlFor="notes" className="block text-sm font-semibold text-[#14221C] mb-1.5">
                অতিরিক্ত নোট (Additional Notes — ঐচ্ছিক)
              </label>
              <textarea
                id="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ডেলিভারি সময় বা পণ্য সম্পর্কে কোনো বিশেষ নির্দেশনা থাকলে লিখুন"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm text-[#14221C] focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>

            <div className="pt-2 space-y-3">
              <p className="text-xs text-[#4C5E56] leading-relaxed">
                অর্ডার জমা দেওয়ার মাধ্যমে আপনি আমাদের{' '}
                <Link to="/terms" className="underline text-[#14221C] font-medium">
                  শর্তাবলী ও নীতিমালা
                </Link>{' '}
                মেনে নিচ্ছেন। চূড়ান্ত মূল্য ও ডেলিভারি সময় ম্যানেজারের সাথে হোয়াটসঅ্যাপে নির্ধারিত হবে।
              </p>
              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 px-5 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed shadow-xs ${accentBg}`}
              >
                {submitting
                  ? 'অর্ডার সংরক্ষণ করা হচ্ছে...'
                  : isGrocery
                    ? 'অর্ডার সংরক্ষণ করুন এবং গ্রোসারি হোয়াটসঅ্যাপে পাঠান'
                    : 'অর্ডার সংরক্ষণ করুন এবং হোলসেল হোয়াটসঅ্যাপে পাঠান'}
              </button>
            </div>
          </form>

          <aside className="lg:col-span-5 bg-white border border-[#DFD8CC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DF]">
              <h2 className="text-base font-bold text-[#14221C]">
                নির্বাচিত পণ্য ({items.length})
              </h2>
              <span className="text-xs font-medium text-[#4C5E56]">মূল্য আলোচনাসাপেক্ষ</span>
            </div>

            <ul className="divide-y divide-[#EFE9DF]">
              {items.map((item) => (
                <li key={item.productId} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#14221C] truncate">{item.name}</p>
                    <p className="text-xs text-[#4C5E56]">একক: {item.unit}</p>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-[#14221C] shrink-0">
                    x {item.quantity}
                  </span>
                </li>
              ))}
            </ul>

            <div className="bg-[#E1EFE6]/70 border border-[#CFE0D5] rounded-xl p-4 text-xs text-[#14221C] leading-relaxed">
              আমাদের প্ল্যাটফর্মে কোনো অনলাইন পেমেন্ট নেওয়া হয় না এবং পণ্যের মূল্য প্রদর্শন করা হয় না। সংশ্লিষ্ট ম্যানেজার আপনার অর্ডার পর্যালোচনা করে হোয়াটসঅ্যাপে চূড়ান্ত দর জানাবেন।
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
