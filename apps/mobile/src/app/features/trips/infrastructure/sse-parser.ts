export interface SseMessage {
  event: string;
  id?: string;
  data: string;
}

/**
 * Incremental Server-Sent Events parser. Chunks may split anywhere, including inside a UTF-8 character
 * (handled by the caller's streaming decoder) or between a field and its line break.
 */
export class SseParser {
  private buffer = '';
  private skipLf = false;
  private event = '';
  private id: string | undefined;
  private data: string[] = [];

  push(chunk: string): SseMessage[] {
    // A chunk may end between the \r and \n of a CRLF; the \r already ended the line, so drop the \n.
    const text = this.buffer + (this.skipLf && chunk.startsWith('\n') ? chunk.slice(1) : chunk);
    this.skipLf = text.endsWith('\r');
    const lines = text.split(/\r\n|\n|\r/);
    this.buffer = lines.pop() ?? '';
    const messages: SseMessage[] = [];
    for (const line of lines) {
      const message = this.line(line);
      if (message) messages.push(message);
    }
    return messages;
  }

  private line(line: string): SseMessage | undefined {
    if (line === '') {
      if (this.data.length === 0) return this.reset();
      const message = { event: this.event || 'message', id: this.id, data: this.data.join('\n') };
      this.reset();
      return message;
    }
    if (line.startsWith(':')) return undefined;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') this.event = value;
    else if (field === 'data') this.data.push(value);
    else if (field === 'id') this.id = value;
    return undefined;
  }

  private reset(): undefined {
    this.event = '';
    this.id = undefined;
    this.data = [];
    return undefined;
  }
}
