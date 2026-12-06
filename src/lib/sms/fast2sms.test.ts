import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  normalizeIndianPhoneForFast2SMS,
  chunkNumbers,
  sendFast2SMS,
  checkFast2SMSBalance,
  maskApiKey,
} from './fast2sms';

describe('normalizeIndianPhoneForFast2SMS', () => {
  it('accepts plain 10-digit Indian mobile numbers', () => {
    expect(normalizeIndianPhoneForFast2SMS('9876543210')).toEqual({
      valid: true,
      number: '9876543210',
    });
  });

  it('strips +91, 91, spaces, and dashes', () => {
    expect(normalizeIndianPhoneForFast2SMS('+91 98765-43210')).toEqual({
      valid: true,
      number: '9876543210',
    });
    expect(normalizeIndianPhoneForFast2SMS('918765432109')).toEqual({
      valid: true,
      number: '8765432109',
    });
  });

  it('strips leading 0 on 11-digit domestic numbers', () => {
    expect(normalizeIndianPhoneForFast2SMS('07890123456')).toEqual({
      valid: true,
      number: '7890123456',
    });
  });

  it('rejects invalid or non-Indian numbers', () => {
    expect(normalizeIndianPhoneForFast2SMS('')).toMatchObject({ valid: false });
    expect(normalizeIndianPhoneForFast2SMS('12345')).toMatchObject({ valid: false });
    expect(normalizeIndianPhoneForFast2SMS('5123456789')).toMatchObject({
      valid: false,
    });
    expect(normalizeIndianPhoneForFast2SMS('+1 415 555 2671')).toMatchObject({
      valid: false,
    });
  });
});

describe('chunkNumbers', () => {
  it('splits arrays into batches of given size', () => {
    expect(chunkNumbers(['1', '2', '3', '4', '5'], 2)).toEqual([
      ['1', '2'],
      ['3', '4'],
      ['5'],
    ]);
  });
});

describe('maskApiKey', () => {
  it('masks middle characters', () => {
    expect(maskApiKey('abcdefghijklmnop')).toBe('abcd••••••••mnop');
    expect(maskApiKey('short')).toBe('••••••••');
  });
});

describe('sendFast2SMS', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('posts route=q custom message to Fast2SMS bulkV2', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        return: true,
        request_id: 'f2s_req_123',
        message: ['SMS sent successfully.'],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await sendFast2SMS({
      apiKey: 'test-key',
      message: 'Hello from Connect-X',
      numbers: ['9876543210', '9123456789'],
    });

    expect(res.allSucceeded).toBe(true);
    expect(res.requestIds).toEqual(['f2s_req_123']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://www.fast2sms.com/dev/bulkV2');
    expect(init.method).toBe('POST');
    expect(init.headers.authorization).toBe('test-key');
    expect(JSON.parse(init.body)).toEqual({
      route: 'q',
      message: 'Hello from Connect-X',
      numbers: '9876543210,9123456789',
    });
  });

  it('surfaces Fast2SMS error message on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          return: false,
          message: 'Invalid Authentication Key',
        }),
      }),
    );

    const res = await sendFast2SMS({
      apiKey: 'bad-key',
      message: 'Hello',
      numbers: ['9876543210'],
    });

    expect(res.allSucceeded).toBe(false);
    expect(res.anySucceeded).toBe(false);
    expect(res.errorMessage).toBe('Invalid Authentication Key');
  });
});

describe('checkFast2SMSBalance', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns wallet balance on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          return: true,
          wallet: '450.0000',
          sms_count: 1800,
        }),
      }),
    );

    const res = await checkFast2SMSBalance('good-key');
    expect(res).toEqual({ ok: true, wallet: '450.0000', smsCount: 1800 });
  });
});
