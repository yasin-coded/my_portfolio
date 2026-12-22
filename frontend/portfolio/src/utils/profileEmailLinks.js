const GMAIL_COMPOSE_BASE = 'https://mail.google.com/mail/?view=cm&fs=1&to=';

/** @param {unknown} email */
export function normalizeProfileEmail(email) {
  if (email == null || typeof email !== 'string') return '';
  return email.trim();
}

/** @param {unknown} email */
export function buildGmailComposeUrl(email) {
  const normalized = normalizeProfileEmail(email);
  if (!normalized) return '';
  return `${GMAIL_COMPOSE_BASE}${encodeURIComponent(normalized)}`;
}

/** @param {unknown} email */
export function buildMailtoUrl(email) {
  const normalized = normalizeProfileEmail(email);
  if (!normalized) return '';
  return `mailto:${normalized}`;
}

/**
 * Gmail primary + mailto fallback for public profile email CTAs.
 * @param {unknown} email
 */
export function publicEmailLinkProps(email) {
  const normalized = normalizeProfileEmail(email);
  if (!normalized) return null;
  return {
    gmailHref: buildGmailComposeUrl(normalized),
    mailtoHref: buildMailtoUrl(normalized),
    target: '_blank',
    rel: 'noopener noreferrer',
  };
}