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
  /** Which mode ('quiz' = Practice Test, 'flashcard' = Learning Flashcards) opens by default — every subject supports both. */
  kind: SubjectKind;
  /** Max points a perfect Practice Test can earn for this category (5-15) — simple memorization sits low, complex formulas sit high. */
  maxPoints: number;
  hasRangeToggle?: boolean;
  getItems: (settings: AppSettings) => string[];
  itemLabel: (key: string) => string;
  generateQuestion: (itemKeys: string[], settings: AppSettings) => GeneratedQuestion;
  /** Should mirror generateQuestion's prompt/answer shape for the same item — Learning Flashcards study exactly what a Practice Test would ask. */
  getFlashcard: (itemKey: string, settings: AppSettings) => FlashcardContent;
}

function buildFlashcardQuestion(cards: FlashcardContent[], itemKeys: string[]): GeneratedQuestion {
  const key = itemKeys[Math.floor(Math.random() * itemKeys.length)];
  const card = cards.find(c => c.itemKey === key) || cards[0];
  const distractorPool = Array.from(new Set(
    cards.filter(c => c.itemKey !== card.itemKey && c.answer !== card.answer).map(c => c.answer)
  ));
  const distractors = shuffle(distractorPool).slice(0, 3);
  return {
    itemKey: card.itemKey,
    prompt: card.prompt,
    answer: card.answer,
    options: buildOptions(card.answer, distractors),
  };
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
  maxPoints: 5,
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
  getFlashcard: (key, settings) => {
    const n = Number(key);
    const fullPool = Array.from({ length: 20 }, (_, i) => i + 1);
    const pool = fullPool.filter(m => !settings.excludedMultipliers.includes(m));
    const usablePool = pool.length > 0 ? pool : fullPool;
    const multiplier = usablePool[Math.floor(Math.random() * usablePool.length)];
    return { itemKey: key, prompt: `${n} × ${multiplier}`, answer: String(n * multiplier) };
  },
};

const squaresSubject: SubjectDef = {
  id: 'squares',
  label: 'Squares',
  description: 'n² for 1 to 30',
  kind: 'quiz',
  maxPoints: 6,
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
  getFlashcard: key => {
    const n = Number(key);
    return { itemKey: key, prompt: `${n}²`, answer: String(n * n) };
  },
};

const cubesSubject: SubjectDef = {
  id: 'cubes',
  label: 'Cubes',
  description: 'n³ for 1 to 15',
  kind: 'quiz',
  maxPoints: 7,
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
  getFlashcard: key => {
    const n = Number(key);
    return { itemKey: key, prompt: `${n}³`, answer: String(n * n * n) };
  },
};

const sqrootsSubject: SubjectDef = {
  id: 'sqroots',
  label: 'Square Roots',
  description: '√n for perfect squares 1 to 30',
  kind: 'quiz',
  maxPoints: 6,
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
  getFlashcard: key => {
    const n = Number(key);
    return { itemKey: key, prompt: `√${n * n}`, answer: String(n) };
  },
};

const cbrootsSubject: SubjectDef = {
  id: 'cbroots',
  label: 'Cube Roots',
  description: '∛n for perfect cubes 1 to 15',
  kind: 'quiz',
  maxPoints: 7,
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
  getFlashcard: key => {
    const n = Number(key);
    return { itemKey: key, prompt: `∛${n ** 3}`, answer: String(n) };
  },
};

function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

const factorialsSubject: SubjectDef = {
  id: 'factorials',
  label: 'Factorials',
  description: 'n! for 1 to 10',
  kind: 'quiz',
  maxPoints: 8,
  getItems: () => Array.from({ length: 10 }, (_, i) => String(i + 1)),
  itemLabel: key => key,
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const answer = factorial(n);
    return {
      itemKey: String(n),
      prompt: `${n}!`,
      answer: String(answer),
      numericAnswer: answer,
      options: buildOptions(String(answer), numericDistractors(answer)),
    };
  },
  getFlashcard: key => {
    const n = Number(key);
    return { itemKey: key, prompt: `${n}!`, answer: String(factorial(n)) };
  },
};

const FIRST_50_PRIMES = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29,
  31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
  73, 79, 83, 89, 97, 101, 103, 107, 109, 113,
  127, 131, 137, 139, 149, 151, 157, 163, 167, 173,
  179, 181, 191, 193, 197, 199, 211, 223, 227, 229,
];

function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

const firstPrimesSubject: SubjectDef = {
  id: 'firstprimes',
  label: 'First 50 Primes',
  description: 'The first 50 prime numbers, 2 through 229',
  kind: 'quiz',
  maxPoints: 8,
  getItems: () => Array.from({ length: 50 }, (_, i) => String(i + 1)),
  itemLabel: key => ordinal(Number(key)),
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const answer = FIRST_50_PRIMES[n - 1];
    const distractors = shuffle(FIRST_50_PRIMES.filter(p => p !== answer)).slice(0, 3).map(String);
    return {
      itemKey: String(n),
      prompt: `${ordinal(n)} prime number`,
      answer: String(answer),
      numericAnswer: answer,
      options: buildOptions(String(answer), distractors),
    };
  },
  getFlashcard: key => {
    const n = Number(key);
    return { itemKey: key, prompt: `${ordinal(n)} prime number`, answer: String(FIRST_50_PRIMES[n - 1]) };
  },
};

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
};

function toSuperscript(n: number): string {
  return String(n).split('').map(d => SUPERSCRIPT_DIGITS[d] || d).join('');
}

function powersSubject(base: 2 | 3, id: string, maxExp: number): SubjectDef {
  return {
    id,
    label: `Powers of ${base}`,
    description: `${base}⁰ through ${base}${toSuperscript(maxExp)}`,
    kind: 'quiz',
    maxPoints: base === 2 ? 6 : 7,
    getItems: () => Array.from({ length: maxExp + 1 }, (_, i) => String(i)),
    itemLabel: key => `${base}${toSuperscript(Number(key))}`,
    generateQuestion: itemKeys => {
      const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
      const answer = base ** n;
      return {
        itemKey: String(n),
        prompt: `${base}${toSuperscript(n)}`,
        answer: String(answer),
        numericAnswer: answer,
        options: buildOptions(String(answer), numericDistractors(answer)),
      };
    },
    getFlashcard: key => {
      const n = Number(key);
      return { itemKey: key, prompt: `${base}${toSuperscript(n)}`, answer: String(base ** n) };
    },
  };
}

const powersOf2Subject = powersSubject(2, 'powersof2', 10);
const powersOf3Subject = powersSubject(3, 'powersof3', 10);

const CONSTANT_CARDS: FlashcardContent[] = [
  { itemKey: 'pi', prompt: 'π (pi)', answer: '≈ 3.14159' },
  { itemKey: 'e', prompt: 'e (Euler\'s number)', answer: '≈ 2.71828' },
  { itemKey: 'phi', prompt: 'φ (golden ratio)', answer: '≈ 1.61803' },
  { itemKey: 'sqrt2', prompt: '√2', answer: '≈ 1.41421' },
  { itemKey: 'sqrt3', prompt: '√3', answer: '≈ 1.73205' },
  { itemKey: 'sqrt5', prompt: '√5', answer: '≈ 2.23607' },
  { itemKey: 'ln2', prompt: 'ln 2', answer: '≈ 0.69315' },
];

const constantsSubject: SubjectDef = {
  id: 'constants',
  label: 'Math Constants',
  description: 'Common constants and their approximate values',
  kind: 'flashcard',
  maxPoints: 6,
  getItems: () => CONSTANT_CARDS.map(c => c.itemKey),
  itemLabel: key => CONSTANT_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(CONSTANT_CARDS, itemKeys),
  getFlashcard: key => CONSTANT_CARDS.find(c => c.itemKey === key)!,
};

function sqrtApprox(n: number): string {
  const val = Math.sqrt(n);
  return Number.isInteger(val) ? String(val) : `≈ ${val.toFixed(5)}`;
}

const sqrt1to10Subject: SubjectDef = {
  id: 'sqrt1to10',
  label: 'Square Roots (1–10)',
  description: 'Decimal approximations of √1 through √10',
  kind: 'quiz',
  maxPoints: 8,
  getItems: () => Array.from({ length: 10 }, (_, i) => String(i + 1)),
  itemLabel: key => `√${key}`,
  generateQuestion: itemKeys => {
    const n = Number(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
    const answer = sqrtApprox(n);
    const distractors = new Set<string>();
    const base = Math.sqrt(n);
    while (distractors.size < 3) {
      const offset = (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.6);
      const candidate = Math.round((base + offset) * 100000) / 100000;
      if (candidate <= 0) continue;
      const s = Number.isInteger(candidate) ? String(candidate) : `≈ ${candidate.toFixed(5)}`;
      if (s !== answer) distractors.add(s);
    }
    return {
      itemKey: String(n),
      prompt: `√${n}`,
      answer,
      options: buildOptions(answer, Array.from(distractors)),
    };
  },
  getFlashcard: key => ({ itemKey: key, prompt: `√${key}`, answer: sqrtApprox(Number(key)) }),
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
  maxPoints: 9,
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
  getFlashcard: key => {
    const { func, angle } = parseTrigKey(key);
    return { itemKey: key, prompt: `${func} ${angle}°`, answer: TRIG_VALUES[key] };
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
  maxPoints: 12,
  getItems: () => IDENTITY_CARDS.map(c => c.itemKey),
  itemLabel: key => IDENTITY_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(IDENTITY_CARDS, itemKeys),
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
  maxPoints: 10,
  getItems: () => GEOMETRY_CARDS.map(c => c.itemKey),
  itemLabel: key => GEOMETRY_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(GEOMETRY_CARDS, itemKeys),
  getFlashcard: key => GEOMETRY_CARDS.find(c => c.itemKey === key)!,
};

const LOG_CARDS: FlashcardContent[] = [
  { itemKey: 'log10_10', prompt: 'log₁₀ 10', answer: '1' },
  { itemKey: 'log_1', prompt: 'logₐ 1 (any base)', answer: '0' },
  { itemKey: 'log10_100', prompt: 'log₁₀ 100', answer: '2' },
  { itemKey: 'log10_1000', prompt: 'log₁₀ 1000', answer: '3' },
  { itemKey: 'log10_2', prompt: 'log₁₀ 2', answer: '≈ 0.301' },
  { itemKey: 'log10_3', prompt: 'log₁₀ 3', answer: '≈ 0.477' },
  { itemKey: 'log10_5', prompt: 'log₁₀ 5', answer: '≈ 0.699' },
  { itemKey: 'log10_7', prompt: 'log₁₀ 7', answer: '≈ 0.845' },
  { itemKey: 'log10_e', prompt: 'log₁₀ e', answer: '≈ 0.434' },
  { itemKey: 'ln_1', prompt: 'ln 1', answer: '0' },
  { itemKey: 'ln_e', prompt: 'ln e', answer: '1' },
  { itemKey: 'ln_10', prompt: 'ln 10', answer: '≈ 2.303' },
  { itemKey: 'log_prod', prompt: 'log(ab)', answer: 'log a + log b' },
  { itemKey: 'log_quot', prompt: 'log(a/b)', answer: 'log a − log b' },
  { itemKey: 'log_pow', prompt: 'log(aⁿ)', answer: 'n · log a' },
  { itemKey: 'log_self', prompt: 'logₐ a', answer: '1' },
  { itemKey: 'log_inv_self', prompt: 'logₐ (1/a)', answer: '−1' },
  { itemKey: 'log_base_change', prompt: 'Change of Base: logₐ b', answer: 'log b / log a' },
  { itemKey: 'log_reciprocal_base', prompt: 'logₐ b', answer: '1 / logᵦ a' },
  { itemKey: 'log_pow_self', prompt: 'a^(logₐ x)', answer: 'x' },
  { itemKey: 'log_root', prompt: 'log √a', answer: '½ log a' },
  { itemKey: 'log_self_pow', prompt: 'logₐ (aⁿ)', answer: 'n' },
  { itemKey: 'ln_from_log10', prompt: 'ln x (in terms of log₁₀ x)', answer: '2.303 × log₁₀ x' },
  { itemKey: 'e_value', prompt: 'Value of e', answer: '≈ 2.71828' },
  { itemKey: 'log2_2', prompt: 'log₂ 2', answer: '1' },
  { itemKey: 'log2_8', prompt: 'log₂ 8', answer: '3' },
  { itemKey: 'log2_16', prompt: 'log₂ 16', answer: '4' },
  { itemKey: 'log_one_one', prompt: 'If logₐ x = logₐ y', answer: 'then x = y' },
  { itemKey: 'log_product_power', prompt: 'logₐ (xy)ⁿ', answer: 'n(logₐ x + logₐ y)' },
  { itemKey: 'log_undefined', prompt: 'log of 0 or a negative number', answer: 'Undefined' },
];

const logsSubject: SubjectDef = {
  id: 'logs',
  label: 'Logarithms',
  description: 'Common log values and properties',
  kind: 'flashcard',
  maxPoints: 13,
  getItems: () => LOG_CARDS.map(c => c.itemKey),
  itemLabel: key => LOG_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(LOG_CARDS, itemKeys),
  getFlashcard: key => LOG_CARDS.find(c => c.itemKey === key)!,
};

const DERIVATIVE_CARDS: FlashcardContent[] = [
  { itemKey: 'const', prompt: 'd/dx (constant)', answer: '0' },
  { itemKey: 'identity', prompt: 'd/dx (x)', answer: '1' },
  { itemKey: 'power_rule', prompt: 'd/dx (xⁿ)', answer: 'n · xⁿ⁻¹' },
  { itemKey: 'const_multiple', prompt: 'd/dx (c · f(x))', answer: 'c · f\'(x)' },
  { itemKey: 'sum_rule', prompt: 'd/dx (f ± g)', answer: "f' ± g'" },
  { itemKey: 'product_rule', prompt: "Product Rule: d/dx (uv)", answer: "u'v + uv'" },
  { itemKey: 'quotient_rule', prompt: 'Quotient Rule: d/dx (u/v)', answer: "(u'v − uv') / v²" },
  { itemKey: 'chain_rule', prompt: 'Chain Rule: d/dx f(g(x))', answer: "f'(g(x)) · g'(x)" },
  { itemKey: 'sin', prompt: 'd/dx (sin x)', answer: 'cos x' },
  { itemKey: 'cos', prompt: 'd/dx (cos x)', answer: '−sin x' },
  { itemKey: 'tan', prompt: 'd/dx (tan x)', answer: 'sec² x' },
  { itemKey: 'cot', prompt: 'd/dx (cot x)', answer: '−csc² x' },
  { itemKey: 'sec', prompt: 'd/dx (sec x)', answer: 'sec x · tan x' },
  { itemKey: 'csc', prompt: 'd/dx (csc x)', answer: '−csc x · cot x' },
  { itemKey: 'exp', prompt: 'd/dx (eˣ)', answer: 'eˣ' },
  { itemKey: 'a_pow_x', prompt: 'd/dx (aˣ)', answer: 'aˣ · ln a' },
  { itemKey: 'ln', prompt: 'd/dx (ln x)', answer: '1/x' },
  { itemKey: 'log_a', prompt: 'd/dx (logₐ x)', answer: '1 / (x ln a)' },
  { itemKey: 'sqrt', prompt: 'd/dx (√x)', answer: '1 / (2√x)' },
  { itemKey: 'reciprocal', prompt: 'd/dx (1/x)', answer: '−1/x²' },
  { itemKey: 'arcsin', prompt: 'd/dx (sin⁻¹x)', answer: '1 / √(1−x²)' },
  { itemKey: 'arccos', prompt: 'd/dx (cos⁻¹x)', answer: '−1 / √(1−x²)' },
  { itemKey: 'arctan', prompt: 'd/dx (tan⁻¹x)', answer: '1 / (1+x²)' },
  { itemKey: 'sinh', prompt: 'd/dx (sinh x)', answer: 'cosh x' },
  { itemKey: 'cosh', prompt: 'd/dx (cosh x)', answer: 'sinh x' },
  { itemKey: 'abs', prompt: 'd/dx (|x|), x ≠ 0', answer: 'x / |x|' },
  { itemKey: 'second_deriv', prompt: 'Second Derivative', answer: 'd²y/dx² — derivative of the derivative' },
  { itemKey: 'tangent_slope', prompt: 'Meaning of f\'(a)', answer: 'Slope of the tangent line at x = a' },
  { itemKey: 'critical_point', prompt: 'Critical Point', answer: 'Where f\'(x) = 0 or is undefined' },
  { itemKey: 'triple_product', prompt: 'd/dx (uvw)', answer: "u'vw + uv'w + uvw'" },
];

const derivativesSubject: SubjectDef = {
  id: 'derivatives',
  label: 'Derivatives',
  description: 'Basic differentiation formulas',
  kind: 'flashcard',
  maxPoints: 15,
  getItems: () => DERIVATIVE_CARDS.map(c => c.itemKey),
  itemLabel: key => DERIVATIVE_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(DERIVATIVE_CARDS, itemKeys),
  getFlashcard: key => DERIVATIVE_CARDS.find(c => c.itemKey === key)!,
};

const PROBABILITY_CARDS: FlashcardContent[] = [
  { itemKey: 'basic_prob', prompt: 'P(A)', answer: 'Favorable outcomes / Total outcomes' },
  { itemKey: 'complement', prompt: 'P(A) + P(not A)', answer: '1' },
  { itemKey: 'prob_range', prompt: 'Range of P(A)', answer: '0 ≤ P(A) ≤ 1' },
  { itemKey: 'addition_rule', prompt: 'P(A or B)', answer: 'P(A) + P(B) − P(A and B)' },
  { itemKey: 'mutually_exclusive', prompt: 'Mutually Exclusive Events: P(A and B)', answer: '0' },
  { itemKey: 'independent_events', prompt: 'P(A and B), independent events', answer: 'P(A) × P(B)' },
  { itemKey: 'conditional_prob', prompt: 'Conditional Probability: P(A|B)', answer: 'P(A ∩ B) / P(B)' },
  { itemKey: 'permutations', prompt: 'Permutations: nPr', answer: 'n! / (n − r)!' },
  { itemKey: 'combinations', prompt: 'Combinations: nCr', answer: 'n! / (r! (n − r)!)' },
  { itemKey: 'mean', prompt: 'Mean (Average)', answer: 'Σx / n' },
  { itemKey: 'median', prompt: 'Median', answer: 'Middle value of ordered data' },
  { itemKey: 'mode', prompt: 'Mode', answer: 'Most frequently occurring value' },
  { itemKey: 'range_stat', prompt: 'Range', answer: 'Maximum − Minimum' },
  { itemKey: 'variance', prompt: 'Variance (σ²)', answer: 'Σ(x − mean)² / n' },
  { itemKey: 'std_dev', prompt: 'Standard Deviation (σ)', answer: '√Variance' },
  { itemKey: 'expected_value', prompt: 'Expected Value E(X)', answer: 'Σ [x · P(x)]' },
];

const probabilitySubject: SubjectDef = {
  id: 'probability',
  label: 'Probability & Statistics',
  description: 'Core probability rules and statistics formulas',
  kind: 'flashcard',
  maxPoints: 13,
  getItems: () => PROBABILITY_CARDS.map(c => c.itemKey),
  itemLabel: key => PROBABILITY_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(PROBABILITY_CARDS, itemKeys),
  getFlashcard: key => PROBABILITY_CARDS.find(c => c.itemKey === key)!,
};

const MATRICES_CARDS: FlashcardContent[] = [
  { itemKey: 'order', prompt: 'Matrix Order', answer: 'Rows × Columns' },
  { itemKey: 'addition', prompt: 'Matrix Addition', answer: 'Add corresponding elements (same order only)' },
  { itemKey: 'scalar_mult', prompt: 'Scalar Multiplication (kA)', answer: 'Multiply every element by k' },
  { itemKey: 'multiplication', prompt: 'Matrix Multiplication (AB)ᵢⱼ', answer: 'Σₖ Aᵢₖ · Bₖⱼ' },
  { itemKey: 'identity_matrix', prompt: 'Identity Matrix (I)', answer: '1s on the diagonal, 0s elsewhere' },
  { itemKey: 'a_times_i', prompt: 'A × I', answer: 'A' },
  { itemKey: 'transpose', prompt: 'Transpose (Aᵀ)', answer: 'Rows become columns' },
  { itemKey: 'det_2x2', prompt: 'Determinant of 2×2 [[a,b],[c,d]]', answer: 'ad − bc' },
  { itemKey: 'det_3x3', prompt: 'Determinant of 3×3', answer: 'Expand along a row or column' },
  { itemKey: 'inverse_2x2', prompt: 'Inverse of a 2×2 Matrix', answer: '(1/|A|) × adj(A)' },
  { itemKey: 'a_times_inverse', prompt: 'A × A⁻¹', answer: 'I' },
  { itemKey: 'singular_matrix', prompt: 'Singular Matrix', answer: '|A| = 0 (no inverse exists)' },
  { itemKey: 'symmetric_matrix', prompt: 'Symmetric Matrix', answer: 'A = Aᵀ' },
  { itemKey: 'zero_matrix', prompt: 'Zero Matrix', answer: 'Every element is 0' },
];

const matricesSubject: SubjectDef = {
  id: 'matrices',
  label: 'Matrices',
  description: 'Matrix operations, determinants, and properties',
  kind: 'flashcard',
  maxPoints: 14,
  getItems: () => MATRICES_CARDS.map(c => c.itemKey),
  itemLabel: key => MATRICES_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(MATRICES_CARDS, itemKeys),
  getFlashcard: key => MATRICES_CARDS.find(c => c.itemKey === key)!,
};

const EXPONENT_CARDS: FlashcardContent[] = [
  { itemKey: 'product_rule', prompt: 'xᵃ · xᵇ', answer: 'xᵃ⁺ᵇ' },
  { itemKey: 'quotient_rule', prompt: 'xᵃ ÷ xᵇ', answer: 'xᵃ⁻ᵇ' },
  { itemKey: 'power_of_power', prompt: '(xᵃ)ᵇ', answer: 'xᵃᵇ' },
  { itemKey: 'power_of_product', prompt: '(xy)ᵃ', answer: 'xᵃyᵃ' },
  { itemKey: 'power_of_quotient', prompt: '(x/y)ᵃ', answer: 'xᵃ/yᵃ' },
  { itemKey: 'zero_exp', prompt: 'x⁰ (x ≠ 0)', answer: '1' },
  { itemKey: 'negative_exp', prompt: 'x⁻¹', answer: '1/x' },
  { itemKey: 'negative_exp_gen', prompt: 'x⁻ⁿ', answer: '1/xⁿ' },
  { itemKey: 'one_exp', prompt: 'x¹', answer: 'x' },
  { itemKey: 'exp_of_one', prompt: '1ⁿ', answer: '1' },
  { itemKey: 'fractional_exp', prompt: 'x^(1/n)', answer: 'ⁿ√x' },
  { itemKey: 'fractional_exp_gen', prompt: 'x^(m/n)', answer: 'ⁿ√(xᵐ)' },
];

const exponentRulesSubject: SubjectDef = {
  id: 'exponentrules',
  label: 'Exponent Rules',
  description: 'Laws of exponents and powers',
  kind: 'flashcard',
  maxPoints: 12,
  getItems: () => EXPONENT_CARDS.map(c => c.itemKey),
  itemLabel: key => EXPONENT_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => buildFlashcardQuestion(EXPONENT_CARDS, itemKeys),
  getFlashcard: key => EXPONENT_CARDS.find(c => c.itemKey === key)!,
};

const ORDER_RULE_CARDS: FlashcardContent[] = [
  { itemKey: 'mnemonic', prompt: 'BODMAS / PEMDAS', answer: 'Brackets → Orders (powers/roots) → Division & Multiplication → Addition & Subtraction' },
  { itemKey: 'brackets', prompt: 'B / P — Brackets / Parentheses', answer: "Always solve what's inside brackets first, before anything else" },
  { itemKey: 'orders', prompt: 'O — Orders (powers & roots)', answer: 'Evaluate exponents and roots next, before multiplying or adding' },
  { itemKey: 'divmul', prompt: 'D / M — Division & Multiplication', answer: 'Equal precedence — work left to right through the expression' },
  { itemKey: 'addsub', prompt: 'A / S — Addition & Subtraction', answer: 'Equal precedence, done last — work left to right through the expression' },
];

type OrderRuleKey = 'brackets' | 'orders' | 'divmul' | 'addsub';
interface OrderExpression { prompt: string; answer: number; mistake: number }

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function fmtNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Each generator produces a small expression, its mathematically correct
 *  answer, and the value you'd get from the single most common
 *  precedence mistake for that pattern — used as a deliberate distractor. */
const ORDER_TEMPLATES_BY_RULE: Record<OrderRuleKey, (() => OrderExpression)[]> = {
  divmul: [
    () => { const a = randInt(2, 9), b = randInt(2, 9), c = randInt(2, 9); return { prompt: `${a} + ${b} × ${c}`, answer: a + b * c, mistake: (a + b) * c }; },
    () => { const a = randInt(3, 9), b = randInt(2, 9), c = randInt(2, 9); return { prompt: `${a} × ${b} − ${c}`, answer: a * b - c, mistake: a * (b - c) }; },
    () => { const b = randInt(2, 5), k = randInt(2, 6), a = b * k, c = randInt(2, 9); return { prompt: `${a} ÷ ${b} × ${c}`, answer: (a / b) * c, mistake: a / (b * c) }; },
  ],
  brackets: [
    () => { const a = randInt(2, 9), b = randInt(2, 9), c = randInt(2, 9); return { prompt: `(${a} + ${b}) × ${c}`, answer: (a + b) * c, mistake: a + b * c }; },
    () => { const b = randInt(2, 9), c = randInt(2, 9), a = randInt(b + c + 1, b + c + 10); return { prompt: `${a} − (${b} + ${c})`, answer: a - (b + c), mistake: a - b + c }; },
  ],
  orders: [
    () => { const a = randInt(2, 9), b = randInt(2, 6); return { prompt: `${a} + ${b}²`, answer: a + b * b, mistake: (a + b) * (a + b) }; },
    () => { const b = randInt(2, 9), a = randInt(4, 9); return { prompt: `${a}² − ${b}`, answer: a * a - b, mistake: (a - b) * (a - b) }; },
  ],
  addsub: [
    () => { const a = randInt(10, 30), b = randInt(2, 9), c = randInt(2, 9); return { prompt: `${a} − ${b} + ${c}`, answer: a - b + c, mistake: a - (b + c) }; },
  ],
};

function buildOrderDistractors(correct: number, mistake: number): string[] {
  const correctStr = fmtNum(correct);
  const set = new Set<string>();
  const add = (n: number) => { const s = fmtNum(n); if (s !== correctStr) set.add(s); };
  add(mistake);
  add(correct + randInt(1, 6));
  add(correct - randInt(1, 6));
  let guard = 0;
  while (set.size < 3 && guard < 30) {
    add(correct + (Math.random() < 0.5 ? -1 : 1) * randInt(2, 15));
    guard++;
  }
  return Array.from(set).slice(0, 3);
}

const orderOfOpsSubject: SubjectDef = {
  id: 'orderops',
  label: 'Order of Operations',
  description: 'BODMAS / PEMDAS — brackets, orders, division/multiplication, addition/subtraction',
  kind: 'flashcard',
  maxPoints: 11,
  getItems: () => ORDER_RULE_CARDS.map(c => c.itemKey),
  itemLabel: key => ORDER_RULE_CARDS.find(c => c.itemKey === key)?.prompt || key,
  generateQuestion: itemKeys => {
    const requested = itemKeys.filter((k): k is OrderRuleKey => k in ORDER_TEMPLATES_BY_RULE);
    const ruleKeys = requested.length > 0 ? requested : (Object.keys(ORDER_TEMPLATES_BY_RULE) as OrderRuleKey[]);
    const ruleKey = ruleKeys[Math.floor(Math.random() * ruleKeys.length)];
    const templates = ORDER_TEMPLATES_BY_RULE[ruleKey];
    const template = templates[Math.floor(Math.random() * templates.length)];
    const { prompt, answer, mistake } = template();
    const answerStr = fmtNum(answer);
    return {
      itemKey: ruleKey,
      prompt,
      answer: answerStr,
      numericAnswer: answer,
      options: buildOptions(answerStr, buildOrderDistractors(answer, mistake)),
    };
  },
  getFlashcard: key => ORDER_RULE_CARDS.find(c => c.itemKey === key) || ORDER_RULE_CARDS[0],
};

export const SUBJECTS: SubjectDef[] = [
  tablesSubject,
  squaresSubject,
  cubesSubject,
  sqrootsSubject,
  cbrootsSubject,
  factorialsSubject,
  firstPrimesSubject,
  powersOf2Subject,
  powersOf3Subject,
  sqrt1to10Subject,
  constantsSubject,
  trigSubject,
  orderOfOpsSubject,
  exponentRulesSubject,
  identitiesSubject,
  geometrySubject,
  logsSubject,
  derivativesSubject,
  probabilitySubject,
  matricesSubject,
];

export function getSubject(id: string): SubjectDef {
  const s = SUBJECTS.find(s => s.id === id);
  if (!s) throw new Error(`Unknown subject: ${id}`);
  return s;
}
