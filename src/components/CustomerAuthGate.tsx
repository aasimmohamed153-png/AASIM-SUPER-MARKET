import { Navigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export function CustomerAuthGate({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useStore();

  if (!authReady) {
    return (
      <div className="min-h-screen w-full neu-bg flex flex-col items-center justify-center px-4 gap-5">
        <div className="relative w-28 h-28 rounded-full neu-inset flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full neu-ring-fast"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="51"
              fill="none"
              stroke="#C5A56A"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="68 255"
            />
          </svg>
          <div className="w-[74px] h-[74px] rounded-full neu-raised flex items-center justify-center p-3.5">
            <img
              src="/asm-logo-mark.png"
              alt="AASIM SUPER MARKET"
              width={640}
              height={474}
              className="w-full h-full object-contain brightness-0 opacity-85"
            />
          </div>
        </div>
        <p className="text-xs font-medium tracking-wide text-[#888888]">
          Loading your session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
