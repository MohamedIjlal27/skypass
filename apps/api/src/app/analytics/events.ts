/**
 * The only analytics events that exist. Allow-listing (rather than free-form names and properties) is what
 * makes "no personal data" enforceable: there is nowhere to put a name, booking reference or location.
 */
export const ANALYTICS_EVENTS = [
  'app_opened',
  'sign_in_succeeded',
  'trip_opened',
  'boarding_pass_opened',
  'offline_edit_queued',
  'recovery_requested',
  'rebook_completed',
  'language_changed',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export interface AnalyticsEvent {
  name: AnalyticsEventName;
  /** Random per-install id, reset on opt-out; never linked to the account. */
  installId: string;
  at: string;
  language: 'en' | 'ar';
  platform: 'ios' | 'android' | 'web';
}
