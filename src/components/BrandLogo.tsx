import React from 'react';

interface BrandLogoProps {
  size?: number;
  withWordmark?: boolean;
  variant?: 'filled' | 'outline';
  className?: string;
}

export const BrandHexagonIcon: React.FC<{
  size?: number;
  variant?: 'filled' | 'outline';
  className?: string;
}> = ({ size = 40, variant = 'filled', className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {variant === 'filled' ? (
        <>
          <defs>
            <linearGradient id="eoHexGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
          </defs>
          <path
            d="M32 4L56.2487 18V46L32 60L7.75129 46V18L32 4Z"
            fill="url(#eoHexGrad)"
          />
          <rect x="20" y="31" width="5.5" height="13" rx="2.5" fill="#F8FAFC" />
          <rect x="29.25" y="24" width="5.5" height="20" rx="2.5" fill="#F8FAFC" />
          <rect x="38.5" y="18" width="5.5" height="16" rx="2.5" fill="#FCA5A5" />
        </>
      ) : (
        <>
          <path
            d="M32 6L54.5167 19V45L32 58L9.48331 45V19L32 6Z"
            stroke="#F87171"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect x="21" y="31" width="5" height="12" rx="2" fill="#F87171" />
          <rect x="29.5" y="25" width="5" height="18" rx="2" fill="#EF4444" />
          <rect x="38" y="19" width="5" height="15" rx="2" fill="#FCA5A5" />
        </>
      )}
    </svg>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 36,
  withWordmark = true,
  variant = 'filled',
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`} dir="ltr">
      <BrandHexagonIcon size={size} variant={variant} />
      {withWordmark && (
        <span
          className="font-bold tracking-tight text-white whitespace-nowrap"
          style={{
            fontFamily: "'Manrope', sans-serif",
            fontSize: `${Math.round(size * 0.56)}px`,
          }}
        >
          Bull <span className="font-medium text-slate-300">trading</span>
        </span>
      )}
    </div>
  );
};

export const PaymentTrustFooter: React.FC<{ dark?: boolean }> = ({ dark = true }) => {
  return (
    <div
      className={`flex items-center justify-center gap-6 py-2 text-[11px] font-semibold tracking-wide select-none ${
        dark ? 'text-slate-400' : 'text-slate-500'
      }`}
      dir="ltr"
    >
      <div className="flex items-center gap-1 opacity-80">
        <span className="border border-current rounded px-1 py-0.5 text-[9px] font-bold">VERIFIED</span>
        <span className="font-extrabold italic text-xs">VISA</span>
      </div>
      <div className="flex items-center gap-1.5 opacity-80">
        <span className="inline-flex">
          <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
          <span className="w-3 h-3 rounded-full bg-amber-400/80 -ml-1 inline-block" />
        </span>
        <span className="text-[10px] leading-tight">
          Mastercard
          <br />
          ID Check
        </span>
      </div>
      <div className="flex items-center gap-1 opacity-80">
        <span className="font-extrabold tracking-tighter text-xs">PCI</span>
        <span className="border border-current rounded px-1 py-0.5 text-[9px]">DSS</span>
      </div>
    </div>
  );
};
