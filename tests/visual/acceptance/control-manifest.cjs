// Canonical editor routing is the inventory ID. Repeat row indexes/DOM nesting
// are deliberately not identity. Values and paths below are acceptance examples,
// not a new product schema. Each entry owns a real browser journey.
const controls = [];
function add(route, name, section, type, path, value, options = {}) {
  controls.push({ id: `${route}:${name}`, route, name, section, type, path, value,
    hosts: ['standalone', 'feature'], drafts: type === 'number' ? 'native' : false,
    conditional: false, echo: true, structural: false, journey: 'fields', ...options });
}
function field(name, section, type, path, value, options) { add('field', name, section, type, path, value, options); }
function kind(name, section, type, path, value, options) { add('kind', name, section, type, path, value, options); }
function color(route, name, section, path, options = {}) {
  add(route, name, section, 'color', path, '#334455', options);
  add(route, `${name}-text-fallback`, section, 'css', path, 'rgb(10, 120, 200)', options);
}
field('title', 'Basics', 'text', 'title', 'Acceptance title', { hosts: ['standalone'], clear: true });
for (const edge of ['min', 'max']) {
  field(`scale-${edge}`, 'Scale', 'number', `scale.${edge}.fixed`, edge === 'min' ? '-75' : '125');
  kind(`scale-${edge}-entity-source`, 'Scale', 'entity', `scale.${edge}.entity`, 'sensor.changed');
}
field('scale-direction', 'Scale', 'select', 'scale.direction', ['normal', 'reverse'], { journey: 'direction' });
for (const marker of ['target', 'peak', 'floor']) {
  const section = marker === 'target' ? 'Target' : marker === 'peak' ? 'Peak' : 'Floor';
  if (marker === 'target') {
    field('target-show', section, 'checkbox', 'target.enabled', null);
    field('target-value', section, 'value', null, '75%', { journey: 'sources' });
    kind('target-entity-source', section, 'entity', 'target.at.entity', 'sensor.changed');
    kind('target-attribute', section, 'text', null, 'temperature', { hosts: ['feature'], conditional: true, journey: 'sources' });
    field('target-shape', section, 'select', 'target.shape', ['triangle', 'diamond']);
    field('target-above-paint-enabled', section, 'checkbox', 'target.when_above.paint', null);
    field('target-above-paint-fill_style', section, 'select', 'target.when_above.paint.fill_style', ['gradient', 'bands', 'solid']);
    field('target-above-paint-solid_fill', section, 'checkbox', 'target.when_above.paint.solid_fill', null);
    field('target-above-paint-opacity', section, 'number', 'target.when_above.paint.opacity', '37');
    field('target-above-paint-preset', section, 'select', 'target.when_above.paint.preset', [''], { journey: 'paint-preset' });
    color('field', 'target-above-paint-color', section, 'target.when_above.paint.color');
    field('target-below-paint-enabled', section, 'checkbox', 'target.when_below.paint', null);
    field('target-below-paint-fill_style', section, 'select', 'target.when_below.paint.fill_style', ['gradient', 'bands', 'solid']);
    field('target-below-paint-solid_fill', section, 'checkbox', 'target.when_below.paint.solid_fill', null);
    field('target-below-paint-opacity', section, 'number', 'target.when_below.paint.opacity', '37');
    field('target-below-paint-preset', section, 'select', 'target.when_below.paint.preset', [''], { journey: 'paint-preset' });
    color('field', 'target-below-paint-color', section, 'target.when_below.paint.color');
    for (const side of ['above', 'below']) {
      field(`target-${side}-value`, section, 'value', `target.when_${side}.at`, '75%', { journey: 'directional' });
      kind(`target-${side}-entity-source`, section, 'entity', `target.when_${side}.at.entity`, 'sensor.changed', { journey: 'directional' });
      kind(`target-${side}-attribute`, section, 'text', null, 'temperature', { conditional: true, journey: 'directional' });
      field(`target-${side}-show`, section, 'checkbox', `target.when_${side}.marker.enabled`, null, { journey: 'directional' });
      field(`target-${side}-shape`, section, 'select', `target.when_${side}.marker.shape`, ['triangle', 'diamond'], { journey: 'directional' });
      field(`target-${side}-direction`, section, 'select', `target.when_${side}.marker.direction`, ['outward', 'inward'], { journey: 'directional' });
      color('field', `target-${side}-color`, section, `target.when_${side}.marker.color`, { journey: 'directional' });
      for (const [suffix, type, value, key] of [
        ['label-show', 'checkbox', null, 'show'], ['label-text', 'text', 'Directional label', 'text'],
        ['label-show-value', 'checkbox', null, 'show_value'], ['label-show-unit', 'checkbox', null, 'show_unit'],
        ['label-precision', 'number', '3', 'precision'],
      ]) field(`target-${side}-${suffix}`, section, type, `target.when_${side}.marker.label.${key}`, value, { journey: 'directional' });
    }
  } else {
    field(`${marker}-show`, section, 'checkbox', `${marker}.enabled`, null);
    field(`${marker}-window`, section, 'select', `${marker}.window`, ['15m', '48h', 'today']);
  }
  field(`${marker}-direction`, section, 'select', `${marker}.direction`, ['outward', 'inward']);
  color('field', `${marker}-color`, section, `${marker}.color`);
  for (const [suffix, type, value, publicName] of [
    ['show', 'checkbox', null, 'show'], ['text', 'text', 'Energy Target', 'text'],
    ['show-value', 'checkbox', null, 'show_value'], ['show-unit', 'checkbox', null, 'show_unit'],
    ['precision', 'number', '3', 'precision'],
  ]) field(`${marker}-label-${suffix}`, section, type, `${marker}.label.${publicName}`, value, { clear: type === 'text' });
}
field('bar-fill-style', 'Bar Appearance', 'select', 'bar.paint.fill_style', ['gradient', 'soft_bands', 'band_gradient', 'solid']);
field('bar-solid-fill', 'Bar Appearance', 'checkbox', 'bar.paint.solid_fill', null);
field('bar-opacity', 'Bar Appearance', 'number', 'bar.paint.opacity', '37');
field('bar-paint-preset', 'Bar Appearance', 'select', 'bar.paint.preset', [''], { journey: 'paint-preset' });
field('bar-direction', 'Bar Appearance', 'select', 'bar.direction', ['normal', 'reverse'], { journey: 'direction' });
field('bar-animated', 'Bar Appearance', 'checkbox', 'bar.animated', null);
color('field', 'bar-color', 'Bar Appearance', 'bar.paint.color');
field('bar-needle-mode', 'Needle', 'checkbox', 'bar.needle.show', null);
// Both editor-needle-baseline specs exercise this against the live reveal.
field('bar-needle-fill-extent','Needle','select','bar.needle.fill_extent',['value','full'],{journey:'needle',conditional:true});
color('field', 'bar-needle-color', 'Needle', 'bar.needle.color');
field('baseline-show', 'Baseline', 'checkbox', 'baseline.enabled', null);
field('baseline-value', 'Baseline', 'value', null, '75%', { journey: 'sources' });
kind('baseline-entity-source', 'Baseline', 'entity', 'baseline.at.entity', 'sensor.changed');
kind('baseline-attribute', 'Baseline', 'text', null, 'temperature', { hosts: ['feature'], conditional: true, journey: 'sources' });
for (const side of ['above', 'below']) {
  field(`baseline-${side}-paint-enabled`, 'Baseline', 'checkbox', `baseline.${side}.paint`, null);
  field(`baseline-${side}-paint-fill_style`, 'Baseline', 'select', `baseline.${side}.paint.fill_style`, ['gradient', 'bands', 'solid']);
  field(`baseline-${side}-paint-solid_fill`, 'Baseline', 'checkbox', `baseline.${side}.paint.solid_fill`, null);
  field(`baseline-${side}-paint-opacity`, 'Baseline', 'number', `baseline.${side}.paint.opacity`, '37');
  field(`baseline-${side}-paint-preset`, 'Baseline', 'select', `baseline.${side}.paint.preset`, [''], { journey: 'paint-preset' });
  color('field', `baseline-${side}-paint-color`, 'Baseline', `baseline.${side}.paint.color`);
}
for (const [suffix, type, value, path] of [
  ['fixed','text','75%',null], ['entity','entity','sensor.changed',null], ['attribute','text','temperature',null], ['lane','select',['above','below'],'lane'],
  ['shape','select',['diamond','pin','circle'],'shape'], ['direction','select',['outward','inward'],'direction'],
  ['show-marker','checkbox',null,'show_marker'], ['label-show','checkbox',null,'label.show'],
  ['label-text','text','Reference label','label.text'], ['label-entity','entity','sensor.label','label.entity'],
  ['label-show-value','checkbox',null,'label.show_value'], ['label-show-unit','checkbox',null,'label.show_unit'], ['label-precision','number','3','label.precision'],
]) kind(`generic-marker-${suffix}`, 'References', type, path && `markers.0.${path}`, value,
  { journey: ['fixed','entity','attribute'].includes(suffix) ? 'references' : 'fields', conditional: suffix === 'attribute', drafts: type === 'number' ? 'native' : false, clear: type === 'text' && suffix !== 'fixed' });
color('kind','generic-marker-color','References','markers.0.color');
for (const [name,type,path,value] of [
  ['height','number','height','36'], ['label-position','select','label.position',['left','hero','inside','off']],
  ['label-hero-size','select','hero.size',['large','small']], ['hero-value-size','number','hero.value_size','44'], ['label-width','number','label.width','180'],
]) field(`layout-${name}`, 'Layout', type, `layout.${path}`, value, { hosts:['standalone'] });
field('formatting-unit','Formatting','text','formatting.unit','kWh',{ clear:true });
field('formatting-decimal','Formatting','number','formatting.decimal','3');
for (const family of ['segment','gradient']) {
  const section = family === 'segment' ? 'Segments' : 'Gradient Stops';
  for (const draft of ['', 'draft-']) {
    for (const part of family === 'segment' ? ['from','to'] : ['pos']) kind(`${family}-${draft}${part}`, section, family === 'segment' ? 'boundary' : 'number', null, null, { journey:'palettes', drafts:'palette', structural:true });
    color('kind', `${family}-${draft}color`,section,null,{journey:'palettes',structural:true});
  }
}
// Palette CSS controls use dedicated row-editing journeys.
for (const entry of controls.filter(c=>c.section==='Segments' && c.type==='css')) entry.hosts=['feature'];
for(const entry of controls.filter(c=>c.section==='Gradient Stops'&&c.type==='css')) entry.type='legacy-color';
for (const entry of controls.filter(c=>c.section==='Segments' && c.name.endsWith('color-text-fallback'))) {
 entry.hosts=['standalone','feature'];entry.type='legacy-color';entry.journey='palettes';
}
kind('preset-master','Bar Appearance','checkbox',null,null,{hosts:['standalone'],journey:'paint-source',structural:true});
field('decorative-effects-card-mode','Decorative Effects','select','easter_eggs','never',{hosts:['standalone'],journey:'decorative-effects'});
kind('decorative-effects-dashboard-off','Decorative Effects','checkbox','dashboard_settings.easter_eggs',null,{hosts:['standalone'],journey:'decorative-effects'});
add('action','remove-dashboard-decorative-effects','Decorative Effects','button',null,null,{hosts:['standalone'],journey:'decorative-effects',structural:true,echo:true});
for (const key of ['peak','floor']) {
 field(`${key}-window-entity`,'Peak Floor','select',`${key}.window_entity`,'input_select.shared_window',{journey:'history'});
}
const entityNames = {
 'scale-direction':'entity-scale-direction','bar-direction':'entity-bar-direction',
 'scale-min':'entity-override-min','scale-max':'entity-override-max',
 'scale-min-entity-source':'entity-override-min-entity-source','scale-max-entity-source':'entity-override-max-entity-source',
 'target-show':'entity-target-show','peak-show':'entity-peak-enabled','floor-show':'entity-floor-enabled',
 'bar-needle-mode':'entity-needle-mode','bar-needle-color':'entity-needle-color','bar-needle-color-text-fallback':'entity-needle-color-text-fallback',
 'bar-needle-fill-extent':'entity-needle-fill-extent',
 'layout-height':'entity-override-height',
};
// Explicit scope translation reuses shared semantics while exercising the actual
// standalone entity controls. Root config/other entity must stay untouched.
for (const entry of [...controls].filter(c => c.hosts.includes('standalone') && !['Basics','References'].includes(c.section) && c.name !== 'preset-master' && c.section !== 'Decorative Effects'
  && !(c.section === 'Segments' && c.name.endsWith('color-text-fallback')))) {
  const name = entityNames[entry.name] ?? `entity-${entry.name}`;
  controls.push({...entry, id:`kind:${name}`,route:'kind',name,hosts:['standalone'],scope:'entity',
    path:entry.path && `entities.0.${entry.path}`, journey:entry.journey, clear:false});
}
// Actual Stack reference selectors are exercised by editor-bars-infrastructure.spec.js.
for (const key of ['peak', 'floor']) {
  for (const part of ['entity', 'attribute']) {
    kind(`entity-${key}-${part}`, 'Peak Floor', part === 'entity' ? 'entity' : 'text',
      `stacks.0.${key}.${part}`, part === 'entity' ? 'sensor.net' : 'power',
      { hosts: ['standalone'], scope: 'stack', journey: 'history', conditional: true, clear: true });
  }
}
// Both hosts and all bar scopes use the same Unit picker routes.
kind('formatting-unit-entity','Formatting','entity','formatting.unit.entity','sensor.meter',{journey:'sources'});
kind('formatting-unit-attribute','Formatting','text','formatting.unit.entity.attribute','symbol',{conditional:true,journey:'sources'});
// editor-bars-infrastructure.spec.js covers Stack presentation, Legend edits
// and Range authoring with the Card, Entity and Stack scopes mounted together.
field('stack-legend-mode','Legend','select','legend.mode','collapsed',{hosts:['standalone'],journey:'legend'});
field('segment-label','Stack presentation','select','segment_labels.show_name',true,{hosts:['standalone'],journey:'legend'});
kind('bar-legend','Legend','select','entities.0.legend',true,{hosts:['standalone'],journey:'legend',scope:'entity'});
// The Automatic sorting editor journeys in editor-bars-infrastructure.spec.js
// exercise these shared routes for Entities, Stacks and Components.
kind('sort-by','Sorting','select','sort.entities.by',['name','value','abs_value',''],{hosts:['standalone'],journey:'sorting'});
kind('sort-direction','Sorting','select','sort.entities.direction',['asc','desc',''],{hosts:['standalone'],journey:'sorting',conditional:true});
kind('sort-position','Sorting','select','stacks.1.position',['first','last','specific',''],{hosts:['standalone'],journey:'sorting',scope:'stack'});
kind('sort-slot','Sorting','number','stacks.1.position','2',{hosts:['standalone'],journey:'sorting',scope:'stack',conditional:true,clear:true});
// editor-actions.spec.js exercises the native selector in each scope. Stack
// and Entity rows share the entity-action route.
for (const [name,scope,path] of [['card-action','root',''],['entity-action','entity','entities.0.'],
  ['component-action','component','stacks.0.components.0.']]) {
  for (const slot of ['tap_action','double_tap_action','hold_action']) {
    kind(name,'Actions','ha-selector',path+slot,{action:'none'},{
      id:`kind:${name}:${slot}`,slot,hosts:['standalone'],scope,journey:'actions',clear:true,
    });
  }
}
for (const name of ['entity-segment-color-text-fallback', 'entity-segment-draft-color-text-fallback']) {
 kind(name, 'Segments', 'legacy-color', null, 'rgb(10, 120, 200)', { hosts:['standalone'], scope:'entity', journey:'palettes', structural:true });
}
for (const section of ['Scale','Target','Peak','Floor','References','Bar Appearance','Baseline','Needle','Segments','Gradient Stops','Layout','Formatting']) {
 const slug = {'References':'markers','Bar Appearance':'bar','Gradient Stops':'gradient-stops'}[section] ?? section.toLowerCase();
 kind(`entity-${slug}-inherit`,section,'checkbox',null,null,{hosts:['standalone'],scope:'entity',journey:'inheritance',structural:true});
}
for (const [name,path,value] of [['entity-input','entity','sensor.changed'],['entity-name','name','Power source']]) kind(name,'Entities','text',`entities.0.${path}`,value,{hosts:['standalone']});
kind('entity-icon-mode','Entities','radio','entities.0.icon',['default','custom','off'],{hosts:['standalone']});
kind('entity-icon-value','Entities','text','entities.0.icon','mdi:flash',{hosts:['standalone'],conditional:true,clear:true});
kind('entity-icon-picker','Entities','icon','entities.0.icon','mdi:flash',{hosts:['standalone'],journey:'pickers',conditional:true,clear:true});
kind('entity-picker','Entities','entity','entities.0.entity','sensor.changed',{hosts:['standalone'],journey:'pickers',conditional:true});
kind('entity-attribute','Entities','text','entities.0.attribute','current_temperature',{hosts:['standalone'],journey:'entities',clear:true});
field('feature-entity-override','Entities','checkbox','entity',null,{hosts:['feature'],journey:'entities',conditional:true});
kind('feature-entity-source','Entities','entity','entity','sensor.changed',{hosts:['feature'],journey:'entities',conditional:true});
kind('feature-attribute','Entities','text','attribute','current_temperature',{hosts:['feature'],journey:'entities',clear:true});
for (const [section,names,hosts,journey] of [
 ['Bars',['toggle-bar','add-stack'],['standalone'],'entities'],
 ['Ranges',['range-add','range-override','range-clear'],['standalone'],'ranges'],
 ['Entities',['add-entity','remove-entity','duplicate-entity','move-entity-up','move-entity-down','drag-bar'],['standalone'],'entities'],
 ['Entities',['toggle-entity-overrides','toggle-override-group'],['standalone'],'disclosures'],
 ['Markers',['toggle-card-group'],['standalone','feature'],'disclosures'],
 ['References',['add-generic-marker','remove-generic-marker','move-generic-marker-up','move-generic-marker-down','toggle-generic-marker'],['standalone','feature'],'references'],
 ['Baseline',['remove-baseline'],['standalone','feature'],'sources'],
 ['Segments',['add-segment','remove-segment','add-entity-segment','remove-entity-segment'],['standalone','feature'],'palettes'],
 ['Gradient Stops',['add-gradient-stop','remove-gradient-stop','add-entity-gradient-stop','remove-entity-gradient-stop'],['standalone','feature'],'palettes'],
 ['Target',['toggle-target-group'],['standalone','feature'],'disclosures'],
 ['Target',['clear-target-property'],['standalone','feature'],'directional'],
 ['Bar Appearance',['clear-paint-property','reset-paint'],['standalone','feature'],'paint-source'],
 ['Bar Appearance',['reapply-paint-preset'],['standalone','feature'],'paint-preset'],
]) for (const name of names) add('action',name,section,'button',null,null,{hosts:name.includes('-entity-')?['standalone']:hosts,journey,structural:true,echo:journey!=='disclosures'});
const inventory = controls.filter(c=>c.hosts.length);
const selector = entry => `[data-${entry.route}="${entry.name}"]${entry.scope==='entity'?'[data-index="0"]':''}${entry.slot?`[data-slot="${entry.slot}"]`:''}`;
const groups = { Target:'marker-target',Peak:'marker-peak',Floor:'marker-floor',References:'generic-markers',Baseline:'baseline',Needle:'needle',Segments:'segments','Gradient Stops':'gradient-stops' };
module.exports={ inventory, selector, groups };
if (require.main === module) {
 for (const c of inventory) console.log(`${c.id}\t${c.scope??'root'}\t${c.hosts.length===2?'Both':c.hosts[0]}\t${c.section}\t${c.type}\tdraft=${c.drafts}\tconditional=${c.conditional}\techo=${c.echo}\tstructural=${c.structural}\t${c.journey}	path=${c.path??'journey-owned'}	example=${JSON.stringify(c.value)}`);
}
