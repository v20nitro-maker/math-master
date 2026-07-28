export const REVIEW_SCHEDULE = [0, 1, 3, 7, 14, 30, 60, 90];
export const TABLES = Array.from({ length: 19 }, (_, i) => i + 2);
export const STORAGE_KEY = 'mathmaster_state';
export const TABLE_RANGE_OPTIONS = [10, 20];

export function getTableRange(max: number): number[] {
  return Array.from({ length: max - 1 }, (_, i) => i + 2);
}
