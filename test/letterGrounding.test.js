import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { enforceLetterGrounding } from '../src/utils/letterGrounding.js';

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

const caseEngine = await loadTsModule('src/utils/caseEngine.ts');
const templates = await loadTsModule('src/utils/templates.ts');
const types = await loadTsModule('src/types.ts');

test('1. Grounding replaces invented fair-price-shop dealer / officials visit claim with placeholder', () => {
  const aiLetter = `To,
The District Supply Officer, Virudhunagar

Subject: Ration Card Grievance

Respected Sir/Madam,

I, Murugan, resident of Village Kovilpatti, District Virudhunagar, respectfully submit:

1. My wife's name was removed from our ration card and we have not received rice for the past 3 months.
2. I have approached the local fair price shop dealer and concerned officials, but no corrective action has been taken.
3. This has caused severe financial hardship to my family.

Enclosures:
1. Copy of Ration Card

Place: Kovilpatti
Date: 12 December 2026`;

  const result = enforceLetterGrounding(aiLetter, {
    userMessages: [
      'My name is Murugan. My wife name was removed from ration card and we have not got rice for 3 months.',
    ],
    fields: [
      { label: 'Name', value: 'Murugan' },
      { label: 'Village', value: 'Kovilpatti' },
      { label: 'District', value: 'Virudhunagar' },
    ],
    docType: 'ration_card_request',
    todayDate: '12 December 2026',
  });

  assert.ok(
    result.letter.includes("1. My wife's name was removed from our ration card and we have not received rice for the past 3 months."),
    'Supported user fact must be preserved'
  );
  assert.ok(
    !result.letter.includes('approached the local fair price shop dealer'),
    'Invented prior visit claim must be removed'
  );
  assert.ok(
    result.letter.includes('2. [Mention any earlier visits or complaints, if any]'),
    `Expected prior-attempts placeholder, got:\n${result.letter}`
  );
  assert.ok(
    !result.letter.includes('severe financial hardship'),
    'Invented hardship claim must be removed'
  );
  assert.ok(
    result.letter.includes('3. [Mention any personal or family hardship caused, if any]'),
    `Expected hardship placeholder, got:\n${result.letter}`
  );
  assert.ok(
    result.letter.includes('Enclosures:\n1. Copy of Ration Card'),
    'Enclosures section must remain intact'
  );
});

test('2. Grounding preserves prior visits, dates, and amounts when user actually stated them', () => {
  const aiLetter = `To,
The District Supply Officer

Respected Sir/Madam,

1. My wife's name was removed on 15 January 2026 and we have not received rice for 3 months.
2. I approached the local fair price shop dealer twice, but no corrective action has been taken.
3. I paid Rs. 500 as fee without receipt.

Enclosures:
1. Copy of Ration Card`;

  const result = enforceLetterGrounding(aiLetter, {
    userMessages: [
      'My wife name was removed on 15 January 2026 and we have not got rice for 3 months. I went to the dealer twice and paid Rs. 500.',
    ],
    fields: [{ label: 'Name', value: 'Murugan' }],
    docType: 'ration_card_request',
    todayDate: '12 December 2026',
  });

  assert.equal(result.replacedPoints.length, 0);
  assert.equal(result.letter, aiLetter);
});

test('3. Grounding replaces unmentioned amounts and unmentioned dates with placeholders while allowing RTI Rs. 10', () => {
  const pensionLetter = `To,
The District Social Welfare Officer

Respected Sir/Madam,

1. My pension of Rs. 2000 has been stopped since August 2025.
2. I submitted my e-KYC and life certificate on 05/09/2025.

Place: Sitamarhi
Date: 12 December 2026`;

  const grounded = enforceLetterGrounding(pensionLetter, {
    userMessages: ['My pension has stopped for 4 months.'],
    fields: [{ label: 'Name', value: 'Kamla Devi' }],
    docType: 'pension_complaint',
    todayDate: '12 December 2026',
  });

  assert.ok(!grounded.letter.includes('Rs. 2000'), 'Unmentioned amount must be replaced');
  assert.ok(!grounded.letter.includes('e-KYC'), 'Unmentioned KYC claim must be replaced');
  assert.ok(grounded.letter.includes('1. [Mention exact amount, if any]'));
  assert.ok(grounded.letter.includes('2. [Mention any documents or verification already submitted, if any]'));

  const rtiLetter = `To,
The Public Information Officer

1. Please provide certified copies of road repair bills and sanction orders.
2. I am enclosing Rs. 10 fee under Section 6(1) of the RTI Act, 2005.`;

  const groundedRti = enforceLetterGrounding(rtiLetter, {
    userMessages: ['I want RTI details of road repair bills in my village.'],
    fields: [{ label: 'Name', value: 'Arun' }],
    docType: 'rti_application',
    todayDate: '12 December 2026',
  });
  assert.equal(groundedRti.replacedPoints.length, 0);
});

test('4. Writing for someone else ("my father\'s pension") asks once and sets applicant Name to match', () => {
  // Turn 1: User says their name is Rahul and mentions father's pension
  const turn1 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: "My name is Rahul. My father's pension has stopped since July.",
    priorCase: null,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  assert.equal(
    turn1.replyText,
    'Is this letter from you or from your father?',
    `Expected behalf disambiguation question, got: ${turn1.replyText}`
  );
  assert.equal(turn1.caseState.behalfContext?.status, 'pending_choice');
  assert.equal(turn1.caseState.behalfContext?.askedOnce, true);

  // Turn 2A: User replies "from my father, his name is Ramesh Kumar" -> applicant Name becomes Ramesh Kumar
  const turn2FatherNamed = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'From my father, his name is Ramesh Kumar',
    priorCase: turn1.caseState,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    userMessages: ["My name is Rahul. My father's pension has stopped since July."],
    forceTemplate: true,
  });

  const nameFieldA = turn2FatherNamed.caseState.fields.find((f) => f.label === 'Name');
  assert.equal(nameFieldA?.value, 'Ramesh Kumar');
  assert.equal(turn2FatherNamed.caseState.behalfContext?.status, 'from_beneficiary');
  assert.ok(turn2FatherNamed.caseState.letter.includes('I, Ramesh Kumar,'));
  assert.ok(!turn2FatherNamed.replyText.includes('from you or from your father'));

  // Turn 2B: User replies only "from my father" -> clears Rahul and asks for father's full name
  const turn2FatherUnnamed = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'From my father',
    priorCase: turn1.caseState,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  assert.equal(turn2FatherUnnamed.caseState.fields.find((f) => f.label === 'Name'), undefined);
  assert.equal(turn2FatherUnnamed.replyText, "What is your father's full name?");

  // Turn 3B: User gives father's name -> applicant Name becomes Mohan Lal
  const turn3FatherName = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'Mohan Lal',
    priorCase: turn2FatherUnnamed.caseState,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  assert.equal(turn3FatherName.caseState.fields.find((f) => f.label === 'Name')?.value, 'Mohan Lal');
  assert.ok(turn3FatherName.caseState.letter.includes('I, Mohan Lal,'));

  // Turn 2C: User replies "from me" -> keeps Rahul as applicant Name
  const turn2Me = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'From me',
    priorCase: turn1.caseState,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  assert.equal(turn2Me.caseState.fields.find((f) => f.label === 'Name')?.value, 'Rahul');
  assert.equal(turn2Me.caseState.behalfContext?.status, 'from_user');
  assert.ok(!turn2Me.replyText.includes('from you or from your father'));
});

test('5. Localized "One moment" wait message is available for all 13 languages', () => {
  for (const opt of types.LANGUAGE_OPTIONS) {
    const cue = templates.getOneMomentSpokenMessage(opt.code);
    assert.ok(cue.text.trim().length > 0, `Missing One moment phrase for ${opt.code}`);
    assert.equal(cue.lang, opt.bcp47);
  }
  assert.equal(templates.getOneMomentSpokenMessage('en').text, 'One moment.');
});

test('6. Madurai ration card case (English): strips BPL, essential commodities, severe hardship, family size, health, and unmentioned visits across entire letter', () => {
  const embellishedMaduraiLetter = `To,
The Taluk Supply Officer,
Taluk Civil Supplies Office, Melur,
Madurai District, Tamil Nadu.

Subject: Restoration of wife's name and supply of rice and other essential commodities in BPL Ration Card TN-334455

Respected Sir/Madam,

I, Murugan, a citizen below the poverty line, residing at Village Keelavalavu, Taluk Melur, District Madurai, Tamil Nadu, PIN 625106, respectfully submit this application.

1. I hold ration card number TN-334455 and support a family of five with elderly parents.
2. My wife's name was arbitrarily removed from the ration card and we have not received rice and other essential commodities for the past 3 months, causing severe hardship to my family.
3. I have approached the local fair price shop dealer and concerned officials several times, but no corrective action has been taken.
4. I am suffering from chronic illness and facing severe financial hardship.

I kindly request you to restore my wife's name in ration card TN-334455 and resume supply of essential commodities to relieve our severe hardship.

Enclosures:
1. Copy of Ration Card (TN-334455)

Place: Keelavalavu, Melur, Madurai, Tamil Nadu
Date: 13 December 2026

Yours faithfully,
Murugan`;

  const result = enforceLetterGrounding(embellishedMaduraiLetter, {
    userMessages: [
      "My name is Murugan from Keelavalavu village, Melur taluk, Madurai district, Tamil Nadu, PIN 625106. My ration card number is TN-334455. My wife's name was removed from the ration card and we have not received rice for 3 months.",
    ],
    fields: [
      { label: 'Name', value: 'Murugan' },
      { label: 'Village', value: 'Keelavalavu' },
      { label: 'Taluk', value: 'Melur' },
      { label: 'District', value: 'Madurai' },
      { label: 'State', value: 'Tamil Nadu' },
      { label: 'PIN Code', value: '625106' },
      { label: 'Ration Card / Application Ref', value: 'TN-334455' },
    ],
    docType: 'ration_card_request',
    todayDate: '13 December 2026',
    letterLanguage: 'en',
  });

  // Forbidden embellishments must all be gone (outside bracketed placeholders)
  const nonPlaceholderText = result.letter.replace(/\[[^\]\n]+\]/g, '');
  assert.ok(!/below the poverty line|\bBPL\b/i.test(result.letter), `Must remove BPL/poverty line:\n${result.letter}`);
  assert.ok(!/essential commodities/i.test(result.letter), `Must remove essential commodities when only rice was mentioned:\n${result.letter}`);
  assert.ok(!/severe\s+(?:financial\s+)?hardship|hardship/i.test(nonPlaceholderText), `Must remove severe hardship:\n${result.letter}`);
  assert.ok(!/family of five|elderly parents/i.test(result.letter), `Must remove invented family size:\n${result.letter}`);
  assert.ok(!/chronic illness/i.test(result.letter), `Must remove invented health claim:\n${result.letter}`);
  assert.ok(!/approached the local fair price shop dealer/i.test(result.letter), `Must remove invented prior visit:\n${result.letter}`);
  assert.ok(!/arbitrarily/i.test(result.letter), `Must remove unsupported adjective "arbitrarily":\n${result.letter}`);

  // User's actual facts must remain intact
  assert.ok(result.letter.includes('Murugan'));
  assert.ok(result.letter.includes('TN-334455'));
  assert.ok(result.letter.includes("wife's name was removed from the ration card"));
  assert.ok(result.letter.includes('not received rice for the past 3 months'));
  assert.ok(result.letter.includes('resume supply of rice.'));
  assert.ok(result.letter.includes('3. [Mention any earlier visits or complaints, if any]'));
  assert.ok(result.letter.includes('4. [Mention any personal or family hardship caused, if any]'));
});

test('7. Madurai ration card case (Tamil): removes Tamil BPL/essential commodities/hardship embellishments and formats date in Tamil', async () => {
  const { localizeDateInLetter, formatLocalizedDate } = await import('../src/utils/letterGrounding.js');

  const tamilEmbellished = `பெறுநர்,
வட்ட வழங்கல் அலுவலர்,
மேலூர் வட்டம், மதுரை மாவட்டம், தமிழ்நாடு.

பொருள்: ரேஷன் கார்டு TN-334455 - அரிசி மற்றும் பிற அத்தியாவசியப் பொருட்கள் வழங்கக் கோரி

மதிப்பிற்குரிய ஐயா/அம்மா,

நான், முருகன், வறுமைக் கோட்டிற்குக் கீழ் வாழும் குடிமகன், கீழவளவு கிராமம், மேலூர் வட்டம், மதுரை மாவட்டம் - 625106 என்ற முகவரியில் வசித்து வருகிறேன்.

1. எனது ரேஷன் கார்டு எண் TN-334455. எனது மனைவியின் பெயர் நீக்கப்பட்டு கடந்த 3 மாதங்களாக அரிசி மற்றும் பிற அத்தியாவசியப் பொருட்கள் கிடைக்கவில்லை, இதனால் எனது குடும்பத்திற்கு கடும் சிரமம் ஏற்பட்டுள்ளது.
2. நியாய விலைக் கடை விற்பனையாளரை பலமுறை அணுகியும் எந்த நடவடிக்கையும் எடுக்கப்படவில்லை.

எனது மனைவியின் பெயரை மீண்டும் சேர்த்து அத்தியாவசியப் பொருட்கள் வழங்கக் கேட்டுக்கொள்கிறேன்.

இடம்: கீழவளவு, மேலூர், மதுரை
தேதி: 13 December 2026

தங்கள் உண்மையுள்ள,
முருகன்`;

  const grounded = enforceLetterGrounding(tamilEmbellished, {
    userMessages: [
      'என் பெயர் முருகன், கீழவளவு கிராமம், மேலூர் வட்டம், மதுரை, பின்கோட் 625106. ரேஷன் கார்டு TN-334455. என் மனைவி பெயர் நீக்கப்பட்டு 3 மாதமாக அரிசி கிடைக்கவில்லை.',
    ],
    fields: [
      { label: 'Name', value: 'முருகன்' },
      { label: 'Village', value: 'கீழவளவு' },
      { label: 'Taluk', value: 'மேலூர்' },
      { label: 'District', value: 'மதுரை' },
      { label: 'PIN Code', value: '625106' },
      { label: 'Ration Card / Application Ref', value: 'TN-334455' },
    ],
    docType: 'ration_card_request',
    todayDate: '13 December 2026',
    letterLanguage: 'ta',
  });

  const finalLetter = localizeDateInLetter(grounded.letter, 'ta', '13 December 2026');

  assert.ok(!finalLetter.includes('வறுமைக் கோட்டிற்குக் கீழ்'), `Must strip Tamil BPL claim:\n${finalLetter}`);
  assert.ok(!finalLetter.includes('அத்தியாவசியப் பொருட்கள்'), `Must replace Tamil essential commodities with rice:\n${finalLetter}`);
  assert.ok(!finalLetter.includes('கடும் சிரமம்'), `Must strip Tamil severe hardship:\n${finalLetter}`);
  assert.ok(!finalLetter.includes('பலமுறை அணுகியும்'), `Must replace Tamil invented prior visit:\n${finalLetter}`);
  assert.ok(finalLetter.includes('அரிசி'), 'Must keep rice (அரிசி)');
  assert.ok(finalLetter.includes('தேதி: 13 டிசம்பர் 2026'), `Expected Tamil date 13 டிசம்பர் 2026:\n${finalLetter}`);

  assert.equal(formatLocalizedDate(new Date(2026, 11, 13), 'ta'), '13 டிசம்பர் 2026');
  assert.equal(formatLocalizedDate(new Date(2026, 11, 13), 'hi'), '13 दिसंबर 2026');
  assert.equal(formatLocalizedDate(new Date(2026, 11, 13), 'kn'), '13 ಡಿಸೆಂಬರ್ 2026');
  assert.equal(formatLocalizedDate(new Date(2026, 11, 13), 'en'), '13 December 2026');

  const hindiDateNorm = localizeDateInLetter('दिनांक: 13 December 2026', 'hi');
  assert.equal(hindiDateNorm, 'दिनांक: 13 दिसंबर 2026');
});

test('8. Address gating: district/taluk alone does NOT mark Location filled; asks Village/Ward then PIN Code one question at a time before Ready to sign', () => {
  // Turn 1: User gives Name, Melur taluk, Madurai district, Tamil Nadu, Ration Card ID, and issue — NO village/ward and NO PIN code!
  const turn1 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance:
      "My name is Murugan from Melur taluk, Madurai district, Tamil Nadu. My ration card number is TN-334455. My wife's name was removed and we have not received rice for 3 months.",
    priorCase: null,
    selectedLanguages: ['en'],
    todayDate: '13 December 2026',
    forceTemplate: true,
  });

  assert.equal(turn1.caseState.ready, false, 'Must NOT be ready without village/ward and PIN code');
  const breakdown1 = caseEngine.getValidationBreakdown(turn1.caseState);
  assert.ok(
    breakdown1.requiredMissing.some((m) => /Location/i.test(m)),
    `Location must remain missing when only district/taluk is given, got: ${JSON.stringify(breakdown1.requiredMissing)}`
  );
  assert.ok(
    breakdown1.requiredMissing.includes('PIN Code'),
    `PIN Code must be listed as missing, got: ${JSON.stringify(breakdown1.requiredMissing)}`
  );
  assert.match(
    turn1.replyText,
    /Which village or ward/i,
    `Turn 1 must ask specifically for village/ward first, got: ${turn1.replyText}`
  );

  // Turn 2: User replies with Village ("Keelavalavu") — now Location is filled, but PIN Code is still missing!
  const turn2 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'Keelavalavu',
    priorCase: turn1.caseState,
    selectedLanguages: ['en'],
    todayDate: '13 December 2026',
    userMessages: [
      "My name is Murugan from Melur taluk, Madurai district, Tamil Nadu. My ration card number is TN-334455. My wife's name was removed and we have not received rice for 3 months.",
    ],
    forceTemplate: true,
  });

  assert.equal(turn2.caseState.ready, false, 'Must NOT be ready while PIN code is still missing');
  assert.ok(
    turn2.caseState.fields.some((f) => f.label === 'Village' && f.value === 'Keelavalavu'),
    `Expected Village: Keelavalavu in fields, got: ${JSON.stringify(turn2.caseState.fields)}`
  );
  assert.ok(
    !turn2.caseState.missing.some((m) => /Location/i.test(m)),
    `Location should now be filled, missing: ${JSON.stringify(turn2.caseState.missing)}`
  );
  assert.deepEqual(turn2.caseState.missing, ['PIN Code']);
  assert.match(
    turn2.replyText,
    /PIN code/i,
    `Turn 2 must ask for PIN code, got: ${turn2.replyText}`
  );

  // Turn 3: User replies with 6-digit PIN code ("625106") — now Ready to sign!
  const turn3 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: '625106',
    priorCase: turn2.caseState,
    selectedLanguages: ['en'],
    todayDate: '13 December 2026',
    userMessages: [
      "My name is Murugan from Melur taluk, Madurai district, Tamil Nadu. My ration card number is TN-334455. My wife's name was removed and we have not received rice for 3 months.",
      'Keelavalavu',
    ],
    forceTemplate: true,
  });

  assert.equal(turn3.caseState.ready, true, 'Must be Ready to sign once Village and PIN code are given');
  assert.ok(
    turn3.caseState.fields.some((f) => f.label === 'PIN Code' && f.value === '625106'),
    `Expected PIN Code: 625106 in fields, got: ${JSON.stringify(turn3.caseState.fields)}`
  );
  assert.ok(
    turn3.caseState.fields.some((f) => /Ration Card/i.test(f.label) && f.value === 'TN-334455'),
    'PIN code must NOT overwrite Ration Card ID'
  );
  assert.ok(turn3.caseState.letter.includes('Village Keelavalavu'));
  assert.ok(turn3.caseState.letter.includes('PIN 625106'));
  assert.ok(turn3.caseState.letter.includes('regular monthly rice supply'));
  assert.ok(!/essential commodities/i.test(turn3.caseState.letter));
});

