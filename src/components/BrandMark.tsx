export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg bg-[#063729] border border-[#C6A25E]/60 p-1 overflow-hidden shrink-0 ${className}`}
    >
      <img
        src="/asm-logo-mark.png"
        alt="AASIM SUPER MARKET logo"
        className="w-full h-full object-contain block select-none"
        decoding="async"
      />
    </span>
  );
}
