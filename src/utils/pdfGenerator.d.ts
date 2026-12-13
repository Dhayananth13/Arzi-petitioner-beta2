export interface PdfGenerationResult {
  buffer: Buffer;
  primaryScript: string;
  embeddedFonts: Array<{ script: string; fontFile: string }>;
}

export function generatePetitionPdf(options: {
  letter: string;
  language?: string;
  title?: string;
}): Promise<PdfGenerationResult>;

export function inspectTextGlyphCoverage(
  letter: string,
  language?: string
): {
  primaryScript: string;
  scriptsUsed: string[];
  totalGlyphs: number;
  notdefCount: number;
  notdefCodePoints: number[];
};
