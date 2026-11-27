import { useState, useCallback } from 'react';
import { EiSeedDefaults } from '../models/eiModels';

const STORAGE_KEY = 'ei_custom_job_titles';

function loadStoredTitles(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  } catch {
    return [];
  }
}

export function useCustomJobTitles() {
  const [customTitles, setCustomTitles] = useState<string[]>(() => loadStoredTitles());

  const addCustomJobTitle = useCallback((rawTitle: string): boolean => {
    const clean = rawTitle.trim().slice(0, 80);
    if (!clean) return false;
    const existsInDefaults = EiSeedDefaults.jobTitleOptions.some(
      (t) => t.toLowerCase() === clean.toLowerCase()
    );
    const existsInCustom = customTitles.some((t) => t.toLowerCase() === clean.toLowerCase());
    if (existsInDefaults || existsInCustom) return false;

    const updated = [...customTitles, clean];
    setCustomTitles(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
    return true;
  }, [customTitles]);

  const allJobTitles = Array.from(
    new Set([...EiSeedDefaults.jobTitleOptions, ...customTitles])
  );

  return { allJobTitles, customTitles, addCustomJobTitle };
}
