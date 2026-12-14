import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FlightCardComponent } from './flight-card.component';

describe('FlightCardComponent', () => {
  let fixture: ComponentFixture<FlightCardComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(FlightCardComponent);
    fixture.componentRef.setInput('flightNumber', 'AUR 204');
    fixture.componentRef.setInput('origin', { code: 'SHJ', city: 'Sharjah' });
    fixture.componentRef.setInput('destination', { code: 'MCT', city: 'Muscat' });
    fixture.componentRef.setInput('departure', 'Today, 14:05');
    fixture.detectChanges();
    host = fixture.nativeElement;
  });

  it('renders both airports and the departure', () => {
    const text = host.textContent ?? '';
    expect(text).toContain('SHJ');
    expect(text).toContain('Muscat');
    expect(text).toContain('Today, 14:05');
  });

  it('hides the decorative arrow from screen readers', () => {
    expect(host.querySelector('.arrow')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('uses the supplied label as the accessible name', () => {
    fixture.componentRef.setInput('label', 'Flight AUR 204, Sharjah to Muscat');
    fixture.detectChanges();
    expect(host.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Flight AUR 204, Sharjah to Muscat',
    );
  });
});
