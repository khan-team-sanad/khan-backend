import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';

describe('Khan API (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  describe('Health Check', () => {
    it('/ (GET) - should return 200', () => {
      return request(app.getHttpServer())
        .get('/')
        .expect(200);
    });
  });

  describe('Auth', () => {
    it('/auth/login (POST) - should return 401 for invalid credentials', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ phone: 'invalid', otp: '1234' })
        .expect(401);
    });
  });

  describe('Tools', () => {
    it('/tools (GET) - should return tools list', () => {
      return request(app.getHttpServer())
        .get('/tools')
        .expect(200);
    });
  });

  afterEach(async () => {
    await app.close();
  });
});