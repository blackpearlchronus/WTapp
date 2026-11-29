import React from 'react';

interface WTappLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-9 w-9 rounded-xl', title: 'text-lg' },
  md: { box: 'h-10 w-10 rounded-xl', title: 'text-xl' },
  lg: { box: 'h-12 w-12 rounded-2xl', title: 'text-2xl' },
};

export const WTappLogo: React.FC<WTappLogoProps> = ({
  size = 'md',
  showWordmark = true,
  subtitle,
  className = '',
}) => {
  const styles = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <div
        className={`${styles.box} relative bg-[#040507] border border-[#2C3442] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] shrink-0 overflow-hidden`}
      >
        <img
          src="/wtapp-logo.png"
          alt="WTapp steel muscular arm logo"
          className="h-full w-full object-cover scale-110"
        />
      </div>

      {showWordmark && (
        <div className="min-w-0 leading-none">
          <span
            className={`font-display ${styles.title} font-bold tracking-tight text-zinc-950 dark:text-[#EDF1F7] whitespace-nowrap block`}
          >
            WTapp
          </span>
          {subtitle && (
            <span className="block text-[11px] font-medium text-zinc-500 dark:text-[#8E98A8] mt-1 truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
