interface BrandMarkProps {
  className?: string;
  variant?: 'default' | 'dark';
}

export function BrandMark({ className = 'h-10 w-[54px]', variant = 'default' }: BrandMarkProps) {
  const surfaceClass =
    variant === 'dark'
      ? 'bg-[#32105F] border border-[#D8C3F5]/55 shadow-[0_2px_10px_rgba(0,0,0,0.28)]'
      : 'bg-[#32105F] border border-[#7138B8]/60 shadow-[0_3px_10px_rgba(50,16,95,0.24)]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl px-1.5 py-1 overflow-hidden shrink-0 ${surfaceClass} ${className}`}
    >
      <img
        src="/asm-logo-mark.png"
        alt="AASIM SUPER MARKET logo"
        width={640}
        height={474}
        className="w-full h-full object-contain block select-none"
        decoding="async"
      />
    </span>
  );
}
