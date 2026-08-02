export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isPastScheduledTime(timeHHMM: string): boolean {
  const [h, m] = timeHHMM.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return false;
  const now = new Date();
  const scheduled = new Date();
  scheduled.setHours(h, m, 0, 0);
  return now >= scheduled;
}

export function canShowNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
}

export interface ShowNotificationOptions {
  /** Notifications sharing a tag replace each other in the tray instead of stacking. */
  tag?: string;
  /** Best-effort request to keep the notification visible until the user interacts with
   *  it — supported on desktop Chrome/Edge, ignored elsewhere. There is no web API to
   *  truly prevent a swipe-to-dismiss on mobile/OS notification shades, so callers that
   *  need real persistence (e.g. the forgetting-curve nudge) should resend on a timer. */
  requireInteraction?: boolean;
}

export function showNotification(title: string, body: string, options?: ShowNotificationOptions): void {
  if (!canShowNotifications()) return;
  try {
    const n = new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag: options?.tag,
      requireInteraction: options?.requireInteraction,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Some mobile browsers require notifications to be shown via the service
    // worker registration instead of the constructor; best-effort, ignore.
  }
}
