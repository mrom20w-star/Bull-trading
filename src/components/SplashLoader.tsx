import React, { useEffect, useState } from 'react';
import { BrandHexagonIcon, BrandLogo, PaymentTrustFooter } from './BrandLogo';

interface SplashLoaderProps {
  onFinish: () => void;
}

export const SplashLoader: React.FC<SplashLoaderProps> = ({ onFinish }) => {
  const [phase, setPhase] = useState<'icon' | 'wordmark' | 'pulse'>('icon');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('wordmark'), 450);
    const t2 = setTimeout(() => setPhase('pulse'), 1100);
    const t3 = setTimeout(() => onFinish(), 1750);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onFinish]);

  return (
    <div
      onClick={onFinish}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#1D283A] px-6 py-8 cursor-pointer select-none"
      role="status"
      aria-label="جاري تحميل منصة التداول"
    >
      <div className="h-6" />

      <div className="flex flex-col items-center justify-center gap-5">
        {phase === 'icon' && (
          <div className="transition-all duration-300 scale-100">
            <BrandHexagonIcon size={84} variant="filled" />
          </div>
        )}

        {phase === 'wordmark' && (
          <div className="transition-all duration-300 animate-fade-in">
            <BrandLogo size={54} variant="outline" withWordmark />
          </div>
        )}

        {phase === 'pulse' && (
          <div className="flex flex-col items-center gap-4">
            <div className="animate-hex-pulse">
              <BrandHexagonIcon size={82} variant="outline" />
            </div>
          </div>
        )}
      </div>

      <div className="w-full max-w-xs">
        <PaymentTrustFooter dark />
      </div>
    </div>
  );
};
