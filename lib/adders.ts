export type AddersOp = 'add' | 'sub' | 'mul' | 'div';

export const ADDERS_OP_LABELS: Record<AddersOp, string> = {
  add: 'Addition',
  sub: 'Subtraction',
  mul: 'Multiplication',
  div: 'Division',
};

export const ADDERS_OP_SYMBOLS: Record<AddersOp, string> = {
  add: '+',
  sub: '−',
  mul: '×',
  div: '÷',
};

export interface AddersQuestion {
  prompt: string;
  answer: number;
  operation: AddersOp;
  options: number[];
  correctIndex: number;
}

function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function numericDistractors(correct: number, count = 3): number[] {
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
  return shuffle(arr).slice(0, count);
}

function withOptions(prompt: string, answer: number, operation: AddersOp): AddersQuestion {
  const options = shuffle([answer, ...numericDistractors(answer)]);
  return { prompt, answer, operation, options, correctIndex: options.indexOf(answer) };
}

function digitRange(digits: number): [number, number] {
  const d = Math.max(1, Math.min(4, digits));
  const min = d === 1 ? 1 : Math.pow(10, d - 1);
  const max = Math.pow(10, d) - 1;
  return [min, max];
}

export function randomDigitNumber(digits: number): number {
  const [min, max] = digitRange(digits);
  return randomInRange(min, max);
}

/**
 * Division only supports 2 operands: the picked digit-lengths set the quotient
 * (answer) and the divisor; the dividend is derived (quotient × divisor) so the
 * result is always a clean integer.
 */
export function generateAddersQuestion(operations: AddersOp[], operandDigits: number[]): AddersQuestion {
  const allowDiv = operandDigits.length === 2;
  const pool = operations.filter(op => op !== 'div' || allowDiv);
  const operation = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : 'add';

  if (operation === 'div') {
    const [qMin, qMax] = digitRange(operandDigits[0]);
    const [dMin, dMax] = digitRange(operandDigits[1]);
    const divisor = randomInRange(Math.max(2, dMin), Math.max(2, dMax));
    const quotient = randomInRange(qMin, qMax);
    const dividend = divisor * quotient;
    return withOptions(`${dividend} ÷ ${divisor}`, quotient, operation);
  }

  if (operation === 'mul') {
    const nums = operandDigits.map(d => randomDigitNumber(d));
    return withOptions(nums.join(' × '), nums.reduce((a, b) => a * b, 1), operation);
  }

  if (operation === 'add') {
    const nums = operandDigits.map(d => randomDigitNumber(d));
    return withOptions(nums.join(' + '), nums.reduce((a, b) => a + b, 0), operation);
  }

  // Subtraction: retry a few times to keep the running result non-negative.
  for (let attempt = 0; attempt < 8; attempt++) {
    const nums = operandDigits.map(d => randomDigitNumber(d));
    let result = nums[0];
    for (let i = 1; i < nums.length; i++) result -= nums[i];
    if (result >= 0) return withOptions(nums.join(' − '), result, operation);
  }
  const sorted = operandDigits.map(d => randomDigitNumber(d)).sort((a, b) => b - a);
  let result = sorted[0];
  for (let i = 1; i < sorted.length; i++) result -= sorted[i];
  return withOptions(sorted.join(' − '), Math.max(0, result), operation);
}
