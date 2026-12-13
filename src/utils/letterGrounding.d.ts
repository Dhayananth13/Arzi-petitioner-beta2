import type { CaseField } from '../types';

export interface GroundingContext {
  fields?: CaseField[];
  userMessages?: string[];
  docType?: string;
  todayDate?: string;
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

export function enforceLetterGrounding(
  letter: string,
  context?: GroundingContext
): GroundingResult;

export function groundLetterToUserFacts(
  letter: string,
  context?: GroundingContext
): string;
