import { AppSettings } from '@/types';

export type SubjectKind = 'quiz' | 'flashcard';

export interface GeneratedQuestion {
  itemKey: string;
  prompt: string;
  answer: string;
  numericAnswer?: number;
  options: string[];
}

export interface FlashcardContent {
  itemKey: string;
  prompt: string;
  answer: string;
}

export interface SubjectDef {
  id: string;
  label: string;
  description: string;
  kind: SubjectKind;
  hasRangeToggle?: boolean;
  getItems: (settings: AppSettings) => string[];
  itemLabel: (key: string) => string;
  generateQuestion?: (itemKeys: string[], settings: AppSettings) => GeneratedQuestion;
  getFlashcard?: (itemKey: string) => FlashcardContent;
}

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function buildOptions(correct: string, distractors: string[]): string[] {
  return shuffle([correct, ...distractors]);
}

function numericDistractors(correct: number, count = 3): string[] {
  const set = new Set<number>();
  const step = Math.max(2, Math.round(Math.abs(correct) * 0.1));
  [correct + 1, correct - 1, correct + 10, correct - 10, correct + step, correct - step].forEach(a => {
    if (a !== correct && a >= 0) set.add(a);
  });
  const reversed = parseInt(String(Math.abs(correct)).split('').reverse().join(''));
  if (!isNaN(reversed) && reversed !== correct && reversed >= 0) set.add(reversed);

  let arr = Array.from(set);
  let guard = 0;
  while (arr.length < count && guard < 50) {
    const filler = correct + Math.floor(Math.random() * 20) - 10;
    if (filler !== correct && filler >= 0 && !arr.includes(filler)) arr.push(filler);
    guard++;
  }
  return shuffle(arr).slice(0, count).map(String);
}

function tablesDistractors(tableNum: number, multiplier: number, correct: number): string[] {
  const dists = new Set<number>();
  dists.add(tableNum * (multiplier + 1));
  dists.add(tableNum * (multiplier - 1));
  dists.add((tableNum + 1) * multiplier);
  dists.add((tableNum - 1) * multiplier);
  dists.add(correct + tableNum);
  dists.add(correct - tableNum);
  dists.add(correct + 10);
  dists.add(correct - 10);
  const reversed = parseInt(String(correct).split('').reverse().join(''));
  if (!isNaN(reversed) && reversed !== correct) dists.add(reversed);
  dists.add(correct + 1);
  dists.add(correct - 1);
  const filtered = Array.from(dists).filter(d => d !== correct && d > 0 && d < 1000 && d !== tableNum);
  return shuffle(filtered).slice(0, 3).map(String);
}

const tablesSubject: SubjectDef = {
  id: 'tables',
  label: 'Times Tables',
  description: 'Multiplication tables 2-20',
  kind: 'quiz',
  hasRangeToggle: true,
  getItems: settings => Array.from({ length: settings.tableRangeMax - 1 }, (_, i) => String(i + 2)),
  itemLabel: key => key,
  generateQuestion: (itemKeys, settings) => {
    const tableNum = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const fullPool = Array.from({ length: 20 }, (_, i) => i + 1);
    const pool = fullPool.filter(m => !settings.excludedMultipliers.includes(m));
    const usablePool = pool.length > 0 ? pool : fullPool;
    const multiplier = usablePool[Math.floor(Math.random() * usablePool.length)];
    const answer = tableNum * multiplier;
    return {
      itemKey: String(tableNum),
      prompt: `${tableNum} × ${multiplier}`,
      answer: String(answer),
      numericAnswer: answer,
      options: buildOptions(String(answer), tablesDistractors(tableNum, multiplier, answer)),
    };
  },
};

const squaresSubject: SubjectDef = {
  id: 'squares',
  label: 'Squares',
  description: 'n² for 1 to 30',
  kind: 'quiz',
  getItems: () => Array.from({ length: 30 }, (_, i) => String(i + 1)),
  itemLabel: key => key,
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const answer = n * n;
    return {
      itemKey: String(n),
      prompt: `${n}²`,
      answer: String(answer),
      numericAnswer: answer,
      options: buildOptions(String(answer), numericDistractors(answer)),
    };
  },
};

const cubesSubject: SubjectDef = {
  id: 'cubes',
  label: 'Cubes',
  description: 'n³ for 1 to 15',
  kind: 'quiz',
  getItems: () => Array.from({ length: 15 }, (_, i) => String(i + 1)),
  itemLabel: key => key,
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const answer = n * n * n;
    return {
      itemKey: String(n),
      prompt: `${n}³`,
      answer: String(answer),
      numericAnswer: answer,
      options: buildOptions(String(answer), numericDistractors(answer)),
    };
  },
};

const sqrootsSubject: SubjectDef = {
  id: 'sqroots',
  label: 'Square Roots',
  description: '√n for perfect squares 1 to 30',
  kind: 'quiz',
  getItems: () => Array.from({ length: 30 }, (_, i) => String(i + 1)),
  itemLabel: key => String(Number(key) * Number(key)),
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const square = n * n;
    return {
      itemKey: String(n),
      prompt: `√${square}`,
      answer: String(n),
      numericAnswer: n,
      options: buildOptions(String(n), numericDistractors(n)),
    };
  },
};

const cbrootsSubject: SubjectDef = {
  id: 'cbroots',
  label: 'Cube Roots',
  description: '∛n for perfect cubes 1 to 15',
  kind: 'quiz',
  getItems: () => Array.from({ length: 15 }, (_, i) => String(i + 1)),
  itemLabel: key => String(Number(key) ** 3),
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const cube = n * n * n;
    return {
      itemKey: String(n),
      prompt: `∛${cube}`,
      answer: String(n),
      numericAnswer: n,
      options: buildOptions(String(n), numericDistractors(n)),
    };
  },
};

function smallestPrimeFactor(n: number): number {
  if (n % 2 === 0) return 2;
  for (let i = 3; i * i <= n; i += 2) {
    if (n % i === 0) return i;
  }
  return n;
}

const primesSubject: SubjectDef = {
  id: 'primes',
  label: 'Primes & Factors',
  description: 'Smallest prime factor, 2 to 50',
  kind: 'quiz',
  getItems: () => Array.from({ length: 49 }, (_, i) => String(i + 2)),
  itemLabel: key => key,
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const answer = smallestPrimeFactor(n);
    const primePool = [2, 3, 5, 7, 11, 13, 17, 19, 23];
    const distractors = shuffle(primePool.filter(p => p !== answer)).slice(0, 3).map(String);
    return {
      itemKey: String(n),
      prompt: `Smallest prime factor of ${n}`,
      answer: String(answer),
      numericAnswer: answer,
      options: buildOptions(String(answer), distractors),
    };
  },
};

const TRIG_ANGLES = [0, 30, 45, 60, 90];
const TRIG_FUNCS = ['sin', 'cos', 'tan'] as const;

const TRIG_VALUES: Record<string, string> = {
  sin0: '0', sin30: '1/2', sin45: '√2/2', sin60: '√3/2', sin90: '1',
  cos0: '1', cos30: '√3/2', cos45: '√2/2', cos60: '1/2', cos90: '0',
  tan0: '0', tan30: '1/√3', tan45: '1', tan60: '√3', tan90: 'Undefined',
};

const TRIG_POOL = Array.from(new Set(Object.values(TRIG_VALUES)));

function parseTrigKey(key: string): { func: string; angle: string } {
  const match = key.match(/^([a-z]+)(\d+)$/);
  return match ? { func: match[1], angle: match[2] } : { func: key, angle: '' };
}

const trigSubject: SubjectDef = {
  id: 'trig',
  label: 'Trig Ratios',
  description: 'sin, cos, tan of standard angles',
  kind: 'quiz',
  getItems: () => TRIG_ANGLES.flatMap(a => TRIG_FUNCS.map(f => `${f}${a}`)),
  itemLabel: key => {
    const { func, angle } = parseTrigKey(key);
    return `${func} ${angle}°`;
  },
  generateQuestion: itemKeys => {
    const key = itemKeys[Math.floor(Math.random() * itemKeys.length)];
    const answer = TRIG_VALUES[key];
    const distractors = shuffle(TRIG_POOL.filter(v => v !== answer)).slice(0, 3);
    const { func, angle } = parseTrigKey(key);
    return {
      itemKey: key,
      prompt: `${func} ${angle}°`,
      answer,
      options: buildOptions(answer, distractors),
    };
  },
};

const IDENTITY_CARDS: FlashcardContent[] = [
  { itemKey: 'sq_sum', prompt: '(a + b)²', answer: 'a² + 2ab + b²' },
  { itemKey: 'sq_diff', prompt: '(a − b)²', answer: 'a² − 2ab + b²' },
  { itemKey: 'diff_sq', prompt: 'a² − b²', answer: '(a + b)(a − b)' },
  { itemKey: 'cube_sum', prompt: '(a + b)³', answer: 'a³ + 3a²b + 3ab² + b³' },
  { itemKey: 'cube_diff', prompt: '(a − b)³', answer: 'a³ − 3a²b + 3ab² − b³' },
  { itemKey: 'sum_cubes', prompt: 'a³ + b³', answer: '(a + b)(a² − ab + b²)' },
  { itemKey: 'diff_cubes', prompt: 'a³ − b³', answer: '(a − b)(a² + ab + b²)' },
  { itemKey: 'trinomial_sq', prompt: '(a + b + c)²', answer: 'a² + b² + c² + 2ab + 2bc + 2ca' },
  { itemKey: 'quadratic', prompt: 'Quadratic Formula', answer: 'x = (−b ± √(b² − 4ac)) / 2a' },
  { itemKey: 'pythagoras', prompt: 'Pythagoras Theorem', answer: 'a² + b² = c²' },
];

const identitiesSubject: SubjectDef = {
  id: 'identities',
  label: 'Algebraic Identities',
  description: 'Common formulas to memorize',
  kind: 'flashcard',
  getItems: () => IDENTITY_CARDS.map(c => c.itemKey),
  itemLabel: key => IDENTITY_CARDS.find(c => c.itemKey === key)?.prompt || key,
  getFlashcard: key => IDENTITY_CARDS.find(c => c.itemKey === key)!,
};

const GEOMETRY_CARDS: FlashcardContent[] = [
  { itemKey: 'circle_area', prompt: 'Area of Circle', answer: 'π r²' },
  { itemKey: 'circle_circ', prompt: 'Circumference of Circle', answer: '2 π r' },
  { itemKey: 'rect_area', prompt: 'Area of Rectangle', answer: 'length × breadth' },
  { itemKey: 'tri_area', prompt: 'Area of Triangle', answer: '½ × base × height' },
  { itemKey: 'sq_area', prompt: 'Area of Square', answer: 'side²' },
  { itemKey: 'sq_perim', prompt: 'Perimeter of Square', answer: '4 × side' },
  { itemKey: 'cube_vol', prompt: 'Volume of Cube', answer: 'side³' },
  { itemKey: 'cuboid_vol', prompt: 'Volume of Cuboid', answer: 'l × b × h' },
  { itemKey: 'cyl_vol', prompt: 'Volume of Cylinder', answer: 'π r² h' },
  { itemKey: 'sphere_vol', prompt: 'Volume of Sphere', answer: '(4/3) π r³' },
  { itemKey: 'cyl_csa', prompt: 'Curved Surface Area of Cylinder', answer: '2 π r h' },
  { itemKey: 'cube_tsa', prompt: 'Total Surface Area of Cube', answer: '6 × side²' },
];

const geometrySubject: SubjectDef = {
  id: 'geometry',
  label: 'Geometry Formulas',
  description: 'Area, perimeter, and volume formulas',
  kind: 'flashcard',
  getItems: () => GEOMETRY_CARDS.map(c => c.itemKey),
  itemLabel: key => GEOMETRY_CARDS.find(c => c.itemKey === key)?.prompt || key,
  getFlashcard: key => GEOMETRY_CARDS.find(c => c.itemKey === key)!,
};

const LOG_CARDS: FlashcardContent[] = [
  { itemKey: 'log10_10', prompt: 'log₁₀ 10', answer: '1' },
  { itemKey: 'log_1', prompt: 'logₐ 1 (any base)', answer: '0' },
  { itemKey: 'log10_2', prompt: 'log₁₀ 2', answer: '≈ 0.301' },
  { itemKey: 'log10_3', prompt: 'log₁₀ 3', answer: '≈ 0.477' },
  { itemKey: 'log_prod', prompt: 'log(ab)', answer: 'log a + log b' },
  { itemKey: 'log_quot', prompt: 'log(a/b)', answer: 'log a − log b' },
  { itemKey: 'log_pow', prompt: 'log(aⁿ)', answer: 'n · log a' },
  { itemKey: 'log_self', prompt: 'logₐ a', answer: '1' },
  { itemKey: 'ln_e', prompt: 'ln e', answer: '1' },
  { itemKey: 'log_base_change', prompt: 'Change of Base: logₐ b', answer: 'log b / log a' },
];

const logsSubject: SubjectDef = {
  id: 'logs',
  label: 'Logarithms',
  description: 'Common log values and properties',
  kind: 'flashcard',
  getItems: () => LOG_CARDS.map(c => c.itemKey),
  itemLabel: key => LOG_CARDS.find(c => c.itemKey === key)?.prompt || key,
  getFlashcard: key => LOG_CARDS.find(c => c.itemKey === key)!,
};

const DERIVATIVE_CARDS: FlashcardContent[] = [
  { itemKey: 'power_rule', prompt: 'd/dx (xⁿ)', answer: 'n · xⁿ⁻¹' },
  { itemKey: 'sin', prompt: 'd/dx (sin x)', answer: 'cos x' },
  { itemKey: 'cos', prompt: 'd/dx (cos x)', answer: '−sin x' },
  { itemKey: 'tan', prompt: 'd/dx (tan x)', answer: 'sec² x' },
  { itemKey: 'exp', prompt: 'd/dx (eˣ)', answer: 'eˣ' },
  { itemKey: 'ln', prompt: 'd/dx (ln x)', answer: '1/x' },
  { itemKey: 'const', prompt: 'd/dx (constant)', answer: '0' },
  { itemKey: 'a_pow_x', prompt: 'd/dx (aˣ)', answer: 'aˣ · ln a' },
  { itemKey: 'product_rule', prompt: "Product Rule: d/dx (uv)", answer: "u'v + uv'" },
  { itemKey: 'chain_rule', prompt: 'Chain Rule: d/dx f(g(x))', answer: "f'(g(x)) · g'(x)" },
];

const derivativesSubject: SubjectDef = {
  id: 'derivatives',
  label: 'Derivatives',
  description: 'Basic differentiation formulas',
  kind: 'flashcard',
  getItems: () => DERIVATIVE_CARDS.map(c => c.itemKey),
  itemLabel: key => DERIVATIVE_CARDS.find(c => c.itemKey === key)?.prompt || key,
  getFlashcard: key => DERIVATIVE_CARDS.find(c => c.itemKey === key)!,
};

export const SUBJECTS: SubjectDef[] = [
  tablesSubject,
  squaresSubject,
  cubesSubject,
  sqrootsSubject,
  cbrootsSubject,
  primesSubject,
  trigSubject,
  identitiesSubject,
  geometrySubject,
  logsSubject,
  derivativesSubject,
];

export function getSubject(id: string): SubjectDef {
  const s = SUBJECTS.find(s => s.id === id);
  if (!s) throw new Error(`Unknown subject: ${id}`);
  return s;
}
