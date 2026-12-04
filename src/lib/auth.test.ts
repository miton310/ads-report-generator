import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_MAX_AGE_SEC,
  checkPassword,
  createSessionToken,
  isAuthEnabled,
  isLocalHost,
  recordFailure,
  tooManyFailures,
  verifySessionToken,
} from './auth';
import { safeNextPath } from './safeNextPath';

const saved = { password: process.env.APP_PASSWORD, secret: process.env.AUTH_SECRET };

describe('ログイン認証', () => {
  beforeEach(() => {
    process.env.APP_PASSWORD = 'correct horse';
    delete process.env.AUTH_SECRET;
  });
  afterEach(() => {
    process.env.APP_PASSWORD = saved.password;
    process.env.AUTH_SECRET = saved.secret;
    if (saved.password === undefined) delete process.env.APP_PASSWORD;
    if (saved.secret === undefined) delete process.env.AUTH_SECRET;
  });

  it('APP_PASSWORD があるときだけ有効', () => {
    assert.equal(isAuthEnabled(), true);
    delete process.env.APP_PASSWORD;
    assert.equal(isAuthEnabled(), false);
  });

  it('パスワードの照合', () => {
    assert.equal(checkPassword('correct horse'), true);
    assert.equal(checkPassword('correct hors'), false);
    assert.equal(checkPassword(''), false);
    delete process.env.APP_PASSWORD;
    assert.equal(checkPassword(''), false); // 未設定なら空文字でも通さない
  });

  it('発行したトークンは有効期限まで通る', () => {
    const now = Date.UTC(2026, 11, 4);
    const token = createSessionToken(now);
    assert.equal(verifySessionToken(token, now), true);
    assert.equal(verifySessionToken(token, now + SESSION_MAX_AGE_SEC * 1000 - 1), true);
    assert.equal(verifySessionToken(token, now + SESSION_MAX_AGE_SEC * 1000), false);
  });

  it('改ざん・別のパスワードで作ったトークンは通らない', () => {
    const now = Date.now();
    const token = createSessionToken(now);
    const [expiresAt, signature] = token.split('.');
    assert.equal(verifySessionToken(`${Number(expiresAt) + 1000}.${signature}`, now), false); // 期限を延ばす
    assert.equal(verifySessionToken(`${expiresAt}.x${signature.slice(1)}`, now), false);
    assert.equal(verifySessionToken('garbage', now), false);
    assert.equal(verifySessionToken(undefined, now), false);

    process.env.APP_PASSWORD = 'new password'; // パスワードを変えると全員ログアウト
    assert.equal(verifySessionToken(token, now), false);
  });

  it('AUTH_SECRET があればそれで署名する（パスワードを変えてもログインが続く）', () => {
    process.env.AUTH_SECRET = 'fixed-secret';
    const token = createSessionToken();
    process.env.APP_PASSWORD = 'new password';
    assert.equal(verifySessionToken(token), true);
  });
});

describe('isLocalHost（APP_PASSWORD なしで許可する Host）', () => {
  it('localhost・127.0.0.1・[::1] はポート付きでも許可', () => {
    assert.equal(isLocalHost('localhost:3000'), true);
    assert.equal(isLocalHost('127.0.0.1:3000'), true);
    assert.equal(isLocalHost('[::1]:3000'), true);
    assert.equal(isLocalHost('LOCALHOST'), true);
  });

  it('それ以外は拒否', () => {
    assert.equal(isLocalHost('192.168.1.10:3000'), false);
    assert.equal(isLocalHost('localhost.example.com'), false);
    assert.equal(isLocalHost(null), false);
  });
});

describe('safeNextPath（ログイン後の戻り先）', () => {
  it('サイト内のパスはそのまま', () => {
    assert.equal(safeNextPath('/daily?month=11'), '/daily?month=11');
  });

  it('外部サイト・空は / にする', () => {
    assert.equal(safeNextPath('https://evil.example'), '/');
    assert.equal(safeNextPath('//evil.example'), '/');
    assert.equal(safeNextPath('/\\evil.example'), '/');
    assert.equal(safeNextPath(null), '/');
  });
});

describe('総当たり対策', () => {
  it('15分以内に20回失敗したら止め、時間が経てば解除', () => {
    const t0 = Date.UTC(2030, 0, 1);
    for (let i = 0; i < 19; i++) recordFailure(t0);
    assert.equal(tooManyFailures(t0), false);
    recordFailure(t0);
    assert.equal(tooManyFailures(t0), true);
    assert.equal(tooManyFailures(t0 + 15 * 60 * 1000), false);
  });
});
