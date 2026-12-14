import { Module } from '@nestjs/common';
import { BookingRepository } from './application/booking.repository';
import { BookingService } from './application/booking.service';
import { InMemoryBookingRepository } from './infrastructure/in-memory-booking.repository';
import { BookingsController } from './presentation/bookings.controller';

@Module({
  controllers: [BookingsController],
  exports: [BookingRepository],
  providers: [BookingService, { provide: BookingRepository, useClass: InMemoryBookingRepository }],
})
export class BookingsModule {}
