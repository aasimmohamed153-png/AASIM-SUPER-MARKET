export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#063729" />
      <path
        d="M18 7.5L26.5 27H22.6L20.5 22H15.5L13.4 27H9.5L18 7.5ZM19.3 18.8L18 15.1L16.7 18.8H19.3Z"
        fill="#FAF8F3"
      />
      <path d="M12.5 29.2H23.5" stroke="#C6A25E" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="18" cy="6.2" r="1.4" fill="#C6A25E" />
    </svg>
  );
}
