import React, { useMemo, useState } from 'react';
import { Building2, Globe, MessageSquare, RotateCcw, Save } from 'lucide-react';
import { SafeImage } from '../SafeImage.tsx';
import {
  AdminButton,
  AdminPageHeader,
  StatusBadge,
  adminInputClass,
  adminTextareaClass,
} from './AdminUI.tsx';
import { normalizeWhatsappPhone } from './adminFormatters.ts';

interface AdminSettingsViewProps {
  mode: 'whatsapp' | 'company' | 'website';
  settings: Record<string, string>;
  savedSettings: Record<string, string>;
  onChangeField: (key: string, value: string) => void;
  onDiscard: () => void;
  onSave: (e: React.FormEvent) => Promise<void>;
}

const SOCIAL_KEYS = ['facebook_url', 'tiktok_url', 'instagram_url', 'linkedin_url'] as const;

function isValidOptionalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  return /^https?:\/\/.+/i.test(trimmed);
}

export function AdminSettingsView({
  mode,
  settings,
  savedSettings,
  onChangeField,
  onDiscard,
  onSave,
}: AdminSettingsViewProps) {
  const [saving, setSaving] = useState(false);

  const isDirty = useMemo(() => {
    const keys = new Set([...Object.keys(settings), ...Object.keys(savedSettings)]);
    for (const k of keys) {
      if ((settings[k] || '') !== (savedSettings[k] || '')) return true;
    }
    return false;
  }, [settings, savedSettings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(e);
    } finally {
      setSaving(false);
    }
  }

  const groceryDigits = normalizeWhatsappPhone(settings.grocery_whatsapp || '');
  const wholesaleDigits = normalizeWhatsappPhone(settings.wholesale_whatsapp || '');

  const headerActions = (
    <>
      {isDirty && (
        <AdminButton type="button" variant="outline" size="sm" onClick={onDiscard} disabled={saving}>
          <RotateCcw className="w-3.5 h-3.5" />
          পরিবর্তন বাতিল
        </AdminButton>
      )}
      <AdminButton type="submit" variant="primary" disabled={saving || !isDirty}>
        <Save className="w-4 h-4" />
        {saving
          ? 'সংরক্ষণ হচ্ছে...'
          : isDirty
            ? 'পরিবর্তন সংরক্ষণ করুন'
            : 'সংরক্ষিত আছে'}
      </AdminButton>
    </>
  );

  /* =========================================================
   * MODE 1: WHATSAPP SETTINGS
   * ========================================================= */
  if (mode === 'whatsapp') {
    return (
      <form onSubmit={handleSubmit} className="space-y-6">
        <AdminPageHeader
          title="হোয়াটসঅ্যাপ অর্ডার রাউটিং সেটিংস"
          description="গ্রোসারি এবং হোলসেল বিভাগের অর্ডারগুলো আলাদা আলাদা ম্যানেজার হোয়াটসঅ্যাপ নম্বরে পাঠানোর কনফিগারেশন।"
          actions={headerActions}
        />

        {isDirty && (
          <div className="px-4 py-2.5 rounded-xl bg-[#FCF8EE] border border-[#D6A342]/45 text-xs font-medium text-[#6B4B0D]">
            অসংরক্ষিত পরিবর্তন রয়েছে — কার্যকর করতে “পরিবর্তন সংরক্ষণ করুন” বাটনে ক্লিক করুন।
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Grocery WhatsApp */}
          <div className="bg-white border border-[#E4DDD2] rounded-2xl p-6 space-y-4 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E1EFE6] text-[#20674F] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#14221C]">
                    গ্রোসারি ম্যানেজার হোয়াটসঅ্যাপ
                  </h2>
                  <p className="text-xs text-[#4C5E56]">
                    /grocery/checkout থেকে আসা সকল অর্ডার এখানে যাবে
                  </p>
                </div>
              </div>
              <StatusBadge
                label={groceryDigits.length >= 8 ? 'সক্রিয়' : 'সেট নেই'}
                tone={groceryDigits.length >= 8 ? 'emerald' : 'gold'}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                হোয়াটসঅ্যাপ নম্বর (দেশ কোডসহ, যেমন: 88017XXXXXXXX)
              </label>
              <input
                type="text"
                value={settings.grocery_whatsapp || ''}
                onChange={(e) => onChangeField('grocery_whatsapp', e.target.value)}
                placeholder="88017XXXXXXXX"
                className={`${adminInputClass} font-mono-tabular`}
              />
              {settings.grocery_whatsapp && groceryDigits.length < 8 ? (
                <p className="text-[11px] text-[#9A3412] mt-1.5 font-medium">
                  অনুগ্রহ করে কমপক্ষে ৮ সংখ্যার বৈধ ফোন নম্বর লিখুন।
                </p>
              ) : (
                <p className="text-[11px] text-[#4C5E56] mt-1.5 tabular-nums">
                  রাউটিং টার্গেট: {groceryDigits.length >= 8 ? `https://wa.me/${groceryDigits}` : 'নম্বর প্রদান করুন'}
                </p>
              )}
            </div>
          </div>

          {/* Wholesale WhatsApp */}
          <div className="bg-white border border-[#E4DDD2] rounded-2xl p-6 space-y-4 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#C25B36]/12 text-[#C25B36] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#14221C]">
                    হোলসেল ম্যানেজার হোয়াটসঅ্যাপ
                  </h2>
                  <p className="text-xs text-[#4C5E56]">
                    /wholesale/checkout থেকে আসা সকল অর্ডার এখানে যাবে
                  </p>
                </div>
              </div>
              <StatusBadge
                label={wholesaleDigits.length >= 8 ? 'সক্রিয়' : 'সেট নেই'}
                tone={wholesaleDigits.length >= 8 ? 'emerald' : 'gold'}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                হোয়াটসঅ্যাপ নম্বর (দেশ কোডসহ, যেমন: 88017XXXXXXXX)
              </label>
              <input
                type="text"
                value={settings.wholesale_whatsapp || ''}
                onChange={(e) => onChangeField('wholesale_whatsapp', e.target.value)}
                placeholder="88017XXXXXXXX"
                className={`${adminInputClass} font-mono-tabular`}
              />
              {settings.wholesale_whatsapp && wholesaleDigits.length < 8 ? (
                <p className="text-[11px] text-[#9A3412] mt-1.5 font-medium">
                  অনুগ্রহ করে কমপক্ষে ৮ সংখ্যার বৈধ ফোন নম্বর লিখুন।
                </p>
              ) : (
                <p className="text-[11px] text-[#4C5E56] mt-1.5 tabular-nums">
                  রাউটিং টার্গেট: {wholesaleDigits.length >= 8 ? `https://wa.me/${wholesaleDigits}` : 'নম্বর প্রদান করুন'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Departmental Contact Channels */}
        <div className="bg-white border border-[#E4DDD2] rounded-2xl p-6 space-y-4 shadow-2xs">
          <h2 className="font-display text-base font-bold text-[#14221C]">
            বিভাগীয় যোগাযোগ তথ্য (Work With Us)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                চাকরি আবেদনের যোগাযোগ
              </label>
              <input
                type="text"
                value={settings.job_contact || ''}
                onChange={(e) => onChangeField('job_contact', e.target.value)}
                className={adminInputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                বিনিয়োগ যোগাযোগ
              </label>
              <input
                type="text"
                value={settings.investment_contact || ''}
                onChange={(e) => onChangeField('investment_contact', e.target.value)}
                className={adminInputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                পার্টনারশিপ যোগাযোগ
              </label>
              <input
                type="text"
                value={settings.partnership_contact || ''}
                onChange={(e) => onChangeField('partnership_contact', e.target.value)}
                className={adminInputClass}
              />
            </div>
          </div>
        </div>
      </form>
    );
  }

  /* =========================================================
   * MODE 2: COMPANY INFORMATION
   * ========================================================= */
  if (mode === 'company') {
    return (
      <form onSubmit={handleSubmit} className="space-y-6">
        <AdminPageHeader
          title="প্রতিষ্ঠানের তথ্য ও সোশ্যাল প্রোফাইল"
          description="ওয়েবসাইটের হেডার, ফুটার ও যোগাযোগ পাতায় প্রদর্শিত প্রতিষ্ঠানের পরিচিতি ও লিংকসমূহ।"
          actions={headerActions}
        />

        {isDirty && (
          <div className="px-4 py-2.5 rounded-xl bg-[#FCF8EE] border border-[#D6A342]/45 text-xs font-medium text-[#6B4B0D]">
            অসংরক্ষিত পরিবর্তন রয়েছে — কার্যকর করতে “পরিবর্তন সংরক্ষণ করুন” বাটনে ক্লিক করুন।
          </div>
        )}

        <div className="bg-white border border-[#E4DDD2] rounded-2xl p-6 space-y-6 shadow-2xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#EFE9DF]">
            <Building2 className="w-4 h-4 text-[#20674F]" />
            <h2 className="font-display text-base font-bold text-[#14221C]">মূল পরিচিতি</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                কোম্পানির নাম
              </label>
              <input
                type="text"
                value={settings.company_name || ''}
                onChange={(e) => onChangeField('company_name', e.target.value)}
                className={adminInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                অফিস ফোন নম্বর
              </label>
              <input
                type="text"
                value={settings.phone || ''}
                onChange={(e) => onChangeField('phone', e.target.value)}
                className={`${adminInputClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                অফিস ইমেইল
              </label>
              <input
                type="email"
                value={settings.email || ''}
                onChange={(e) => onChangeField('email', e.target.value)}
                className={adminInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                লোগো URL (ঐচ্ছিক)
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={settings.logo_url || ''}
                  onChange={(e) => onChangeField('logo_url', e.target.value)}
                  placeholder="https://... বা /uploads/..."
                  className={`${adminInputClass} flex-1`}
                />
                {settings.logo_url && (
                  <div className="w-10 h-10 rounded-xl border border-[#E2DBD0] overflow-hidden bg-[#FAF7F2] shrink-0">
                    <SafeImage
                      src={settings.logo_url}
                      alt="Company logo preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
              {settings.logo_url && !isValidOptionalUrl(settings.logo_url) && (
                <p className="text-[11px] text-[#9A3412] mt-1 font-medium">
                  URL অবশ্যই https://, http:// অথবা / দিয়ে শুরু হতে হবে।
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                অফিস ও শপের ঠিকানা
              </label>
              <textarea
                rows={2}
                value={settings.address || ''}
                onChange={(e) => onChangeField('address', e.target.value)}
                className={adminTextareaClass}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE9DF] space-y-4">
            <h3 className="font-display text-sm font-bold text-[#14221C]">
              অফিসিয়াল সোশ্যাল মিডিয়া লিংক
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SOCIAL_KEYS.map((key) => {
                const labels: Record<(typeof SOCIAL_KEYS)[number], string> = {
                  facebook_url: 'Facebook URL',
                  tiktok_url: 'TikTok URL',
                  instagram_url: 'Instagram URL',
                  linkedin_url: 'LinkedIn URL',
                };
                const val = settings[key] || '';
                return (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                      {labels[key]}
                    </label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={val}
                      onChange={(e) => onChangeField(key, e.target.value)}
                      className={adminInputClass}
                    />
                    {val && !isValidOptionalUrl(val) && (
                      <p className="text-[11px] text-[#9A3412] mt-1 font-medium">
                        বৈধ URL লিখুন (https://...)।
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </form>
    );
  }

  /* =========================================================
   * MODE 3: WEBSITE & ABOUT US SETTINGS
   * ========================================================= */
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <AdminPageHeader
        title="ওয়েবসাইট ও About Us সেটিংস"
        description="পাবলিক ওয়েবসাইটের ‘আমাদের সম্পর্কে’ (About Us) পাতার প্রতিটি অনুচ্ছেদের বিষয়বস্তু সম্পাদনা করুন।"
        actions={headerActions}
      />

      {isDirty && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FCF8EE] border border-[#D6A342]/45 text-xs font-medium text-[#6B4B0D]">
          অসংরক্ষিত পরিবর্তন রয়েছে — কার্যকর করতে “পরিবর্তন সংরক্ষণ করুন” বাটনে ক্লিক করুন।
        </div>
      )}

      <div className="bg-white border border-[#E4DDD2] rounded-2xl p-6 space-y-5 shadow-2xs">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EFE9DF]">
          <Globe className="w-4 h-4 text-[#20674F]" />
          <h2 className="font-display text-base font-bold text-[#14221C]">
            আমাদের সম্পর্কে (About Us) পাতার কনটেন্ট
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {[
            { key: 'about_intro', label: 'প্রতিষ্ঠান পরিচিতি (Introduction)' },
            { key: 'about_history', label: 'প্রতিষ্ঠানের ইতিহাস (History)' },
            { key: 'about_mission', label: 'আমাদের লক্ষ্য (Mission)' },
            { key: 'about_vision', label: 'ভবিষ্যৎ রূপকল্প (Vision)' },
            { key: 'about_grocery', label: 'গ্রোসারি বিভাগ বিবরণ' },
            { key: 'about_wholesale', label: 'হোলসেল বিভাগ বিবরণ' },
            { key: 'about_why_us', label: 'কেন আমাদের বেছে নেবেন' },
          ].map((area) => (
            <div key={area.key}>
              <label className="block text-xs font-semibold text-[#14221C] mb-1.5">
                {area.label}
              </label>
              <textarea
                rows={3}
                value={settings[area.key] || ''}
                onChange={(e) => onChangeField(area.key, e.target.value)}
                className={adminTextareaClass}
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
