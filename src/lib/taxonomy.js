// Single source of truth for demographic categories.
// Used by the import, forms/filters, and dashboard analysis.
//
// IMPORTANT:
// Keep these canonical values synchronized with the final
// BiasGuard candidate dataset.
//
// Final demographic fields:
// - gender
// - ethnicity
// - age_group
// - department

export const GENDERS = [
  'Male',
  'Female',
  'Non-binary',
  'Prefer not to say',
];

export const ETHNICITIES = [
  'White',
  'Black/African American',
  'Hispanic/Latino',
  'Asian',
  'Native American',
  'Pacific Islander',
  'Middle Eastern/North African',
  'Two or more races',
  'Prefer not to say',
];

// Standard age brackets used throughout BiasGuard.
export const AGE_GROUPS = [
  '18-24',
  '25-34',
  '35-44',
  '45-54',
  '55+',
];

// Departments used by the final candidate dataset.
export const DEPARTMENTS = [
  'Cybersecurity',
  'Marketing',
  'Finance',
  'Data Analytics',
  'Customer Success',
  'Operations',
  'Biomedical Research',
  'Product Management',
  'Human Resources',
  'Software Engineering',
];

// Groups actually compared in selection-rate analysis.
// "Prefer not to say" remains a valid demographic value,
// but is excluded from demographic comparison groups.
export const GENDER_ANALYSIS = [
  'Male',
  'Female',
  'Non-binary',
];

export const ETHNICITY_ANALYSIS = ETHNICITIES.filter(
  (ethnicity) => ethnicity !== 'Prefer not to say'
);

/*
 * Creates a consistent lookup key.
 *
 * Examples:
 *   "Black/African American"
 *   "black african american"
 *   "BLACK  AFRICAN AMERICAN"
 *
 * all become the same lookup key.
 *
 * The special handling for age groups below also converts
 * Unicode dash characters into the normal hyphen format.
 */
const key = (value) => {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[‐-‒–—―]/g, '-')
    .replace(/[^a-z0-9]/g, '');
};

/*
 * Builds a lookup map containing:
 *   canonical values
 *   accepted aliases
 *
 * The returned value is always the canonical taxonomy value.
 */
const build = (canonicalValues, aliases = {}) => {
  const map = {};

  canonicalValues.forEach((canonicalValue) => {
    map[key(canonicalValue)] = canonicalValue;
  });

  Object.entries(aliases).forEach(([target, aliasList]) => {
    aliasList.forEach((alias) => {
      map[key(alias)] = target;
    });
  });

  return map;
};

const MAPS = {
  gender: build(GENDERS, {
    Male: [
      'man',
      'm',
      'male',
      'cis man',
      'cisgender male',
      'cisgender man',
    ],

    Female: [
      'woman',
      'f',
      'female',
      'cis woman',
      'cisgender female',
      'cisgender woman',
    ],

    'Non-binary': [
      'nonbinary',
      'non binary',
      'non-binary',
      'nb',
      'enby',
      'gender nonbinary',
      'gender non-binary',
    ],

    'Prefer not to say': [
      'prefer not to disclose',
      'prefer not to answer',
      'prefer not to say',
      'undisclosed',
      'unknown',
      'decline to state',
      'declined',
      'declined to state',
    ],
  }),

  ethnicity: build(ETHNICITIES, {
    White: [
      'caucasian',
      'white non-hispanic',
      'white non hispanic',
    ],

    'Black/African American': [
      'black',
      'black african american',
      'black or african american',
      'african american',
    ],

    'Hispanic/Latino': [
      'hispanic',
      'latino',
      'latina',
      'latinx',
      'hispanic or latino',
      'hispanic latino',
    ],

    Asian: [
      'asian american',
      'asian/pacific islander',
    ],

    'Native American': [
      'native american or alaska native',
      'native american',
      'american indian',
      'alaska native',
      'american indian or alaska native',
    ],

    'Pacific Islander': [
      'native hawaiian or pacific islander',
      'native hawaiian',
      'pacific islander',
      'hawaiian',
    ],

    'Middle Eastern/North African': [
      'middle eastern or north african',
      'middle eastern/north african',
      'middle eastern north african',
      'mena',
      'middle eastern',
      'north african',
    ],

    'Two or more races': [
      'multiracial',
      'multi-racial',
      'multi racial',
      'mixed',
      'biracial',
      'two or more races',
      'two or more race',
    ],

    'Prefer not to say': [
      'prefer not to disclose',
      'prefer not to answer',
      'prefer not to say',
      'undisclosed',
      'unknown',
      'decline to state',
      'declined',
      'declined to state',
    ],
  }),

  age_group: build(AGE_GROUPS, {
    '18-24': [
      '18 to 24',
      '18–24',
      '18–24 years',
      '18-24 years',
      '18 to 24 years',
      '18 through 24',
    ],

    '25-34': [
      '25 to 34',
      '25–34',
      '25–34 years',
      '25-34 years',
      '25 to 34 years',
      '25 through 34',
    ],

    '35-44': [
      '35 to 44',
      '35–44',
      '35–44 years',
      '35-44 years',
      '35 to 44 years',
      '35 through 44',
    ],

    '45-54': [
      '45 to 54',
      '45–54',
      '45–54 years',
      '45-54 years',
      '45 to 54 years',
      '45 through 54',
    ],

    '55+': [
      '55 plus',
      '55+',
      '55 and over',
      '55 or older',
      '55 and older',
      '55 years and over',
      '55 years or older',
    ],
  }),

  department: build(DEPARTMENTS, {
    Cybersecurity: [
      'cyber security',
      'cyber-security',
      'cybersecurity',
      'information security',
      'infosec',
    ],

    'Marketing': [
      'marketing',
    ],

    Finance: [
      'finance',
      'financial services',
      'financial',
    ],

    'Data Analytics': [
      'data analytics',
      'data analysis',
      'analytics',
      'data analyst',
    ],

    'Customer Success': [
      'customer success',
      'client success',
      'customer experience',
      'cx',
    ],

    Operations: [
      'operations',
      'business operations',
      'ops',
    ],

    'Biomedical Research': [
      'biomedical research',
      'biomedical',
      'medical research',
      'life sciences research',
    ],

    'Product Management': [
      'product management',
      'product manager',
      'product',
    ],

    'Human Resources': [
      'human resources',
      'hr',
      'people operations',
      'people ops',
      'human resource',
    ],

    'Software Engineering': [
      'software engineering',
      'software engineer',
      'software development',
      'engineering',
      'development',
      'developer',
    ],
  }),
};

/**
 * Returns the canonical value for a recognized field/value.
 *
 * Returns null when:
 * - the field is not recognized
 * - the value is empty
 * - the value is not recognized
 */
export function canonicalize(field, value) {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ''
  ) {
    return null;
  }

  return MAPS[field]?.[key(value)] ?? null;
}

/**
 * Returns the canonical value when recognized.
 * If it is not recognized, returns the trimmed original value
 * instead of destroying the imported data.
 */
export function normalizeValue(field, value) {
  if (value === undefined || value === null) {
    return value;
  }

  const canonical = canonicalize(field, value);

  return canonical ?? String(value).trim();
}

/**
 * Normalizes an age-group value specifically.
 *
 * This is useful because CSV files may contain Unicode
 * en dashes such as:
 *
 *   18–24
 *
 * while the dashboard taxonomy uses:
 *
 *   18-24
 */
export function normalizeAgeGroup(value) {
  return canonicalize('age_group', value) ?? (
    value === undefined || value === null
      ? value
      : String(value)
          .trim()
          .replace(/[‐-‒–—―]/g, '-')
  );
}

/**
 * Normalizes gender values.
 */
export function normalizeGender(value) {
  return canonicalize('gender', value) ?? (
    value === undefined || value === null
      ? value
      : String(value).trim()
  );
}

/**
 * Normalizes ethnicity values.
 */
export function normalizeEthnicity(value) {
  return canonicalize('ethnicity', value) ?? (
    value === undefined || value === null
      ? value
      : String(value).trim()
  );
}

/**
 * Normalizes department values.
 */
export function normalizeDepartment(value) {
  return canonicalize('department', value) ?? (
    value === undefined || value === null
      ? value
      : String(value).trim()
  );
}

/**
 * Counts records whose gender, ethnicity, or age_group
 * is missing or not recognized by the taxonomy.
 */
export function countUnrecognized(candidates = []) {
  const out = {
    gender: 0,
    ethnicity: 0,
    age_group: 0,
    any: 0,
    total: candidates.length,
  };

  candidates.forEach((candidate) => {
    const genderUnrecognized =
      canonicalize('gender', candidate.gender) === null;

    const ethnicityUnrecognized =
      canonicalize('ethnicity', candidate.ethnicity) === null;

    const ageGroupUnrecognized =
      canonicalize('age_group', candidate.age_group) === null;

    if (genderUnrecognized) {
      out.gender += 1;
    }

    if (ethnicityUnrecognized) {
      out.ethnicity += 1;
    }

    if (ageGroupUnrecognized) {
      out.age_group += 1;
    }

    if (
      genderUnrecognized ||
      ethnicityUnrecognized ||
      ageGroupUnrecognized
    ) {
      out.any += 1;
    }
  });

  return out;
}

/**
 * Returns true when a value belongs to a recognized
 * taxonomy category.
 */
export function isRecognized(field, value) {
  return canonicalize(field, value) !== null;
}

/**
 * Returns the canonical list for a taxonomy field.
 *
 * Useful for components that need to dynamically access
 * the available options without importing each constant
 * separately.
 */
export function getTaxonomy(field) {
  switch (field) {
    case 'gender':
      return GENDERS;

    case 'ethnicity':
      return ETHNICITIES;

    case 'age_group':
      return AGE_GROUPS;

    case 'department':
      return DEPARTMENTS;

    default:
      return [];
  }
}