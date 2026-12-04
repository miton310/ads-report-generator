import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { errorMessage } from './errorMessage';

describe('errorMessage', () => {
  it('Error はそのメッセージ', () => {
    assert.equal(errorMessage(new Error('失敗')), '失敗');
  });

  it('文字列はそのまま', () => {
    assert.equal(errorMessage('invalid_grant'), 'invalid_grant');
  });

  it('google-ads-api の GoogleAdsFailure（{ errors: [{ message }] }）から文を取り出す', () => {
    const failure = { errors: [{ message: 'User doesn\'t have permission' }, { message: '2つ目' }], request_id: 'x' };
    assert.equal(errorMessage(failure), "User doesn't have permission / 2つ目");
  });

  it('それ以外は「不明なエラー」', () => {
    assert.equal(errorMessage(null), '不明なエラーが発生しました');
    assert.equal(errorMessage({ errors: [] }), '不明なエラーが発生しました');
    assert.equal(errorMessage(42), '不明なエラーが発生しました');
  });
});
