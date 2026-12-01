import { INestApplication, RequestMethod } from '@nestjs/common';
import {
  METHOD_METADATA,
  PARAMTYPES_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { getMetadataStorage } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { MEMBER_SCOPE_DENIED } from '../src/common/access-scope';
import { SqlStoreService } from '../src/database/sql-store.service';

type EnvSnapshot = {
  NODE_ENV?: string;
  DB_DISABLE?: string;
  JWT_SECRET?: string;
  ALLOW_INSECURE_HEADER_AUTH?: string;
  ALLOW_DEMO_PASSWORD_AUTH?: string;
  DEMO_AUTH_PASSWORD?: string;
};

function snapshotEnv(): EnvSnapshot {
  return {
    NODE_ENV: process.env.NODE_ENV,
    DB_DISABLE: process.env.DB_DISABLE,
    JWT_SECRET: process.env.JWT_SECRET,
    ALLOW_INSECURE_HEADER_AUTH: process.env.ALLOW_INSECURE_HEADER_AUTH,
    ALLOW_DEMO_PASSWORD_AUTH: process.env.ALLOW_DEMO_PASSWORD_AUTH,
    DEMO_AUTH_PASSWORD: process.env.DEMO_AUTH_PASSWORD,
  };
}

function restoreEnv(snapshot: EnvSnapshot): void {
  process.env.NODE_ENV = snapshot.NODE_ENV;
  process.env.DB_DISABLE = snapshot.DB_DISABLE;
  process.env.JWT_SECRET = snapshot.JWT_SECRET;
  process.env.ALLOW_INSECURE_HEADER_AUTH = snapshot.ALLOW_INSECURE_HEADER_AUTH;
  process.env.ALLOW_DEMO_PASSWORD_AUTH = snapshot.ALLOW_DEMO_PASSWORD_AUTH;
  process.env.DEMO_AUTH_PASSWORD = snapshot.DEMO_AUTH_PASSWORD;
}

describe('Auth and permissions contract (e2e)', () => {
  let app: INestApplication<App>;

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('requires bearer token when insecure header auth is disabled', async () => {
    const env = snapshotEnv();
    process.env.NODE_ENV = 'development';
    process.env.DB_DISABLE = '1';
    process.env.JWT_SECRET = 'dev-contract-secret-at-least-32-chars';
    process.env.ALLOW_INSECURE_HEADER_AUTH = '0';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    await request(app.getHttpServer())
      .get('/audit-logs')
      .set('x-user-id', 'u_admin_global')
      .set('x-user-role', 'admin_global')
      .expect(401);

    restoreEnv(env);
  });

  it('issues a bearer token on login and allows access to /auth/me', async () => {
    const env = snapshotEnv();
    process.env.NODE_ENV = 'development';
    process.env.DB_DISABLE = '1';
    process.env.JWT_SECRET = 'dev-contract-secret-at-least-32-chars';
    process.env.ALLOW_DEMO_PASSWORD_AUTH = '1';
    process.env.DEMO_AUTH_PASSWORD = 'Demo12345!';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'admin.global@tekabiblio.local',
        password: 'Demo12345!',
      })
      .expect(201);

    const accessToken = loginResponse.body.accessToken as string;
    expect(accessToken).toBeDefined();

    const meResponse = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(meResponse.body.user.role).toBe('admin_global');

    restoreEnv(env);
  });

  it('forbids socio role from accessing audit logs', async () => {
    const env = snapshotEnv();
    process.env.NODE_ENV = 'test';
    process.env.DB_DISABLE = '1';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    await request(app.getHttpServer())
      .get('/audit-logs')
      .set('x-user-id', 'u_member_oro')
      .set('x-user-role', 'socio')
      .set('x-member-id', 'mbr_oro_01')
      .expect(403);

    restoreEnv(env);
  });

  it('enforces branch scope for admin_sede operations', async () => {
    const env = snapshotEnv();
    process.env.NODE_ENV = 'test';
    process.env.DB_DISABLE = '0';

    const sqlStoreMock = {
      isEnabled: () => true,
      query: async () => [],
      execute: async () => undefined,
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SqlStoreService)
      .useValue(sqlStoreMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    await request(app.getHttpServer())
      .post('/materials')
      .set('x-user-id', 'u_admin_norte')
      .set('x-user-role', 'admin_sede')
      .set('x-branch-id', 'branch_norte')
      .send({
        title: 'Out of scope material',
        materialType: 'LIBRO',
        releaseDate: '2024-01-01',
        homeBranchId: 'branch_sur',
        basePrice: 3,
      })
      .expect(403);

    restoreEnv(env);
  });

  it('binds socio identity to the JWT for every POST that accepts memberId', async () => {
    const env = snapshotEnv();
    process.env.NODE_ENV = 'test';
    process.env.DB_DISABLE = '1';
    process.env.JWT_SECRET = 'dev-contract-secret-at-least-32-chars';
    process.env.ALLOW_INSECURE_HEADER_AUTH = '0';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const ownMemberId = 'mbr_oro_01';
    const otherMemberId = 'mbr_plata_01';
    const socioToken = await login(
      app,
      'socio.oro@tekabiblio.local',
      'Demo12345!',
    );
    const adminToken = await login(
      app,
      'admin.global@tekabiblio.local',
      'Demo12345!',
    );

    const paths = memberIdPostPaths(app);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/loans',
        '/payments',
        '/penalties',
        '/reservations',
      ]),
    );
    expect(paths.filter((path) => path.includes(':'))).toEqual([]);

    for (const path of paths) {
      const response = await request(app.getHttpServer())
        .post(path)
        .set('Authorization', `Bearer ${socioToken}`)
        .send({ memberId: otherMemberId });

      assertMemberDenied(response, [ownMemberId, otherMemberId]);
    }

    const listed = await request(app.getHttpServer())
      .get('/loans')
      .query({ memberId: otherMemberId })
      .set('Authorization', `Bearer ${socioToken}`);
    assertMemberDenied(listed, [ownMemberId, otherMemberId]);

    const created = await request(app.getHttpServer())
      .post('/loans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        memberId: otherMemberId,
        copyId: 'copy_00001',
        pickupBranchId: 'branch_centro',
        membershipLevel: 'BRONCE',
      })
      .expect(201);

    const foreignLoanId = created.body.id as string;
    expect(foreignLoanId).toEqual(expect.any(String));

    const foreignLoan = await request(app.getHttpServer())
      .get(`/loans/${foreignLoanId}`)
      .set('Authorization', `Bearer ${socioToken}`);
    assertMemberDenied(foreignLoan, [ownMemberId, otherMemberId]);

    restoreEnv(env);
  });
});

type RouteArg = {
  index: number;
  data?: unknown;
};

function login(
  app: INestApplication<App>,
  email: string,
  password: string,
): Promise<string> {
  return request(app.getHttpServer())
    .post('/auth/login')
    .send({ email, password })
    .expect(201)
    .then((response) => response.body.accessToken as string);
}

function assertMemberDenied(
  response: request.Response,
  hiddenIds: string[],
): void {
  expect(response.status).toBe(403);
  const serialized = JSON.stringify(response.body);
  expect(serialized).toContain(MEMBER_SCOPE_DENIED);
  for (const id of hiddenIds) {
    expect(serialized).not.toContain(id);
  }
}

function memberIdPostPaths(app: INestApplication<App>): string[] {
  const modules = app.get(ModulesContainer);
  const paths = new Set<string>();

  for (const moduleRef of modules.values()) {
    for (const controller of moduleRef.controllers.values()) {
      const metatype = controller.metatype as
        | { prototype: object }
        | undefined;
      if (!metatype?.prototype) {
        continue;
      }

      const prototype = metatype.prototype;
      const controllerPath = routePath(
        Reflect.getMetadata(PATH_METADATA, metatype),
      );

      for (const methodName of Object.getOwnPropertyNames(prototype)) {
        const handler = (prototype as Record<string, unknown>)[methodName];
        if (methodName === 'constructor' || typeof handler !== 'function') {
          continue;
        }

        if (Reflect.getMetadata(METHOD_METADATA, handler) !== RequestMethod.POST) {
          continue;
        }

        const args = Reflect.getMetadata(
          ROUTE_ARGS_METADATA,
          metatype,
          methodName,
        ) as Record<string, RouteArg> | undefined;
        const paramtypes = Reflect.getMetadata(
          PARAMTYPES_METADATA,
          prototype,
          methodName,
        ) as unknown[] | undefined;

        const declaresMemberId = Object.entries(args ?? {}).some(
          ([key, arg]) => {
            // Nest RouteParamtypes.BODY. The runtime enum is not a value import here.
            if (Number(key.split(':')[0]) !== 3) {
              return false;
            }

            if (arg.data === 'memberId') {
              return true;
            }

            return dtoDeclaresMemberId(paramtypes?.[arg.index]);
          },
        );

        if (!declaresMemberId) {
          continue;
        }

        paths.add(
          joinRoute(controllerPath, routePath(Reflect.getMetadata(PATH_METADATA, handler))),
        );
      }
    }
  }

  return [...paths].sort();
}

function dtoDeclaresMemberId(metatype: unknown): boolean {
  if (typeof metatype !== 'function') {
    return false;
  }

  return getMetadataStorage()
    .getTargetValidationMetadatas(metatype, '', false, false)
    .some((metadata) => metadata.propertyName === 'memberId');
}

function routePath(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0];
  }

  return '';
}

function joinRoute(controllerPath: string, methodPath: string): string {
  const segments = `${controllerPath}/${methodPath}`
    .split('/')
    .filter((segment) => segment.length > 0);
  return `/${segments.join('/')}`;
}
