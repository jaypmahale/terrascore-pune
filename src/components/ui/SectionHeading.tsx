import React from 'react';
import { motion } from 'framer-motion';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  accentWord?: string;
  asideNote?: string;
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  eyebrow,
  title,
  accentWord,
  asideNote,
  className = '',
}) => {
  const parts = accentWord ? title.split(accentWord) : [title];

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-hairline pb-6 ${className}`}
    >
      <div>
        <div className="flex items-center gap-3 mb-3">
          <span className="inline-block w-6 h-[1px] bg-forest-green" />
          <span className="eyebrow-label">{eyebrow}</span>
        </div>
        <h2 className="font-editorial text-3xl sm:text-4xl lg:text-5xl text-deep-ink tracking-tight">
          {accentWord && parts.length > 1 ? (
            <>
              {parts[0]}
              <span className="text-forest-green">{accentWord}</span>
              {parts.slice(1).join(accentWord)}
            </>
          ) : (
            title
          )}
        </h2>
      </div>

      {asideNote && (
        <div className="lg:max-w-xs border-l border-hairline pl-4 text-xs sm:text-[13px] leading-relaxed text-deep-ink/75">
          {asideNote}
        </div>
      )}
    </motion.div>
  );
};
