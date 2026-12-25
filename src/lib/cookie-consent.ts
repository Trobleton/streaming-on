export type CookieConsentStatus = "accepted" | "declined" | null;

export const COOKIE_CONSENT_KEY = "streaming_on:cookie_consent:v1";
export const OPEN_COOKIE_BANNER_EVENT = "streaming-on:open-cookie-banner";

export function getCookieConsent(): CookieConsentStatus {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (val === "accepted" || val === "declined") return val;
    return null;
  } catch {
    return null;
  }
}

export function setCookieConsent(status: "accepted" | "declined"): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, status);
  } catch {
    // Ignore storage quota errors
  }
}

export function openCookiePreferences(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_COOKIE_BANNER_EVENT));
}
