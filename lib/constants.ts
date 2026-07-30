import pkg from '../package.json';

export const REVIEW_SCHEDULE = [0, 1, 3, 7, 14, 30, 60, 90];
export const STORAGE_KEY = 'mathmaster_state';
export const TABLE_RANGE_OPTIONS = [10, 20];
export const APP_VERSION = pkg.version;
/** Delay before the next question after a correct answer — deliberately near-instant so streaks keep momentum. Wrong answers/timeouts still use settings.autoDelay. */
export const FAST_ADVANCE_MS = 150;
