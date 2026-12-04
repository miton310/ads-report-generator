import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, toNumber } from './yahooAdsClient';

describe('parseCsv（Yahoo!広告のレポート CSV）', () => {
  it('CRLF・LF の行を分ける', () => {
    assert.deepEqual(parseCsv('a,b\r\n1,2\n3,4'), [
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  it('ダブルクォート内のカンマ・改行・"" を値として扱う', () => {
    assert.deepEqual(parseCsv('"指名, ブランド","1行目\n2行目","引用""あり"\r\n'), [['指名, ブランド', '1行目\n2行目', '引用"あり']]);
  });

  it('末尾の改行で空行を作らない・空の値を残す', () => {
    assert.deepEqual(parseCsv('a,,c\r\n'), [['a', '', 'c']]);
  });

  it('空文字は 0 行', () => {
    assert.deepEqual(parseCsv(''), []);
  });
});

describe('toNumber（CSV の数値）', () => {
  it('桁区切り・% ・空白を除いて数値にする', () => {
    assert.equal(toNumber('1,234'), 1234);
    assert.equal(toNumber('58.61%'), 58.61);
    assert.equal(toNumber(' 12 '), 12);
    assert.equal(toNumber('0.586050431062423'), 0.586050431062423);
  });

  it('数値でなければ 0（"--" や空・undefined）', () => {
    assert.equal(toNumber('--'), 0);
    assert.equal(toNumber(''), 0);
    assert.equal(toNumber(undefined), 0);
  });
});
