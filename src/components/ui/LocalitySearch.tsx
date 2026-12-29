import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import type { PuneLocality } from '../../types/terrascore';

interface LocalitySearchProps {
  localities: PuneLocality[];
  selectedId: string;
  onSelect: (id: string) => void;
  placeholder?: string;
  compact?: boolean;
}

export const LocalitySearch: React.FC<LocalitySearchProps> = ({
  localities,
  selectedId,
  onSelect,
  placeholder = 'Search Pune locality (e.g., Baner, Kothrud)...',
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Subtle focus & keyboard shortcut '/'
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Brief realistic micro-debounce for search loading indicator
  useEffect(() => {
    if (!query.trim()) {
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(() => setSearching(false), 140);
    return () => window.clearTimeout(t);
  }, [query]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return localities;
    return localities.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.subregion.toLowerCase().includes(q) ||
        l.wardTag.toLowerCase().includes(q)
    );
  }, [localities, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      onSelect(results[activeIndex].id);
      setQuery('');
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={`flex items-center gap-2 border bg-[#FAFAF7] transition-all duration-200 rounded-[2px] ${
          open
            ? 'border-forest-green ring-1 ring-forest-green/25 shadow-sm'
            : 'border-hairline hover:border-deep-ink/25'
        } ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'}`}
      >
        <Search className="w-3.5 h-3.5 text-deep-ink/55 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-label="Search Pune locality"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full bg-transparent text-xs text-deep-ink placeholder:text-deep-ink/45 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="text-deep-ink/45 hover:text-deep-ink"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : !compact ? (
          <kbd className="hidden sm:inline-block whitespace-nowrap shrink-0 px-1.5 py-0.5 text-[9px] font-mono text-deep-ink/45 border border-hairline bg-soft-white">
            Ctrl K
          </kbd>
        ) : null}
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1.5 bg-[#FAFAF7] border border-deep-ink/15 shadow-panel max-h-72 overflow-y-auto rounded-[2px]"
        >
          {searching ? (
            <div className="px-3.5 py-4 text-xs font-mono text-deep-ink/60">
              Querying Pune locality index...
            </div>
          ) : results.length === 0 ? (
            <div className="px-3.5 py-5 text-center">
              <p className="text-xs font-semibold text-deep-ink">No matching Pune pilot locality</p>
              <p className="text-[11px] text-deep-ink/60 mt-1">
                Try Kothrud, Baner, Hinjewadi, Kharadi, Wagholi, Viman Nagar, Aundh, Katraj, Hadapsar, or Yerwada.
              </p>
            </div>
          ) : (
            <div className="py-1">
              <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-deep-ink/50 border-b border-hairline">
                {query ? `${results.length} matching localities` : '10 Pune Pilot Localities (Demo)'}
              </div>
              {results.map((loc, index) => {
                const isSelected = loc.id === selectedId;
                const isActive = index === activeIndex;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      onSelect(loc.id);
                      setQuery('');
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                      isActive ? 'bg-mist-grey/60' : 'hover:bg-mist-grey/35'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <MapPin
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          isSelected ? 'text-forest-green' : 'text-deep-ink/45'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-deep-ink truncate">
                            {loc.name}
                          </span>
                          {isSelected && (
                            <span className="text-[9px] font-mono uppercase px-1.5 py-0.2 bg-forest-green text-white">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-deep-ink/60 truncate">{loc.subregion}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-xs font-semibold text-forest-green">
                        {loc.investmentSafetyIndex}
                      </span>
                      <span className="block text-[9px] font-mono text-deep-ink/45">AHP</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
