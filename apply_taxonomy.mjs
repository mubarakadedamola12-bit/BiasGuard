// Run from the BiasGuard project root:  node apply_taxonomy.mjs
// Patches Dashboard.jsx, Candidates.jsx and CandidateEditDialog.jsx to use src/lib/taxonomy.js.
// A file is only written if EVERY replacement in it matched exactly; otherwise it is left untouched
// and the script tells you which one failed. A .bak copy is made before writing.
import fs from 'node:fs';

// Candidates.jsx filter lists start with 'All', e.g. ['All','Male',...]; fix them to spread the taxonomy.
const FILTER_LISTS = [
  [`['All','Male','Female','Non-binary','Prefer not to say']`, `['All', ...GENDERS]`, 1],
  [`['All','White','Black/African American','Hispanic/Latino','Asian','Native American','Pacific Islander','Two or more races','Prefer not to say']`, `['All', ...ETHNICITIES]`, 1],
  [`['All','18-25','26-35','36-45','46-55','55+']`, `['All', ...AGE_GROUPS]`, 1],
  [`['All','Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product']`, `['All', ...DEPARTMENTS]`, 1],
];
const FORM_LISTS = [
  [`['Male','Female','Non-binary','Prefer not to say']`, `GENDERS`, 1],
  [`['White','Black/African American','Hispanic/Latino','Asian','Native American','Pacific Islander','Two or more races','Prefer not to say']`, `ETHNICITIES`, 1],
  [`['18-25','26-35','36-45','46-55','55+']`, `AGE_GROUPS`, 1],
  [`['Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product']`, `DEPARTMENTS`, 1],
];

const jobs = [
  {
    file: 'src/components/candidates/CandidateEditDialog.jsx',
    imports: 'GENDERS, ETHNICITIES, AGE_GROUPS, DEPARTMENTS',
    reps: FORM_LISTS,
  },
  {
    file: 'src/pages/Candidates.jsx',
    imports: 'GENDERS, ETHNICITIES, AGE_GROUPS, DEPARTMENTS',
    reps: [...FILTER_LISTS, ...FORM_LISTS],
  },
  {
    file: 'src/pages/Dashboard.jsx',
    imports: 'GENDER_ANALYSIS, ETHNICITY_ANALYSIS, AGE_GROUPS, countUnrecognized',
    reps: [
      [`['Male', 'Female', 'Non-binary'].map(g => {`, `GENDER_ANALYSIS.map(g => {`, 1],
      [`['White', 'Black/African American', 'Hispanic/Latino', 'Asian', 'Native American', 'Pacific Islander'].map(e => {`, `ETHNICITY_ANALYSIS.map(e => {`, 1],
      [`const genderGroups = ['Male', 'Female', 'Non-binary']`, `const genderGroups = GENDER_ANALYSIS`, 1],
      [`const ethnicityGroups = ['White', 'Black/African American', 'Hispanic/Latino', 'Asian', 'Native American', 'Pacific Islander', 'Two or more races']`, `const ethnicityGroups = ETHNICITY_ANALYSIS`, 1],
      [`const ageGroups = ['18-25', '26-35', '36-45', '46-55', '55+']`, `const ageGroups = AGE_GROUPS`, 1],
      [`['Male','Female','Non-binary'].map(g =>`, `GENDER_ANALYSIS.map(g =>`, 2],
      [`const totalApplicants = candidates.length;`, `const totalApplicants = candidates.length;\n  const unrecognized = countUnrecognized(candidates);`, 1],
      [`<BiasIndicator value={ageDI} threshold={80} label="Age" variant="badge" />`,
       `<BiasIndicator value={ageDI} threshold={80} label="Age" variant="badge" />\n          {unrecognized.any > 0 && (\n            <span className="text-xs text-warning basis-full">\n              {unrecognized.any.toLocaleString()} of {unrecognized.total.toLocaleString()} records have a missing or unrecognized gender ({unrecognized.gender.toLocaleString()}), ethnicity ({unrecognized.ethnicity.toLocaleString()}) or age group ({unrecognized.age_group.toLocaleString()}) and are left out of those ratios.\n            </span>\n          )}`, 1],
    ],
  },
];

let failed = false;
for (const { file, imports, reps } of jobs) {
  if (!fs.existsSync(file)) { console.log(`SKIP  ${file} (not found - run from the project root)`); failed = true; continue; }
  let src = fs.readFileSync(file, 'utf8');
  if (src.includes("@/lib/taxonomy")) { console.log(`SKIP  ${file} (already patched)`); continue; }
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  let out = src, ok = true;
  for (const [from, to, expected] of reps) {
    const parts = out.split(from);
    const count = parts.length - 1;
    if (count !== expected) { console.log(`FAIL  ${file}: expected ${expected} match(es), found ${count} for: ${from.slice(0, 70)}...`); ok = false; continue; }
    out = parts.join(to.replace(/\n/g, eol));
  }
  if (!ok) { console.log(`      ${file} left unchanged.`); failed = true; continue; }
  out = `import { ${imports} } from '@/lib/taxonomy';${eol}` + out;
  fs.writeFileSync(file + '.bak', src);
  fs.writeFileSync(file, out);
  console.log(`OK    ${file}`);
}
process.exit(failed ? 1 : 0);