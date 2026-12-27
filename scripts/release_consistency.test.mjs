import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));

test('release manifest mirrors, package, registry, and public download pages agree', () => {
  const canonical = json('distribution/latest-release.json');
  assert.deepEqual(json('landing/latest-release.json'), canonical);
  assert.deepEqual(json('latest-release.json'), canonical);
  assert.deepEqual(json('docs/latest-release.json'), canonical);
  assert.equal(json('frontend/package.json').version, canonical.version);
  assert.equal(json('distribution/product-registry.json').products.find(p => p.slug === 'altspace').currentVersion, canonical.version);
  assert.match(read('CHANGELOG.md'), new RegExp('^## \\[' + canonical.version.replaceAll('.', '\\.') + '\\]', 'm'));
  for (const file of ['index.html', 'landing/index.html', 'docs/index.html']) {
    const tags = [...read(file).matchAll(/github\.com\/codecheesee\/altspace\/releases\/(?:tag|download)\/v([\d.]+)/g)];
    assert.ok(tags.length > 0, file + ' must link to a versioned release');
    assert.ok(tags.every(m => m[1] === canonical.version), file + ' contains stale release links');
  }
});

test('portable release archives are packed after signing and before checksums', () => {
  const workflow = read('.github/workflows/release.yml');
  const signing = workflow.indexOf('name: Sign Windows artifacts');
  const repack = workflow.indexOf('name: Repack portable ZIP from final binaries');
  const checksums = workflow.indexOf('name: Generate SHA-256 checksums');
  assert.ok(signing >= 0 && repack > signing && checksums > repack);
  assert.match(workflow, /-RequireSignature:\$requireSignature/);
  const verification = read('scripts/verify_release_artifacts.ps1');
  assert.ok(verification.includes('Portable archive contains stale or altered'));
  assert.ok(verification.includes('AltSpace-MSI-x64.msi'));
});

test('installer checksum trust is explicit for downloaded ZIPs, not local files', () => {
  const script = read('install.ps1');
  assert.match(script, /Assert-Authenticode -FilePath \$selectedExe -Publisher \$ExpectedPublisher -ChecksumVerified/);
  assert.match(script, /Assert-Authenticode -FilePath \$localBin -Publisher \$ExpectedPublisher -AllowUnsigned:\$AllowUnsigned/);
  assert.doesNotMatch(script, /\$sig\.Status -in 'NotSigned', 'UnknownError'/);
});
