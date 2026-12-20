export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-[#32105F] border border-[#7138B8]/60 p-1 overflow-hidden shrink-0 shadow-[0_2px_8px_rgba(50,16,95,0.2)] ${className}`}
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
