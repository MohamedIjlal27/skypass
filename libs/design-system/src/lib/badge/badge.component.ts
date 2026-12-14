import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

// Shape glyphs carry the meaning for users who cannot rely on colour (WCAG 1.4.1).
const GLYPHS: Record<BadgeTone, string> = {
  success: '✓',
  warning: '!',
  danger: '✕',
  neutral: '•',
};

@Component({
  selector: 'sp-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="glyph" aria-hidden="true">{{ glyph() }}</span
    ><ng-content />`,
  styleUrl: './badge.component.scss',
  host: { '[attr.data-tone]': 'tone()' },
})
export class BadgeComponent {
  readonly tone = input.required<BadgeTone>();
  protected readonly glyph = computed(() => GLYPHS[this.tone()]);
}
