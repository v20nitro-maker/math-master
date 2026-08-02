import pkg from '../package.json';

export const REVIEW_SCHEDULE = [0, 1, 3, 7, 14, 30, 60, 90];
export const STORAGE_KEY = 'mathmaster_state';
export const TABLE_RANGE_OPTIONS = [10, 20];
export const APP_VERSION = pkg.version;
/** Delay before the next question after a correct answer — deliberately near-instant so streaks keep momentum. Wrong answers/timeouts still use settings.autoDelay. */
export const FAST_ADVANCE_MS = 150;

/** Pseudo-subject ids for test records that don't belong to a single SUBJECTS entry. */
export const ADDERS_TEST_SUBJECT = 'adders';
export const MIXED_TEST_SUBJECT = 'mixed';
/** Max points these pseudo-subjects can earn per test — Quick Math Drill is intentionally simple, Comprehensive Review spans everything so it's the hardest. */
export const ADDERS_MAX_POINTS = 5;
export const MIXED_MAX_POINTS = 15;

/** How often the forgetting-curve nudge re-fires while items are due/overdue — a web
 *  notification can't be pinned, so this resend is what stands in for "can't dismiss it". */
export const FORGETTING_CURVE_NUDGE_INTERVAL_MS = 60 * 60 * 1000;
