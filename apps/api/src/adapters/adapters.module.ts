import { Global, Module } from '@nestjs/common';
import { ConsoleOtpSender, OTP_SENDER } from './otp-sender.adapter';
import { LocalDiskStorageAdapter, STORAGE_ADAPTER } from './storage.adapter';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_ADAPTER,
      useClass: LocalDiskStorageAdapter,
    },
    {
      provide: OTP_SENDER,
      useClass: ConsoleOtpSender,
    },
  ],
  exports: [STORAGE_ADAPTER, OTP_SENDER],
})
export class AdaptersModule {}
