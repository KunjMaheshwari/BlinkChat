const USERNAME_REGEX = /^[a-z0-9_.-]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_NAME_LENGTH = 50;
export const MAX_BIO_LENGTH = 200;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
];

export function sanitizeText(value, { maxLength = 2000, preserveNewlines = false } = {}) {
  if (typeof value !== 'string') {
    return '';
  }
  const cleaned = Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      if (code === 10 || code === 13) {
        return preserveNewlines;
      }
      return code > 31 && code !== 127;
    })
    .join('')
    .trim();
  if (cleaned.length > maxLength) {
    return cleaned.slice(0, maxLength);
  }
  return cleaned;
}

export function validateUsername(username) {
  if (typeof username !== 'string') {
    return { valid: false, value: '', error: 'Username is required' };
  }
  const normalized = sanitizeText(username, { maxLength: 24 }).toLowerCase();
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: 'Username must be 3-24 characters (letters, numbers, _, ., -)',
    };
  }
  return { valid: true, value: normalized, error: null };
}

export function validateEmail(email) {
  if (typeof email !== 'string') {
    return { valid: false, value: '', error: 'Email is required' };
  }
  const normalized = sanitizeText(email, { maxLength: 254 }).toLowerCase();
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, value: normalized, error: 'Enter a valid email address' };
  }
  return { valid: true, value: normalized, error: null };
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, error: 'Password must include at least one letter and one number' };
  }
  return { valid: true, error: null };
}

export function validateDisplayName(name) {
  const cleaned = sanitizeText(name, { maxLength: MAX_NAME_LENGTH });
  if (!cleaned) {
    return { valid: false, value: '', error: 'Display name is required' };
  }
  return { valid: true, value: cleaned, error: null };
}

export function validateBio(bio) {
  const cleaned = sanitizeText(bio, { maxLength: MAX_BIO_LENGTH, preserveNewlines: true });
  if (!cleaned) {
    return { valid: false, value: '', error: 'Profile bio is required' };
  }
  return { valid: true, value: cleaned, error: null };
}

export function validateMessageText(text) {
  if (typeof text !== 'string') {
    return { valid: false, value: '', error: 'Message must be text' };
  }
  const cleaned = Array.from(text)
    .filter((character) => {
      const code = character.charCodeAt(0);
      if (code === 10 || code === 13) {
        return true;
      }
      return code > 31 && code !== 127;
    })
    .join('')
    .trim();
  if (!cleaned) {
    return { valid: false, value: '', error: 'Cannot send an empty message' };
  }
  if (cleaned.length > MAX_MESSAGE_LENGTH) {
    return {
      valid: false,
      value: cleaned,
      error: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`,
    };
  }
  return { valid: true, value: cleaned, error: null };
}

export function sanitizeFileName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    return 'upload';
  }
  const base = name.split(/[\\/]/).pop() || 'upload';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (cleaned || 'upload').slice(0, 80);
}

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected' };
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only PNG, JPEG, WEBP, or GIF images are allowed' };
  }
  if (typeof file.size !== 'number' || file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
    return { valid: false, error: 'Image size must be under 5 MB' };
  }
  return { valid: true, error: null };
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return false;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && (
      parsed.hostname.endsWith('.firebasestorage.app')
      || parsed.hostname.endsWith('.appspot.com')
      || parsed.hostname.endsWith('.firebasestorage.googleapis.com')
    )) {
      return parsed.pathname.includes('/o/');
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function openSafeExternalUrl(url) {
  if (!isSafeHttpUrl(url)) {
    return false;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

export function formatFirebaseError(error) {
  if (!error) {
    return 'An unexpected error occurred';
  }
  const code = typeof error.code === 'string' ? error.code : '';
  const map = {
    'auth/email-already-in-use': 'An account with this email already exists',
    'auth/invalid-email': 'Enter a valid email address',
    'auth/invalid-credential': 'Invalid email or password',
    'auth/wrong-password': 'Invalid email or password',
    'auth/user-not-found': 'Invalid email or password',
    'auth/weak-password': 'Password is too weak',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'permission-denied': 'You do not have permission to perform this action',
  };
  if (code && map[code]) {
    return map[code];
  }
  if (code && code.includes('/')) {
    return code.split('/')[1].split('-').join(' ');
  }
  return typeof error.message === 'string' && error.message
    ? error.message
    : 'An unexpected error occurred';
}

export function createRateLimiter(minIntervalMs = 500) {
  let lastRun = 0;
  return () => {
    const now = Date.now();
    if (now - lastRun < minIntervalMs) {
      return false;
    }
    lastRun = now;
    return true;
  };
}

export function convertTimestamp(timestamp) {
  if (!timestamp) {
    return '';
  }
  let date;
  if (typeof timestamp.toDate === 'function') {
    date = timestamp.toDate();
  } else if (timestamp instanceof Date) {
    date = timestamp;
  } else if (typeof timestamp === 'number') {
    date = new Date(timestamp);
  } else {
    return '';
  }
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const rawHour = date.getHours();
  const minute = String(date.getMinutes()).padStart(2, '0');
  const period = rawHour >= 12 ? 'PM' : 'AM';
  const hour = rawHour % 12 || 12;
  return `${hour}:${minute} ${period}`;
}
