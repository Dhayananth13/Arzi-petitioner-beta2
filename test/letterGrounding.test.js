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
