const { expect } = require('@playwright/test');
const { ensureDisclosureOpen } = require('../disclosure-test-utils.cjs');
const { openTarget } = require('../target-test-utils.cjs');
const { groups, selector } = require('./control-manifest.cjs');
const marker = () => ({ at: { fixed: 50 }, color: 'red', label: { show: true, text: 'Label', precision: 1 }, future: 'marker metadata' });
function seed(host) {
  const physical = { scale: { min: { fixed: 0 }, max: { fixed: 100 } },
    target: { ...marker(), enabled: true, when_exceeded: { fill_color: 'red' } },
    peak: { enabled: true, color: 'red', label: { show: true, text: 'Peak', precision: 1 } },
    floor: { enabled: true, color: 'red', label: { show: true, text: 'Floor', precision: 1 } },
    markers: Array.from({ length: 3 }, marker), baseline: { enabled: true, at: { fixed: 20 }, above: { color: 'red' }, below: { color: 'blue' } },
    bar: { fill_style: 'bands', color: 'red', needle: { show: true, color: 'red' },
      segments: [{ from: 0, to: 50, color: '#112233', future: 'first' }, { from: 50, to: 100, color: '#445566', future: 'second' }],
      gradient_stops: [{ pos: 0, color: 'red', future: 'first' }, { pos: 100, color: 'red', future: 'second' }] },
    formatting: { unit: 'W', decimal: 2 } };
  return { type: `custom:sensor-bar-card-plus${host === 'feature' ? '-feature' : ''}`, ...physical, future: { keep: true },
    ...(host === 'standalone' ? { title: 'Power', layout: { height: 32, label: { position: 'hero', width: 150 }, hero: { value_size: 80 } },
      entities: [{ entity: 'sensor.power', ...structuredClone(physical), layout: { height: 32, label: { position: 'hero', width: 150 }, hero: { value_size: 80 } } }, { entity: 'sensor.other', name: 'Other' }] } : {}) };
}
async function mount(page, host, config = seed(host), options = {}) {
  await page.goto(`/tests/visual/fixtures/harness.html${options.source === 'dist' ? '?source=dist' : ''}`);
  await page.evaluate(async ({ host, config, options }) => {
    if (options.picker) customElements.define('ha-entity-picker', class extends HTMLElement {
      constructor() { super(); const root = this.attachShadow({mode:'open'}); root.innerHTML='<input aria-label="Entity picker">';
        root.querySelector('input').addEventListener('input',e=>this.dispatchEvent(new CustomEvent('value-changed',{bubbles:true,composed:true,detail:{value:e.target.value}}))); }
      set value(value) { this.shadowRoot.querySelector('input').value=value??''; }
      get value() { return this.shadowRoot.querySelector('input').value; }
    });
    if (options.iconPicker) customElements.define('ha-icon-picker', class extends HTMLElement {
      constructor() { super(); const root = this.attachShadow({mode:'open'}); root.innerHTML='<input aria-label="Icon picker">';
        root.querySelector('input').addEventListener('input',e=>this.dispatchEvent(new CustomEvent('value-changed',{bubbles:true,composed:true,detail:{value:e.target.value}}))); }
      set value(value) { this.shadowRoot.querySelector('input').value=value??''; }
      get value() { return this.shadowRoot.querySelector('input').value; }
      set disabled(value) { this.shadowRoot.querySelector('input').disabled=!!value; this.toggleAttribute('disabled',!!value); }
      get disabled() { return this.shadowRoot.querySelector('input').disabled; }
    });
    const tag = host === 'feature' ? 'sensor-bar-card-plus-feature-editor' : 'sensor-bar-card-plus-editor';
    const runtimeTag = host === 'feature' ? 'sensor-bar-card-plus-feature' : 'sensor-bar-card-plus';
    await customElements.whenDefined(runtimeTag);
    const editor = await customElements.get(runtimeTag).getConfigElement(); window.__acceptance={host,tag,saved:structuredClone(config),events:[],echoes:0};
    window.__acceptanceAttach = editor => {
      editor.addEventListener('config-changed',e=> {
        const state=window.__acceptance; state.saved=structuredClone(e.detail.config); state.events.push(structuredClone(e.detail.config));
        editor.setConfig(structuredClone(e.detail.config));
        Promise.resolve().then(async()=>{ await editor.updateComplete; state.echoes++; });
      });
      editor.setConfig(structuredClone(window.__acceptance.saved)); editor.context={entity_id:'sensor.power'};
      editor.hass={states:{'sensor.power':{state:'50',attributes:{unit_of_measurement:'W'}}},
        ...(options.dashboard ? {connection:{connected:true,sendMessagePromise:async()=>(options.dashboardConfig??{views:[]}),subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}}} : {})};
    };
    window.__acceptanceAttach(editor);
    const container=document.querySelector('#mount'); container.style.width=options.tall?'240px':'600px';
    if(options.nested){container.style.height='500px';container.style.overflow='auto';}
    if(options.tall){const spacer=document.createElement('div');spacer.style.height='850px';container.append(spacer);}
    container.append(editor); await editor.updateComplete;
  }, {host,config,options});
  return page.locator(host === 'feature' ? 'sensor-bar-card-plus-feature-editor' : 'sensor-bar-card-plus-editor');
}
const saved = page => page.evaluate(()=>structuredClone(window.__acceptance.saved));
const count = page => page.evaluate(()=>window.__acceptance.events.length);
async function echo(page, editor) {
  await editor.evaluate(async el=>{el.setConfig(structuredClone(window.__acceptance.saved)); await el.updateComplete;});
  await expect.poll(()=>page.evaluate(()=>window.__acceptance.echoes)).toBe(await count(page));
}
async function reopen(page,editor) {
 await editor.evaluate(async old=>{const el=document.createElement(window.__acceptance.tag); window.__acceptanceAttach(el);old.replaceWith(el);await el.updateComplete;});
 return editor;
}
async function foreign(editor, config) {
 await editor.evaluate(async (el,config)=>{window.__acceptance.saved=structuredClone(config);el.setConfig(config);await el.updateComplete;},config);
}
async function openDisclosure(control) { await ensureDisclosureOpen(control); }
async function closeDisclosure(control) { if(await control.getAttribute('aria-expanded')==='true') await control.click(); await expect(control).toHaveAttribute('aria-expanded','false'); }
async function openSection(editor, entry) {
 const paintSection=['Bar Appearance','Segments','Gradient Stops'].includes(entry.section);
 const entityNeedsBarParent=entry.scope==='entity'&&['Bar Appearance','Needle','Baseline','Segments','Gradient Stops'].includes(entry.section);
 if(entityNeedsBarParent) {
  await openDisclosure(editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]'));
  await openDisclosure(editor.locator('#entity-0-group-bar'));
 }
 if(paintSection) {
  if(entry.scope==='entity') {
   await openDisclosure(editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]'));
  }
  const paint=editor.locator(entry.scope==='entity'?'#entity-0-paint-editor':'#card-paint-editor');
  if(!await paint.evaluate(node=>node.open))await paint.locator('summary').click();
 }
 if(entry.scope==='entity') {
  await openDisclosure(editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]'));
  const slug={'References':'markers','Bar Appearance':'bar','Gradient Stops':'gradient-stops'}[entry.section]??entry.section.toLowerCase();
  if(entry.section!=='Bar Appearance')await openDisclosure(editor.locator(`#entity-0-group-${slug}`));
 } else if(groups[entry.section]) {
  const group=editor.locator(`#card-group-${groups[entry.section]}`);
  if(await group.count())await openDisclosure(group);
 }
 if(entry.section==='Target') {
  const targetDirection=entry.name?.match(/target-(above|below)-/)?.[1];
  const targetPaintDirection=entry.name?.match(/target-(above|below)-paint/)?.[1];
  await openTarget(editor,entry.scope==='entity'?'Entity':'Card',targetDirection?[targetDirection]:['shared','appearance','labels']);
  if(targetPaintDirection) {
   const paint=editor.locator(`#${entry.scope==='entity'?'entity-0-':''}target-${targetPaintDirection}-paint-editor`);
   if(!await paint.evaluate(node=>node.open))await paint.locator(':scope > summary').click();
   if(entry.name!==`target-${targetPaintDirection}-paint-enabled`) {
    const enabled=paint.locator('[data-paint-enabled="true"]');
    if(!await enabled.isChecked())await enabled.check();
    await expect(enabled).toBeChecked();
    await expect(paint.locator('.paint-editor-properties')).toBeVisible();
   }
  }
 }
 const baselinePaint = entry.name?.match(/baseline-(above|below)-paint-/);
 if(baselinePaint) {
  const paint = editor.locator(`#${entry.scope==='entity'?'entity-0-':''}baseline-${baselinePaint[1]}-paint-editor`);
  if(!await paint.evaluate(node=>node.open))await paint.locator(':scope > summary').click();
  await expect(paint).toHaveJSProperty('open',true);
 }
 if(entry.section==='References') {
  // data-scope-type lives on fields/buttons rather than the row in old templates.
  const row=entry.scope==='entity'?editor.locator('.override-group:not(.card-subgroup)[data-group="markers"] .generic-marker-item').first():editor.locator('.card-subgroup[data-group="generic-markers"] .generic-marker-item').first();
  if(await row.count())await openDisclosure(row.locator('.generic-marker-toggle'));
 }
}
const control = (editor,entry) => editor.locator(selector(entry)+(entry.name.startsWith('generic-marker-')&&entry.scope!=='entity'?'[data-scope-type="card"]':'')).first();
async function replaceText(input,value) {await input.focus();await input.fill(value);}
async function colorPicker(input,value) {
 // Native color dialogs are OS UI outside Playwright. Drive their normal input
 // event boundary; CSS text journeys use keyboard/editable DOM controls.
 await input.focus();await input.evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},value);
}
async function commit(page,editor,operation) {
 const before=await count(page);await operation();await expect.poll(()=>count(page)).toBeGreaterThan(before);await echo(page,editor);
 return saved(page);
}
async function replaceNumericDraft(page,editor,input,value,policy='native',clearPath) {
 await input.focus();
 const expected = await saved(page);
 let events = await count(page);
 if (clearPath) {
  // Deleting an authored number emits once. Sibling settings survive, and
  // subsequent incomplete input must not emit or restore the deleted value.
  const key=clearPath.split('.').at(-1);
  if (clearPath.includes('markers.')) read(expected,clearPath).at = null;
  else delete read(expected,clearPath.slice(0,-key.length-1))[key];
  events += 1;
  await input.evaluate(el=>{el.focus();el.select();});await input.press('Backspace');
 }
 else await input.fill('');
 await expect(input).toHaveValue('');await expect(input).toBeFocused();await echo(page,editor);
 expect(await saved(page)).toEqual(expected);expect(await count(page)).toBe(events);await expect(input).toHaveValue('');
 if (clearPath) {
  const local = clearPath.replace(/^entities\.0\./, '');
  const hints = { 'scale.min': '0', 'scale.max': '100',
   'layout.height': local === clearPath ? '38' : '32',
   'layout.label.width': local === clearPath ? '100' : '150' };
  if (local in hints) await expect(input).toHaveAttribute('placeholder', hints[local]);
 }
 if(policy==='native'||policy==='percentage') {
  for(const draft of ['-','.','-.']) {
   for(const key of draft)await input.press(key);expect(await saved(page)).toEqual(expected);expect(await count(page)).toBe(events);
   await input.fill('');
  }
 }
 await commit(page,editor,async()=>{await input.fill(value);if(policy==='palette')await input.press('Tab');});
 if (clearPath) expect(await count(page)).toBe(events + 1);
 await expect(input).toHaveValue(value);
}
function read(config,path) { return path?.split('.').reduce((value,key)=>value?.[key],config); }
function expectedValue(entry,value,config) {
 const actual=read(config,entry.path);
 if(entry.type==='number') return [actual,Number(value)];
 if(entry.type==='select') {
  if(entry.name.endsWith('mode')) return [actual ?? false,value==='enabled'];
  if(value==='below' && entry.name==='generic-marker-lane') return [actual??'below',value];
  if(value==='circle' && entry.name==='generic-marker-shape') return [actual??'circle',value];
  if(value==='never') return [actual??'never',value];
  if(value==='inward') return [actual??'inward',value];
  if(entry.name.endsWith('shape') && value==='diamond') return [actual??'diamond',value];
  return [actual,value];
 }
 return [actual,value];
}
async function fieldJourney(page,host,entry,options={}) {
 const editor=await mount(page,host,seed(host),options);await openSection(editor,entry);const before=await saved(page);
 if(entry.journey==='sources'&&['target-value','baseline-value'].includes(entry.name)) {
  const key=entry.name==='target-value'?'target':'baseline',input=control(editor,entry);
  if(host==='feature') {
   await expect(input).toHaveValue(key==='target'?'50':'20');
   await commit(page,editor,()=>input.fill('75%'));
   expect((await saved(page))[key].at).toEqual(key==='target'?'75%':{percent:75});
   const entity=editor.locator(`[data-kind="${key}-entity-source"]`).first();
   await commit(page,editor,()=>replaceText(entity,'sensor.changed'));
   expect((await saved(page))[key].at).toEqual({entity:'sensor.changed',percent:75});
   const attribute=editor.locator(`[data-kind="${key}-attribute"]`).first();
   await commit(page,editor,()=>replaceText(attribute,'temperature'));
   expect((await saved(page))[key].at).toEqual({entity:{id:'sensor.changed',attribute:'temperature'},percent:75});
   await commit(page,editor,()=>input.fill('25'));
   expect((await saved(page))[key].at).toEqual({entity:{id:'sensor.changed',attribute:'temperature'},fixed:25});
   await reopen(page,editor);await openSection(editor,entry);await expect(control(editor,entry)).toHaveValue('25');
  } else {
   await replaceNumericDraft(page,editor,input,'75');
   expect(read(await saved(page),`${key}.at.fixed`)).toBe(75);
  }
  const result=await saved(page);expect(result.future).toEqual(before.future);
  return entry.id;
 }
 if(entry.journey==='references') {
  const input=control(editor,entry), marker=()=>saved(page).then(config=>config.markers[0]);
  if(entry.name==='generic-marker-fixed') {
   await expect(input).toHaveValue('50');
   await commit(page,editor,()=>input.fill('75%'));await expect(input).toHaveValue('75%');
   expect((await marker()).at).toBe('75%');
   await commit(page,editor,()=>input.fill('75'));expect((await marker()).at).toEqual({fixed:75});
  } else if(entry.name==='generic-marker-entity') {
   await expect(input).toHaveValue('');
   await commit(page,editor,()=>replaceText(input,'sensor.changed'));
   expect((await marker()).at).toEqual({entity:'sensor.changed',fixed:50});
  } else if(entry.name==='generic-marker-attribute') {
   const entity=editor.locator('[data-kind="generic-marker-entity"]').first();
   await commit(page,editor,()=>replaceText(entity,'sensor.changed'));
   await expect(input).toHaveValue('');
   await commit(page,editor,()=>input.fill('temperature'));
   expect((await marker()).at).toEqual({entity:{id:'sensor.changed',attribute:'temperature'},fixed:50});
  }
  const value=await input.inputValue();await reopen(page,editor);await openSection(editor,entry);await expect(control(editor,entry)).toHaveValue(value);
  if(entry.scope==='entity') {const after=await saved(page);expect(after.entities[1]).toEqual(before.entities[1]);expect(after.scale).toEqual(before.scale);expect(after.markers).toEqual(before.markers);}
  expect((await saved(page)).future).toEqual(before.future);
  return entry.id;
 }
 if(['entity-icon-mode','entity-icon-value','entity-icon-picker'].includes(entry.name)) {
  const mode=value=>editor.locator(`input[data-kind="entity-icon-mode"][data-index="0"][value="${value}"]`);
  const input=options.iconPicker?editor.locator('ha-icon-picker[data-kind="entity-icon-picker"][data-index="0"] input'):editor.locator('input[data-kind="entity-icon-value"][data-index="0"]');
  async function assertMode(selected,icon) {
   await expect(editor.locator('input[data-kind="entity-icon-mode"][data-index="0"]')).toHaveCount(3);
   for(const value of ['default','custom','off'])await expect(mode(value)).toBeChecked({checked:value===selected});
   await expect(input).toBeEnabled({enabled:selected==='custom'});
   await expect(input).toHaveValue(typeof icon==='string'?icon:'');
   const config=await saved(page);
   expect(Object.hasOwn(config.entities[0],'icon')).toBe(icon!==undefined);
   expect(config.entities[0].icon).toBe(icon);
   expect(config.entities[1]).toEqual(before.entities[1]);expect(config.future).toEqual(before.future);
  }
  await assertMode('default');
  const events=await count(page);
  await mode('custom').check();await assertMode('custom');
  await echo(page,editor);await assertMode('custom');expect(await count(page)).toBe(events);
  // Pending Custom is UI-only: config echo retains it; a fresh editor starts Default.
  await reopen(page,editor);await assertMode('default');expect(await count(page)).toBe(events);
  await mode('custom').check();
  // Icon commits deliberately rerender the controls; verify focus at the edit
  // boundary, then config echo and fresh-editor persistence after committing.
  await input.focus();await expect(input).toBeFocused();
  await commit(page,editor,()=>input.fill('mdi:flash'));await assertMode('custom','mdi:flash');
  await reopen(page,editor);await assertMode('custom','mdi:flash');
  await commit(page,editor,()=>mode('off').check());await assertMode('off',false);
  await reopen(page,editor);await assertMode('off',false);
  await commit(page,editor,()=>mode('custom').check());await assertMode('custom');
  await input.focus();await expect(input).toBeFocused();
  await commit(page,editor,()=>input.fill('mdi:battery'));await assertMode('custom','mdi:battery');
  await commit(page,editor,()=>input.fill(''));await assertMode('default');
  await reopen(page,editor);await assertMode('default');
  await mode('custom').check();
  await commit(page,editor,()=>input.fill('mdi:flash'));await assertMode('custom','mdi:flash');
  await commit(page,editor,()=>mode('default').check());await assertMode('default');
  await reopen(page,editor);await assertMode('default');
  return entry.id;
 }
 const input=control(editor,entry);
 let value=entry.value;
 if(entry.path?.endsWith('layout.hero.value_size')) {
  await commit(page,editor,()=>input.fill(''));
  await expect(input).toHaveValue('');await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('placeholder',entry.scope==='entity'?'80 px':'use Hero size preset');
  expect(read(await saved(page),entry.path)).toBeUndefined();
  await commit(page,editor,()=>input.fill(value));
 } else if(entry.type==='number') {
  // A Scale edge in seed() contains only its fixed fallback, so clearing
  // that member prunes the edge as well. A blank Paint input has no override.
  const path = entry.path?.replace(/(scale\.(?:min|max))\.fixed$/, '$1');
  const authored = /(?:^|\.)(?:scale\.(?:min|max)|layout\.(?:height|label\.width)|formatting\.decimal|label\.precision)$/.test(path);
  await replaceNumericDraft(page,editor,input,value,entry.drafts,authored ? path : undefined);
 }
 else if(entry.type==='checkbox') {
  const initial=await input.isChecked();
  for(const checked of [!initial,initial]) {
   await commit(page,editor,()=>input.setChecked(checked));await expect(input).toBeChecked({checked});
   const config=await saved(page);
   const actual=read(config,entry.path)??(entry.scope==='entity'&&entry.name.includes('-label-')?read(config,entry.path.replace('entities.0.','')):undefined);
   const fallback=/show-(?:value|unit|marker)$/.test(entry.name)||['bar-animated','entity-bar-animated'].includes(entry.name);
   const effective = entry.name.endsWith('-paint-enabled') ? actual != null : typeof actual==='string'?!!actual:actual??fallback;
   expect(effective,entry.id).toBe(checked);
  }
 } else if(entry.type==='select') {
  for(value of entry.value) {
   await commit(page,editor,()=>input.selectOption(value));await expect(input).toHaveValue(value);
   const [actual,expected]=expectedValue(entry,value,await saved(page));expect(actual,entry.id).toEqual(expected);
  }
 } else if(entry.type==='color') {
  if(entry.name.includes('baseline-')) {
   const css = control(editor,{...entry,name:`${entry.name}-text-fallback`});
   await expect(css).toBeVisible();
   await commit(page,editor,()=>css.fill(value));
  } else await commit(page,editor,()=>colorPicker(input,value));
 }
 else {
  if(entry.type==='css' && host==='feature') {
   const events=await count(page);await input.fill('rgb(');await expect(input).toHaveAttribute('aria-invalid','true');await echo(page,editor);
   expect(await count(page)).toBe(events);expect(await saved(page)).toEqual(before);await expect(input).toHaveValue('rgb(');
  }
  const values=entry.type==='css'?(host==='feature'?['var(--some-theme-color)','red','#ff8800','rgb(10, 120, 200)']:['var(--some-theme-color)','red','rgb(10, 120, 200)']):[value];
  for(value of values) {
   await commit(page,editor,()=>replaceText(input,value));
   const [actual,expected]=expectedValue(entry,value,await saved(page));expect(actual,entry.id).toEqual(expected);
  }
 }
 if(!['checkbox','select'].includes(entry.type)) {const [actual,expected]=expectedValue(entry,value,await saved(page));expect(actual,entry.id).toEqual(expected);}
 if(entry.type==='number'||entry.type==='text'||entry.type==='entity'||entry.type==='css'&&host==='feature') await expect(input).toBeFocused();
 if(entry.scope==='entity') {const after=await saved(page);expect(after.entities[1]).toEqual(before.entities[1]);expect(after.scale).toEqual(before.scale);expect(after.markers).toEqual(before.markers);}
 expect((await saved(page)).future).toEqual(before.future);
 const state=entry.type==='checkbox'?await input.isChecked():await input.inputValue();
 await reopen(page,editor);await openSection(editor,entry);
 if(entry.type==='checkbox') await expect(control(editor,entry)).toBeChecked({checked:state});
 else await expect(control(editor,entry)).toHaveValue(state);
 if(entry.clear) {
  await commit(page,editor,()=>replaceText(control(editor,entry),''));
  expect(read(await saved(page),entry.path)).toBe(entry.name==='title'?'':undefined);await reopen(page,editor);await openSection(editor,entry);await expect(control(editor,entry)).toHaveValue('');
 }
 return entry.id;
}
async function discover(editor, controls='input,select,button,ha-entity-picker,ha-icon-picker,ha-selector') {
 return editor.evaluate((el,controls)=>[...el.shadowRoot.querySelectorAll(controls)].map(n=>{
  const route=n.dataset.field?'field':n.dataset.kind?'kind':n.dataset.action?'action':null;
  const slot=n.matches('ha-selector')?`:${n.dataset.slot}`:'';
  return route?`${route}:${n.dataset[route]}${slot}`:`UNROUTED:${n.tagName}:${n.id}`;
 }),controls);
}
module.exports={seed,mount,saved,count,echo,reopen,foreign,openDisclosure,closeDisclosure,openSection,control,replaceText,colorPicker,commit,replaceNumericDraft,read,fieldJourney,discover};
