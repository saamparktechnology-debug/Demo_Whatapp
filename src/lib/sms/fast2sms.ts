/**
 * Fast2SMS API v3 (bulkV2 + wallet) client helpers.
 *
 * Uses Fast2SMS's Quick SMS route (`route: 'q'`) for custom free-text messages
 * and normalizes CRM phone numbers (+91, 91, 0-prefixed, formatted) into
 * 10-digit Indian mobile numbers expected by Fast2SMS.
 */

export const FAST2SMS_BULK_URL = 'https://www.fast2sms.com/dev/bulkV2';
export const FAST2SMS_WALLET_URL = 'https://www.fast2sms.com/dev/wallet';
export const FAST2SMS_BATCH_SIZE = 100;

export type PhoneNormalizationResult =
  | { valid: true; number: string }
  | { valid: false; reason: string };

/**
 * Normalize a phone number into a 10-digit Indian mobile number for Fast2SMS.
 * Accepts formats like "+91 98765 43210", "919876543210", "09876543210", "9876543210".
 */
export function normalizeIndianPhoneForFast2SMS(
  rawPhone: string | null | undefined,
): PhoneNormalizationResult {
  if (!rawPhone || !rawPhone.trim()) {
    return { valid: false, reason: 'Missing phone number' };
  }

  let digits = rawPhone.replace(/\D/g, '');

  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      reason: `Invalid 10-digit Indian mobile number (${rawPhone.trim()})`,
    };
  }

  return { valid: true, number: digits };
}

/**
 * Split an array into fixed-size chunks.
 */
export function chunkNumbers(numbers: string[], size = FAST2SMS_BATCH_SIZE): string[][] {
  if (size <= 0) return [numbers];
  const chunks: string[][] = [];
  for (let i = 0; i < numbers.length; i += size) {
    chunks.push(numbers.slice(i, i + size));
  }
  return chunks;
}

export interface Fast2SMSSendInput {
  apiKey: string;
  message: string;
  numbers: string[];
  route?: string;
  senderId?: string | null;
}

export interface Fast2SMSBatchResult {
  numbers: string[];
  success: boolean;
  requestId?: string;
  error?: string;
}

export interface Fast2SMSSendResult {
  allSucceeded: boolean;
  anySucceeded: boolean;
  requestIds: string[];
  batches: Fast2SMSBatchResult[];
  errorMessage?: string;
}

function extractFast2SMSError(payload: Record<string, unknown>, fallbackStatus: number): string {
  const msg = payload.message;
  if (Array.isArray(msg) && msg.length > 0) {
    return msg.map(String).join(', ');
  }
  if (typeof msg === 'string' && msg.trim()) {
    return msg;
  }
  return `Fast2SMS API error (HTTP ${fallbackStatus})`;
}

/**
 * Send a custom SMS message to one or more 10-digit numbers via Fast2SMS bulkV2.
 * Automatically chunks large recipient lists into batches of 100.
 */
export async function sendFast2SMS(
  input: Fast2SMSSendInput,
): Promise<Fast2SMSSendResult> {
  const trimmedMsg = input.message.trim();
  if (!trimmedMsg) {
    throw new Error('SMS message cannot be empty');
  }
  if (input.numbers.length === 0) {
    throw new Error('At least one valid phone number is required');
  }

  const route = input.route || 'q';
  const chunks = chunkNumbers(input.numbers, FAST2SMS_BATCH_SIZE);
  const batches: Fast2SMSBatchResult[] = [];
  const requestIds: string[] = [];

  for (const chunk of chunks) {
    const body: Record<string, string> = {
      route,
      message: trimmedMsg,
      numbers: chunk.join(','),
    };
    if (input.senderId && input.senderId.trim()) {
      body.sender_id = input.senderId.trim();
    }

    try {
      const response = await fetch(FAST2SMS_BULK_URL, {
        method: 'POST',
        headers: {
          authorization: input.apiKey,
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = (await response.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;

      if (response.ok && data.return === true) {
        const reqId =
          typeof data.request_id === 'string' ? data.request_id : undefined;
        if (reqId) requestIds.push(reqId);
        batches.push({ numbers: chunk, success: true, requestId: reqId });
      } else {
        batches.push({
          numbers: chunk,
          success: false,
          error: extractFast2SMSError(data, response.status),
        });
      }
    } catch (err) {
      batches.push({
        numbers: chunk,
        success: false,
        error: err instanceof Error ? err.message : 'Network error calling Fast2SMS',
      });
    }
  }

  const anySucceeded = batches.some((b) => b.success);
  const allSucceeded = batches.every((b) => b.success);
  const firstError = batches.find((b) => !b.success)?.error;

  return {
    allSucceeded,
    anySucceeded,
    requestIds,
    batches,
    errorMessage: firstError,
  };
}

export type Fast2SMSBalanceResult =
  | { ok: true; wallet: string; smsCount: number }
  | { ok: false; error: string };

/**
 * Check Fast2SMS wallet balance & verify API key validity without sending an SMS.
 */
export async function checkFast2SMSBalance(
  apiKey: string,
): Promise<Fast2SMSBalanceResult> {
  if (!apiKey.trim()) {
    return { ok: false, error: 'API key is required' };
  }

  try {
    const response = await fetch(FAST2SMS_WALLET_URL, {
      method: 'POST',
      headers: {
        authorization: apiKey.trim(),
        accept: 'application/json',
      },
    });

    const data = (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (response.ok && data.return === true) {
      return {
        ok: true,
        wallet: String(data.wallet ?? '0.00'),
        smsCount: Number(data.sms_count ?? 0),
      };
    }

    return {
      ok: false,
      error: extractFast2SMSError(data, response.status),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error calling Fast2SMS',
    };
  }
}

/**
 * Mask an API key for safe display in the UI (e.g. "abcd••••wxyz").
 */
export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}
