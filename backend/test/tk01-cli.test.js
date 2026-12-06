const { test }=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const script=path.resolve(__dirname,'../../scripts/staging/oauth.cjs');
const source=fs.readFileSync(script,'utf8');
function harness(){
  const files=new Map(),writes=[],logs=[];let reads=0;
  const root=path.resolve(__dirname,'../..');
  const fake={realpathSync:p=>p,statSync:()=>({isFile:()=>true}),mkdirSync(){},
    readFileSync:()=>{reads++;return 'TIKTOK_CLIENT_KEY=synthetic-key\nTIKTOK_CLIENT_SECRET=synthetic-secret\nTIKTOK_DEVELOPER_NAMESPACE=synthetic-developer\nTIKTOK_REDIRECT_URI=https://tk01.ngrok-free.dev/auth/tiktok/callback\nSMTP_PASSWORD=NEVER_COPY';},
    writeFileSync:(file,data,options)=>{assert.equal(options.mode,0o600);assert.equal(options.flag,'wx');if(files.has(file))throw new Error('EXISTS');writes.push(file);files.set(file,data);},
    existsSync:p=>files.has(p),unlinkSync:p=>files.delete(p)};
  const ctx={__dirname:path.dirname(script),module:{exports:{}},process:{argv:[]},console:{log:v=>logs.push(v)},
    require:name=>name==='node:fs'?fake:name.includes('tiktokStagingConfig')?require('../src/config/tiktokStagingConfig'):require(name)};
  vm.runInNewContext(source,ctx);
  return {main:ctx.module.exports.main,files,writes,logs,root,reads:()=>reads};
}
test('TK-01 prepare exige confirmaciones antes de leer secretos y no sobrescribe perfiles',async()=>{
  const h=harness();await assert.rejects(h.main(['prepare','--source','private.env']));assert.equal(h.reads(),0);assert.equal(h.writes.length,0);
  const args=['prepare','--source','private.env','--sandbox-confirmed','--target-user-confirmed','--capture-confirmed'];
  await h.main(args);assert.equal(h.writes.length,1);await assert.rejects(h.main(args));assert.equal(h.writes.length,1);
  assert.ok(h.writes[0].endsWith('tiktok-staging.env'));
  const content=h.files.get(h.writes[0]);assert.doesNotMatch(content,/SMTP_PASSWORD|NEVER_COPY/);assert.match(content,/staging-sandbox/);
  assert.doesNotMatch(h.logs.join('\n'),/synthetic-secret|synthetic-key/);
});
test('TK-01 off elimina solo su perfil y conserva el Sandbox DEV',async()=>{
  const h=harness(),stage=path.join(h.root,'.local','tiktok-staging.env'),dev=path.join(h.root,'.local','tiktok-sandbox.env');
  h.files.set(stage,'stage');h.files.set(dev,'dev');await h.main(['off']);assert.equal(h.files.has(stage),false);assert.equal(h.files.get(dev),'dev');
});
