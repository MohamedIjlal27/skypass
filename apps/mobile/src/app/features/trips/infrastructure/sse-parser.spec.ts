import { SseParser } from './sse-parser';

describe('SseParser', () => {
  it('parses a complete message', () => {
    expect(new SseParser().push('event: flight-status\nid: A:1\ndata: {"a":1}\n\n')).toEqual([
      { event: 'flight-status', id: 'A:1', data: '{"a":1}' },
    ]);
  });

  it('handles input split at any byte boundary', () => {
    const text =
      'event: flight-status\r\nid: A:1\r\ndata: {"a":1}\r\n\r\nevent: ping\ndata: {}\n\n';
    for (let cut = 1; cut < text.length; cut += 1) {
      const parser = new SseParser();
      const got = [...parser.push(text.slice(0, cut)), ...parser.push(text.slice(cut))];
      expect(got.map((m) => m.event)).toEqual(['flight-status', 'ping']);
    }
  });

  it('joins multi-line data and defaults the event name', () => {
    expect(new SseParser().push('data: a\ndata: b\n\n')).toEqual([
      { event: 'message', id: undefined, data: 'a\nb' },
    ]);
  });

  it('ignores comments and does not leak fields into the next message', () => {
    const got = new SseParser().push(': keep-alive\n\nevent: x\nid: 9\ndata: 1\n\ndata: 2\n\n');
    expect(got).toEqual([
      { event: 'x', id: '9', data: '1' },
      { event: 'message', id: undefined, data: '2' },
    ]);
  });

  it('does not emit a message that has no data', () => {
    expect(new SseParser().push('event: ping\n\n')).toEqual([]);
  });
});
