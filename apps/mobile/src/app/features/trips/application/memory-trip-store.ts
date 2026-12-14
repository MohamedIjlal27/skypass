import { Injectable } from '@angular/core';
import type { Booking } from '@skypass/domain';
import { type PendingEdit, TripStore } from './ports';

/** Web and test implementation: nothing persists, which is why the web build is development-only. */
@Injectable()
export class MemoryTripStore extends TripStore {
  private rows = new Map<string, Booking>();
  private queue: PendingEdit[] = [];
  private nextId = 1;

  async bookings(): Promise<Booking[]> {
    return [...this.rows.values()];
  }

  async booking(id: string): Promise<Booking | undefined> {
    return this.rows.get(id);
  }

  async replaceAll(bookings: Booking[]): Promise<void> {
    this.rows = new Map(bookings.map((b) => [b.id, b]));
  }

  async put(booking: Booking): Promise<void> {
    this.rows.set(booking.id, booking);
  }

  async pending(): Promise<PendingEdit[]> {
    return this.queue.map((edit) => ({ ...edit }));
  }

  async enqueue(edit: Omit<PendingEdit, 'id' | 'attempts'>): Promise<void> {
    this.queue.push({ ...edit, id: this.nextId, attempts: 0 });
    this.nextId += 1;
  }

  async updatePending(
    id: number,
    changes: Partial<Pick<PendingEdit, 'patch' | 'base' | 'attempts'>>,
  ): Promise<void> {
    this.queue = this.queue.map((edit) => (edit.id === id ? { ...edit, ...changes } : edit));
  }

  async removePending(id: number): Promise<void> {
    this.queue = this.queue.filter((edit) => edit.id !== id);
  }

  async clear(): Promise<void> {
    this.rows.clear();
    this.queue = [];
  }
}
