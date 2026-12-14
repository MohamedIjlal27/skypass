import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { BadgeComponent } from './badge.component';

describe('BadgeComponent', () => {
  let fixture: ComponentFixture<BadgeComponent>;

  const render = (tone: string) => {
    fixture.componentRef.setInput('tone', tone);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(BadgeComponent);
  });

  it('exposes the tone for styling', () => {
    expect(render('warning').getAttribute('data-tone')).toBe('warning');
  });

  it('adds a shape glyph that assistive tech skips', () => {
    const glyph = render('danger').querySelector('.glyph');
    expect(glyph?.textContent).toBe('✕');
    expect(glyph?.getAttribute('aria-hidden')).toBe('true');
  });
});
