export const PASSWORD_MIN_LENGTH = 12;
export const REQUIRED_PASSWORD_CATEGORIES = 3;

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "qwerty",
  "qwerty123",
  "welcome",
  "welcome123",
  "admin",
  "admin123",
  "administrator",
  "changeme",
  "letmein",
  "123123",
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "111111",
  "000000",
  "iloveyou",
  "football",
  "dragon",
  "monkey",
  "secret",
  "default",
  "mycopilot",
]);

const COMMON_PASSWORD_PATTERNS = ["password", "qwerty", "123456", "admin", "welcome"];
const DISALLOWED_STOPWORDS = new Set([
  "org",
  "organization",
  "company",
  "team",
  "dashboard",
  "my",
  "copilot",
]);

export interface PasswordPolicyContext {
  email?: string | null;
  username?: string | null;
  orgName?: string | null;
  orgSlug?: string | null;
  personalTerms?: string[];
}

export interface PasswordEvaluation {
  length: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  symbol: boolean;
  categories: boolean;
  categoriesCount: number;
  common: boolean;
  personalTerms: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  strengthLabel: "Very weak" | "Weak" | "Fair" | "Good" | "Strong";
}

function splitToTokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .map((item) => item.trim())
    .filter((item) => item.length >= 3 && !DISALLOWED_STOPWORDS.has(item));
}

function extractContextTerms(context: PasswordPolicyContext): string[] {
  const seeded = [
    context.email?.split("@")[0] || "",
    context.username || "",
    context.orgName || "",
    context.orgSlug || "",
    ...(context.personalTerms || []),
  ];

  const tokens = seeded.flatMap((value) => splitToTokens(value));
  return Array.from(new Set(tokens));
}

export function isCommonPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (!normalized) return false;
  if (COMMON_PASSWORDS.has(normalized)) return true;
  return COMMON_PASSWORD_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function computeStrengthLabel(score: 0 | 1 | 2 | 3 | 4): PasswordEvaluation["strengthLabel"] {
  if (score === 0) return "Very weak";
  if (score === 1) return "Weak";
  if (score === 2) return "Fair";
  if (score === 3) return "Good";
  return "Strong";
}

export function evaluatePassword(
  password: string,
  context: PasswordPolicyContext = {}
): PasswordEvaluation {
  const value = password || "";
  const lowercaseValue = value.toLowerCase();
  const length = value.length >= PASSWORD_MIN_LENGTH;
  const uppercase = /[A-Z]/.test(value);
  const lowercase = /[a-z]/.test(value);
  const number = /[0-9]/.test(value);
  const symbol = /[^A-Za-z0-9]/.test(value);
  const categoriesCount = [uppercase, lowercase, number, symbol].filter(Boolean).length;
  const categories = categoriesCount >= REQUIRED_PASSWORD_CATEGORIES;
  const common = !isCommonPassword(value);

  const terms = extractContextTerms(context);
  const personalTerms = !terms.some(
    (term) => term.length >= 3 && lowercaseValue.includes(term)
  );

  let rawScore = 0;
  if (length) rawScore += 1;
  if (value.length >= 16) rawScore += 1;
  if (categories) rawScore += 1;
  if (categoriesCount === 4) rawScore += 1;
  if (common) rawScore += 1;
  if (personalTerms) rawScore += 1;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (rawScore <= 1) score = 0;
  else if (rawScore === 2) score = 1;
  else if (rawScore === 3) score = 2;
  else if (rawScore === 4) score = 3;
  else score = 4;

  return {
    length,
    uppercase,
    lowercase,
    number,
    symbol,
    categories,
    categoriesCount,
    common,
    personalTerms,
    score,
    strengthLabel: computeStrengthLabel(score),
  };
}

