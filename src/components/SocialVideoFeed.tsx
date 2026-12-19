import { useState } from 'react';
import { ExternalLink, Film, Play, X } from 'lucide-react';
import type { SocialVideo } from '../types/index.ts';

interface SocialVideoFeedProps {
  videos: SocialVideo[];
  loading?: boolean;
}

function isSafeHttpUrl(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://');
}

export function SocialVideoFeed({ videos, loading }: SocialVideoFeedProps) {
  const [platformFilter, setPlatformFilter] = useState<'all' | 'facebook' | 'tiktok'>('all');
  const [activeVideo, setActiveVideo] = useState<SocialVideo | null>(null);

  const filtered = videos.filter((v) =>
    platformFilter === 'all' ? true : v.platform === platformFilter
  );

  return (
    <section className="bg-[#E1EFE6]/65 border-y border-[#CFE0D5]" aria-labelledby="social-videos-heading">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#20674F]">
              অফিসিয়াল ভিডিও আপডেট · SOCIAL MEDIA REELS
            </p>
            <h2
              id="social-videos-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#14221C]"
            >
              সাম্প্রতিক ফেসবুক ও টিকটক ভিডিও
            </h2>
            <p className="text-sm sm:text-base text-[#4C5E56]">
              নতুন পণ্যের আগমন, গুদাম সরবরাহ এবং সুপার শপের দৈনন্দিন আপডেট সরাসরি আমাদের সকল অফিসিয়াল পেজ ও চ্যানেল থেকে।
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0" role="tablist" aria-label="ভিডিও প্ল্যাটফর্ম ফিল্টার">
            {[
              { id: 'all', label: 'সকল ভিডিও' },
              { id: 'facebook', label: 'Facebook' },
              { id: 'tiktok', label: 'TikTok' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={platformFilter === tab.id}
                onClick={() => setPlatformFilter(tab.id as typeof platformFilter)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  platformFilter === tab.id
                    ? 'bg-[#20674F] text-white shadow-xs'
                    : 'bg-white text-[#14221C] border border-[#CFE0D5] hover:bg-[#F4EFE7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[9/16] rounded-2xl bg-white/80 border border-[#CFE0D5] animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#DFD8CC] rounded-2xl p-8 sm:p-10 text-center space-y-2.5">
            <Film className="w-10 h-10 text-[#20674F] mx-auto opacity-80" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#14221C]">
              এখনো কোনো অফিসিয়াল ভিডিও যুক্ত করা হয়নি
            </h3>
            <p className="text-xs sm:text-sm text-[#4C5E56] max-w-lg mx-auto leading-relaxed">
              অ্যাডমিন প্যানেল থেকে অফিসিয়াল Facebook Pages ও TikTok অ্যাকাউন্টসমূহ সংযুক্ত করলে নতুন ভিডিওগুলো স্বয়ংক্রিয়ভাবে এখানে প্রদর্শিত হবে।
            </p>
          </div>
        ) : (
          /* Horizontal swipe carousel on mobile, clean 4-col grid on desktop */
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 no-scrollbar md:grid md:grid-cols-3 lg:grid-cols-4 md:gap-6 md:overflow-visible md:pb-0">
            {filtered.map((video) => {
              const safeThumb = isSafeHttpUrl(video.thumbnailUrl) ? video.thumbnailUrl : '';
              const sourceLabel = video.accountName || (video.platform === 'facebook' ? 'Facebook Page' : 'TikTok');
              return (
                <article
                  key={video.id}
                  className="snap-start shrink-0 w-[68vw] sm:w-[240px] md:w-auto group bg-white border border-[#DFD8CC] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setActiveVideo(video)}
                    className="relative aspect-[9/16] w-full bg-[#14221C] overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-[#20674F]"
                    aria-label={`${video.title || 'ভিডিও'} (${sourceLabel}) প্লে করুন`}
                  >
                    {safeThumb ? (
                      <img
                        src={safeThumb}
                        alt={video.title || `${sourceLabel} video`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#1A352A] to-[#14221C] text-[#E1EFE6]">
                        <Film className="w-10 h-10 text-[#D6A342] mb-2" aria-hidden="true" />
                        <span className="text-xs font-medium opacity-85 line-clamp-3">
                          {video.title || 'ভিডিও প্লে করুন'}
                        </span>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30 flex flex-col justify-between p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wide text-white/95 truncate">
                          {video.platform === 'facebook' ? 'Facebook' : 'TikTok'} · {sourceLabel}
                        </span>
                      </div>

                      <div className="flex items-end justify-between gap-2">
                        <p className="text-xs font-medium text-white line-clamp-2 leading-snug">
                          {video.title || 'অফিসিয়াল আপডেট'}
                        </p>
                        <span className="w-10 h-10 rounded-full bg-white/95 text-[#14221C] flex items-center justify-center shrink-0 shadow-md transition-transform group-hover:scale-105">
                          <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="px-3.5 py-3 flex items-center justify-between gap-2 text-[11px] text-[#4C5E56] border-t border-[#EFE9DF]">
                    <span className="truncate font-medium text-[#14221C]">
                      {sourceLabel} ·{' '}
                      <span className="font-normal text-[#4C5E56] tabular-nums">
                        {new Date(video.publishedAt).toLocaleDateString('bn-BD', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </span>
                    {isSafeHttpUrl(video.permalinkUrl) && (
                      <a
                        href={video.permalinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#20674F] hover:underline shrink-0"
                      >
                        মূল পোস্ট <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Lazy-loaded Official Embed Modal (no sound autoplay) */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title || 'ভিডিও প্লেয়ার'}
        >
          <div className="absolute inset-0" onClick={() => setActiveVideo(null)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl overflow-hidden border border-[#DFD8CC] shadow-2xl">
            <div className="px-4 py-3 border-b border-[#DFD8CC] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#20674F] truncate">
                  {activeVideo.platform === 'facebook' ? 'Facebook' : 'TikTok'} ·{' '}
                  {activeVideo.accountName || 'Official Account'}
                </p>
                <h3 className="text-sm font-semibold text-[#14221C] truncate">
                  {activeVideo.title || 'ভিডিও'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4C5E56] hover:bg-[#F4EFE7] hover:text-[#14221C]"
                aria-label="প্লেয়ার বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#14221C] aspect-[9/16] max-h-[70vh] w-full flex items-center justify-center">
              {isSafeHttpUrl(activeVideo.embedUrl) ? (
                <iframe
                  src={activeVideo.embedUrl}
                  title={activeVideo.title || 'Social video player'}
                  className="w-full h-full border-0"
                  loading="lazy"
                  allow="encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="p-6 text-center text-[#E1EFE6] space-y-3">
                  <p className="text-sm">সরাসরি এমবেড প্লেয়ার পাওয়া যায়নি।</p>
                  {isSafeHttpUrl(activeVideo.permalinkUrl) && (
                    <a
                      href={activeVideo.permalinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#20674F] text-white text-xs font-semibold"
                    >
                      অফিসিয়াল অ্যাপে দেখুন <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="px-4 py-3 bg-[#F4EFE7] flex items-center justify-between gap-3 text-xs">
              <span className="text-[#4C5E56] line-clamp-1">
                {activeVideo.description || 'অফিসিয়াল সোশ্যাল মিডিয়া আপডেট'}
              </span>
              {isSafeHttpUrl(activeVideo.permalinkUrl) && (
                <a
                  href={activeVideo.permalinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#20674F] hover:underline shrink-0"
                >
                  {activeVideo.platform === 'facebook' ? 'Facebook-এ দেখুন' : 'TikTok-এ দেখুন'}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
