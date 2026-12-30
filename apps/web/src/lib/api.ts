/** An error reply from our API. Its message is safe to show on the page. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown };

/** Calls our API and returns the JSON reply. The browser adds the login cookie by itself. */
export async function api<T>(path: string, { method = 'GET', body }: Options = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, 'OFFLINE', "Can't reach APIWatch. Check your connection and try again.");
  });

  const text = await response.text();
  if (response.ok) return (text ? JSON.parse(text) : undefined) as T;

  let error = { code: 'SERVER_ERROR', message: 'Something went wrong on our side.' };
  try {
    error = JSON.parse(text);
  } catch {
    // The reply was not JSON, such as an error page from a proxy. Keep the general message.
  }
  throw new ApiError(response.status, error.code, error.message);
}
