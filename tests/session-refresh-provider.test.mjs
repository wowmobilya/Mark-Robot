import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';

test('refresh only rejects a saved credential when Auth reports a credential error', async t => {
  const cases = [
    {status: 400, response: {error_code: 'refresh_token_not_found'}, code: 'AUTH_REQUIRED', expected: 401},
    {status: 400, response: {code: 'refresh_token_already_used'}, code: 'AUTH_REQUIRED', expected: 401},
    {status: 401, response: {message: 'Invalid API key'}, code: 'SERVICE_UNAVAILABLE', expected: 503},
    {status: 403, response: '<h1>Gateway error</h1>', code: 'SERVICE_UNAVAILABLE', expected: 503},
    {status: 429, response: {code: 'over_request_rate_limit'}, code: 'RATE_LIMITED', expected: 429},
  ];
  for (const c of cases) await t.test(c.code + ' from ' + c.status, async () => {
    const deps = createRestDependencies({
      url: 'https://auth.fixture.invalid', serviceKey: 'test-key',
      fetch: async (url, options) => {
        assert.match(url, /\/auth\/v1\/token\?grant_type=refresh_token$/);
        assert.deepEqual(JSON.parse(options.body), {refresh_token: 'test-token'});
        return new Response(typeof c.response === 'string' ? c.response : JSON.stringify(c.response), {status: c.status});
      },
    });
    await assert.rejects(deps.auth.refresh('test-token'), {code: c.code, status: c.expected});
  });
});
