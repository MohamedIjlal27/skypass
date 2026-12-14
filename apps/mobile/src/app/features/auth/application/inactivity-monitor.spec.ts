import { InactivityMonitor } from './inactivity-monitor';

describe('InactivityMonitor', () => {
  const policy = { idleMs: 1_000, backgroundMs: 200 };
  let expired: jest.Mock;
  let monitor: InactivityMonitor;

  beforeEach(() => {
    jest.useFakeTimers();
    expired = jest.fn();
    monitor = new InactivityMonitor(policy, expired);
    monitor.start();
  });

  afterEach(() => jest.useRealTimers());

  it('expires after the idle period', () => {
    jest.advanceTimersByTime(999);
    expect(expired).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('is pushed back by activity', () => {
    jest.advanceTimersByTime(900);
    monitor.touch();
    jest.advanceTimersByTime(900);
    expect(expired).not.toHaveBeenCalled();
  });

  it('expires sooner when the app stays in the background', () => {
    monitor.background();
    jest.advanceTimersByTime(200);
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('expires on resume when the wall clock moved past the background limit while timers were frozen', () => {
    monitor.background();
    // Simulates a suspended WebView: time passes but no timer callback ran.
    jest.setSystemTime(Date.now() + 5_000);
    monitor.foreground();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('resumes the idle countdown after a short background visit', () => {
    monitor.background();
    jest.setSystemTime(Date.now() + 100);
    monitor.foreground();
    jest.advanceTimersByTime(999);
    expect(expired).not.toHaveBeenCalled();
  });

  it('does nothing once stopped', () => {
    monitor.stop();
    jest.advanceTimersByTime(10_000);
    expect(expired).not.toHaveBeenCalled();
  });
});
