import { Package } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Props {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackBrand?: string;
  onLoadStatusChange?: (status: 'idle' | 'loaded' | 'error') => void;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  fallbackBrand,
  onLoadStatusChange,
}: Props) {
  const [failed, setFailed] = useState(false);

  // Reset error state whenever src changes so live URL previews recover cleanly
  useEffect(() => {
    setFailed(false);
    if (!src) {
      onLoadStatusChange?.('idle');
    }
  }, [src, onLoadStatusChange]);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#F4EFFB] to-[#EEE7F8] border border-[#E3D9F0]/80 flex flex-col items-center justify-center p-2.5 text-center text-[#32105F]">
        <div className="w-9 h-9 rounded-xl bg-white border border-[#E3D9F0] flex items-center justify-center mb-1.5 shadow-sm shrink-0">
          <Package className="w-4 h-4 text-[#7138B8]" strokeWidth={1.6} />
        </div>
        {fallbackBrand && (
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#7138B8] leading-tight line-clamp-1">
            {fallbackBrand}
          </span>
        )}
        {fallbackLabel && (
          <span className="text-[10px] font-medium leading-tight text-[#4F4560] line-clamp-2 mt-0.5">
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
      loading="lazy"
      onLoad={() => onLoadStatusChange?.('loaded')}
      onError={() => {
        setFailed(true);
        onLoadStatusChange?.('error');
      }}
      className={className}
    />
  );
}
