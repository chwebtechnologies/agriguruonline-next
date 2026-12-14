type StreamEvent = {
  type?: string;
  message?: string;
  is_cached?: boolean;
  chunk?: string;
  content?: string;
  text?: string;
  details?: string;
  delta?: { content?: string };
  choices?: { delta?: { content?: string } }[];
  data?: { chunk?: string; content?: string; details?: string };
};

export class PriceAnalysisStreamError extends Error {}

export async function readPriceAnalysisStream(
  body: ReadableStream<Uint8Array>,
  onText: (text: string, replace?: boolean, cached?: boolean) => void
): Promise<boolean> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let event = 'message';
  let data: string[] = [];

  const dispatch = () => {
    const payload = data.join('\n');
    const eventName = event;
    event = 'message';
    data = [];
    if (payload === '[DONE]' || eventName === 'done' && !payload) return true;
    if (!payload && eventName !== 'error') return false;

    let parsed: StreamEvent | string | null = null;
    try {
      parsed = JSON.parse(payload);
    } catch {
      parsed = payload;
    }
    const type = (typeof parsed === 'object' && parsed?.type) || eventName;
    if (type === 'error') {
      const message = typeof parsed === 'string' ? parsed : parsed?.message;
      throw new PriceAnalysisStreamError(message || 'AI Price Analysis failed.');
    }
    if (parsed === '[DONE]') return true;
    if (typeof parsed === 'string') {
      onText(parsed);
    } else if (parsed) {
      const report = parsed.details ?? parsed.data?.details;
      const text = report ?? parsed.chunk ?? parsed.content ?? parsed.text ?? parsed.delta?.content ??
        parsed.choices?.[0]?.delta?.content ?? parsed.data?.chunk ?? parsed.data?.content;
      if (typeof text === 'string' && text) {
        const cached = Boolean(parsed.is_cached);
        onText(text, Boolean(report || cached || type === 'replay'), cached);
      }
    }
    return type === 'done';
  };

  const readLine = (line: string) => {
    if (line.endsWith('\r')) line = line.slice(0, -1);
    if (!line) return dispatch();
    if (line.startsWith('event:')) event = line.slice(6).trim();
    if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    return false;
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      if (done) return (buffer.length > 0 && readLine(buffer)) || dispatch();
      let end = buffer.indexOf('\n');
      while (end !== -1) {
        if (readLine(buffer.slice(0, end))) return true;
        buffer = buffer.slice(end + 1);
        end = buffer.indexOf('\n');
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
