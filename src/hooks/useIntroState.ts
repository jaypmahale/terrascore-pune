import { useCallback, useState } from 'react';

const INTRO_SEEN_KEY = 'terrascore_intro_seen_v1';

export type IntroStage = 'india' | 'pune' | 'dashboard';

export function useIntroState() {
  const [stage, setStage] = useState<IntroStage>(() => {
    try {
      const seen = sessionStorage.getItem(INTRO_SEEN_KEY) || localStorage.getItem(INTRO_SEEN_KEY);
      return seen === 'true' ? 'dashboard' : 'india';
    } catch {
      return 'india';
    }
  });

  const completeIntro = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
      localStorage.setItem(INTRO_SEEN_KEY, 'true');
    } catch {
      // Ignore storage restrictions
    }
    setStage('dashboard');
  }, []);

  const replayIntro = useCallback(() => {
    try {
      sessionStorage.removeItem(INTRO_SEEN_KEY);
      localStorage.removeItem(INTRO_SEEN_KEY);
    } catch {
      // Ignore
    }
    setStage('india');
  }, []);

  return { stage, setStage, completeIntro, replayIntro };
}
