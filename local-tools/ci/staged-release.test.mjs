import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { automationBypass, stagedDeploymentUrl, stagedOrigin, verifyStagedRelease } from './staged-release.mjs';
import { verifyLiveRelease } from '../../smart-logistics-frontend/scripts/verify-live-release.mjs';
const sha = 'a'.repeat(40);
const env = { GITHUB_REPOSITORY: 'DruHustle/smart-logistics', GITHUB_REF: 'refs/heads/main', GITHUB_SHA: sha,
  VERCEL_TOKEN: 'synthetic-api-secret', VERCEL_ORG_ID: 'team_test', VERCEL_PROJECT_ID: 'prj_test',
  VERCEL_CLI_VERSION: '1.2.3', SMART_LOGISTICS_API_ORIGIN: 'https://api.example.test', SMART_LOGISTICS_WEB_ORIGIN: 'https://web.example.test' };
const bypass = 'synthetic-protection-secret';
const project = { id: env.VERCEL_PROJECT_ID, protectionBypass: {
  'synthetic-share-link': { scope: 'shareable-link' }, [bypass]: { scope: 'automation-bypass' } } };
const origin = 'https://imsop-test.vercel.app';
const metadata = { id: 'dpl_test', projectId: env.VERCEL_PROJECT_ID, url: 'imsop-test.vercel.app',
  target: 'production', readyState: 'READY', meta: { smartLogisticsSourceRevision: sha, smartLogisticsRepository: env.GITHUB_REPOSITORY } };
function route(url) {
  if (url.pathname === '/release.json') return Response.json({ frontendRevision: sha });
  if (url.pathname === '/version') return Response.json({ revision: sha, apiContract: 2, capabilities: ['purchase-pagination-v1', 'optional-adapters-v1'] });
  if (url.pathname === '/ready') return Response.json({ status: 'ready' });
  return Response.json({}, { status: 401 });
}
test('staging rejects non-deployment origins and URL-embedded credentials', () => {
  for (const value of ['http://imsop-test.vercel.app', 'https://evil.test', 'https://imsop-test.vercel.app.evil.test',
    'https://u:p@imsop-test.vercel.app', origin + '/x', origin + '?token=x', origin + '#x', origin + ':444']) {
    assert.throws(() => stagedOrigin(value));
  }
  assert.equal(stagedOrigin(origin).origin, origin);
});
test('staging reads the deployment URL from bare and JSON CLI output', () => {
  assert.equal(stagedDeploymentUrl(`${origin}\n`), origin);
  assert.equal(stagedDeploymentUrl(`Inspect: https://vercel.com/x\n${origin}`), origin);
  const report = JSON.stringify({ status: 'ok', deployment: { id: 'dpl_test', url: origin, readyState: 'READY', target: 'production' } }, null, 2);
  assert.equal(stagedOrigin(stagedDeploymentUrl(report)).origin, origin);
  for (const value of ['', '  \n', '{"status":"error","deployment":{"url":"' + origin + '"}}', '{"status":"ok","deployment":{}}', '{"status":"ok"']) {
    assert.throws(() => stagedDeploymentUrl(value));
  }
  assert.throws(() => stagedOrigin(stagedDeploymentUrl(JSON.stringify({ status: 'ok', deployment: { url: 'https://evil.test' } }))));
});
test('ownership precedes bypass; credentials stay scoped and never enter receipts', async t => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (value, options) => {
    const url = new URL(value); requests++;
    assert.equal(options.redirect, 'error');
    if (url.hostname === 'api.vercel.com') {
      assert(requests <= 2);
      assert.equal(url.pathname, requests === 1 ? '/v13/deployments/imsop-test.vercel.app' : '/v9/projects/prj_test');
      assert.equal(url.searchParams.get('teamId'), env.VERCEL_ORG_ID);
      assert.equal(options.headers.Authorization, `Bearer ${env.VERCEL_TOKEN}`);
      assert(!options.headers['x-vercel-protection-bypass']);
      return Response.json(requests === 1 ? metadata : project);
    }
    assert(requests > 2, 'ownership and protection lookups precede any deployment request');
    assert.equal(url.origin, origin);
    assert(!options.headers.Authorization && !options.headers.Cookie);
    assert.equal(options.headers['x-vercel-protection-bypass'], bypass);
    return route(url);
  });
  const receipt = await verifyStagedRelease(origin, env);
  assert.equal(receipt.deploymentId, 'dpl_test');
  assert.equal(receipt.ready, true);
  assert.equal(requests, 7);
  for (const secret of [env.VERCEL_TOKEN, bypass]) assert(!JSON.stringify(receipt).includes(secret));
});
test('incorrect project, source, target or state cannot receive protection credentials', async t => {
  let current;
  t.mock.method(globalThis, 'fetch', async value => {
    assert.equal(new URL(value).hostname, 'api.vercel.com');
    return Response.json(current);
  });
  for (const patch of [{ projectId: 'prj_other' }, { url: 'other.vercel.app' }, { target: 'preview' },
    { readyState: 'BUILDING' }, { meta: {} }, { id: 'bad id' }]) {
    current = { ...metadata, ...patch };
    await assert.rejects(verifyStagedRelease(origin, env));
  }
});
test('a project without automation bypass fails before any deployment request, naming the stage', async t => {
  for (const current of [{ id: env.VERCEL_PROJECT_ID }, { ...project, id: 'prj_other' },
    { id: env.VERCEL_PROJECT_ID, protectionBypass: { 'synthetic-share-link': { scope: 'shareable-link' } } }]) {
    let lookups = 0;
    t.mock.method(globalThis, 'fetch', async value => {
      assert.equal(new URL(value).hostname, 'api.vercel.com');
      return Response.json(++lookups === 1 ? metadata : current);
    });
    await assert.rejects(verifyStagedRelease(origin, env), error => error.stage === 'protection bypass lookup');
    t.mock.restoreAll();
  }
  assert.equal(automationBypass(project, env), bypass);
});
test('a rejected bypass fails the staged smoke test instead of inventing a result', async t => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async value => {
    requests++;
    if (new URL(value).hostname === 'api.vercel.com') return Response.json(requests === 1 ? metadata : project);
    return new Response('Sign in', { status: 401 });
  });
  await assert.rejects(verifyStagedRelease(origin, env), error => error.stage === 'staged smoke test' && /HTTP 401/.test(error.message));
});
test('the command line names the failed stage and never prints credentials', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./staged-release.mjs', import.meta.url)), 'https://evil.test'],
    { env: { ...process.env, ...env }, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Staged release verification failed at configuration: .+Production was not promoted\./);
  assert(!result.stderr.includes(env.VERCEL_TOKEN) && !result.stdout.includes(env.VERCEL_TOKEN));
});
test('ordinary public checks never attach either deployment credential', async t => {
  t.mock.method(globalThis, 'fetch', async (value, options) => {
    assert.deepEqual(options.headers, { Accept: 'application/json' });
    assert.equal(options.redirect, 'error');
    return route(new URL(value));
  });
  assert.equal((await verifyLiveRelease('https://web.example.test', sha, sha)).ready, true);
});
test('probe refuses bypass credentials for custom domains, credentials or ports before fetch', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network access'));
  for (const target of ['https://web.example.test', 'http://imsop-test.vercel.app', 'https://u:p@imsop-test.vercel.app', origin + ':444']) {
    await assert.rejects(verifyLiveRelease(target, sha, sha, { protectionBypass: bypass }));
  }
});
test('staged workflow scopes credentials, pins actions and checks before promotion', () => {
  const source = readFileSync(new URL('../../.github/workflows/deploy-frontend.yml', import.meta.url), 'utf8');
  assert(!/^      VERCEL_TOKEN:/m.test(source));
  assert(!source.includes('--token'));
  assert(!source.includes('VERCEL_AUTOMATION_BYPASS_SECRET'), 'the verifier reads the bypass from the project, not a stored copy');
  assert(source.includes('persist-credentials: false'));
  assert(source.includes('deploy --prebuilt --prod --skip-domain'));
  assert(source.indexOf('node local-tools/ci/staged-release.mjs') < source.indexOf('vercel promote'));
  assert(source.indexOf('npm install --prefix') < source.indexOf('vercel pull'));
  const publicCheck = source.indexOf('verify-live-release.mjs "$SMART_LOGISTICS_WEB_ORIGIN"');
  assert(source.indexOf('vercel promote') < publicCheck, 'the public check follows promotion');
  assert(source.slice(publicCheck).split('\n')[0].includes('--wait-for-alias'));
  assert.equal(source.split('--wait-for-alias').length, 2, 'only the post-promotion public check waits');
  const actions = [...source.matchAll(/uses: ([^\s]+)/g)].map(match => match[1]);
  for (const action of actions) assert(action.startsWith('./') || /@[a-f0-9]{40}$/.test(action), action);
});

test('the public alias can lag twice before the exact frontend and backend are verified', async t => {
  let reads = 0;
  const waits = [];
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.pathname === '/release.json' && ++reads < 3) return Response.json({ frontendRevision: 'b'.repeat(40) });
    return route(url);
  });
  const result = await verifyLiveRelease(origin, sha, sha, { waitForAlias: ms => waits.push(ms) });
  assert.equal(reads, 3);
  assert.deepEqual(waits, [10000, 10000]);
  assert.equal(result.frontend, sha);
  assert.equal(result.anonymousAccess, 'rejected');
});
test('a permanently stale alias fails after 18 reads and a staged check fails on the first read', async t => {
  let reads = 0;
  let waits = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    reads++;
    return Response.json({ frontendRevision: 'b'.repeat(40) });
  });
  await assert.rejects(verifyLiveRelease(origin, sha, sha, { waitForAlias: () => waits++ }), /different revision/);
  assert.equal(reads, 18);
  assert.equal(waits, 17);
  await assert.rejects(verifyLiveRelease(origin, sha, sha), /different revision/);
  assert.equal(reads, 19);
});
test('an alias wait cannot mask invalid metadata, transport, backend, readiness or access failures', async t => {
  let mode;
  let waits = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    if (mode === 'transport') throw new Error('offline');
    if (mode === 'malformed') return Response.json({ frontendRevision: ['b'.repeat(40)] });
    if (mode === 'backend' && url.pathname === '/version') return Response.json({ revision: 'b'.repeat(40) });
    if (mode === 'health' && url.pathname === '/ready') return Response.json({ status: 'degraded' });
    if (mode === 'access' && url.pathname.includes('shipments')) return Response.json({});
    return route(url);
  });
  for (const [failure, expected] of [['transport', /offline/], ['malformed', /invalid frontend revision/],
    ['backend', /installed backend revision differs/], ['health', /not ready/], ['access', /anonymous access/]]) {
    mode = failure;
    await assert.rejects(verifyLiveRelease(origin, sha, sha, { waitForAlias: () => waits++ }), expected);
    assert.equal(waits, 0);
  }
});
