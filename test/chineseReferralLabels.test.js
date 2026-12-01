import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('own invitation codes are not labelled as the sponsor in Chinese', () => {
  const zh = JSON.parse(readFileSync(new URL('../src/locales/zh/common.json', import.meta.url), 'utf8'));
  for (const page of ['accountPage', 'activationCenterPage']) {
    assert.equal(zh[`${page}.referral.yourReferralId`], '\u60a8\u7684\u9080\u8bf7\u7801');
  }
  assert.equal(zh['orbitsPage.modal.referrer'], '\u63a8\u8350\u4eba');
});
