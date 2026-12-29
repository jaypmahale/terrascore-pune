import React from 'react';

interface ChamferCardProps {
  children: React.ReactNode;
  className?: string;
  chamfer?: boolean;
  hoverable?: boolean;
  tone?: 'paper' | 'mist' | 'sage' | 'ink';
}

export const ChamferCard: React.FC<ChamferCardProps> = ({
  children,
  className = '',
  chamfer = false,
  hoverable = false,
  tone = 'paper',
}) => {
  const toneClasses =
    tone === 'mist'
      ? 'bg-mist-grey/60 text-deep-ink'
      : tone === 'sage'
        ? 'bg-pale-sage/35 text-deep-ink'
        : tone === 'ink'
          ? 'bg-deep-ink text-soft-white'
          : 'bg-[#FAFAF7] text-deep-ink';

  return (
    <div
      className={`border border-hairline ${toneClasses} ${
        chamfer ? 'chamfer-tr' : 'rounded-[2px]'
      } ${
        hoverable
          ? 'transition-all duration-200 hover:-translate-y-[2px] hover:border-deep-ink/25 hover:shadow-editorial'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};
