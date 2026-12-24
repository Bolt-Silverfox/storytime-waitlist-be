import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { resolveTestDatabaseUrl } from './test-database';

const testDatabaseUrl = resolveTestDatabaseUrl(process.env);

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useFactory({
        factory: () => new PrismaService({ datasourceUrl: testDatabaseUrl }),
      })
      .compile();

    app = moduleFixture.createNestApplication();

    // Apply validation pipes but skip global prefix for root route testing
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    // Note: Not setting global prefix so root route works
    // app.setGlobalPrefix('api/v1'); // Commented out for root route testing

    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });
});
