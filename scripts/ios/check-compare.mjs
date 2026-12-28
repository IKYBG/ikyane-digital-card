import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { compare } from './compare.mjs';

test('synthetic image unit test detects a single misplaced pixel in its component', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'qard-diff-test-'));
  try {
    const a=Buffer.alloc(10*10*3, 255), b=Buffer.from(a); b[0]=0;
    for (const [name,data] of [['web',a],['ios',b]]) await sharp(data,{raw:{width:10,height:10,channels:3}}).png().toFile(path.join(dir,name+'.png'));
    const capture=(name)=>({path:path.join(dir,name+'.png'),revision:'synthetic-unit-fixture',dataset:'synthetic',frame:0,scale:1,crop:{left:0,top:0,width:10,height:10}});
    const config={case:'tool-self-test-NOT-app-validation',revision:'synthetic-unit-fixture',dataset:'synthetic',frame:0,web:capture('web'),ios:{...capture('ios'),capture:'simulator'},regions:[{name:'button',category:'geometry',x:0,y:0,width:2,height:2}]};
    const result=await compare(config,path.join(dir,'output'));
    assert.equal(result.changedPixels,1); assert.equal(result.regions[0].changedPixels,1);
    await assert.rejects(compare({...config,ios:{...config.ios,revision:'different'}},path.join(dir,'bad')),/same revision/);
    await assert.rejects(compare({...config,ios:{...config.ios,capture:'browser'}},path.join(dir,'bad')),/actual iOS/);
    await assert.rejects(compare({...config,frame:undefined},path.join(dir,'bad')),/explicit animation frame/);
    await assert.rejects(compare({...config,ios:{...config.ios,frame:100}},path.join(dir,'bad')),/frames differ/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
