import { useState } from 'react';
import { Package } from 'lucide-react';

interface Props {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({ src, alt, className = 'w-full h-full object-cover', fallbackLabel }: Props) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#063729] to-[#0E5B44] flex flex-col items-center justify-center p-4 text-center text-[#FAF8F3]">
        <Package className="w-7 h-7 text-[#C6A25E] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium leading-tight opacity-90">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
