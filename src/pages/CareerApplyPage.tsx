import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Upload } from 'lucide-react';

export function CareerApplyPage() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [position, setPosition] = useState('');
  const [education, setEducation] = useState('');
  const [experience, setExperience] = useState('');
  const [message, setMessage] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [applicationNumber, setApplicationNumber] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('fullName', fullName);
      formData.append('phone', phone);
      formData.append('address', address);
      formData.append('email', email);
      formData.append('position', position);
      formData.append('education', education);
      formData.append('experience', experience);
      formData.append('message', message);
      if (cvFile) {
        formData.append('cv', cvFile);
      }

      const res = await fetch('/api/applications/career', {
        method: 'POST',
        body: formData,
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
            চাকরির আবেদন সফলভাবে জমা হয়েছে
          </h1>
          <div className="bg-[#F4EFE7] border border-[#DFD8CC] rounded-xl p-4">
            <p className="text-xs text-[#4C5E56]">আবেদন নম্বর (Application ID)</p>
            <p className="font-mono-tabular text-lg font-bold text-[#14221C] mt-0.5">
              {applicationNumber}
            </p>
          </div>
          <p className="text-sm text-[#4C5E56] leading-relaxed">
            আমাদের মানবসম্পদ বিভাগ আপনার আবেদন ও সিভি পর্যালোচনা করে উপযুক্ত মনে হলে আপনার ফোনে বা ইমেইলে যোগাযোগ করবে।
          </p>
          <Link
            to="/work-with-us"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#20674F] hover:bg-[#174D3B]"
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
          <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
            ক্যারিয়ার আবেদন · JOIN OUR COMPANY
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#14221C] mt-1">
            আমাদের প্রতিষ্ঠানে চাকরির আবেদন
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
                সম্পূর্ণ নাম (Full Name) *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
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
                আগ্রহের পদবি (Position) *
              </label>
              <input
                type="text"
                required
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="যেমন: সেলস অ্যাসোসিয়েট / ওয়্যারহাউস সুপারভাইজার"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                শিক্ষাগত যোগ্যতা (Education)
              </label>
              <input
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#14221C] mb-1">
                অভিজ্ঞতা (Experience)
              </label>
              <input
                type="text"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="যেমন: ২ বছর রিটেল বা হোলসেল"
                className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              সিভি আপলোড (CV Upload — PDF, DOC, DOCX, সর্বোচ্চ ৫MB)
            </label>
            <label className="flex items-center gap-3 px-4 py-3 bg-[#F4EFE7]/60 border border-dashed border-[#C7BEAE] rounded-xl cursor-pointer hover:bg-[#E1EFE6]/60 transition-colors">
              <Upload className="w-4 h-4 text-[#20674F]" aria-hidden="true" />
              <span className="text-sm text-[#14221C] truncate">
                {cvFile ? cvFile.name : 'আপনার সিভি ফাইল নির্বাচন করুন'}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#14221C] mb-1">
              অতিরিক্ত বার্তা (Additional Message)
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F4EFE7]/60 border border-[#DFD8CC] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#20674F]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 rounded-xl text-sm font-semibold text-white bg-[#20674F] hover:bg-[#174D3B] transition-colors disabled:opacity-60"
          >
            {submitting ? 'আবেদন জমা হচ্ছে...' : 'চাকরির আবেদন জমা দিন'}
          </button>
        </form>
      </div>
    </div>
  );
}
