'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { applyCloseDecision } = require('./close-invalid-issue.cjs');

test('applyCloseDecision skips non-closable decisions and posts label, comment, and close patch', async () => {
  const requests = [];
  const noopRes = await applyCloseDecision({
    decision: { shouldClose: false },
    repository: 'lnreader/lnreader-plugins',
    issueNumber: 123,
    token: 'tok',
    fetchImpl: async url => {
      requests.push(url);
      return { ok: true, status: 200 };
    },
  });
  assert.deepEqual(noopRes, { closed: false });
  assert.equal(requests.length, 0);

  const closeRes = await applyCloseDecision({
    decision: {
      shouldClose: true,
      label: 'invalid',
      comment: 'Closing reason',
    },
    repository: 'lnreader/lnreader-plugins',
    issueNumber: 123,
    token: 'tok',
    fetchImpl: async (url, init) => {
      requests.push({
        url,
        method: init.method,
        body: JSON.parse(init.body),
      });
      return { ok: true, status: 200 };
    },
  });
  assert.deepEqual(closeRes, { closed: true, label: 'invalid' });
  assert.deepEqual(requests, [
    {
      url: 'https://api.github.com/repos/lnreader/lnreader-plugins/issues/123/labels',
      method: 'POST',
      body: { labels: ['invalid'] },
    },
    {
      url: 'https://api.github.com/repos/lnreader/lnreader-plugins/issues/123/comments',
      method: 'POST',
      body: { body: 'Closing reason' },
    },
    {
      url: 'https://api.github.com/repos/lnreader/lnreader-plugins/issues/123',
      method: 'PATCH',
      body: { state: 'closed', state_reason: 'not_planned' },
    },
  ]);

  await assert.rejects(
    () =>
      applyCloseDecision({
        decision: { shouldClose: true, label: 'invalid', comment: 'x' },
        repository: 'lnreader/lnreader-plugins',
        issueNumber: 123,
        token: 'tok',
        fetchImpl: async () => ({ ok: false, status: 403 }),
      }),
    /HTTP 403/,
  );
});
