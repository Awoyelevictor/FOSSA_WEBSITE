export const FOSSA_DEPARTMENTS = [
  'Computer Science',
  'Computer Information System (CIS)',
  'Microbiology',
  'Biochemistry',
  'Biology',
  'Chemistry',
  'Physics',
  'Mathematics',
  'Health Information Management',
];

export const FOSSA_LEVELS = [100, 200, 300, 400, 500, 600];

export function normalizeDepartment(value) {
  const clean = String(value || '').trim();
  return /^all(\s+departments)?$/i.test(clean) ? '' : clean;
}

export function normalizeLevel(value) {
  const clean = String(value ?? '').trim();
  if (!clean || /^all(\s+levels)?$/i.test(clean)) return '';
  const digits = clean.replace(/\D/g, '');
  return digits || '';
}

export function isGeneralResource(item) {
  const source = item?.payload || item || {};
  if (source.audience === 'all') return true;
  const dept = normalizeDepartment(source.department);
  const level = normalizeLevel(source.level);
  return !dept && !level;
}

export function getAudienceLabel(item) {
  const source = item?.payload || item || {};
  if (isGeneralResource(source)) return 'All Users (General)';
  const dept = normalizeDepartment(source.department) || 'All Departments';
  const level = normalizeLevel(source.level);
  return `${dept} · ${level ? `${level}L` : 'All Levels'}`;
}

export function matchesAudienceFilter(item, departmentFilter, levelFilter) {
  const source = item?.payload || item || {};
  const itemDept = normalizeDepartment(source.department);
  const itemLevel = normalizeLevel(source.level);

  const wantDept = departmentFilter && departmentFilter !== 'All Departments' ? departmentFilter : '';
  const wantLevel = levelFilter && levelFilter !== 'All Levels' ? normalizeLevel(levelFilter) : '';

  // General (empty) department/level resources are visible under every filter.
  const deptOk = !wantDept || !itemDept || itemDept.toLowerCase() === wantDept.toLowerCase();
  const levelOk = !wantLevel || !itemLevel || itemLevel === wantLevel;

  return deptOk && levelOk;
}
