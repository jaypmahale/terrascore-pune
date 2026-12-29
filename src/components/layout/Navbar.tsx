import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Globe2, Menu, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { AppSectionId, BackendHealth, PuneLocality } from '../../types/terrascore';
import { LocalitySearch } from '../ui/LocalitySearch';

interface NavbarProps {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
  localities: PuneLocality[];
  selectedLocalityId: string;
  onSelectLocality: (id: string) => void;
  onOpenSettings: () => void;
  onReplayIntro: () => void;
  backendHealth: BackendHealth | null;
}

const NAV_ITEMS: { id: AppSectionId; label: string; shortLabel: string }[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview' },
  { id: 'explore', label: 'Explore', shortLabel: 'Explore' },
  { id: 'location', label: 'Location Intelligence', shortLabel: 'Location' },
  { id: 'compare', label: 'Compare Areas', shortLabel: 'Compare' },
  { id: 'water', label: 'Water Intelligence', shortLabel: 'Water' },
  { id: 'valuation', label: 'Price Valuation', shortLabel: 'Valuation' },
  { id: 'outlook', label: 'Future Outlook', shortLabel: 'Outlook' },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  localities,
  selectedLocalityId,
  onSelectLocality,
  onOpenSettings,
  onReplayIntro,
  backendHealth,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (id: AppSectionId) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 no-print ${
        scrolled
          ? 'bg-[#FAFAF7]/95 backdrop-blur-sm border-b border-deep-ink/15 shadow-sm'
          : 'bg-[#FAFAF7] border-b border-hairline'
      }`}
    >
      <div
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 transition-all duration-200 ${
          scrolled ? 'h-14' : 'h-16'
        }`}
      >
        {/* Left: Brand Wordmark + City Switcher */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="text-left focus-visible:outline-forest-green"
          >
            <span className="font-editorial text-lg sm:text-xl tracking-tight text-deep-ink">
              TERRA<span className="text-forest-green">SCORE</span>
            </span>
          </button>

          {/* City Indicator & Roadmap Dropdown */}
          <div className="relative hidden sm:block pl-4 border-l border-hairline">
            <button
              type="button"
              onClick={() => setCityOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono uppercase tracking-[0.1em] bg-soft-white border border-hairline hover:border-deep-ink/30 text-deep-ink rounded-[2px]"
            >
              <Globe2 className="w-3 h-3 text-forest-green" />
              <span>Pune, MH</span>
              <ChevronDown className="w-3 h-3 text-deep-ink/50" />
            </button>

            {cityOpen && (
              <div
                onMouseLeave={() => setCityOpen(false)}
                className="absolute left-4 mt-1.5 w-64 bg-[#FAFAF7] border border-deep-ink/15 shadow-panel p-2 z-50 rounded-[2px]"
              >
                <div className="px-2 py-1 text-[9px] font-mono uppercase tracking-[0.14em] text-deep-ink/50">
                  Active Geography
                </div>
                <button
                  type="button"
                  onClick={() => setCityOpen(false)}
                  className="w-full text-left px-2.5 py-2 bg-forest-green/10 border border-forest-green/25 flex items-center justify-between text-xs font-semibold text-deep-ink"
                >
                  <span>Pune, Maharashtra</span>
                  <span className="text-[9px] font-mono uppercase text-forest-green">PILOT</span>
                </button>
                <div className="px-2 pt-2.5 pb-1 text-[9px] font-mono uppercase tracking-[0.14em] text-deep-ink/45">
                  Pan-India Expansion (Planned)
                </div>
                {['Bengaluru (2023–24 Backtest)', 'Chennai (2019 Flood Backtest)', 'Mumbai MMR', 'Hyderabad'].map(
                  (city) => (
                    <div
                      key={city}
                      className="px-2.5 py-1.5 text-[11px] text-deep-ink/50 flex items-center justify-between"
                    >
                      <span>{city}</span>
                      <span className="text-[9px] font-mono uppercase">SOON</span>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center: Primary Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                  isActive ? 'text-forest-green' : 'text-deep-ink/70 hover:text-deep-ink'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute left-3 right-3 bottom-0.5 h-[1.5px] bg-forest-green"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Search + Controls */}
        <div className="flex items-center gap-2.5">
          <div className="hidden md:block w-56 lg:w-64">
            <LocalitySearch
              localities={localities}
              selectedId={selectedLocalityId}
              onSelect={onSelectLocality}
              compact
              placeholder="Search locality..."
            />
          </div>

          <button
            type="button"
            onClick={onReplayIntro}
            title="Replay India-to-Pune intro"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-hairline bg-soft-white hover:border-deep-ink/30 text-[10px] font-mono uppercase tracking-[0.1em] text-deep-ink/75 transition-colors rounded-[2px]"
          >
            <RotateCcw className="w-3 h-3 text-forest-green" />
            <span className="hidden lg:inline">Intro</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open platform settings and data integrity panel"
            title={
              backendHealth
                ? `Connected: ${backendHealth.properties_count} properties`
                : 'Demo Mode (Backend offline)'
            }
            className="inline-flex items-center gap-1.5 p-2 border border-hairline bg-soft-white hover:border-deep-ink/30 text-deep-ink/80 transition-colors rounded-[2px]"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                backendHealth ? 'bg-forest-green' : 'bg-soft-ochre'
              }`}
            />
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label="Toggle mobile navigation"
            className="xl:hidden p-2 border border-hairline bg-soft-white text-deep-ink rounded-[2px]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-hairline bg-[#FAFAF7] px-4 py-4 space-y-3">
          <div className="md:hidden">
            <LocalitySearch
              localities={localities}
              selectedId={selectedLocalityId}
              onSelect={(id) => {
                onSelectLocality(id);
                setMobileMenuOpen(false);
              }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.08em] border rounded-[2px] ${
                    isActive
                      ? 'bg-forest-green text-white border-forest-green'
                      : 'bg-soft-white text-deep-ink border-hairline'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
