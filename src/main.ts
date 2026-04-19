import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { EnvService } from './config/env.service';
import { AllExceptionsFilter } from './common/exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const env = app.get(EnvService);

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: env.frontendOrigin,
    credentials: true,
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  await app.listen(env.port);

  Logger.log(
    `🚀 Server listening on http://localhost:${env.port}/api (env: ${env.nodeEnv})`,
    'Bootstrap',
  );
}

void bootstrap();
