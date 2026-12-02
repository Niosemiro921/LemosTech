import { Module } from '@nestjs/common';
import { DriverService } from '../application/driver.service';
import { DriverRepositoryPort } from '../domain/driver.repository';

@Module({
  providers: [
    DriverService,
    {
      provide: DriverRepositoryPort,
      useClass: DriverService,
    },
  ],
  exports: [DriverRepositoryPort],
})
export class DriversPresentationModule {}