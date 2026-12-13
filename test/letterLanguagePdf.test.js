import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import {
  generatePetitionPdf,
  inspectTextGlyphCoverage,
} from '../src/utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function loadTsModule(relPath) {
  const result = esbuild.buildSync({
    entryPoints: [path.join(ROOT_DIR, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
  });
  const code = result.outputFiles[0].text;
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

const letterLang = await loadTsModule('src/utils/letterLanguage.ts');

test('State and district official language detection covers all major Indian regions', () => {
  const cases = [
    { text: 'I live in Madurai district, my pension stopped', expected: 'ta' },
    { text: 'Tumakuru district ration card issue', expected: 'kn' },
    { text: 'Bengaluru urban ward road complaint', expected: 'kn' },
    { text: 'Gopalganj block pension stopped', expected: 'hi' },
    { text: 'Kolkata municipal water supply problem', expected: 'bn' },
    { text: 'Hyderabad ration shop grievance', expected: 'te' },
    { text: 'Pune taluka land mutation pending', expected: 'mr' },
    { text: 'Kochi municipal drainage complaint', expected: 'ml' },
    { text: 'Ahmedabad collector office petition', expected: 'gu' },
    { text: 'Amritsar pension office complaint', expected: 'pa' },
    { text: 'Bhubaneswar ration card issue', expected: 'or' },
    { text: 'Guwahati electricity billing grievance', expected: 'as' },
    { text: 'Srinagar Jammu and Kashmir ration problem', expected: 'ur' },
  ];

  for (const c of cases) {
    const detected = letterLang.detectStateOfficialLanguage([], '', [c.text]);
    assert.equal(
      detected,
      c.expected,
      `Expected "${c.text}" to resolve to ${c.expected}, got ${detected}`
    );
  }
});

test('Toggle falls back to user spoken language when state is unknown', () => {
  assert.equal(
    letterLang.resolveStateToggleLanguage({
      fields: [{ label: 'Name', value: 'Murugan' }],
      spokenLanguage: 'ta',
      userTexts: ['En peyar Murugan, en pension varavillai'],
    }),
    'ta'
  );
  assert.equal(
    letterLang.resolveStateToggleLanguage({
      fields: [{ label: 'Name', value: 'Ravi' }],
      spokenLanguage: 'kn',
      userTexts: ['My pension has stopped'],
    }),
    'kn'
  );
  // If state IS known (Madurai -> Tamil), state language wins even if user spoke English
  assert.equal(
    letterLang.resolveStateToggleLanguage({
      fields: [{ label: 'District', value: 'Madurai' }],
      spokenLanguage: 'en',
      userTexts: ['Pension stopped in Madurai'],
    }),
    'ta'
  );
});

test('Default letter language uses state language for state offices and English for central-government petitions', () => {
  // State office (District Collector, Madurai) -> Tamil
  assert.equal(
    letterLang.resolveDefaultLetterLanguage({
      docType: 'pension_grievance',
      authority: 'District Social Welfare Officer, Madurai, Tamil Nadu',
      fields: [{ label: 'District', value: 'Madurai' }],
      spokenLanguage: 'en',
      userTexts: ['My father pension in Madurai stopped'],
    }),
    'ta'
  );

  // State office (Tahsildar, Tumakuru) -> Kannada
  assert.equal(
    letterLang.resolveDefaultLetterLanguage({
      docType: 'ration_card_grievance',
      authority: 'Food & Civil Supplies Officer, Tumakuru, Karnataka',
      fields: [{ label: 'District', value: 'Tumakuru' }],
      spokenLanguage: 'en',
      userTexts: ['Ration card issue in Tumakuru'],
    }),
    'kn'
  );

  // Central government: CPGRAMS -> English
  assert.equal(
    letterLang.resolveDefaultLetterLanguage({
      docType: 'public_grievance',
      authority: 'CPGRAMS, Department of Administrative Reforms and Public Grievances',
      fields: [{ label: 'District', value: 'Madurai' }],
      spokenLanguage: 'ta',
      userTexts: ['File a CPGRAMS complaint from Madurai'],
    }),
    'en'
  );

  // Central government: Central RTI / Ministry of Railways -> English
  assert.equal(
    letterLang.resolveDefaultLetterLanguage({
      docType: 'rti_application',
      authority: 'Central Public Information Officer (CPIO), Ministry of Railways, Government of India',
      fields: [{ label: 'District', value: 'Bengaluru' }],
      spokenLanguage: 'kn',
      userTexts: ['I want to file a central RTI to Ministry of Railways from Bengaluru'],
    }),
    'en'
  );
});

const SAMPLE_TAMIL_LETTER = `அனுப்புநர்:
முருகன்
வடக்கு தெரு, மேலூர் வட்டம், மதுரை மாவட்டம், தமிழ்நாடு
[கைபேசி எண்]

பெறுநர்:
மாவட்ட சமூக நல அலுவலர்,
மதுரை மாவட்டம், தமிழ்நாடு.

பொருள்: முதியோர் ஓய்வூதியம் (அடையாள எண்: TN-MDR-48213) தொடர்ந்து வழங்கக் கோருதல்.

மதிப்பிற்குரிய ஐயா/அம்மா,

1. நான் மதுரை மாவட்டம், மேலூர் வட்டத்தைச் சேர்ந்த முருகன் ஆவேன். எனது முதியோர் ஓய்வூதிய எண் TN-MDR-48213 ஆகும்.
2. கடந்த 3 மாதங்களாக எனது வங்கி கணக்கில் ஓய்வூதியத் தொகை வரவில்லை.
3. [முன்னர் செய்த புகார்கள் அல்லது அலுவலக வருகைகள் இருப்பின் குறிப்பிடவும்]

எனவே, எனது நிலுவை ஓய்வூதியத் தொகையை விரைவில் வழங்கி, தொடர்ந்து மாதாந்திர ஓய்வூதியம் கிடைக்க நடவடிக்கை எடுக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.

இடம்: மேலூர், மதுரை, தமிழ்நாடு
தேதி: 12 December 2026

இப்படிக்கு,
முருகன்
[கையொப்பம் / கைரேகை]`;

const SAMPLE_KANNADA_LETTER = `ರವರಿಂದ:
ರವಿ ಕುಮಾರ್
ಶಿರಾ ತಾಲೂಕು, ತುಮಕೂರು ಜಿಲ್ಲೆ, ಕರ್ನಾಟಕ
[ಮೊಬೈಲ್ ಸಂಖ್ಯೆ]

ರವರಿಗೆ:
ಆಹಾರ ಮತ್ತು ನಾಗರಿಕ ಸರಬರಾಜು ಅಧಿಕಾರಿಗಳು,
ತುಮಕೂರು ಜಿಲ್ಲೆ, ಕರ್ನಾಟಕ.

ವಿಷಯ: ಪಡಿತರ ಚೀಟಿ (ಸಂಖ್ಯೆ: KA-TMK-99321) ಯಲ್ಲಿ ಪತ್ನಿಯ ಹೆಸರು ಪುನಃ ಸೇರಿಸುವ ಕುರಿತು.

ಮಾನ್ಯರೇ,

1. ನಾನು ತುಮಕೂರು ಜಿಲ್ಲೆಯ ಶಿರಾ ತಾಲೂಕಿನ ನಿವಾಸಿ ರವಿ ಕುಮಾರ್ ಆಗಿರುತ್ತೇನೆ. ನನ್ನ ಪಡಿತರ ಚೀಟಿ ಸಂಖ್ಯೆ KA-TMK-99321 ಆಗಿದೆ.
2. ಕಳೆದ 3 ತಿಂಗಳಿನಿಂದ ನನ್ನ ಪತ್ನಿಯ ಹೆಸರನ್ನು ಪಡಿತರ ಚೀಟಿಯಿಂದ ತೆಗೆದುಹಾಕಲಾಗಿದ್ದು, ನಮಗೆ ಅಕ್ಕಿ ಸಿಗುತ್ತಿಲ್ಲ.
3. [ಈ ಹಿಂದೆ ನೀಡಿದ ದೂರುಗಳು ಅಥವಾ ಭೇಟಿಗಳ ವಿವರ, ಇದ್ದಲ್ಲಿ]

ಆದ್ದರಿಂದ, ದಯವಿಟ್ಟು ನನ್ನ ಪತ್ನಿಯ ಹೆಸರನ್ನು ಪಡಿತರ ಚೀಟಿಯಲ್ಲಿ ಮರುಸೇರ್ಪಡೆ ಮಾಡಿ, ಬಾಕಿ ಪಡಿತರ ಅಕ್ಕಿಯನ್ನು ವಿತರಿಸಲು ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಕೆಂದು ವಿನಂತಿಸುತ್ತೇನೆ.

ಸ್ಥಳ: ಶಿರಾ, ತುಮಕೂರು, ಕರ್ನಾಟಕ
ದಿನಾಂಕ: 12 December 2026

ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ,
ರವಿ ಕುಮಾರ್
[ಸಹಿ / ಹೆಬ್ಬೆಟ್ಟು ಗುರುತು]`;

test('Tamil PDF embeds Noto Sans Tamil with zero missing glyphs (.notdef)', async () => {
  const coverage = inspectTextGlyphCoverage(SAMPLE_TAMIL_LETTER, 'ta');
  assert.equal(
    coverage.notdefCount,
    0,
    `Tamil PDF must have zero .notdef glyphs, found: ${JSON.stringify(coverage.notdefSamples)}`
  );
  assert.ok(coverage.totalGlyphs > 100, 'Expected substantial Tamil glyph count');

  const { buffer: pdfBuffer, primaryScript, embeddedFonts } = await generatePetitionPdf({
    letter: SAMPLE_TAMIL_LETTER,
    language: 'ta',
    title: 'Arzi Tamil Petition',
  });

  assert.equal(primaryScript, 'tamil');
  assert.ok(
    embeddedFonts.some((f) => f.fontFile.includes('NotoSansTamil')),
    'Expected NotoSansTamil in embeddedFonts'
  );
  assert.ok(Buffer.isBuffer(pdfBuffer), 'PDF output must be a Buffer');
  assert.ok(pdfBuffer.length > 5000, `Expected embedded-font Tamil PDF > 5KB, got ${pdfBuffer.length}`);
  assert.equal(pdfBuffer.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.ok(
    pdfBuffer.subarray(-32).toString('latin1').includes('%%EOF'),
    'PDF must end with %%EOF'
  );
  const pdfLatin1 = pdfBuffer.toString('latin1');
  assert.ok(
    pdfLatin1.includes('NotoSansTamil'),
    'Tamil PDF must embed NotoSansTamil font'
  );
});

test('Kannada PDF embeds Noto Sans Kannada with zero missing glyphs (.notdef)', async () => {
  const coverage = inspectTextGlyphCoverage(SAMPLE_KANNADA_LETTER, 'kn');
  assert.equal(
    coverage.notdefCount,
    0,
    `Kannada PDF must have zero .notdef glyphs, found: ${JSON.stringify(coverage.notdefSamples)}`
  );
  assert.ok(coverage.totalGlyphs > 100, 'Expected substantial Kannada glyph count');

  const { buffer: pdfBuffer, primaryScript, embeddedFonts } = await generatePetitionPdf({
    letter: SAMPLE_KANNADA_LETTER,
    language: 'kn',
    title: 'Arzi Kannada Petition',
  });

  assert.equal(primaryScript, 'kannada');
  assert.ok(
    embeddedFonts.some((f) => f.fontFile.includes('NotoSansKannada')),
    'Expected NotoSansKannada in embeddedFonts'
  );
  assert.ok(Buffer.isBuffer(pdfBuffer), 'PDF output must be a Buffer');
  assert.ok(pdfBuffer.length > 5000, `Expected embedded-font Kannada PDF > 5KB, got ${pdfBuffer.length}`);
  assert.equal(pdfBuffer.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.ok(
    pdfBuffer.subarray(-32).toString('latin1').includes('%%EOF'),
    'PDF must end with %%EOF'
  );
  const pdfLatin1 = pdfBuffer.toString('latin1');
  assert.ok(
    pdfLatin1.includes('NotoSansKannada'),
    'Kannada PDF must embed NotoSansKannada font'
  );
});

test('All other Indian scripts (Hindi, Telugu, Bengali, Malayalam, Gujarati, Punjabi, Odia, Urdu) render PDFs with zero .notdef', async () => {
  const samples = [
    { lang: 'hi', text: 'सेवा में, जिलाधिकारी महोदय, गोपालगंज, बिहार। पेंशन संख्या BH-48213।' },
    { lang: 'te', text: 'గౌరవనీయ అధికారి గారికి, హైదరాబాద్, తెలంగాణ. కార్డు సంఖ్య TS-2211.' },
    { lang: 'bn', text: 'মাননীয় আধিকারিক মহাশয়, কলকাতা, পশ্চিমবঙ্গ। নম্বর WB-1029।' },
    { lang: 'ml', text: 'ബഹുമാനപ്പെട്ട ഉദ്യോഗസ്ഥൻ, കൊച്ചി, കേരളം. നമ്പർ KL-5510.' },
    { lang: 'gu', text: 'માનનીય અધિકારી શ્રી, અમદાવાદ, ગુજરાત. નંબર GJ-7721.' },
    { lang: 'pa', text: 'ਸਤਿਕਾਰਯੋਗ ਅਧਿਕਾਰੀ ਜੀ, ਅੰਮ੍ਰਿਤਸਰ, ਪੰਜਾਬ। ਨੰਬਰ PB-3319।' },
    { lang: 'or', text: 'ମାନ୍ୟବର ଅଧିକାରୀ ମହୋଦୟ, ଭୁବନେଶ୍ୱର, ଓଡ଼ିଶା। ନମ୍ବର OD-8840।' },
    { lang: 'ur', text: 'بخدمت جناب افسر صاحب، سرینگر، جموں و کشمیر۔ نمبر JK-1142۔' },
  ];

  for (const s of samples) {
    const coverage = inspectTextGlyphCoverage(s.text, s.lang);
    assert.equal(
      coverage.notdefCount,
      0,
      `Script ${s.lang} had .notdef glyphs: ${JSON.stringify(coverage.notdefSamples)}`
    );
    const { buffer: pdf } = await generatePetitionPdf({ letter: s.text, language: s.lang });
    assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
    assert.ok(pdf.length > 3000, `Expected non-trivial PDF for ${s.lang}`);
  }
});
