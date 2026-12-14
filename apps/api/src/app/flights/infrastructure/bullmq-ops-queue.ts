import { Logger, type OnModuleDestroy } from '@nestjs/common';
import type { FlightChange } from '@skypass/domain';
import { type ConnectionOptions, Queue, Worker } from 'bullmq';
import type { FlightStatusService } from '../application/flight-status.service';
import { FlightOpsQueue } from '../application/ports';

const QUEUE_NAME = 'flight-ops';

interface Job {
  flightNumber: string;
  change: FlightChange;
}

/**
 * Operations changes go through BullMQ so they survive a restart, retry with backoff when something is
 * down, and are applied by one worker at a time: concurrency 1 is what keeps revisions in order.
 */
export class BullFlightOpsQueue extends FlightOpsQueue implements OnModuleDestroy {
  private readonly log = new Logger(BullFlightOpsQueue.name);
  private readonly queue: Queue<Job>;
  private readonly worker: Worker<Job>;

  constructor(connection: ConnectionOptions, service: FlightStatusService) {
    super();
    this.queue = new Queue<Job>(QUEUE_NAME, { connection });
    this.worker = new Worker<Job>(
      QUEUE_NAME,
      async ({ data }) => void (await service.apply(data.flightNumber, data.change)),
      { connection, concurrency: 1 },
    );
    this.worker.on('failed', (job, error) =>
      this.log.error(`Flight change ${job?.id} failed: ${error.message}`),
    );
  }

  async enqueue(flightNumber: string, change: FlightChange): Promise<void> {
    await this.queue.add(
      'change',
      { flightNumber, change },
      {
        attempts: 5,
        backoff: { type: 'exponential', delay: 1_000 },
        removeOnComplete: 1_000,
        removeOnFail: 5_000,
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}
