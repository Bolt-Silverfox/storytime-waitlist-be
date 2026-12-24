import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { execFileSync } from 'child_process';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { EmailService } from '../src/email/email.service';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { AllExceptionsFilter } from '../src/common/exception.filter';
import { resolveTestDatabaseUrl } from './test-database';

const testDatabaseUrl = resolveTestDatabaseUrl(process.env);

interface ApiEnvelope {
  status: string;
  data: unknown;
  message: unknown;
  error: unknown;
}

describe('Waitlist (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const mockEmailService = {
    sendWelcomeEmail: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(() => {
    execFileSync(
      'npx',
      ['prisma', 'db', 'push', '--force-reset', '--skip-generate'],
      {
        stdio: 'pipe',
        env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      },
    );
  });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailService)
      .useValue(mockEmailService)
      .overrideProvider(PrismaService)
      .useFactory({
        factory: () => new PrismaService({ datasourceUrl: testDatabaseUrl }),
      })
      .compile();

    app = moduleFixture.createNestApplication();

    // Apply the same configuration as main.ts
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api/v1');

    await app.init();

    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    // Clean up test data
    try {
      await prisma.waitlistUser.deleteMany();
    } catch {
      // Ignore if table doesn't exist
    }
  });

  afterAll(async () => {
    await app.close();
  });

  describe('/api/v1/waitlist/subscribe (POST)', () => {
    it('should successfully subscribe a user', () => {
      return request(app.getHttpServer())
        .post('/api/v1/waitlist/subscribe')
        .send({
          email: 'test@example.com',
          name: 'John Doe',
        })
        .expect(201)
        .expect((res) => {
          const body = res.body as ApiEnvelope;
          expect(body.status).toBe('success');
          expect(body.data).toHaveProperty('email', 'test@example.com');
          expect(body.data).toHaveProperty('name', 'John Doe');
          expect(body.message).toBe('Operation completed successfully');
          expect(body.error).toBeNull();
        });
    });

    it('should reject duplicate email', async () => {
      // First subscription
      await request(app.getHttpServer())
        .post('/api/v1/waitlist/subscribe')
        .send({
          email: 'duplicate@example.com',
          name: 'First User',
        })
        .expect(201);

      // Second subscription with same email
      return request(app.getHttpServer())
        .post('/api/v1/waitlist/subscribe')
        .send({
          email: 'duplicate@example.com',
          name: 'Second User',
        })
        .expect(409)
        .expect((res) => {
          const body = res.body as ApiEnvelope;
          expect(body.status).toBe('error');
          expect(body.data).toBeNull();
          expect(body.message).toBe('Email already registered in waitlist');
          expect(body.error).toBeDefined();
        });
    });

    it('should reject invalid email', () => {
      return request(app.getHttpServer())
        .post('/api/v1/waitlist/subscribe')
        .send({
          email: 'invalid-email',
          name: 'John Doe',
        })
        .expect(400)
        .expect((res) => {
          const body = res.body as ApiEnvelope;
          expect(body.status).toBe('error');
          expect(body.data).toBeNull();
          expect(Array.isArray(body.message)).toBe(true);
          expect(body.message).toContain('email must be an email');
          expect(body.error).toBe('Bad Request');
        });
    });

    it('should reject missing required fields', () => {
      return request(app.getHttpServer())
        .post('/api/v1/waitlist/subscribe')
        .send({
          email: 'test@example.com',
          // name is missing
        })
        .expect(400)
        .expect((res) => {
          const body = res.body as ApiEnvelope;
          expect(body.status).toBe('error');
          expect(body.data).toBeNull();
          expect(Array.isArray(body.message)).toBe(true);
          expect(body.message).toContain('name should not be empty');
          expect(body.message).toContain('name must be a string');
          expect(body.error).toBe('Bad Request');
        });
    });
  });

  describe('/api/v1/waitlist/emails (GET)', () => {
    beforeEach(async () => {
      // Add test data
      await prisma.waitlistUser.createMany({
        data: [
          { email: 'user1@example.com', name: 'User 1' },
          { email: 'user2@example.com', name: 'User 2' },
        ],
      });
    });

    it('should return all emails', () => {
      return request(app.getHttpServer())
        .get('/api/v1/waitlist/emails')
        .expect(200)
        .expect((res) => {
          const body = res.body as ApiEnvelope;
          expect(body.status).toBe('success');
          expect(Array.isArray(body.data)).toBe(true);
          const rows = body.data as unknown[];
          expect(rows).toHaveLength(2);
          expect(rows[0]).toHaveProperty('email');
          expect(rows[0]).toHaveProperty('name');
          expect(rows[0]).toHaveProperty('id');
          expect(body.message).toBe('Operation completed successfully');
          expect(body.error).toBeNull();
        });
    });
  });
});
