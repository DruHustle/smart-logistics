import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { releaseConfig } from './release-config.mjs';
import { verifyLiveRelease } from '../../smart-logistics-frontend/scripts/verify-live-release.mjs';

export function stagedOrigin(value) {
  const url = new URL(value);
  assert(url.origin === value && url.protocol === 'https:' && !url.port &&
    /^[a-z0-9][a-z0-9-]*\.vercel\.app$/.test(url.hostname),
  'Expected a direct HTTPS deployment origin without credentials, path, query or fragment');
  return url;
}

// `vercel deploy` prints a bare deployment URL on older CLIs and, from 69.x, a JSON report
// when stdout is not a terminal. Accept either; stagedOrigin still enforces the strict shape.
export function stagedDeploymentUrl(output) {
  const text = String(output ?? '').trim();
  if (text.startsWith('{')) {
    const report = JSON.parse(text);
    assert.equal(report?.status, 'ok', 'Vercel did not report a successful staged deployment');
    assert(typeof report.deployment?.url === 'string', 'Vercel report has no deployment URL');
    return report.deployment.url;
  }
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  assert(lines.length, 'Vercel printed no deployment URL');
  return lines.at(-1);
}

async function vercelApi(path, env, stage) {
  const url = new URL(path, 'https://api.vercel.com');
  url.searchParams.set('teamId', env.VERCEL_ORG_ID);
  const response = await fetch(url, {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bearer ${env.VERCEL_TOKEN}`, Accept: 'application/json' },
  });
  assert(response.ok, `${stage}: HTTP ${response.status}`);
  return response.json();
}

// The automation bypass is read from the project with the deployment token, only after ownership
// is confirmed, so a rotated or mis-copied stored copy can never block a release.
export function automationBypass(project, env) {
  assert.equal(project?.id, env.VERCEL_PROJECT_ID, 'Protection lookup returned a different project');
  const entry = Object.entries(project.protectionBypass ?? {}).find(([, value]) => value?.scope === 'automation-bypass');
  assert(entry, 'Enable Protection Bypass for Automation on the Vercel project');
  return entry[0];
}

export async function verifyStagedRelease(value, env) {
  let stage = 'configuration';
  try {
    const config = releaseConfig(env);
    const origin = stagedOrigin(value);
    // Confirm ownership before sending the project protection secret to any deployment.
    stage = 'deployment ownership';
    const deployment = await vercelApi(`/v13/deployments/${origin.hostname}`, env, 'Deployment ownership check');
    assert.equal(deployment.projectId, env.VERCEL_PROJECT_ID, 'Staged deployment belongs to a different project');
    assert.equal(deployment.url, origin.hostname, 'Staged deployment hostname differs from its metadata');
    assert.equal(deployment.target, 'production', 'Only a staged production build may be promoted');
    assert.equal(deployment.readyState, 'READY', 'Staged production build is not ready');
    assert.equal(deployment.meta?.smartLogisticsSourceRevision, config.revision, 'Staged source revision differs');
    assert.equal(deployment.meta?.smartLogisticsRepository, config.repository, 'Staged source repository differs');
    assert(/^dpl_[A-Za-z0-9]+$/.test(deployment.id || ''), 'Invalid staged deployment identity');
    stage = 'protection bypass lookup';
    const protectionBypass = automationBypass(
      await vercelApi(`/v9/projects/${encodeURIComponent(env.VERCEL_PROJECT_ID)}`, env, 'Project protection lookup'), env);
    stage = 'staged smoke test';
    const smoke = await verifyLiveRelease(origin.origin, config.revision, config.revision, { protectionBypass });
    return { ...smoke, deploymentId: deployment.id, projectId: deployment.projectId, target: deployment.target };
  } catch (error) {
    throw Object.assign(error, { stage });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await verifyStagedRelease(stagedDeploymentUrl(process.argv[2]), process.env)));
  } catch (error) {
    // Provider and network errors may carry confidential context, so only our own assertion text is shown.
    const detail = error instanceof assert.AssertionError ? error.message : 'request failed, timed out or was redirected';
    console.error(`Staged release verification failed at ${error?.stage ?? 'deployment URL'}: ${detail}. Production was not promoted.`);
    process.exitCode = 1;
  }
}
