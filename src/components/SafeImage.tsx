import { useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  accent?: 'grocery' | 'wholesale' | 'neutral';
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  accent = 'neutral',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  const trimmed = (src || '').trim();
  const isSafeProtocol =
    trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://');
  const hasValidSrc = Boolean(trimmed && isSafeProtocol && !failed);
  const bgClass =
    accent === 'grocery'
      ? 'bg-gradient-to-br from-[#EEF4F0] to-[#DCE8E0] text-[#0F5C3B]'
      : accent === 'wholesale'
        ? 'bg-gradient-to-br from-[#EEF2F6] to-[#DCE4EE] text-[#1E3A5F]'
        : 'bg-gradient-to-br from-[#F3F2EE] to-[#E7E4DC] text-[#525852]';

  if (!hasValidSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-4 text-center ${bgClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 opacity-60 mb-2" aria-hidden="true" />
        {fallbackLabel && (
          <span className="text-xs font-medium opacity-75 line-clamp-2 max-w-[180px]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
