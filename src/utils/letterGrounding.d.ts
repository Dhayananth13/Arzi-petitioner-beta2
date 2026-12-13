import type { CaseField, LanguageCode } from '../types';

export interface GroundingContext {
  fields?: CaseField[];
  userMessages?: string[];
  docType?: string;
  todayDate?: string;
  letterLanguage?: LanguageCode | string;
}

export interface GroundingReplacement {
  number: string;
  original: string;
  replacement: string;
  reason: string;
}

export interface GroundingResult {
  letter: string;
  replacedPoints: GroundingReplacement[];
}

export const LOCALIZED_MONTHS: Record<LanguageCode, string[]>;

export function formatLocalizedDate(
  dateInput?: Date | string,
  langCode?: LanguageCode | string
): string;

export function localizeDateInLetter(
  letter: string,
  langCode?: LanguageCode | string,
  fallbackDate?: Date | string
): string;

export function enforceLetterGrounding(
  letter: string,
  context?: GroundingContext
): GroundingResult;

export function groundLetterToUserFacts(
  letter: string,
  context?: GroundingContext
): string;
