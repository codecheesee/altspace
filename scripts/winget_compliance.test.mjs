import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('Online extension registry and stale remote cache are disabled',()=>{
 const registry=read('frontend/src/lib/registry.ts');
 const loader=registry.slice(registry.indexOf('export async function getExtensionRegistry'),registry.indexOf('export async function installRegistryExtension'));
 assert.match(loader,/return BUILTIN_EXTENSIONS/);
 assert.match(loader,/return null/);
 assert.doesNotMatch(loader,/fetch\(|localStorage|getItem/);
 const ui=read('frontend/src/components/StoreTab.tsx');
 assert.match(ui,/Installation paused/);
 assert.match(ui,/script installation\/execution are paused/);
});
test('Native extension install and run remain blocked',()=>{
 const plugins=read('frontend/src-tauri/src/plugins.rs');
 assert.match(plugins,/Installation of script-based extensions .* is disabled/);
 assert.match(plugins,/Arbitrary script execution is disabled/);
});
test('Feedback webhook requires fresh checkbox action',()=>{
 const feedback=read('frontend/src/components/FeedbackModal.tsx');
 assert.match(feedback,/\[sendToWebhook, setSendToWebhook\] = useState\(false\)/);
 assert.match(feedback,/if \(sendToWebhook && targetWebhook/);
 assert.match(feedback,/setSendToWebhook\(false\);\s*setSubmitted\(true\)/);
});
test('Privacy policies mirror exactly and website links are included',()=>{
 const policy=read('privacy.html');
 for(const p of ['docs/privacy.html','landing/privacy.html'])assert.equal(read(p),policy);
 for(const p of ['index.html','docs/index.html','landing/index.html'])assert.match(read(p),/href="\.\/privacy.html"/);
});
test('WinGet workflow cannot auto-submit',()=>{
 const workflow=read('.github/workflows/winget.yml');
 assert.match(workflow,/workflow_dispatch:/);
 assert.doesNotMatch(workflow,/winget-releaser|wingetcreate submit|types: \[published\]/);
 assert.match(workflow,/winget validate --manifest/);
});
test('Clipboard monitor is native default-off and capture loop guards before reading',()=>{
 const native=read('frontend/src-tauri/src/clipboard.rs');
 assert.match(native,/ClipboardCaptureState::default\(\)/);
 assert.match(native,/if !state\.enabled\s*\{\s*continue;\s*\}/);
 assert.match(native,/state\.observe_sequence\(current_seq\)[\s\S]*?read_system_clipboard_text\(\)/);
 assert.match(native,/if !enabled \{\s*CLIPBOARD_MANAGER\.clear\(\)/);
 const ui=read('frontend/src/components/ClipboardTab.tsx');
 assert.match(ui,/Enable clipboard history/);
 assert.match(ui,/Disable and clear history/);
});
test('Release workflow stages drafts only and derives metadata from final bytes',()=>{
 const release=read('.github/workflows/release.yml');
 assert.match(release,/github\.event_name == 'push' && github\.ref_type == 'tag'/);
 assert.match(release,/gh release create[^\n]+--draft/);
 assert.doesNotMatch(release,/draft: false/);
 assert.match(release,/sha256_setup = \(Get-FileHash 'dist_artifacts\/AltSpace-Setup-x64.exe'/);
 assert.match(release,/sha256_portable = \(Get-FileHash 'dist_artifacts\/AltSpace-Portable-x64.zip'/);
 assert.ok(release.indexOf('Generate release metadata from final artifact bytes')>release.indexOf('Repack portable ZIP from final binaries'));
 assert.ok(release.indexOf('Generate SHA-256 checksums')>release.indexOf('Generate release metadata from final artifact bytes'));
});
