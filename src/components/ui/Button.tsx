import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'chamfer';
  size?: 'sm' | 'md' | 'lg';
  showArrow?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  showArrow = false,
  className = '',
  ...props
}) => {
  const sizeClasses =
    size === 'sm'
      ? 'px-3.5 py-2 text-xs'
      : size === 'lg'
        ? 'px-6 py-3.5 text-sm'
        : 'px-5 py-2.5 text-xs';

  const variantClasses =
    variant === 'primary'
      ? 'bg-forest-green text-white hover:bg-[#2A5640] shadow-sm hover:shadow-editorial'
      : variant === 'chamfer'
        ? 'bg-forest-green text-white hover:bg-[#2A5640] chamfer-tr shadow-sm hover:shadow-editorial'
        : variant === 'secondary'
          ? 'bg-[#FAFAF7] text-deep-ink border border-hairline hover:border-deep-ink/30 hover:bg-white'
          : 'bg-transparent text-deep-ink hover:bg-mist-grey/50';

  return (
    <button
      className={`group inline-flex items-center justify-center gap-2.5 font-sans font-semibold tracking-[0.1em] uppercase transition-all duration-200 ease-out hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none rounded-[2px] ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      <span>{children}</span>
      {showArrow && (
        <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      )}
    </button>
  );
};
