import { getDatabaseOptions } from './database.config';

describe('getDatabaseOptions', () => {
  it('never lets TypeORM change tables by itself', () => {
    expect(getDatabaseOptions({}).synchronize).toBe(false);
  });

  it.each([undefined, '', 'false'])(
    'does not use SSL when DB_SSL is %p',
    (value) => {
      expect(getDatabaseOptions({ DB_SSL: value }).ssl).toBeUndefined();
    },
  );

  it('checks the server certificate when DB_SSL is true', () => {
    expect(getDatabaseOptions({ DB_SSL: 'true' }).ssl).toEqual({
      rejectUnauthorized: true,
      verifyIdentity: true,
      ca: undefined,
    });
  });

  it('turns \\n in DB_SSL_CA into real line breaks', () => {
    const options = getDatabaseOptions({ DB_SSL: 'true', DB_SSL_CA: 'a\\nb' });
    expect(options.ssl).toMatchObject({ ca: 'a\nb' });
  });
});
