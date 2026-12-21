export const SUPABASE_TIMEOUT_MS = 8000;

export class TimeoutError extends Error {
  constructor(message = 'Operation timed out') {
    super(message);
    this.name = 'TimeoutError';
  }
}

export function isTimeoutError(error: unknown): boolean {
  if (error instanceof TimeoutError) return true;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return error.name === 'TimeoutError' || error.name === 'AbortError' || msg.includes('timed out');
  }
  return false;
}

export async function withTimeout<T>(
  promiseOrThenable: PromiseLike<T>,
  timeoutMs: number = SUPABASE_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promiseOrThenable),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new TimeoutError());
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export function formatFriendlyError(
  error: unknown,
  context: 'room' | 'saved' | 'general' = 'general'
): string {
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (isTimeoutError(error) || isOffline) {
    if (context === 'room') {
      return 'Connection timed out. Check your internet or use Pass the phone mode offline.';
    }
    if (context === 'saved') {
      return 'Connection timed out. Connect to the internet to sync saved spots.';
    }
    return 'Connection timed out. Check your internet connection.';
  }

  let rawMessage = '';
  if (typeof error === 'string') {
    rawMessage = error;
  } else if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    rawMessage = error.message;
  } else {
    rawMessage = String(error ?? 'Something went wrong.');
  }

  if (/failed to fetch|networkerror|load failed|fetch error/i.test(rawMessage)) {
    if (context === 'room') {
      return 'Could not reach the server. Check your internet or use Pass the phone mode offline.';
    }
    if (context === 'saved') {
      return 'Could not reach the server. Connect to the internet to sync saved spots.';
    }
    return 'Network error. Please check your internet connection.';
  }

  const cleaned = rawMessage
    .replace(/^(Bad state|Invalid argument\(s\)|Exception|Error|PostgrestError|AuthApiError|StorageError):\s*/i, '')
    .trim();

  return cleaned || 'Something went wrong. Please try again.';
}
