import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import QRCode from 'qrcode';

const QUIET_ZONE = 4;

/** Renders text as a QR code in inline SVG; no innerHTML, so the encoded data can never become markup. */
@Component({
  selector: 'sp-qr-code',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      role="img"
      [attr.aria-label]="label()"
      [attr.viewBox]="'0 0 ' + code().span + ' ' + code().span"
      shape-rendering="crispEdges"
    >
      <rect [attr.width]="code().span" [attr.height]="code().span" fill="#fff" />
      <path [attr.d]="code().path" fill="#000" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
    }
  `,
})
export class QrCodeComponent {
  readonly value = input.required<string>();
  readonly label = input.required<string>();

  protected readonly code = computed(() => {
    const { size, data } = QRCode.create(this.value(), { errorCorrectionLevel: 'M' }).modules;
    let path = '';
    for (let y = 0; y < size; y += 1) {
      let x = 0;
      while (x < size) {
        if (!data[y * size + x]) {
          x += 1;
        } else {
          const start = x;
          while (x < size && data[y * size + x]) x += 1;
          path += `M${start + QUIET_ZONE} ${y + QUIET_ZONE}h${x - start}v1h-${x - start}z`;
        }
      }
    }
    return { path, span: size + QUIET_ZONE * 2 };
  });
}
