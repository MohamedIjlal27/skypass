import type { Meta, StoryObj } from '@storybook/angular';
import { BadgeComponent } from './badge.component';

const meta: Meta<BadgeComponent> = {
  title: 'Components/Badge',
  component: BadgeComponent,
  render: (args) => ({ props: args, template: `<sp-badge [tone]="tone">Label</sp-badge>` }),
};
export default meta;

type Story = StoryObj<BadgeComponent>;

export const OnTime: Story = { args: { tone: 'success' } };
export const Delayed: Story = { args: { tone: 'warning' } };
export const Cancelled: Story = { args: { tone: 'danger' } };
export const Neutral: Story = { args: { tone: 'neutral' } };
