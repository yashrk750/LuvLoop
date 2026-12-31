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
    return {result,cookie:r.headers.get('set-cookie')?.split(';')[0],setCookie:r.headers.get('set-cookie')||''};
  }
  async function getState(cookie) {
    const r=await fetch('http://127.0.0.1:'+port+'/api/state',{headers:{cookie}});
    const result=await r.json();
    assert.equal(r.status,200,JSON.stringify(result));
    return result;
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
  const sharedEdit=await getState(a.cookie);
  assert.equal(sharedEdit.activities.find(item=>item.id===1).name,'A thoughtful note');
  const picnic=custom.result.activities.find(item=>item.name==='Picnic');
  const removedActivity=await post('activity-delete',{id:picnic.id},a.cookie);
  assert.equal(removedActivity.result.activities.some(item=>item.name==='Picnic'),false);
  assert.equal((await getState(b.cookie)).activities.some(item=>item.name==='Picnic'),false);
  const addedCategory=await post('category',{name:'Adventure'},a.cookie);
  assert.equal(addedCategory.result.categories.includes('Adventure'),true);
  assert.equal((await getState(b.cookie)).categories.includes('Adventure'),true);
  const removedCategory=await post('category-delete',{category:'Adventure'},b.cookie);
  assert.equal(removedCategory.result.categories.includes('Adventure'),false);
  const changedAward=await post('award-update',{id:award.result.awards[0].id,activity:'Plan a simple date',category:'Date',points:18,note:'A picnic'},a.cookie);
  assert.equal(changedAward.result.awards[0].points,18);
  assert.equal((await getState(b.cookie)).awards[0].points,18);
  const removedAward=await post('award-delete',{id:changedAward.result.awards[0].id},b.cookie);
  assert.equal(removedAward.result.awards.length,0);
  assert.equal((await getState(a.cookie)).awards.length,0);
  const fleeting=await post('login',{email:'sam@example.test',password:'example-password',remember:false});
  assert.equal(/max-age/i.test(fleeting.setCookie),false);
  const login=await post('login',{email:'sam@example.test',password:'example-password',remember:true});
  assert.match(login.setCookie,/Max-Age=2592000/i);
  assert.equal(login.result.user.name,'Sam');
  const tiny='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGf/9k=';
  const theme=await post('theme',{accent:'plum',heroImage:tiny},a.cookie);
  assert.equal(theme.result.theme.accent,'plum');
  assert.equal(theme.result.theme.hero,true);
  assert.equal((await getState(b.cookie)).theme.accent,'plum');
  const image=await fetch('http://127.0.0.1:'+port+'/api/theme-image/hero/'+theme.result.theme.updated,{headers:{cookie:b.cookie}});
  assert.equal(image.status,200);
  assert.equal(image.headers.get('content-type'),'image/jpeg');
  const hiddenImage=await fetch('http://127.0.0.1:'+port+'/api/theme-image/hero/'+theme.result.theme.updated);
  assert.equal(hiddenImage.status,404);
  const demo=await post('demo',{});
  assert.equal(demo.result.partners.length,2);
  const switched=await post('demo-switch',{},demo.cookie);
  assert.equal(switched.result.user.name,'Partner');
  const home=await fetch('http://127.0.0.1:'+port+'/');
  assert.equal(home.status,200);
  console.log('Passed: registration, pairing, shared activities, points, remember me, theme, demo and page.');
} finally {
  child.kill();
  await new Promise(resolve=>child.exitCode!==null?resolve():child.once('exit',resolve));
  rmSync(dir,{recursive:true,force:true});
}
