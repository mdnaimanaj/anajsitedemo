import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useSite } from '../../context/SiteContext.tsx';
import { SafeImage } from '../SafeImage.tsx';
import { AdminButton, adminInputClass } from './AdminUI.tsx';

interface AdminAuthViewProps {
  needsSetup: boolean;
  hasEnvPasscode: boolean;
  loginUsername: string;
  setLoginUsername: (val: string) => void;
  loginEmail: string;
  setLoginEmail: (val: string) => void;
  loginPassword: string;
  setLoginPassword: (val: string) => void;
  authError: string;
  authSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function AdminAuthView({
  needsSetup,
  hasEnvPasscode,
  loginUsername,
  setLoginUsername,
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  authError,
  authSubmitting,
  onSubmit,
}: AdminAuthViewProps) {
  const { siteInfo } = useSite();

  return (
    <div className="min-h-screen bg-[#F4EFE7] flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C5E56] hover:text-[#20674F] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          মূল ওয়েবসাইটে ফিরে যান
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <div className="bg-white border border-[#E2DBD0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            {siteInfo.logoUrl ? (
              <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#E2DBD0] bg-[#F4EFE7] shrink-0">
                <SafeImage
                  src={siteInfo.logoUrl}
                  alt={siteInfo.companyName}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#20674F] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#20674F] truncate">
                {siteInfo.companyName}
              </p>
              <p className="text-xs text-[#4C5E56]">অ্যাডমিন ম্যানেজমেন্ট কনসোল</p>
            </div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-[#EFE9DF]">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#14221C]">
              {needsSetup ? 'প্রথমবার অ্যাডমিন অ্যাকাউন্ট সেটআপ' : 'অ্যাডমিন প্যানেলে লগইন'}
            </h1>
            <p className="text-xs sm:text-sm text-[#4C5E56] leading-relaxed">
              {needsSetup
                ? 'এখনও কোনো অ্যাডমিন অ্যাকাউন্ট তৈরি হয়নি। নিরাপদ পাসওয়ার্ড সেট করে ড্যাশবোর্ডের নিয়ন্ত্রণ নিন।'
                : hasEnvPasscode
                  ? 'সার্ভারের নির্ধারিত অ্যাডমিন পাসকোড ব্যবহার করে নিরাপদে প্রবেশ করুন।'
                  : 'আপনার অ্যাডমিন ইউজারনেম ও পাসওয়ার্ড দিয়ে প্রবেশ করুন।'}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FDF2EE] border border-[#C25B36]/30 text-xs sm:text-sm font-medium text-[#9A3412]"
            >
              {authError}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            {!hasEnvPasscode && (
              <div>
                <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                  ইউজারনেম (Username) <span className="text-[#C25B36]">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className={adminInputClass}
                />
              </div>
            )}

            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                  ইমেইল ঠিকানা (ঐচ্ছিক)
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="admin@company.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className={adminInputClass}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                {hasEnvPasscode ? 'অ্যাডমিন পাসকোড' : 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)'}{' '}
                <span className="text-[#C25B36]">*</span>
              </label>
              <input
                type="password"
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                minLength={needsSetup ? 8 : 1}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className={adminInputClass}
              />
            </div>

            <AdminButton
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 h-11"
            >
              <Lock className="w-4 h-4" />
              {authSubmitting
                ? 'যাচাই করা হচ্ছে...'
                : needsSetup
                  ? 'অ্যাডমিন অ্যাকাউন্ট সংরক্ষণ করুন'
                  : 'নিরাপদ লগইন করুন'}
            </AdminButton>
          </form>
        </div>
      </div>

      <p className="text-center text-xs text-[#4C5E56]">
        সেশন টোকেন শুধুমাত্র ব্রাউজার মেমোরিতে নিরাপদভাবে সংরক্ষিত থাকে।
      </p>
    </div>
  );
}
