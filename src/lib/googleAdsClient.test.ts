import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { enums } from 'google-ads-api';
import { enumName } from './googleAdsClient';

// API の数値と名前の対応は直感と一致しない（CLAUDE.md「開発ガイドライン」）。
// google-ads-api を更新して対応が変わったら、ここで気づけるようにする
describe('enumName', () => {
  it('Device：OTHER=5、CONNECTED_TV=6', () => {
    assert.equal(enumName(enums.Device, 2), 'MOBILE');
    assert.equal(enumName(enums.Device, 3), 'TABLET');
    assert.equal(enumName(enums.Device, 4), 'DESKTOP');
    assert.equal(enumName(enums.Device, 5), 'OTHER');
    assert.equal(enumName(enums.Device, 6), 'CONNECTED_TV');
  });

  it('SearchTermMatchType：BROAD=2、EXACT=3、PHRASE=4', () => {
    assert.equal(enumName(enums.SearchTermMatchType, 2), 'BROAD');
    assert.equal(enumName(enums.SearchTermMatchType, 3), 'EXACT');
    assert.equal(enumName(enums.SearchTermMatchType, 4), 'PHRASE');
  });

  it('数字の文字列も数値として扱う', () => {
    assert.equal(enumName(enums.Device, '5'), 'OTHER');
  });

  it('すでに名前ならそのまま返す', () => {
    assert.equal(enumName(enums.Device, 'MOBILE'), 'MOBILE');
  });

  it('空・null・undefined は UNKNOWN', () => {
    assert.equal(enumName(enums.Device, null), 'UNKNOWN');
    assert.equal(enumName(enums.Device, undefined), 'UNKNOWN');
    assert.equal(enumName(enums.Device, ''), 'UNKNOWN');
  });

  it('対応表にない数値はそのまま文字列で返す', () => {
    assert.equal(enumName(enums.Device, 999), '999');
  });
});
