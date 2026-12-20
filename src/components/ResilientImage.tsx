import { Package } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Props {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  onLoadStatusChange?: (status: 'idle' | 'loaded' | 'error') => void;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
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
      <div className="w-full h-full bg-gradient-to-br from-[#063729] to-[#0E5B44] flex flex-col items-center justify-center p-3 text-center text-[#FAF8F3]">
        <Package className="w-6 h-6 text-[#C6A25E] mb-1.5 shrink-0" strokeWidth={1.5} />
        {fallbackLabel && (
          <span className="text-[11px] font-medium leading-tight opacity-90 line-clamp-2">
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
