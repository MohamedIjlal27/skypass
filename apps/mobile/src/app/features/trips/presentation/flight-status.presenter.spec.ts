import { FLIGHT_STATUSES } from '@skypass/domain';
import { en } from '../../../core/i18n/messages.en';
import { presentStatus } from './flight-status.presenter';

describe('presentStatus', () => {
  it('has a view for every domain status', () => {
    for (const status of FLIGHT_STATUSES) {
      expect(en[presentStatus(status).label]).toBeTruthy();
    }
  });

  it('never shows a disruption as a positive tone', () => {
    expect(presentStatus('delayed').tone).toBe('warning');
    expect(presentStatus('cancelled').tone).toBe('danger');
  });
});
