import { TestBed } from '@angular/core/testing';
import { QrCodeComponent } from './qr-code.component';

describe('QrCodeComponent', () => {
  it('draws a labelled image with dark modules and a quiet zone', () => {
    const fixture = TestBed.createComponent(QrCodeComponent);
    fixture.componentRef.setInput(
      'value',
      'M1HADDAD/AMIRA        EK7QX4M SHJMCTAUR0204 060Y012A0007 100',
    );
    fixture.componentRef.setInput('label', 'Boarding pass barcode');
    fixture.detectChanges();

    const svg: SVGElement = fixture.nativeElement.querySelector('svg');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Boarding pass barcode');
    const [, , width] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
    expect(width).toBeGreaterThan(8);
    expect(svg.querySelector('path')?.getAttribute('d')).toMatch(/^M\d+ \d+h\d+v1h-\d+z/);
  });
});
