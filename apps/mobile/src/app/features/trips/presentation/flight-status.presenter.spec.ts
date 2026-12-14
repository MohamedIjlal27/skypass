import { FLIGHT_STATUSES } from '@skypass/domain';
import { presentStatus } from './flight-status.presenter';

describe('presentStatus', () => {
  it('has a view for every domain status', () => {
    for (const status of FLIGHT_STATUSES) {
      expect(presentStatus(status).label).not.toBe('');
    }
  });

  it('never shows a disruption as a positive tone', () => {
    expect(presentStatus('delayed').tone).toBe('warning');
    expect(presentStatus('cancelled').tone).toBe('danger');
  });
});
