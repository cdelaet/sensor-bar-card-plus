const { expectEditorLayout } = require('./editor-visual-assertions.cjs');
const { test, expect } = require('./visual-test.cjs');
const { snapshotName } = require('./snapshot-name.cjs');
async function mount(page, source = 'src', width = 360, nested = false) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({width,nested}) => {
    await customElements.whenDefined('sensor-bar-card-plus-feature');
    const editor = await customElements.get('sensor-bar-card-plus-feature').getConfigElement();
    const config = { type:'custom:sensor-bar-card-plus-feature', bar:{fill_style:'bands',animated:false,segments:[{from:0,color:'red'},{from:50,color:'orange'}],gradient_stops:[{pos:0,color:'#abc'}]},
      target:{at:'75%',label:{show:true,text:'Limit'}},baseline:{at:{percent:35,future:true}},peak:{enabled:true},floor:{enabled:true},markers:[{at:25,label:{text:'First'}},{at:'75%'}],future:{keep:true,unset:undefined} };
    window.__uxEvents=[];window.__uxOriginal=structuredClone(config);
    editor.addEventListener('config-changed',e=>{window.__uxEvents.push(structuredClone(e.detail.config));editor.setConfig(e.detail.config);});
    editor.setConfig(config);editor.context={entity_id:'sensor.parent'};editor.hass={states:{}};
    const host=document.querySelector('#mount');host.style.width=`${width}px`;
    if(nested){host.style.height='500px';host.style.overflow='auto';}
    const before=document.createElement('div');before.style.height='850px';host.append(before,editor);
    const after=document.createElement('div');after.style.height='1200px';host.append(after);await editor.updateComplete;
  },{width,nested});
  return page.locator('sensor-bar-card-plus-feature-editor');
}
async function openReferences(editor) {
  const group=editor.locator('#card-group-generic-markers');
  if(await group.count())await group.click();
}
async function around(control) { await control.evaluate(el=>el.scrollIntoView({block:'center'})); }
async function scroll(page,nested) { return page.evaluate(nested=>nested?document.querySelector('#mount').scrollTop:window.scrollY,nested); }
async function inView(control,nested) {
  return control.evaluate((el,nested)=>{const r=el.getBoundingClientRect(),host=document.querySelector('#mount').getBoundingClientRect();const top=nested?host.top:0,bottom=nested?host.bottom:innerHeight;return r.bottom>top&&r.top<bottom;},nested);
}
for(const source of ['src','dist'])for(const nested of [false,true])test(`Reference scroll ${source} ${nested?'dialog':'page'}: expand/fold/add remains around interaction`,async({page})=>{
  const editor=await mount(page,source,240,nested);await openReferences(editor);
  const toggle=editor.locator('.generic-marker-toggle').first();await around(toggle);
  const before=await scroll(page,nested);expect(before).toBeGreaterThan(300);
  await toggle.evaluate(el=>window.__uxToggle=el);await toggle.click();
  await expect(editor.locator('.generic-marker-item').first()).toHaveAttribute('data-expanded','true');
  expect(await toggle.evaluate(el=>el===window.__uxToggle)).toBe(true);
  expect(await scroll(page,nested)).toBeGreaterThan(before/2);expect(await inView(toggle,nested)).toBe(true);

  await toggle.click();await expect(editor.locator('.generic-marker-item').first()).toHaveAttribute('data-expanded','false');expect(await scroll(page,nested)).toBeGreaterThan(before/2);expect(await inView(toggle,nested)).toBe(true);
  expect(await page.evaluate(()=>window.__uxEvents)).toHaveLength(0);
  const add=editor.locator('[data-action="add-generic-marker"]');await around(add);const atAdd=await scroll(page,nested);await add.click();
  const last=editor.locator('.generic-marker-item').last();await expect(last).toHaveAttribute('data-expanded','true');
  expect(await scroll(page,nested)).toBeGreaterThan(atAdd/2);expect(await inView(last.locator('.generic-marker-toggle'),nested)).toBe(true);expect(await page.evaluate(()=>window.__uxEvents)).toHaveLength(1);await expect(last.locator('.generic-marker-toggle')).toBeFocused();
});
for(const source of ['src','dist'])for(const width of [360,240])test(`Canonical Feature UX ${source} ${width}px: filtered order, summaries, disclosures, edit/echo and containment`,async({page})=>{
 const editor=await mount(page,source,width);
 const canonical=await editor.evaluate(el=>{
  const standalone=document.createElement('sensor-bar-card-plus-editor');standalone.setConfig({...el._config,type:'custom:sensor-bar-card-plus',entities:['sensor.parent']});document.querySelector('#mount').append(standalone);
  const headings=root=>Array.from(root.querySelectorAll('.editor > .section > .section-head > h3')).map(n=>n.textContent.trim());
  const groups=root=>Array.from(root.querySelectorAll('.card-subgroup')).map(n=>{const ancestors=[];let parent=n.parentElement.closest('.card-subgroup');while(parent){ancestors.unshift(parent.dataset.group);parent=parent.parentElement.closest('.card-subgroup');}return{group:n.dataset.group,title:n.querySelector('.override-group-title').textContent,summary:n.querySelector('.override-group-summary').textContent,ancestors,paintAncestor:n.closest('details.paint-editor')?.id??null};});
  const paintEditors=Array.from(el.shadowRoot.querySelectorAll('details.paint-editor')).map(paint=>({id:paint.id,parentGroup:paint.closest('.card-subgroup')?.dataset.group??null,parentSection:paint.closest('.section')?.querySelector(':scope > .section-head > h3')?.textContent.trim()??null}));
  const result={standalone:headings(standalone.shadowRoot),feature:headings(el.shadowRoot),groups:groups(standalone.shadowRoot).filter(g=>!['bar','needle','ranges','decorative-effects'].includes(g.group)&&!g.group.startsWith('entity-')).sort((a,b)=>a.group.localeCompare(b.group)),featureGroups:groups(el.shadowRoot).sort((a,b)=>a.group.localeCompare(b.group)),paintEditors};standalone.remove();return result;
 });
 await expect(editor.locator('.range-panel')).toHaveCount(0);
 expect(canonical.standalone).toEqual(['Basics','Bars','Sorting','Layout','Scale','Bar','Markers','Formatting','Actions']);expect(canonical.feature).toEqual(['Entities','Scale','Markers','Bar Appearance','Formatting']);expect(canonical.featureGroups).toEqual(canonical.groups);
 expect(canonical.paintEditors).toEqual([
  {id:'target-above-paint-editor',parentGroup:'target-above',parentSection:'Markers'},
  {id:'target-below-paint-editor',parentGroup:'target-below',parentSection:'Markers'},
  {id:'card-paint-editor',parentGroup:null,parentSection:'Bar Appearance'},
  {id:'baseline-above-paint-editor',parentGroup:'baseline',parentSection:'Bar Appearance'},
  {id:'baseline-below-paint-editor',parentGroup:'baseline',parentSection:'Bar Appearance'},
 ]);
 for(const paint of canonical.paintEditors)await expect(editor.locator(`#${paint.id}`)).not.toHaveAttribute('open','');
 await expect(editor.locator('.card-subgroup[data-expanded="true"]')).toHaveCount(0);expect(await page.evaluate(()=>window.__uxEvents)).toHaveLength(0);
 await expectEditorLayout(editor, expect);
 for(const group of canonical.featureGroups){const opened=[];for(const ancestor of group.ancestors){const parent=editor.locator(`#card-group-${ancestor}`);if(await parent.getAttribute('aria-expanded')==='false'){await parent.click();opened.push(parent);}}const paint=group.paintAncestor?editor.locator(`#${group.paintAncestor}`):null;let openedPaint=false;if(paint&&await paint.getAttribute('open')===null){await paint.locator('.paint-editor-summary').click();openedPaint=true;}const button=editor.locator(`#card-group-${group.group}`);if(await button.getAttribute('aria-expanded')==='true')await button.click();await button.evaluate(el=>window.__uxDisclosure=el);await button.click();await expect(button).toHaveAttribute('aria-expanded','true');expect(await button.evaluate(el=>el===window.__uxDisclosure)).toBe(true);await button.press('Enter');await expect(button).toHaveAttribute('aria-expanded','false');if(openedPaint)await paint.locator('.paint-editor-summary').click();for(const parent of opened.reverse())await parent.click();}
 expect(await page.evaluate(()=>window.__uxEvents)).toHaveLength(0);
 const targetRoot=editor.locator('#card-group-marker-target');if(await targetRoot.getAttribute('aria-expanded')==='true')await targetRoot.click();await expect(targetRoot).toHaveAttribute('aria-expanded','false');await targetRoot.click();await expect(targetRoot).toHaveAttribute('aria-expanded','true');const targetAbove=editor.locator('#card-group-target-above');await expect(targetAbove).toHaveAttribute('aria-expanded','false');await targetAbove.click();await expect(targetAbove).toHaveAttribute('aria-expanded','true');const targetPaint=editor.locator('#target-above-paint-editor');await expect(targetPaint).toBeVisible();await targetPaint.locator('.paint-editor-summary').click();await expect(targetPaint).toHaveAttribute('open','');
 await editor.evaluate(async el=>{el.setConfig(el._config);el.hass={states:{}};el.context={entity_id:'sensor.changed'};await el.updateComplete;});await expect(targetAbove).toHaveAttribute('aria-expanded','true');await expect(targetPaint).toHaveAttribute('open','');await targetAbove.click();await targetRoot.click();
 for(const [group,id,value] of [['marker-target','target-value','60%'],['marker-peak','peak-label-text','High'],['marker-floor','floor-label-text','Low'],['baseline','baseline-value','40%']]){
  const button=editor.locator(`#card-group-${group}`);await button.click();
  const nested=group==='marker-target'?editor.locator('#card-group-target-shared'):null;if(nested&&await nested.getAttribute('aria-expanded')==='false')await nested.click();
  const control=editor.locator(`#${id}`);await control.fill(value);await expect(control).toBeFocused();await expect(button).toHaveAttribute('aria-expanded','true');if(nested)await expect(nested).toHaveAttribute('aria-expanded','true');
  await editor.evaluate(async el=>{el.setConfig(el._config);el.hass={states:{}};el.context={entity_id:'sensor.changed'};await el.updateComplete;});await expect(button).toHaveAttribute('aria-expanded','true');if(nested)await expect(nested).toHaveAttribute('aria-expanded','true');await expect(control).toHaveValue(value);
 }
 await openReferences(editor);await editor.locator('.generic-marker-toggle').first().click();await editor.locator('[data-kind="generic-marker-label-text"]').first().fill('Changed');
 await expect(editor.locator('.generic-marker-item').first()).toHaveAttribute('data-expanded','true');
 await page.mouse.move(0,0);
 const markers=editor.locator('.section').filter({has:page.getByRole('heading',{name:'Markers',exact:true})});await expectEditorLayout(markers, expect);
 const bar=editor.locator('.section').filter({has:page.getByRole('heading',{name:'Bar Appearance',exact:true})});await expectEditorLayout(bar, expect);
 expect(await editor.evaluate(el=>Array.from(el.shadowRoot.querySelectorAll('.override-group-toggle')).filter(node=>node.getClientRects().length>0).every(node=>{const r=node.getBoundingClientRect(),host=el.getBoundingClientRect();return r.left>=host.left-1&&r.right<=host.right+1;}))).toBe(true);
 const saved=await editor.evaluate(el=>structuredClone(el._config));expect(saved.future).toEqual({keep:true,unset:undefined});expect(saved.bar).toEqual(await page.evaluate(()=>window.__uxOriginal.bar));expect(saved.entity).toBeUndefined();
 const before=await page.evaluate(()=>window.__uxEvents.length);await editor.evaluate(async el=>{el.setConfig({...el._config,future:{keep:'foreign'}});await el.updateComplete;});await expect(editor.locator('#card-group-marker-target')).toHaveAttribute('aria-expanded','true');await expect(editor.locator('.generic-marker-item').first()).toHaveAttribute('data-expanded','false');expect(await page.evaluate(()=>window.__uxEvents.length)).toBe(before);
});
