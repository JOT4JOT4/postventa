import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { CasesModule } from './cases/cases.module';
import { RequestsModule } from './requests/requests.module';
import { databaseOptions } from './database/database-options';
import { RefundsModule } from './refunds/refunds.module';
import { ReturnsModule } from './returns/returns.module';
import { ExchangesModule } from './exchanges/exchanges.module';
import { PowerBIModule } from './powerbi/powerbi.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,
    ExchangesModule,
    RequestsModule,
    CasesModule,
    RefundsModule,
    ReturnsModule,
    PowerBIModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...databaseOptions(name => config.get<string>(name)),
        autoLoadEntities: true,
      }),
    }),
  ],
})
export class AppModule {}
