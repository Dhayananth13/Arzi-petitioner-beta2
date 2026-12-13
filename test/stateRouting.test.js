import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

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

const routing = await loadTsModule('src/data/officeRouting.ts');
const caseEngine = await loadTsModule('src/utils/caseEngine.ts');
const templates = await loadTsModule('src/utils/templates.ts');
const submissionGuide = await loadTsModule('src/utils/submissionGuide.ts');

const ALL_DOC_TYPES = [
  'pension_complaint',
  'rti_application',
  'ration_card_request',
  'land_record_correction',
  'wage_complaint',
  'public_grievance',
  'police_complaint',
  'consumer_complaint',
  'bank_complaint',
  'scholarship_appeal',
  'health_service_complaint',
  'other_application',
];

const VALID_LEVELS = new Set(['village', 'taluk', 'block', 'district', 'state']);

test('1. All 4 configured states (Karnataka, Tamil Nadu, Bihar, Uttar Pradesh) cover all 12 petition types with authentic officer, department, level, and source notes', () => {
  const expectedStates = [
    { code: 'KA', name: 'Karnataka' },
    { code: 'TN', name: 'Tamil Nadu' },
    { code: 'BR', name: 'Bihar' },
    { code: 'UP', name: 'Uttar Pradesh' },
  ];

  for (const st of expectedStates) {
    const cfg = routing.STATE_ROUTING_REGISTRY[st.code];
    assert.ok(cfg, `Missing state registry entry for ${st.code}`);
    assert.equal(cfg.stateName, st.name);

    for (const docType of ALL_DOC_TYPES) {
      const entry = cfg.entries[docType];
      assert.ok(entry, `Missing ${docType} entry for ${st.name}`);
      assert.ok(
        entry.officerDesignation.trim().length > 0,
        `Empty officerDesignation for ${st.code}/${docType}`
      );
      assert.ok(
        entry.departmentName.trim().length > 0,
        `Empty departmentName for ${st.code}/${docType}`
      );
      assert.ok(
        VALID_LEVELS.has(entry.officeLevel),
        `Invalid officeLevel "${entry.officeLevel}" for ${st.code}/${docType}`
      );
      assert.ok(
        Array.isArray(entry.addressLines) && entry.addressLines.length >= 2,
        `Invalid addressLines for ${st.code}/${docType}`
      );
      assert.ok(
        entry.reason.trim().length > 10,
        `Missing reason for ${st.code}/${docType}`
      );
      assert.ok(
        entry.source.trim().length > 10,
        `Missing source note for ${st.code}/${docType}`
      );
    }
  }
});

test('2. Tamil Nadu Melur / Madurai land record petition formats exact Taluk-level To block and Through: VAO/Firka Surveyor line', () => {
  const fields = [
    { label: 'Name', value: 'Senthil Kumar' },
    { label: 'Village', value: 'Keelavalavu' },
    { label: 'Taluk', value: 'Melur' },
    { label: 'District', value: 'Madurai' },
    { label: 'State', value: 'Tamil Nadu' },
    { label: 'Patta / Survey No.', value: 'Survey 142/3' },
    { label: 'Problem Details', value: 'Patta name transfer has been pending for 4 months' },
  ];

  const resolved = routing.resolveOfficeRouting('land_record_correction', fields);
  assert.equal(resolved.mode, 'state_specific');
  assert.equal(resolved.routingLabel, 'Routing: State-specific (Tamil Nadu)');
  assert.equal(resolved.officeLevel, 'taluk');
  assert.equal(resolved.needsCscVerificationNote, false);
  assert.equal(
    resolved.formattedToBlock,
    `To,
The Tahsildar,
Taluk Office, Melur,
Madurai District, Tamil Nadu.

Through: The Village Administrative Officer (VAO) / Firka Surveyor`
  );

  const letter = templates.buildTemplateLetter(
    'land_record_correction',
    resolved.authoritySummary,
    fields,
    '12 December 2026'
  );
  assert.ok(
    letter.startsWith(
      `To,
The Tahsildar,
Taluk Office, Melur,
Madurai District, Tamil Nadu.

Through: The Village Administrative Officer (VAO) / Firka Surveyor`
    ),
    `Expected exact Melur/Madurai To + Through header, got:\n${letter.slice(0, 260)}`
  );
});

test('3. Karnataka, Bihar, and Uttar Pradesh resolve to authentic state departments, officers, levels, and portals', () => {
  // Karnataka ration card -> Tahsildar / Food Shirastedar (Ahara) at Taluk level
  const kaRation = routing.resolveOfficeRouting('ration_card_request', [
    { label: 'Taluk', value: 'Sira' },
    { label: 'District', value: 'Tumakuru' },
    { label: 'State', value: 'Karnataka' },
  ]);
  assert.equal(kaRation.mode, 'state_specific');
  assert.equal(kaRation.routingLabel, 'Routing: State-specific (Karnataka)');
  assert.match(kaRation.officerDesignation, /Tahsildar|Food Shirastedar/i);
  assert.match(kaRation.departmentName, /Food, Civil Supplies/i);
  assert.equal(kaRation.officeLevel, 'taluk');
  assert.ok(kaRation.formattedToBlock.includes('Taluk Office, Sira,'));
  assert.ok(kaRation.formattedToBlock.includes('Tumakuru District, Karnataka.'));
  assert.match(kaRation.onlinePortal?.url || '', /ahara\.kar\.nic\.in/);

  // Bihar land record -> Circle Officer (Anchal Adhikari), Anchal Office, Bihar Bhumi + Through: Revenue Karamchari
  const brLand = routing.resolveOfficeRouting('land_record_correction', [
    { label: 'Block', value: 'Thawe' },
    { label: 'District', value: 'Gopalganj' },
    { label: 'State', value: 'Bihar' },
  ]);
  assert.equal(brLand.mode, 'state_specific');
  assert.equal(brLand.routingLabel, 'Routing: State-specific (Bihar)');
  assert.match(brLand.officerDesignation, /Circle Officer.*Anchal Adhikari/i);
  assert.ok(brLand.formattedToBlock.includes('Anchal Office, Thawe,'));
  assert.ok(brLand.formattedToBlock.includes('Through: The Revenue Karamchari'));
  assert.match(brLand.onlinePortal?.url || '', /biharbhumi\.bihar\.gov\.in/);

  // Uttar Pradesh pension -> Zila Samaj Kalyan Adhikari at Vikas Bhawan + Through: BDO
  const upPension = routing.resolveOfficeRouting('pension_complaint', [
    { label: 'Block', value: 'Mohanlalganj' },
    { label: 'District', value: 'Lucknow' },
    { label: 'State', value: 'Uttar Pradesh' },
  ]);
  assert.equal(upPension.mode, 'state_specific');
  assert.equal(upPension.routingLabel, 'Routing: State-specific (Uttar Pradesh)');
  assert.match(upPension.officerDesignation, /Zila Samaj Kalyan Adhikari/i);
  assert.ok(upPension.formattedToBlock.includes('Vikas Bhawan,'));
  assert.ok(
    upPension.formattedToBlock.includes(
      'Through: The Block Development Officer (BDO), Mohanlalganj Block'
    )
  );
  assert.match(upPension.onlinePortal?.url || '', /sspy-up\.gov\.in/);
});

test('4. Unconfigured states fall back to generic routing and trigger the CSC verification note', () => {
  const mhFields = [
    { label: 'Name', value: 'Sunita Patil' },
    { label: 'District', value: 'Pune' },
    { label: 'State', value: 'Maharashtra' },
  ];
  const resolved = routing.resolveOfficeRouting('pension_complaint', mhFields);
  assert.equal(resolved.mode, 'generic');
  assert.equal(resolved.routingLabel, 'Routing: Generic, verify at CSC');
  assert.equal(resolved.needsCscVerificationNote, true);
  assert.equal(resolved.officerDesignation, 'District Social Welfare Officer');

  const guidance = submissionGuide.buildSubmissionGuidance({
    doc_type: 'pension_complaint',
    authority: resolved.authoritySummary,
    fields: mhFields,
  });
  assert.equal(guidance.routingMode, 'generic');
  assert.equal(guidance.needsCscVerificationNote, true);
  assert.equal(
    guidance.cscConfirmationNote,
    'Please confirm the exact office at your nearest Common Service Centre (CSC).'
  );
});

test('5. Missing taluk/block triggers a voice follow-up question and populates the addressed letter once answered', () => {
  // User gives name, village, district (Madurai, Tamil Nadu), PIN, survey no., and land issue — but NO taluk yet
  const turn1 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance:
      'My name is Karthik from Keelavalavu village, Madurai district, Tamil Nadu, PIN 625106. My land survey number 55/2 patta transfer is pending for 3 months.',
    priorCase: null,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  assert.equal(turn1.caseState.doc_type, 'land_record_correction');
  assert.equal(turn1.caseState.ready, false);
  assert.ok(
    turn1.caseState.missing.includes('Taluk'),
    `Expected missing to include Taluk, got: ${JSON.stringify(turn1.caseState.missing)}`
  );
  assert.match(
    turn1.replyText,
    /Which taluk/i,
    `Expected voice follow-up asking for taluk, got: ${turn1.replyText}`
  );

  // User replies with just the taluk name ("Melur")
  const turn2 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'Melur',
    priorCase: turn1.caseState,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    userMessages: [
      'My name is Karthik from Keelavalavu village, Madurai district, Tamil Nadu, PIN 625106. My land survey number 55/2 patta transfer is pending for 3 months.',
    ],
    forceTemplate: true,
  });

  assert.equal(turn2.caseState.ready, true);
  assert.ok(
    turn2.caseState.fields.some(
      (f) => f.label === 'Taluk' && f.value === 'Melur'
    ),
    `Expected Taluk: Melur in fields, got: ${JSON.stringify(turn2.caseState.fields)}`
  );
  assert.ok(
    turn2.caseState.letter.includes('Taluk Office, Melur,\nMadurai District, Tamil Nadu.'),
    `Expected Melur Taluk Office in letter, got:\n${turn2.caseState.letter}`
  );
  assert.ok(
    turn2.caseState.letter.includes(
      'Through: The Village Administrative Officer (VAO) / Firka Surveyor'
    )
  );
});

test('6. Where to submit card and Under the hood breakdown both expose state-specific office, department, Through channel, and portal', () => {
  const fields = [
    { label: 'Name', value: 'Ravi Gowda' },
    { label: 'Taluk', value: 'Gubbi' },
    { label: 'District', value: 'Tumakuru' },
    { label: 'State', value: 'Karnataka' },
    { label: 'Pension ID', value: 'KA-PEN-9012' },
    { label: 'Last Paid Month', value: 'August 2026' },
  ];
  const caseState = {
    doc_type: 'pension_complaint',
    authority:
      'The Tahsildar (Social Security & Pensions), Taluk Office (Nadakacheri / DSSP), Gubbi, Tumakuru District, Karnataka',
    fields,
    missing: [],
    ready: true,
    letter: 'test',
    summary_spoken: 'test',
    reply_language: 'kn-IN',
  };

  const breakdown = caseEngine.getValidationBreakdown(caseState);
  assert.equal(breakdown.routing?.routingLabel, 'Routing: State-specific (Karnataka)');
  assert.match(breakdown.routing?.officerDesignation || '', /Tahsildar/);
  assert.match(breakdown.routing?.departmentName || '', /Social Security and Pensions/i);
  assert.ok(breakdown.routing?.source);

  const guidance = submissionGuide.buildSubmissionGuidance(caseState);
  assert.equal(guidance.routingMode, 'state_specific');
  assert.equal(guidance.needsCscVerificationNote, false);
  assert.match(guidance.officeTitle, /Tahsildar/i);
  assert.match(guidance.departmentName || '', /Social Security and Pensions/i);
  assert.match(guidance.onlinePortal?.url || '', /sevasindhu\.karnataka\.gov\.in/);
});

test('7. Single data file extensibility: adding a new state to STATE_ROUTING_REGISTRY works without code changes', () => {
  routing.STATE_ROUTING_REGISTRY.KL = {
    stateCode: 'KL',
    stateName: 'Kerala',
    defaultSubDistrictTerm: 'Taluk',
    matchPattern: /\b(?:kerala|kochi|ernakulam)\b/i,
    entries: {
      land_record_correction: {
        officerDesignation: 'The Tahsildar (Land Records)',
        departmentName: 'Revenue Department, Government of Kerala',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar (Land Records),',
          'Taluk Office, {taluk},',
          '{district} District, Kerala.',
        ],
        throughChannel: 'The Village Officer, {village} Village Office',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Office / Village Office (ReLIS Kerala)',
        onlinePortal: {
          name: 'ReLIS Kerala',
          url: 'https://relis.kerala.gov.in/',
        },
        onlineNote: 'Apply online via ReLIS Kerala or at your Village Office.',
        reason: 'In Kerala, land record corrections are handled by the Tahsildar (LR) via the Village Officer.',
        source: 'Revenue Department, Govt. of Kerala',
      },
    },
  };

  try {
    const klResolved = routing.resolveOfficeRouting('land_record_correction', [
      { label: 'Village', value: 'Aluva' },
      { label: 'Taluk', value: 'Aluva' },
      { label: 'District', value: 'Ernakulam' },
      { label: 'State', value: 'Kerala' },
    ]);
    assert.equal(klResolved.mode, 'state_specific');
    assert.equal(klResolved.routingLabel, 'Routing: State-specific (Kerala)');
    assert.ok(klResolved.formattedToBlock.includes('Taluk Office, Aluva,'));
    assert.ok(
      klResolved.formattedToBlock.includes('Through: The Village Officer, Aluva Village Office')
    );
  } finally {
    delete routing.STATE_ROUTING_REGISTRY.KL;
  }
});
