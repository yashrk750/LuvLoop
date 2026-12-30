import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const dir = mkdtempSync(path.join(tmpdir(), 'luvloop-test-'));
const port = 31000 + Math.floor(Math.random() * 15000);
const child = spawn(process.execPath, ['server.js'], {
  cwd: path.dirname(fileURLToPath(import.meta.url)),
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LUVLOOP_DATA_DIR: dir },
  stdio: ['ignore','pipe','pipe']
});
try {
  await new Promise((resolve,reject) => {
    const timer = setTimeout(()=>reject(new Error('Server startup timed out')),10000);
    child.stdout.on('data',data=>{ if(String(data).includes('running at')) { clearTimeout(timer); resolve(); } });
    child.on('exit',code=>{ clearTimeout(timer); reject(new Error('Server exited '+code)); });
  });
  async function post(route,data,cookie='') {
    const r=await fetch('http://127.0.0.1:'+port+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify(data)});
    const result=await r.json();
    assert.equal(r.status,200,JSON.stringify(result));
    return {result,cookie:r.headers.get('set-cookie')?.split(';')[0]};
  }
  const a=await post('register',{name:'Alex',email:'alex@example.test',password:'example-password'});
  assert.ok(a.result.invite);
  const b=await post('register',{name:'Sam',email:'sam@example.test',password:'example-password',invite:a.result.invite});
  assert.equal(b.result.partners.length,2);
  assert.equal(b.result.activities.length,10);
  const award=await post('award',{activity:'Plan a simple date',category:'Date',points:30,note:'A picnic'},a.cookie);
  assert.equal(award.result.awards[0].receiver,'Sam');
  const custom=await post('activity',{name:'Picnic',category:'Date',points:20},b.cookie);
  assert.equal(custom.result.activities.length,11);
  const edit=await post('activity-update',{id:1,name:'A thoughtful note',category:'Thoughtful',points:12},b.cookie);
  assert.equal(edit.result.activities[0].points,12);
  assert.equal(edit.result.awards[0].points,30);
  const login=await post('login',{email:'sam@example.test',password:'example-password'});
  assert.equal(login.result.user.name,'Sam');
  const demo=await post('demo',{});
  assert.equal(demo.result.partners.length,2);
  const switched=await post('demo-switch',{},demo.cookie);
  assert.equal(switched.result.user.name,'Partner');
  const home=await fetch('http://127.0.0.1:'+port+'/');
  assert.equal(home.status,200);
  console.log('Passed: registration, pairing, awards, activities, login, demo and page.');
} finally {
  child.kill();
  await new Promise(resolve=>child.exitCode!==null?resolve():child.once('exit',resolve));
  rmSync(dir,{recursive:true,force:true});
}
