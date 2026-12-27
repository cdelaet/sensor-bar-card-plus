import { it, expect } from 'vitest';
import { createDomEditorFixture, dispatchDomEvent } from '../support/dom-editor-fixture.mjs';
const root={type:'card'};
for(const source of ['src','dist'])it(`canonical standalone structure and disclosure lifecycle (${source})`,async()=>{
 const {editor}=await createDomEditorFixture({source});editor.setConfig({entities:['sensor.a'],target:{at:'75%'},baseline:{at:'35%'},markers:[{at:25}],bar:{fill_style:'solid'}});
 const html=editor.shadowRoot.innerHTML;
 expect([...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m=>m[1])).toEqual(['Basics','Bars','Sorting','Layout','Scale','Bar','Markers','Formatting','Actions']);
 expect(html.indexOf('id="bar-fill-style"')).toBeGreaterThan(html.indexOf('<h3>Bar</h3>'));
 expect(html.indexOf('id="card-group-baseline"')).toBeGreaterThan(html.indexOf('id="bar-color"'));
 expect(html.indexOf('id="card-group-needle"')).toBeGreaterThan(html.indexOf('id="card-group-baseline"'));
 expect(html.indexOf('id="card-group-segments"')).toBeGreaterThan(html.indexOf('id="card-paint-editor"'));
 expect(html.indexOf('id="card-group-gradient-stops"')).toBeGreaterThan(html.indexOf('id="card-group-segments"'));
 const cardGroups=[...html.matchAll(/id="card-group-([^"]+)"\s+class="override-group-toggle"/g)].map(m=>m[1]).filter(group=>!group.startsWith('entity-')&&!group.startsWith('target-'));
 expect(cardGroups).toEqual(['decorative-effects','segments','gradient-stops','baseline','needle','ranges','marker-target','marker-peak','marker-floor','generic-markers']);
 const toggle=editor.shadowRoot.querySelector('#card-group-marker-target');
 const wrapper=toggle.closest('.override-group'),body=wrapper.querySelector('.override-group-body');
 const events=[];editor.addEventListener('config-changed',event=>events.push(event));
 expect(editor._expandedCardGroups.size).toBe(0);dispatchDomEvent(toggle,'click');expect(editor._isCardGroupExpanded('marker-target')).toBe(true);
 expect(editor.shadowRoot.querySelector('#card-group-marker-target')).toBe(toggle);
 expect(toggle.getAttribute('aria-expanded')).toBe('true');expect(wrapper.dataset.expanded).toBe('true');expect(body.style.display).toBe('grid');
 expect(toggle.querySelector('.override-group-title').textContent).toBe('▾ Target');expect(events).toHaveLength(0);
 editor._render();expect(editor._isCardGroupExpanded('marker-target')).toBe(true);
 editor.setConfig(editor._draftConfig);expect(editor._isCardGroupExpanded('marker-target')).toBe(true);
 editor.setConfig({entities:['sensor.b']});expect(editor._isCardGroupExpanded('marker-target')).toBe(true);
 expect(editor._referenceMarkersSection._getGenericMarkersSummary(root)).toBe('No reference markers');
});
for(const source of ['src','dist'])it(`Feature keeps its structure and shared section semantics (${source})`,async()=>{
 const {loadCardClass}=await import('../support/load-card-class.cjs');const classes=loadCardClass({source});
 await classes.editorReady;
 const config={type:'custom:sensor-bar-card-plus-feature',target:{at:'75%'},baseline:{at:{percent:35,future:true}},peak:{enabled:true,window:'today'},floor:{enabled:true},markers:[{at:'25%'}],bar:{animated:false,fill_style:'solid'},future:{unset:undefined}};
 const standalone=new classes.editor();standalone.setConfig({...config,entities:['sensor.a']});
 const editor=new classes.featureEditor(),events=[];editor.dispatchEvent=e=>{events.push(e.detail.config);editor.setConfig(e.detail.config);return true;};editor.setConfig(config);editor.context={entity_id:'sensor.parent'};await editor.updateComplete;
 const headings=html=>[...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m=>m[1]);expect(headings(editor.shadowRoot.innerHTML)).toEqual(['Entities','Scale','Markers','Bar Appearance','Formatting']);
 const groups=html=>[...html.matchAll(/id="card-group-([^"]+)"\s+class="override-group-toggle"/g)].map(m=>m[1]).filter(group=>!group.startsWith('entity-')&&!group.startsWith('target-'));
 expect(groups(editor.shadowRoot.innerHTML)).toEqual(['marker-target','marker-peak','marker-floor','generic-markers','segments','gradient-stops','baseline']);
 expect(groups(standalone.shadowRoot.innerHTML).filter(group=>!['needle','ranges','decorative-effects'].includes(group)).sort()).toEqual(groups(editor.shadowRoot.innerHTML).sort());
 for(const [group,title,summary] of [
  ['marker-target','Target',editor._targetSection._getCardTargetMarkerSummary()],['marker-peak','Peak',editor._extremaSection._getMarkerResetSummary('peak')],['marker-floor','Floor',editor._extremaSection._getMarkerResetSummary('floor')],['generic-markers','Generic Reference Markers',editor._referenceMarkersSection._getGenericMarkersSummary(root)],['baseline','Baseline',editor._baselineSection._getCardBaselineSummary()],['segments','Segments',editor._segmentsSection._getSegmentsSummary(root)],['gradient-stops','Gradient Stops',editor._gradientStopsSection._getGradientStopsSummary(root)]]){
  const options={group,title,summary,content:'SAME'};expect(editor._renderCardGroup(options)).toBe(standalone._renderCardGroup(options));
  editor._toggleCardGroup(group);editor.setConfig(editor._config);editor.context={entity_id:'sensor.changed'};await editor.updateComplete;expect(editor._expandedCardGroups.has(group)).toBe(true);
  expect(editor._renderCardGroup(options)).toContain('aria-expanded="true"');editor._toggleCardGroup(group);
 }
 expect(events).toHaveLength(0);expect(editor._config).toEqual(config);expect(Object.hasOwn(editor._config.future,'unset')).toBe(true);
 editor._toggleCardGroup('marker-target');editor.setConfig({type:config.type,markers:[{at:50}]});await editor.updateComplete;expect(editor._expandedCardGroups.has('marker-target')).toBe(true);expect(editor._referenceMarkersSection._expandedGenericMarkerUiIds.size).toBe(0);
});
