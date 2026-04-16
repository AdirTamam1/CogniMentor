import { randomInt } from "crypto";

const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const SPECIALS = "#@$&";
const ALLOWED_PASSWORD_CHARS = /^[A-Za-z0-9#@$&]+$/;

export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_DEFAULT_LENGTH = 10;
export const PASSWORD_MAX_AGE_DAYS = 180;
export const PASSWORD_EXPIRED_CODE = "PASSWORD_EXPIRED";
export const PASSWORD_EXPIRED_ERROR = "password expired";
export const PASSWORD_CURRENT_MISMATCH_CODE = "PASSWORD_CURRENT_MISMATCH";
export const PASSWORD_POLICY_INVALID_CODE = "PASSWORD_POLICY_INVALID";
export const PASSWORD_CONFIRM_MISMATCH_CODE = "PASSWORD_CONFIRM_MISMATCH";
export const PASSWORD_REUSED_REASON =
  "לא ניתן להשתמש בסיסמה שהייתה בשימוש בעבר.";

export type PasswordPolicyChecks = {
  minLength: boolean;
  hasLowercase: boolean;
  hasUppercase: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
  allowedCharsOnly: boolean;
  noUserIdDigit: boolean;
  noTripleRepeat: boolean;
};

export type PasswordPolicyValidationResult = {
  isValid: boolean;
  reason: string | null;
  checks: PasswordPolicyChecks;
};

const pickRandomChar = (alphabet: string) => alphabet[randomInt(alphabet.length)];

const hasTripleRepeat = (value: string) => {
  for (let index = 2; index < value.length; index += 1) {
    if (
      value[index] === value[index - 1] &&
      value[index - 1] === value[index - 2]
    ) {
      return true;
    }
  }

  return false;
};

const shuffle = (value: string[]) => {
  const chars = [...value];
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [chars[index], chars[swapIndex]] = [chars[swapIndex], chars[index]];
  }
  return chars;
};

const getAllowedDigits = (userId: string) => {
  const blockedDigits = new Set((userId.match(/\d/g) || []).map(String));
  return DIGITS.split("").filter((digit) => !blockedDigits.has(digit));
};

const containsBlockedUserIdDigit = (password: string, userId: string) => {
  const blockedDigits = new Set((userId.match(/\d/g) || []).map(String));
  if (blockedDigits.size === 0) {
    return false;
  }

  for (const char of password) {
    if (blockedDigits.has(char)) {
      return true;
    }
  }

  return false;
};

export const evaluatePasswordPolicy = (
  password: string,
  userId: string,
): PasswordPolicyChecks => ({
  minLength: password.length >= PASSWORD_MIN_LENGTH,
  hasLowercase: /[a-z]/.test(password),
  hasUppercase: /[A-Z]/.test(password),
  hasDigit: /\d/.test(password),
  hasSpecial: /[#@$&]/.test(password),
  allowedCharsOnly: ALLOWED_PASSWORD_CHARS.test(password),
  noUserIdDigit: !containsBlockedUserIdDigit(password, userId),
  noTripleRepeat: !hasTripleRepeat(password),
});

const getPasswordPolicyFailureReason = (checks: PasswordPolicyChecks) => {
  if (!checks.minLength) {
    return "הסיסמה צריכה לכלול לפחות 6 תווים באנגלית.";
  }

  if (!checks.allowedCharsOnly) {
    return "הסיסמה יכולה להכיל רק אותיות באנגלית, ספרות והסימנים # @ $ &.";
  }

  if (!checks.hasLowercase) {
    return "הסיסמה צריכה לכלול לפחות אות קטנה אחת.";
  }

  if (!checks.hasUppercase) {
    return "הסיסמה צריכה לכלול לפחות אות גדולה אחת.";
  }

  if (!checks.hasDigit) {
    return "הסיסמה צריכה לכלול לפחות סיפרה אחת.";
  }

  if (!checks.hasSpecial) {
    return "הסיסמה צריכה לכלול לפחות סימן מיוחד אחד מתוך # @ $ &.";
  }

  if (!checks.noUserIdDigit) {
    return "אין להכיל ספרה ממזהה המשתמש.";
  }

  if (!checks.noTripleRepeat) {
    return "כל תו יוכל לחזור עד פעמיים ברציפות לכל היותר.";
  }

  return null;
};

export const validatePasswordAgainstPolicy = (
  password: string,
  userId: string,
): PasswordPolicyValidationResult => {
  const checks = evaluatePasswordPolicy(password, userId);
  const reason = getPasswordPolicyFailureReason(checks);

  return {
    isValid: reason === null,
    reason,
    checks,
  };
};

export const generatePolicyCompliantPassword = (
  userId: string,
  length = PASSWORD_DEFAULT_LENGTH,
) => {
  const targetLength = Math.max(PASSWORD_MIN_LENGTH, length);
  const allowedDigits = getAllowedDigits(userId);

  if (allowedDigits.length === 0) {
    throw new Error("cannot generate password: no allowed digits remain");
  }

  const requiredChars = [
    pickRandomChar(LOWERCASE),
    pickRandomChar(UPPERCASE),
    pickRandomChar(allowedDigits.join("")),
    pickRandomChar(SPECIALS),
  ];

  const allowedAlphabet =
    LOWERCASE + UPPERCASE + allowedDigits.join("") + SPECIALS;

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const candidateChars = [...requiredChars];

    while (candidateChars.length < targetLength) {
      candidateChars.push(pickRandomChar(allowedAlphabet));
    }

    const candidate = shuffle(candidateChars).join("");

    if (!hasTripleRepeat(candidate)) {
      return candidate;
    }
  }

  throw new Error("cannot generate password: failed to satisfy repeat limit");
};

const asDate = (value: unknown): Date | null => {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const parsed = new Date(value as string | number);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const isPasswordExpired = (updatedPassword: unknown, now = new Date()) => {
  const updatedAt = asDate(updatedPassword);
  if (!updatedAt) {
    return true;
  }

  const ageMs = now.getTime() - updatedAt.getTime();
  const maxAgeMs = PASSWORD_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  return ageMs > maxAgeMs;
};
