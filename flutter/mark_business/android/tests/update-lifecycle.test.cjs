'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const {tmpdir} = require('node:os');
const pkg = 'tr.com.wowfurniture.businessupdates';
const src = path.resolve(__dirname, '../src/main/java', ...pkg.split('.'));
const tool = name => process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', name) : name;

test('Business Android update lifecycle with synthetic platform and offline transport', () => {
  const folder = fs.mkdtempSync(path.join(tmpdir(), 'wow-update-'));
  try {
    // Keep production lifecycle, file I/O, digest, Android signer comparison
    // and release parsing. Replace only platform imports and transport.
    const original = fs.readFileSync(path.join(src, 'BusinessUpdates.java'), 'utf8');
    const java = original.replace(/^import (?:androidx?\.|javax.net.ssl|org.json).*$/gm, '')
      .replace('import java.io.File;', 'import java.io.File;\nimport static ' + pkg + '.UpdateProbe.*;')
      .replace(/private static HttpsURLConnection connect\([^]*?(?=private static byte\[\] smallBody)/, '')
      .replace('android.system.Os.rename', 'rename');
    assert.ok(!java.includes('.openConnection('));
    const release = fs.readFileSync(path.join(src, 'Release.java'), 'utf8')
      .replace('import org.json.JSONObject;', 'import ' + pkg + '.UpdateProbe.JSONObject;');
    fs.writeFileSync(path.join(folder, 'BusinessUpdates.java'), java);
    fs.writeFileSync(path.join(folder, 'Release.java'), release);
    const ids = [...new Set(original.match(/R\.string\.\w+/g))].map(x => x.slice(9));
    fs.writeFileSync(path.join(folder, 'R.java'), 'package ' + pkg +
      '; class R {static class string {static final int ' + ids.map((id, i) => id + '=' + (i + 1)).join(',') + ';}}');
    fs.copyFileSync(path.join(__dirname,'UpdateProbe.java'),path.join(folder,'UpdateProbe.java'));
    const compile = spawnSync(tool('javac'), ['-encoding','UTF-8','-d','.','UpdateProbe.java',
      'R.java','BusinessUpdates.java','Release.java'], {cwd:folder,encoding:'utf8',timeout:30000});
    assert.equal(compile.status, 0, compile.stderr || compile.error?.message);
    const run = spawnSync(tool('java'), ['-ea', pkg + '.UpdateProbe'], {cwd:folder,encoding:'utf8',timeout:20000});
    assert.equal(run.status, 0, run.stderr || run.error?.message);
    console.log(run.stdout.trim());
  } finally {
    fs.rmSync(folder, {recursive:true,force:true});
  }
});
