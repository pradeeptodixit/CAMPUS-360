import crypto from 'node:crypto';

export const escapeRegex = (input: string): string =>
  input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const generateCode = (prefix: string, length = 8): string => {
  const random = crypto.randomBytes(length).toString('hex').toUpperCase().slice(0, length);
  return `${prefix}-${random}`;
};

export const stripDangerousKeys = <T>(input: T): T => {
  if (Array.isArray(input)) {
    return input.map(stripDangerousKeys) as unknown as T;
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('__proto__') || k === 'constructor' || k === 'prototype') {
        continue;
      }
      clean[k] = stripDangerousKeys(v);
    }
    return clean as T;
  }
  return input;
};

export const sanitizePlainText = (text: string): string =>
  text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim();
