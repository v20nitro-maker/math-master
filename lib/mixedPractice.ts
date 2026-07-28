import { AppSettings } from '@/types';
import { getSubject } from '@/lib/subjects';
import { GeneratedQuestion } from '@/hooks/usePractice';

export interface MixedPoolEntry {
  subjectId: string;
  key: string;
}

/**
 * Picks a random (subject, item) pair from the pool and asks that subject's
 * own generator for a question about just that item — so a mixed session
 * still uses each subject's real distractor logic, just shuffled together.
 */
export function generateMixedQuestion(pool: MixedPoolEntry[], settings: AppSettings): GeneratedQuestion {
  const entry = pool[Math.floor(Math.random() * pool.length)];
  const subject = getSubject(entry.subjectId);
  const gen = subject.generateQuestion!([entry.key], settings);
  return {
    subjectId: entry.subjectId,
    itemKey: gen.itemKey,
    prompt: gen.prompt,
    answer: gen.answer,
    numericAnswer: gen.numericAnswer,
    options: gen.options,
  };
}
