function readBodyMessage(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  const text = value.trim();
  const candidates = [text];
  const jsonStart = text.search(/[\[{]/);
  if (jsonStart > 0) candidates.push(text.slice(jsonStart));
  for (const candidate of candidates) {
    try {
      const body: unknown = JSON.parse(candidate);
      if (
        body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof body.message === 'string' &&
        body.message.trim()
      ) {
        return body.message.trim();
      }
    } catch {
      // The transport may prefix a non-JSON message with an HTTP status.
    }
  }
  return '';
}

function textMessage(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  return readBodyMessage(value) || value.trim();
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    if (
      'response' in error &&
      error.response &&
      typeof error.response === 'object'
    ) {
      if ('data' in error.response) {
        const message = textMessage(error.response.data);
        if (message) return message;
      }
      if ('text' in error.response) {
        const message = textMessage(error.response.text);
        if (message) return message;
      }
    }
    if ('text' in error) {
      const message = textMessage(error.text);
      if (message) return message;
    }
    if ('message' in error) {
      const message = textMessage(error.message);
      if (message) return message;
    }
  }
  if (typeof error === 'string') return textMessage(error);
  if (error instanceof Error) return textMessage(error.message);
  return '';
}

export function friendlyChatError(error: unknown): string | undefined {
  const message = errorMessage(error);
  if (!message) return undefined;
  return message;
}
