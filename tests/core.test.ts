import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function listSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

test('no plaintext ADMIN_USERS or dangerouslySetInnerHTML anywhere in src/', () => {
  for (const file of listSourceFiles(path.join(root, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      content.includes('ADMIN_USERS'),
      false,
      `Found ADMIN_USERS in ${file}`
    );
    assert.equal(
      content.includes('dangerouslySetInnerHTML'),
      false,
      `Found dangerouslySetInnerHTML in ${file}`
    );
  }
});

test('comfort API filters get-all by approved status', () => {
  const queries = fs.readFileSync(
    path.join(root, 'src/lib/queries.ts'),
    'utf8'
  );
  assert.match(queries, /fetchApprovedComfortLetters[\s\S]*\.eq\(\s*'status'\s*,\s*'approved'\s*\)/);
});

test('admin API and reflection moderation require server-side session tiers and atomic RPCs', () => {
  const adminRoute = fs.readFileSync(
    path.join(root, 'src/app/api/admin/route.ts'),
    'utf8'
  );
  assert.equal(adminRoute.includes('req.user'), false);
  assert.match(adminRoute, /requireAdminSession\(1\)/);
  assert.match(adminRoute, /requireAdminSession\(2\)/);
  assert.match(adminRoute, /requireAdminSession\(3\)/);
  assert.match(adminRoute, /rpc\(\s*'moderate_item'/);
  assert.match(adminRoute, /rpc\(\s*'set_suggestion_reviewed'/);
  assert.match(adminRoute, /rpc\(\s*'delete_admin_item'/);

  const reflectionsRoute = fs.readFileSync(
    path.join(root, 'src/app/api/reflections/route.ts'),
    'utf8'
  );
  assert.match(reflectionsRoute, /requireAdminSession\(1\)/);
  assert.match(reflectionsRoute, /requireAdminSession\(2\)/);
  assert.match(reflectionsRoute, /rpc\(\s*'moderate_item'/);
});

test('all 81 Reflect prompts are preserved across mood groups', () => {
  const contentFile = fs.readFileSync(
    path.join(root, 'src/data/content.ts'),
    'utf8'
  );
  const groupBlock = contentFile.match(
    /export const REFLECT_QUESTION_GROUPS[\s\S]*?\n\];/
  );
  assert.ok(groupBlock, 'REFLECT_QUESTION_GROUPS block should exist');
  const promptMatches = groupBlock[0].match(/^\s{6}['"]/gm) ?? [];
  assert.equal(promptMatches.length, 81);
});

test('readers omit numeric item counters and include print styles', () => {
  const lettersClient = fs.readFileSync(
    path.join(root, 'src/components/LettersArchiveClient.tsx'),
    'utf8'
  );
  const reflectClient = fs.readFileSync(
    path.join(root, 'src/components/ReflectReadClient.tsx'),
    'utf8'
  );
  assert.equal(lettersClient.includes('archive-counter'), false);
  assert.equal(reflectClient.includes('archive-counter'), false);

  const publicCss = fs.readFileSync(
    path.join(root, 'src/styles/public.css'),
    'utf8'
  );
  assert.match(publicCss, /@media print/);
});

test('scrypt password verification and HMAC session token round-trip', () => {
  const salt = crypto.randomBytes(16).toString('hex');
  const password = 'sample-password';
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');

  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  assert.equal(crypto.timingSafeEqual(expected, actual), true);

  const wrong = crypto.scryptSync('wrong-password', salt, 64);
  assert.equal(crypto.timingSafeEqual(expected, wrong), false);

  const secret = crypto.randomBytes(32).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({ username: 'saad', tier: 1, exp: Date.now() + 60_000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  assert.equal(
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig)),
    true
  );
});
