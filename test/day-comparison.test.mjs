import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {buildClaimCheck} from '../src/ui-model.mjs';

class Element {
  textContent=''; children=[]; dataset={}; open=true;
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.textContent='';this.children=children;}
  addEventListener(){}
}

test('an early-open day comparison resumes after inventory, deduplicates loads and can retry failure',async()=>{
  const source=await fs.readFile(new URL('../public/assets/app.js',import.meta.url),'utf8');
  const start=source.indexOf('async function renderDayComparison()');
  const end=source.indexOf("document.querySelector('#day-comparison').addEventListener",start);
  const panel=new Element(),content=new Element(),state={auditIndex:null};
  const index=JSON.parse(await fs.readFile(new URL('../public/audits/index.json',import.meta.url)));
  let calls=0,fail=false,release;
  let pending=new Promise(resolve=>release=resolve);
  const render=vm.runInNewContext(source.slice(start,end)+'\nrenderDayComparison',{
    document:{querySelector:id=>id==='#day-comparison'?panel:content,createElement:()=>new Element()},
    state,buildClaimCheck,selectAudit(){},
    async loadVerifiedJson(url){
      calls++;await pending;if(fail)throw Error('HTTP 503');
      return {data:JSON.parse(await fs.readFile(new URL('../public/'+url.slice(2),import.meta.url))),source:'network'};
    },
  });
  await render();
  assert.match(content.textContent,/Loading the audit inventory/);
  assert.equal(calls,0);
  state.auditIndex=index;
  const first=render();await render();
  assert.equal(calls,3);
  release();await first;
  assert.equal(panel.dataset.loaded,'true');
  assert.equal(content.children[0].children.length,4); // header + three independently dated audits
  assert.deepEqual(content.children[0].children[1].children.slice(1).map(e=>e.textContent),['140 / 120','20/20','17/20']);
  await render();assert.equal(calls,3);
  delete panel.dataset.loaded;fail=true;pending=Promise.resolve();
  await render();
  assert.match(content.textContent,/unavailable/);
  assert.equal(panel.dataset.loading,undefined);
  assert.equal(panel.dataset.loaded,undefined);
  fail=false;await render();
  assert.equal(panel.dataset.loaded,'true');
  assert.equal(content.children[0].children.length,4);
});
