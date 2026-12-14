import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { BadgeComponent } from '../badge/badge.component';
import { FlightCardComponent } from './flight-card.component';

const meta: Meta<FlightCardComponent> = {
  title: 'Components/Flight card',
  component: FlightCardComponent,
  decorators: [moduleMetadata({ imports: [BadgeComponent] })],
  args: {
    flightNumber: 'AUR 204',
    origin: { code: 'SHJ', city: 'Sharjah' },
    destination: { code: 'MCT', city: 'Muscat' },
    departure: 'Today, 14:05',
    label: 'Flight AUR 204, Sharjah to Muscat',
  },
  render: (args) => ({
    props: args,
    template: `
      <sp-flight-card [flightNumber]="flightNumber" [origin]="origin" [destination]="destination"
        [departure]="departure" [label]="label">
        <sp-badge tone="success">On time</sp-badge>
      </sp-flight-card>`,
  }),
};
export default meta;

type Story = StoryObj<FlightCardComponent>;

export const Default: Story = {};
export const Arabic: Story = {
  args: {
    flightNumber: 'AUR 204',
    origin: { code: 'SHJ', city: 'الشارقة' },
    destination: { code: 'MCT', city: 'مسقط' },
    departure: 'اليوم، 14:05',
    label: 'الرحلة AUR 204 من الشارقة إلى مسقط',
  },
  globals: { direction: 'rtl' },
};
