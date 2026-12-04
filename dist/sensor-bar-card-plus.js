var L=(i,e,t)=>()=>{if(t)throw t[0];try{return i&&(e=i(i=0)),e}catch(r){throw t=[r],r}};var pc=(i,e)=>()=>{try{return e||i((e={exports:{}}).exports,e),e.exports}catch(t){throw e=0,t}};function xt(i){var e;return(e=i==null?void 0:i.target_directions)!=null?e:Object.fromEntries(["above","below"].map(t=>{var r;return[t,{source:(r=i==null?void 0:i.target_marker)==null?void 0:r.source,marker:i==null?void 0:i.target_marker,sourcePath:"target.at"}]}))}function _n(i){return!!i&&(i.entity||i.fixed!==null&&i.fixed!==void 0&&i.fixed!==""||Number.isFinite(i.percent))}function wn(i,e){return["fixed","entity","percent","attribute"].every(t=>{var r,n;return((r=i==null?void 0:i[t])!=null?r:null)===((n=e==null?void 0:e[t])!=null?n:null)})}function Za(i){return[...new Set(Object.values(xt(i)).map(e=>{var t;return(t=e.source)==null?void 0:t.entity}).filter(Boolean))]}function ci(i){let{above:e,below:t}=xt(i),r=[e,t].filter(n=>{var s;return((s=n.marker)==null?void 0:s.enabled)!==!1&&_n(n.source)});return r.length===2&&wn(e.source,t.source)?[e]:r}var Et=L(()=>{});function eo(i,e){xn=[i,e]}function Sn(){if(!xn||mc.some((i,e)=>customElements.get(i)!==xn[e]))throw new Error(kn);if(ui&&di.some((i,e)=>customElements.get(i)!==ui[e]))throw new Error(kn)}async function gc(){if(!Ya)throw new Error("Use the Sensor Bar Card Plus development server for source visual editors, then refresh Home Assistant.");let i=new URL(fc,import.meta.url);i.searchParams.set("sbcp_build",bc),Qa++&&i.searchParams.set("sbcp_retry","1");let e;try{e=await import(i.href)}catch(r){throw new Error(yc,{cause:r})}if(e.buildIdentity!==Ya)throw new Error(Xa);Sn();let t=[e.SensorBarCardPlusEditor,e.SensorBarCardPlusFeatureEditor];if(t.some(r=>typeof r!="function"||!(r.prototype instanceof HTMLElement))||t[0]===t[1])throw new Error(Xa);if(di.some((r,n)=>{let s=customElements.get(r);return s&&(!ui||s!==ui[n]||s!==t[n])}))throw new Error(kn);for(let r=0;r<di.length;r++)customElements.get(di[r])||customElements.define(di[r],t[r]);ui=t}async function or(i){if(Sn(),!ar){if(Qa>=2)throw Ja;ar=gc().catch(e=>{throw Ja=e,ar=void 0,e})}return await ar,Sn(),document.createElement(i)}var Ya,fc,bc,di,mc,Xa,kn,yc,xn,ui,ar,Qa,Ja,lr=L(()=>{Ya="bf41a60d12287d6929db3a56e6b13d72cd1ed82277bd67b43c3b136afa7993ff",fc="./sensor-bar-card-plus-editor.js",bc="649a3b59cf813bd6c2ec99a8ad7d6c6963316fb99dbf3bbceb41b02f9b337e86",di=["sensor-bar-card-plus-editor","sensor-bar-card-plus-feature-editor"],mc=["sensor-bar-card-plus","sensor-bar-card-plus-feature"],Xa="Sensor Bar Card Plus was updated. Refresh Home Assistant to load the matching visual editor.",kn="Sensor Bar Card Plus resources conflict. Load only one production or development resource, then refresh Home Assistant.",yc="Unable to load the Sensor Bar Card Plus visual editor. Check connectivity, then reopen the editor or refresh Home Assistant.",Qa=0});function ur(i){return`
        ${i} .bar-fill-reveal,
        ${i} .bar-fill-reveal.needle-mode .bar-paint-layer[data-layer="above-target"],
        ${i} .bar-fill-reveal.needle-mode .bar-paint-layer[data-layer="below-target"],
        ${i} .needle-marker,
        ${i} .target-marker,
        ${i} .peak-marker,
        ${i} .floor-marker,
        ${i} .generic-marker,
        ${i} .baseline-indicator {
          transition: none;
        }
`}var to,cr,dr,Mn=L(()=>{to="0.6s cubic-bezier(0.4,0,0.2,1)",cr=`
        .bar-track {
          position: relative;
          width: 100%;
          height: var(--sbcp-row-height);
          border-radius: 6px;
          background: var(--secondary-background-color, #e8e8e8);
          overflow: hidden;
        }
        .bar-fill-reveal {
          position: absolute;
          inset: 0;
          pointer-events: none;
          transition: clip-path var(--sbcp-reveal-duration, 600ms) cubic-bezier(0.4,0,0.2,1);
          z-index: 1;
        }
        .bar-paint-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 1;
        }
        .bar-paint-layer[data-layer="above-target"],
        .bar-paint-layer[data-layer="below-target"] {
          z-index: 2;
        }
        .bar-fill-reveal.needle-mode .bar-paint-layer[data-layer="above-target"],
        .bar-fill-reveal.needle-mode .bar-paint-layer[data-layer="below-target"] {
          transition: clip-path ${to};
        }
        .bar-fill-reveal.no-anim {
          transition: none;
        }
        .baseline-indicator {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 1px;
          transform: translateX(-50%);
          background-color: var(--primary-text-color, currentColor);
          opacity: 0.6;
          pointer-events: none;
          transition: left ${to};
          z-index: 3;
        }
`,dr=`
        /* \u2500\u2500 Shared marker base \u2500\u2500 */
        .peak-marker, .target-marker, .floor-marker, .generic-marker {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 0;
          transform: translateX(-50%);
          pointer-events: none;
          transition: left 0.6s cubic-bezier(0.4,0,0.2,1);
          --marker-color: #888;
          --marker-contrast-color: #f3f4f6;
        }
        .peak-marker .peak-inset,
        .peak-marker .peak-outset,
        .target-marker .target-inset,
        .target-marker .target-outset,
        .floor-marker .floor-inset,
        .floor-marker .floor-outset,
        .generic-marker .peak-inset,
        .generic-marker .peak-outset,
        .generic-marker .target-inset,
        .generic-marker .target-outset {
          pointer-events: auto;
        }
        .peak-marker .peak-inset:hover,
        .peak-marker .peak-outset:hover,
        .target-marker .target-inset:hover,
        .target-marker .target-outset:hover,
        .floor-marker .floor-inset:hover,
        .floor-marker .floor-outset:hover,
        .generic-marker .peak-inset:hover,
        .generic-marker .peak-outset:hover,
        .generic-marker .target-inset:hover,
        .generic-marker .target-outset:hover,
        .marker-shape-svg path[data-shape]:hover {
          cursor: none;
        }
        .target-marker {
          z-index: 6;
        }
        .floor-marker {
          z-index: 6;
        }
        .generic-marker[data-lane="below"] {
          z-index: 6;
        }
        .peak-marker {
          z-index: 7;
        }
        .generic-marker[data-lane="above"] {
          z-index: 7;
        }
        .needle-layer {
          position: absolute;
          inset: 0;
          overflow: hidden;
          border-radius: inherit;
          pointer-events: none;
          z-index: 5;
        }
        .needle-marker {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 6px;
          transform: translateX(-50%);
          pointer-events: none;
          transition: left 0.6s cubic-bezier(0.4,0,0.2,1);
          background: var(--needle-color, #ffffff);
          border-radius: 0;
          filter:
            drop-shadow(0 0 1.2px var(--needle-border-color, #f3f4f6))
            drop-shadow(0 0 2.4px color-mix(in srgb, var(--needle-border-color, #f3f4f6) 68%, transparent));
        }
        .needle-layer .needle-marker[data-edge="right"] {
          transform: translateX(-100%);
        }
        .peak-marker .peak-inset,
        .peak-marker .peak-outset,
        .target-marker .target-inset,
        .target-marker .target-outset,
        .floor-marker .floor-inset,
        .floor-marker .floor-outset,
        .generic-marker[data-lane="above"] .peak-inset,
        .generic-marker[data-lane="above"] .peak-outset,
        .generic-marker[data-lane="below"] .target-inset,
        .generic-marker[data-lane="below"] .target-outset {
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          width: 0;
          height: 0;
        }
        /* Peak marker: large triangle intrudes into the bar, small one sits just above it. */
        .peak-marker .peak-inset,
        .generic-marker[data-lane="above"] .peak-inset {
          top: 0;
          border-left: 7px solid transparent;
          border-right: 7px solid transparent;
          border-top: 11px solid var(--marker-color);
          z-index: 2;
          filter:
            drop-shadow(0 0 1.2px var(--marker-contrast-color))
            drop-shadow(0 0 3px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent));
        }
        .peak-marker[data-direction="outward"] .peak-inset,
        .generic-marker[data-lane="above"][data-direction="outward"] .peak-inset {
          border-top-width: 0;
          border-top-color: transparent;
          border-bottom: 11px solid var(--marker-color);
        }
        .peak-marker .peak-outset,
        .generic-marker[data-lane="above"] .peak-outset {
          top: -4px;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-bottom: 4px solid var(--marker-color);
          z-index: 3;
        }
        /* Target marker: large triangle intrudes into the bar, small one sits just below it. */
        .target-marker .target-inset,
        .generic-marker[data-lane="below"] .target-inset {
          bottom: 0;
          border-left: 7px solid transparent;
          border-right: 7px solid transparent;
          border-bottom: 11px solid var(--marker-color);
          z-index: 2;
          filter:
            drop-shadow(0 0 1.2px var(--marker-contrast-color))
            drop-shadow(0 0 3px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent));
        }
        .target-marker .target-outset,
        .generic-marker[data-lane="below"] .target-outset {
          bottom: -4px;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 4px solid var(--marker-color);
          z-index: 3;
        }
        .floor-marker .floor-inset {
          bottom: 0;
          border-left: 7px solid transparent;
          border-right: 7px solid transparent;
          border-bottom: 11px solid var(--marker-color);
          z-index: 2;
          filter:
            drop-shadow(0 0 1.2px var(--marker-contrast-color))
            drop-shadow(0 0 3px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent));
        }
        .target-marker[data-direction="outward"] .target-inset,
        .floor-marker[data-direction="outward"] .floor-inset,
        .generic-marker[data-lane="below"][data-direction="outward"] .target-inset {
          border-bottom-width: 0;
          border-bottom-color: transparent;
          border-top: 11px solid var(--marker-color);
        }
        .floor-marker .floor-outset {
          bottom: -4px;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 4px solid var(--marker-color);
          z-index: 3;
        }
        /* Shared non-triangle marker shapes. Triangle keeps the original CSS geometry. */
        .marker-shape-svg {
          display: none;
          position: absolute;
          left: 50%;
          width: 16px;
          height: 16px;
          overflow: visible;
          color: var(--marker-color);
          pointer-events: none;
          z-index: 2;
          transform: translateX(-50%);
          filter:
            drop-shadow(0 0 1.2px var(--marker-contrast-color))
            drop-shadow(0 0 3px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent));
        }
        .peak-marker .marker-shape-svg {
          top: 0;
        }
        .target-marker .marker-shape-svg {
          bottom: 0;
        }
        .floor-marker .marker-shape-svg {
          bottom: 0;
        }
        .generic-marker[data-lane="above"] .marker-shape-svg {
          top: 0;
        }
        .generic-marker[data-lane="below"] .marker-shape-svg {
          bottom: 0;
        }
        .marker-shape-svg[data-lane="above"] {
          transform-origin: 50% 0;
        }
        .marker-shape-svg[data-lane="below"] {
          transform-origin: 50% 100%;
        }
        .marker-shape-svg[data-shape="diamond"],
        .marker-shape-svg[data-shape="arrow"],
        .marker-shape-svg[data-shape="chevron"],
        .marker-shape-svg[data-shape="pin"] {
          transform: translateX(-50%) scale(0.75);
        }
        .marker-shape-svg[data-shape="circle"] {
          transform: translateX(-50%) scale(0.64);
        }
        .peak-marker[data-shape]:not([data-shape="triangle"]) .peak-inset,
        .peak-marker[data-shape]:not([data-shape="triangle"]) .peak-outset,
        .target-marker[data-shape]:not([data-shape="triangle"]) .target-inset,
        .target-marker[data-shape]:not([data-shape="triangle"]) .target-outset,
        .floor-marker[data-shape]:not([data-shape="triangle"]) .floor-inset,
        .floor-marker[data-shape]:not([data-shape="triangle"]) .floor-outset,
        .generic-marker[data-shape]:not([data-shape="triangle"]) .peak-inset,
        .generic-marker[data-shape]:not([data-shape="triangle"]) .peak-outset,
        .generic-marker[data-shape]:not([data-shape="triangle"]) .target-inset,
        .generic-marker[data-shape]:not([data-shape="triangle"]) .target-outset {
          display: none;
        }
        .peak-marker[data-shape]:not([data-shape="triangle"]) .marker-shape-svg,
        .target-marker[data-shape]:not([data-shape="triangle"]) .marker-shape-svg {
          display: block;
        }
        .floor-marker[data-shape]:not([data-shape="triangle"]) .marker-shape-svg {
          display: block;
        }
        .generic-marker[data-shape]:not([data-shape="triangle"]) .marker-shape-svg {
          display: block;
        }
        .generic-marker[data-show-marker="false"][data-shape] .peak-inset,
        .generic-marker[data-show-marker="false"][data-shape] .peak-outset,
        .generic-marker[data-show-marker="false"][data-shape] .target-inset,
        .generic-marker[data-show-marker="false"][data-shape] .target-outset,
        .generic-marker[data-show-marker="false"][data-shape] .marker-shape-svg {
          display: none;
        }
        .marker-shape-svg path {
          display: none;
          fill: currentColor;
        }
        .marker-shape-svg path[data-shape] {
          pointer-events: visiblePainted;
        }
        .marker-shape-svg[data-shape="circle"] path[data-shape="circle"],
        .marker-shape-svg[data-shape="diamond"] path[data-shape="diamond"],
        .marker-shape-svg[data-shape="chevron"] path[data-shape="chevron"],
        .marker-shape-svg[data-shape="arrow"] path[data-shape="arrow"],
        .marker-shape-svg[data-shape="pin"] path[data-shape="pin"] {
          display: block;
        }
        .marker-shape-svg[data-shape="chevron"] path[data-shape="chevron"] {
          fill: none;
        }
        .marker-shape-svg[data-shape="chevron"][data-lane="below"][data-direction="inward"] .marker-shape-paths,
        .marker-shape-svg[data-shape="arrow"][data-lane="below"][data-direction="inward"] .marker-shape-paths,
        .marker-shape-svg[data-shape="pin"][data-lane="below"][data-direction="inward"] .marker-shape-paths,
        .marker-shape-svg[data-shape="chevron"][data-lane="above"][data-direction="outward"] .marker-shape-paths,
        .marker-shape-svg[data-shape="arrow"][data-lane="above"][data-direction="outward"] .marker-shape-paths,
        .marker-shape-svg[data-shape="pin"][data-lane="above"][data-direction="outward"] .marker-shape-paths {
          transform-box: view-box;
          transform-origin: 0 0;
          transform: translateY(16px) scaleY(-1);
        }

`});function hi(i){return String(i!=null?i:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e])}function io(i){return i==="info"?'<svg viewBox="0 0 20 20" focusable="false" aria-hidden="true"><circle cx="10" cy="10" r="7.5"></circle><path d="M10 9v5m0-8h.01"></path></svg>':i==="error"?'<svg viewBox="0 0 20 20" focusable="false" aria-hidden="true"><circle cx="10" cy="10" r="7.5"></circle><path d="m7 7 6 6m0-6-6 6"></path></svg>':'<svg viewBox="0 0 20 20" focusable="false" aria-hidden="true"><path d="M10 2.2 18 17H2z"></path><path d="M10 7v4m0 3h.01"></path></svg>'}function vc(i){var e;return i.fallback==="default_opacity"?"Using 100% opacity.":i.fallback==="inherited"?"Using the inherited paint.":i.fallback==="default"?"Using the default paint.":i.code==="paint.legacy_conflict"?"":i.code==="paint.invalid_value"&&!String((e=i.path)!=null?e:"").endsWith(".opacity")?"The invalid property falls back independently; other valid Paint properties remain active.":i.code==="target.invalid_ordering"?"Target markers retain their normal visibility.":""}function _c(i){var s,a,o,c;let e=i.reference?`\u201C${i.reference}\u201D`:"",t=i.reason?` (${i.reason.replaceAll("_"," ")})`:"",r=(a=(s=i.message)!=null?s:i.code)!=null?a:"Configuration issue.";switch(i.code){case"paint_preset_missing":r=`Paint preset ${e} was not found.`;break;case"paint_preset_conflict":r=`Paint preset \u2018${(o=i.reference)!=null?o:""}\u2019 is defined more than once in this dashboard and cannot be used.`;break;case"paint_preset_duplicate_definition":r=`Paint preset \u2018${(c=i.reference)!=null?c:""}\u2019 is defined by ${i.ownerCount} Cards in this dashboard. Rename or remove this definition so only one Card defines it.`;break;case"paint_preset_invalid":r=`Paint preset ${e} is invalid${t}.`;break;case"paint_preset_reference_invalid":r="Paint preset reference must be a non-empty name.";break;case"paint_registry_unavailable":r=`Paint preset ${e} could not be checked${t}.`;break;case"paint_definition_invalid":r=`Paint definition is invalid${t}.`;break;case"paint_opacity_invalid":r="Paint opacity is invalid.";break;case"inherited_paint_invalid":r=`Inherited Paint is invalid${t}.`;break;default:break}let n=vc(i);return i.code==="paint_opacity_invalid"?`${r} ${n||"Using 100% opacity."}`:n&&!r.toLowerCase().includes(n.toLowerCase())?`${r} ${n}`:r}function wc(i=""){return String(i).replace(/^card\./,"").replace(/^entities(?:\[[^\]]+\]|\.[^.]+\.[^.]+)\.?/,"").replace(/^target\.when_above/,"Target above").replace(/^target\.when_below/,"Target below").replace(/^baseline\.above/,"Baseline above").replace(/^baseline\.below/,"Baseline below").replace(/^target$/,"Target ordering").replace(/^bar/,"Bar").replace(/\.paint/g," Paint").replace(/_/g," ").replace(/\./g," \xB7 ").trim()||"Configuration"}function kc(i){var s,a,o,c;let e=[],t=new Set,r=new Set,n=[...(s=i==null?void 0:i.warnings)!=null?s:[],...(a=i==null?void 0:i.errors)!=null?a:[]].filter(l=>(l==null?void 0:l.code)==="history.marker.invalid");for(let[l,d]of[["warning",i==null?void 0:i.warnings],["error",i==null?void 0:i.errors]])for(let u of d!=null?d:[]){let h=(u==null?void 0:u.code)==="peak_marker.invalid_window"?"peak":(u==null?void 0:u.code)==="floor_marker.invalid_window"?"floor":null;if(h&&n.some(v=>v.path===`history.${h}`&&v.window===u.window&&(u.entity==null||u.entity===v.entity)))continue;let p=hr.includes(u==null?void 0:u.severity)?u.severity:l,f=(o=u==null?void 0:u.area)!=null?o:wc(u==null?void 0:u.path),b=_c(u!=null?u:{}),m=JSON.stringify([p,u==null?void 0:u.code,f,b]);if(u!=null&&u.entity&&r.has(m))continue;let y=JSON.stringify([p,u==null?void 0:u.code,u==null?void 0:u.path,u==null?void 0:u.entity,u==null?void 0:u.reference,u==null?void 0:u.reason,u==null?void 0:u.window,f,b]);t.has(y)||(t.add(y),u!=null&&u.entity||r.add(m),e.push({key:y,code:u==null?void 0:u.code,severity:p,entity:(c=u==null?void 0:u.entity)!=null?c:null,area:f,explanation:b}))}return e}function fr(){return Sc({id:"sbcp-message-list",className:"sbcp-messages",title:"Messages",hidden:!0,heading:'<span class="sbcp-messages-title">Messages</span><span class="sbcp-message-counts"></span>',panel:'<div class="sbcp-message-list" role="list" aria-label="Active messages"></div>'})}function Sc({id:i,className:e="",title:t="",heading:r=t,panel:n="",expanded:s=!1,hidden:a=!1}={}){let o=hi(i);return`<section class="sbcp-disclosure ${hi(e)}"${a?" hidden":""}>
    <button class="sbcp-disclosure-toggle" type="button" aria-expanded="${s}" aria-controls="${o}">
      ${r}<span class="sbcp-disclosure-chevron" aria-hidden="true"></span>
    </button>
    <div class="sbcp-disclosure-panel" id="${o}"${s?"":" hidden"}>${n}</div>
  </section>`}function Mc(i){if(!i||i._sbcpDisclosureButton)return;let e=i.querySelector(".sbcp-disclosure-toggle"),t=i.querySelector(".sbcp-disclosure-panel");!e||!t||(i._sbcpDisclosureButton=e,i._sbcpDisclosurePanel=t,i._sbcpDisclosureExpanded=e.getAttribute("aria-expanded")==="true",e.addEventListener("click",()=>{var r;i._sbcpDisclosureExpanded=!i._sbcpDisclosureExpanded,e.setAttribute("aria-expanded",String(i._sbcpDisclosureExpanded)),(r=e._sbcpDisclosureLabel)==null||r.call(e,i._sbcpDisclosureExpanded),t.hidden=!i._sbcpDisclosureExpanded}))}function pi(i){Mc(i)}function br(i,e){if(!i)return;pi(i);let t=i._sbcpDisclosureButton,r=i.querySelector(".sbcp-message-list"),n=i.querySelector(".sbcp-message-counts");if(!t||!r||!n)return;let s=kc(e);if(i.hidden=s.length===0,!s.length){i._sbcpMessageSignature="",r.replaceChildren(),n.replaceChildren();return}let a=JSON.stringify(s),o=Object.fromEntries(hr.map(d=>[d,s.filter(u=>u.severity===d).length])),c=hr.filter(d=>o[d]>0).map(d=>`${o[d]} ${d==="info"?"information":`${d}${o[d]===1?"":"s"}`}`).join(", ");t._sbcpMessageSummary=c,t._sbcpDisclosureLabel=d=>t.setAttribute("aria-label",`${c} ${d?"Hide":"Show"} messages`),t._sbcpDisclosureLabel(i._sbcpDisclosureExpanded),t.setAttribute("aria-expanded",String(i._sbcpDisclosureExpanded));let l=hr.map(d=>`<span class="sbcp-message-count" data-severity="${d}" aria-label="${d==="info"?"Information":d}: ${o[d]}">
    <span class="sbcp-message-icon" aria-hidden="true">${io(d)}</span><span>${o[d]}</span>
  </span>`).join("");n.innerHTML!==l&&(n.innerHTML=l),i._sbcpMessageSignature!==a&&(i._sbcpMessageSignature=a,r.innerHTML=s.map(d=>`<div class="sbcp-message" data-severity="${d.severity}" role="listitem">
    <span class="sbcp-message-icon" aria-hidden="true">${io(d.severity)}</span>
    <div class="sbcp-message-content">
      <div class="sbcp-message-area">${d.entity?`${hi(d.entity)} \xB7 `:""}${hi(d.area)}</div>
      <div class="sbcp-message-explanation">${hi(d.explanation)}</div>
    </div>
  </div>`).join(""))}var hr,xc,pr,Cn=L(()=>{hr=["info","warning","error"];xc=`
  .sbcp-disclosure { box-sizing: border-box; width: 100%; min-width: 0; }
  .sbcp-disclosure[hidden], .sbcp-disclosure-panel[hidden] { display: none !important; }
  .sbcp-disclosure-toggle {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    padding: 6px 8px;
    border: 0;
    border-radius: 6px;
    background: var(--secondary-background-color, transparent);
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .sbcp-disclosure-toggle:focus-visible {
    outline: 2px solid var(--primary-color, currentColor);
    outline-offset: 2px;
  }
  .sbcp-disclosure-panel { min-width: 0; }
  .sbcp-disclosure-chevron {
    flex: 0 0 8px;
    width: 8px;
    height: 8px;
    margin-left: auto;
    border-right: 2px solid currentColor;
    border-bottom: 2px solid currentColor;
    transform: rotate(45deg) translateY(-2px);
  }
  .sbcp-disclosure-toggle[aria-expanded="true"] .sbcp-disclosure-chevron {
    transform: rotate(225deg) translateY(-1px);
  }
`,pr=`${xc}
  .sbcp-messages {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    margin-top: 8px;
    color: var(--primary-text-color, inherit);
    font-family: var(--ha-font-family-body, Roboto, Noto, sans-serif);
    font-size: var(--ha-font-size-m, 14px);
    line-height: var(--ha-line-height-normal, 1.4);
  }
  .sbcp-messages .sbcp-disclosure-toggle { font-size: 12px; }
  .sbcp-messages-title {
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 12px;
    font-weight: 500;
  }
  .sbcp-message-counts {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-width: 0;
  }
  .sbcp-message-count {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .sbcp-message-count[data-severity="info"] { color: var(--info-color, var(--primary-color, currentColor)); }
  .sbcp-message-count[data-severity="warning"] { color: var(--warning-color, #e0a000); }
  .sbcp-message-count[data-severity="error"] { color: var(--error-color, #db4437); }
  .sbcp-message-icon { display: inline-flex; flex: 0 0 auto; width: 16px; height: 16px; }
  .sbcp-message-icon svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .sbcp-message > .sbcp-message-icon { transform: translateY(3px); }
  .sbcp-message-list { display: grid; gap: 6px; min-width: 0; padding: 6px 8px 0; }
  .sbcp-message-list[hidden] { display: none !important; }
  .sbcp-message {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr);
    gap: 4px 6px;
    min-width: 0;
    padding: 6px 8px;
    border-radius: 6px;
    background: var(--secondary-background-color, transparent);
  }
  .sbcp-message[data-severity="info"] .sbcp-message-icon { color: var(--info-color, var(--primary-color, currentColor)); }
  .sbcp-message[data-severity="warning"] .sbcp-message-icon { color: var(--warning-color, #e0a000); }
  .sbcp-message[data-severity="error"] .sbcp-message-icon { color: var(--error-color, #db4437); }
  .sbcp-message-content { min-width: 0; overflow-wrap: anywhere; word-break: break-word; }
  .sbcp-message-area { color: var(--secondary-text-color, inherit); font-size: 13px; }
  .sbcp-message-explanation { min-width: 0; overflow-wrap: anywhere; font-size: 12px; line-height: 1.4; }
  .sbcp-sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
  }
`});function fi(i,e){var r,n;let t=(n=(r=i.target)==null?void 0:r.closest)==null?void 0:n.call(r,"[data-sbcp-tooltip]");return t&&e.contains(t)?t:null}function yr(i){var t;if(!((t=i==null?void 0:i.ownerDocument)!=null&&t.createElement)||!i.addEventListener)return null;if(i[mr])return i[mr];let e=new Pn(i);return i[mr]=e,e}var mr,Cc,Pc,Pn,Rn=L(()=>{mr="__sbcpTooltipController",Cc=`
  .sbcp-tooltip {
    position: fixed;
    right: auto;
    bottom: auto;
    margin: 0;
    z-index: 2147483647;
    box-sizing: border-box;
    max-width: min(20rem, calc(100vw - 16px));
    padding: 6px 9px;
    border: 1px solid var(--divider-color, rgba(127,127,127,.45));
    border-radius: 5px;
    background: var(--primary-background-color, #fff);
    color: var(--primary-text-color, #222);
    box-shadow: 0 2px 10px rgba(0,0,0,.24);
    font: 12px/1.4 sans-serif;
    overflow-wrap: anywhere;
    pointer-events: none;
  }
  .sbcp-tooltip[hidden] { display: none; }
  @media (prefers-reduced-motion: reduce) {
    .sbcp-tooltip { transition: none; }
  }
`,Pc=0;Pn=class{constructor(e){var t,r;this.root=e,this.document=e.ownerDocument,this.window=this.document.defaultView,this.style=this.document.createElement("style"),this.style.textContent=Cc,this.tooltip=this.document.createElement("div"),this.tooltip.className="sbcp-tooltip",this.tooltip.id=`sbcp-tooltip-${++Pc}`,this.tooltip.setAttribute("role","tooltip"),this.usesTopLayer=typeof this.tooltip.showPopover=="function",this.usesTopLayer&&this.tooltip.setAttribute("popover","manual"),this.tooltip.hidden=!0,e.append(this.style,this.tooltip),this.observer=new this.window.MutationObserver(n=>{var s;if(this.trigger){if(!this.trigger.isConnected){this.hide();return}if(n.some(a=>a.type==="attributes"&&a.target===this.trigger)){let a=(s=this.trigger.getAttribute("data-sbcp-tooltip"))==null?void 0:s.trim();if(!a){this.hide();return}this.tooltip.textContent=a,this.position()}}}),this.observer.observe(e,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["data-sbcp-tooltip"]}),this.timer=null,this.trigger=null,this.destroyed=!1,this.onPointerOver=n=>{if(n.pointerType==="touch")return;let s=fi(n,e);!s||s.contains(n.relatedTarget)||this.schedule(s)},this.onPointerOut=n=>{if(n.pointerType==="touch")return;let s=fi(n,e);!s||s.contains(n.relatedTarget)||this.hide()},this.onFocusIn=n=>{let s=fi(n,e);s&&this.schedule(s)},this.onFocusOut=n=>{fi(n,e)&&this.hide()},this.onPointerDown=n=>{if(n.pointerType!=="touch")return;let s=fi(n,e);s&&this.trigger===s&&!this.tooltip.hidden?this.hide():s?this.show(s):this.hide()},this.onViewportChange=()=>this.position(),e.addEventListener("pointerover",this.onPointerOver),e.addEventListener("pointerout",this.onPointerOut),e.addEventListener("focusin",this.onFocusIn),e.addEventListener("focusout",this.onFocusOut),e.addEventListener("pointerdown",this.onPointerDown),(t=this.window)==null||t.addEventListener("resize",this.onViewportChange,{passive:!0}),(r=this.window)==null||r.addEventListener("scroll",this.onViewportChange,{passive:!0,capture:!0})}schedule(e){this.cancelTimer(),this.timer=this.window.setTimeout(()=>this.show(e),150)}cancelTimer(){this.timer!==null&&this.window.clearTimeout(this.timer),this.timer=null}show(e){var r;this.cancelTimer();let t=(r=e==null?void 0:e.getAttribute("data-sbcp-tooltip"))==null?void 0:r.trim();if(!t||!e.isConnected)return this.hide();this.trigger&&this.trigger!==e&&this.removeDescription(this.trigger),this.trigger=e,this.tooltip.textContent=t,this.tooltip.hidden=!1,this.usesTopLayer&&!this.tooltip.matches(":popover-open")&&this.tooltip.showPopover(),this.addDescription(e),this.position()}addDescription(e){var r;let t=new Set(((r=e.getAttribute("aria-describedby"))!=null?r:"").split(/\s+/).filter(Boolean));t.add(this.tooltip.id),e.setAttribute("aria-describedby",[...t].join(" "))}removeDescription(e){var r;let t=((r=e.getAttribute("aria-describedby"))!=null?r:"").split(/\s+/).filter(n=>n&&n!==this.tooltip.id);t.length?e.setAttribute("aria-describedby",t.join(" ")):e.removeAttribute("aria-describedby")}position(){var p,f,b,m;if(!this.trigger||this.tooltip.hidden)return;let e=this.trigger.getBoundingClientRect(),t=8,r=7;this.tooltip.style.visibility="hidden",this.tooltip.style.left="0px",this.tooltip.style.top="0px";let n=this.tooltip.getBoundingClientRect(),s=(f=(p=this.window)==null?void 0:p.innerWidth)!=null?f:this.document.documentElement.clientWidth,a=(m=(b=this.window)==null?void 0:b.innerHeight)!=null?m:this.document.documentElement.clientHeight,o=Math.max(t,Math.min((e.left+e.right-n.width)/2,s-n.width-t)),c=e.top-n.height-r,l=e.bottom+r,d,u;c>=t?(d=c,u="above"):l+n.height<=a-t?(d=l,u="below"):c>a-l?(d=Math.max(t,c),u="above"):(d=Math.min(l,a-n.height-t),u="below"),this.tooltip.dataset.placement=u;let h=this.usesTopLayer?{left:o,top:Math.max(t,d)}:this.toFixedContainingBlock(o,Math.max(t,d));this.tooltip.style.left=`${h.left}px`,this.tooltip.style.top=`${h.top}px`,this.tooltip.style.visibility="visible"}toFixedContainingBlock(e,t){let r=this.tooltip.offsetParent;if(!r)return{left:e,top:t};let n=r.getBoundingClientRect(),s=n.width&&r.offsetWidth?n.width/r.offsetWidth:1,a=n.height&&r.offsetHeight?n.height/r.offsetHeight:1;return{left:(e-n.left)/s-r.clientLeft+r.scrollLeft,top:(t-n.top)/a-r.clientTop+r.scrollTop}}hide(){this.cancelTimer(),this.trigger&&this.removeDescription(this.trigger),this.trigger=null,this.usesTopLayer&&this.tooltip.matches(":popover-open")&&this.tooltip.hidePopover(),this.tooltip.hidden=!0,this.tooltip.textContent="",this.tooltip.style.visibility=""}destroy(){var e,t;this.destroyed||(this.destroyed=!0,this.hide(),this.root.removeEventListener("pointerover",this.onPointerOver),this.root.removeEventListener("pointerout",this.onPointerOut),this.root.removeEventListener("focusin",this.onFocusIn),this.root.removeEventListener("focusout",this.onFocusOut),this.root.removeEventListener("pointerdown",this.onPointerDown),(e=this.window)==null||e.removeEventListener("resize",this.onViewportChange),(t=this.window)==null||t.removeEventListener("scroll",this.onViewportChange,!0),this.observer.disconnect(),this.tooltip.remove(),this.style.remove(),delete this.root[mr])}}});function gr(){return[{from:"0%",to:"33%",color:"#4CAF50"},{from:"33%",to:"75%",color:"#FF9800"},{from:"75%",to:"100%",color:"#F44336"}]}function Rc(){return[{pos:0,color:"#4CAF50"},{pos:50,color:"#FF9800"},{pos:100,color:"#F44336"}]}function ro(){return{fill_style:"solid",color:Tn,solid_fill:!1,opacity:100,segments:gr(),gradient_stops:Rc()}}var Tn,In=L(()=>{Tn="var(--accent-color, #4a9eff)"});function no(i,e){var t=e[typeof i=="string"?i.toUpperCase():i];return typeof t=="number"?t:1}function so(i,e,t){if(i){var r=i.toLowerCase().split(/[-_]/),n=r[0],s=n,a;if(r[1]&&r[1].length===4?(s+="_"+r[1],a=r[2]):a=r[1],a||(a=e[s]||e[n]),a)return no(a.match(/^\d+$/)?Number(a):a,t)}return 1}var ao=L(()=>{});var Tc,oo,lo=L(()=>{Tc={en:"US",hi:"IN",deva:"IN",te:"IN",mr:"IN",ta:"IN",gu:"IN",kn:"IN",or:"IN",ml:"IN",pa:"IN",bho:"IN",awa:"IN",as:"IN",mwr:"IN",mai:"IN",mag:"IN",bgc:"IN",hne:"IN",dcc:"IN",bn:"BD",beng:"BD",rkt:"BD",dz:"BT",tibt:"BT",tn:"BW",am:"ET",ethi:"ET",om:"ET",quc:"GT",id:"ID",jv:"ID",su:"ID",mad:"ID",ms_arab:"ID",he:"IL",hebr:"IL",jam:"JM",ja:"JP",jpan:"JP",km:"KH",khmr:"KH",ko:"KR",kore:"KR",lo:"LA",laoo:"LA",mh:"MH",my:"MM",mymr:"MM",mt:"MT",ne:"NP",fil:"PH",ceb:"PH",ilo:"PH",ur:"PK",pa_arab:"PK",lah:"PK",ps:"PK",sd:"PK",skr:"PK",gn:"PY",th:"TH",thai:"TH",tts:"TH",zh_hant:"TW",hant:"TW",sm:"WS",zu:"ZA",sn:"ZW",arq:"DZ",ar:"EG",arab:"EG",arz:"EG",fa:"IR",az_arab:"IR",dv:"MV",thaa:"MV"},oo=Tc});var Ic,co,uo=L(()=>{Ic={AG:0,ATG:0,28:0,AS:0,ASM:0,16:0,BD:0,BGD:0,50:0,BR:0,BRA:0,76:0,BS:0,BHS:0,44:0,BT:0,BTN:0,64:0,BW:0,BWA:0,72:0,BZ:0,BLZ:0,84:0,CA:0,CAN:0,124:0,CO:0,COL:0,170:0,DM:0,DMA:0,212:0,DO:0,DOM:0,214:0,ET:0,ETH:0,231:0,GT:0,GTM:0,320:0,GU:0,GUM:0,316:0,HK:0,HKG:0,344:0,HN:0,HND:0,340:0,ID:0,IDN:0,360:0,IL:0,ISR:0,376:0,IN:0,IND:0,356:0,JM:0,JAM:0,388:0,JP:0,JPN:0,392:0,KE:0,KEN:0,404:0,KH:0,KHM:0,116:0,KR:0,KOR:0,410:0,LA:0,LA0:0,418:0,MH:0,MHL:0,584:0,MM:0,MMR:0,104:0,MO:0,MAC:0,446:0,MT:0,MLT:0,470:0,MX:0,MEX:0,484:0,MZ:0,MOZ:0,508:0,NI:0,NIC:0,558:0,NP:0,NPL:0,524:0,PA:0,PAN:0,591:0,PE:0,PER:0,604:0,PH:0,PHL:0,608:0,PK:0,PAK:0,586:0,PR:0,PRI:0,630:0,PT:0,PRT:0,620:0,PY:0,PRY:0,600:0,SA:0,SAU:0,682:0,SG:0,SGP:0,702:0,SV:0,SLV:0,222:0,TH:0,THA:0,764:0,TT:0,TTO:0,780:0,TW:0,TWN:0,158:0,UM:0,UMI:0,581:0,US:0,USA:0,840:0,VE:0,VEN:0,862:0,VI:0,VIR:0,850:0,WS:0,WSM:0,882:0,YE:0,YEM:0,887:0,ZA:0,ZAF:0,710:0,ZW:0,ZWE:0,716:0,AE:6,ARE:6,784:6,AF:6,AFG:6,4:6,BH:6,BHR:6,48:6,DJ:6,DJI:6,262:6,DZ:6,DZA:6,12:6,EG:6,EGY:6,818:6,IQ:6,IRQ:6,368:6,IR:6,IRN:6,364:6,JO:6,JOR:6,400:6,KW:6,KWT:6,414:6,LY:6,LBY:6,434:6,OM:6,OMN:6,512:6,QA:6,QAT:6,634:6,SD:6,SDN:6,729:6,SY:6,SYR:6,760:6,MV:5,MDV:5,462:5},co=Ic});function An(i){return so(i,oo,co)}var ho=L(()=>{ao();lo();uo()});function wr(i){var t;if(typeof i!="string")return i;let e=i.trim().toLowerCase();return(t=Oc[e])!=null?t:i}function kr(i){let e=zt(i);if(!e)return!1;if(e.kind!=="rolling")return!0;let t=On(e.duration);return t<=yo&&(t<=Bt||t%He===0)}function zt(i){if(typeof i!="string")return null;let e=i.trim().toLowerCase(),t={today:["day",0],yesterday:["day",-1],this_week:["week",0],"this week":["week",0],previous_week:["week",-1],last_week:["week",-1],"last week":["week",-1],this_month:["month",0],"this month":["month",0],previous_month:["month",-1],last_month:["month",-1],"last month":["month",-1],this_year:["year",0],previous_year:["year",-1],last_year:["year",-1],"last year":["year",-1],quarterly:["quarter_hour",0],hourly:["hour",0],daily:["day",0],weekly:["week",0],monthly:["month",0],yearly:["year",0]},r=Object.prototype.hasOwnProperty.call(t,e)?t[e]:null;if(r)return r[1]===0?{kind:"calendar",period:r[0]}:{kind:"shifted_calendar",period:r[0],shift:{amount:-1,unit:r[0]}};let n=/^(\d+)(m|h|d|w)$/.exec(e);if(!n||!Number.isSafeInteger(Number(n[1]))||Number(n[1])<1)return null;let s={m:"minute",h:"hour",d:"day",w:"week"}[n[2]],a={amount:Number(n[1]),unit:s};return Number.isFinite(On(a))?{kind:"rolling",duration:a}:null}function $n(i,e){let t=i instanceof Date?i.getTime():typeof i=="number"?i:Date.parse(String(i!=null?i:""));if(!Number.isFinite(t))throw new TypeError(`${e} must be a valid timestamp`);return t}function Nc(i){try{return new Intl.DateTimeFormat("en-CA",{timeZone:i,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"})}catch(e){throw new TypeError(`Invalid IANA time zone: ${i}`)}}function bi(i,e,t){let r=Object.fromEntries(t.formatToParts(new Date(i)).filter(n=>n.type!=="literal").map(n=>[n.type,Number(n.value)]));return{year:r.year,month:r.month,day:r.day,hour:r.hour===24?0:r.hour,minute:r.minute,second:r.second}}function _r(i){return Date.UTC(i.year,i.month-1,i.day,i.hour,i.minute,i.second)}function Dc(i,e){return i.year===e.year&&i.month===e.month&&i.day===e.day&&i.hour===e.hour&&i.minute===e.minute&&i.second===e.second}function po(i,e){return _r(i)-_r(e)}function vr(i,e,t,{after:r=null,reference:n=null}={}){var l;let s=_r(i),a=new Set;for(let d=-36;d<=36;d+=6){let u=s+d*He,h=bi(u,e,t);a.add(_r(h)-u)}let o=[...a].map(d=>s-d).filter(d=>Dc(bi(d,e,t),i)).sort((d,u)=>d-u);if(o.length){if(Number.isFinite(r))return(l=o.find(d=>d>r))!=null?l:o.at(-1);if(Number.isFinite(n)){let d=o.filter(u=>u<=n);if(d.length)return d.at(-1)}return o[0]}let c=[...a].map(d=>s-d).map(d=>({candidate:d,local:bi(d,e,t)})).filter(({local:d})=>po(d,i)>=0).sort((d,u)=>po(d.local,u.local)||d.candidate-u.candidate);if(c.length)return c[0].candidate;throw new RangeError("Could not resolve local time in the configured time zone")}function fo(i,e){return new Date(Date.UTC(i,e,0)).getUTCDate()}function Fn(i,e,t){if(t==="quarter_hour"||t==="hour"||t==="day"||t==="week"){let r=t==="quarter_hour"?e*15:0,n=t==="hour"?e:0,s=t==="day"?e:t==="week"?e*7:0,a=new Date(Date.UTC(i.year,i.month-1,i.day,i.hour+n+s*24,i.minute+r,i.second));return{year:a.getUTCFullYear(),month:a.getUTCMonth()+1,day:a.getUTCDate(),hour:a.getUTCHours(),minute:a.getUTCMinutes(),second:a.getUTCSeconds()}}if(t==="month"){let r=i.year*12+(i.month-1)+e,n=Math.floor(r/12),s=(r%12+12)%12+1;return{...i,year:n,month:s,day:Math.min(i.day,fo(n,s))}}if(t==="year"){let r=i.year+e;return{...i,year:r,day:Math.min(i.day,fo(r,i.month))}}throw new TypeError(`Unsupported calendar unit: ${t}`)}function bo(i,e,t){let r={...i};if(e==="quarter_hour"&&(r.minute=Math.floor(r.minute/15)*15),e==="hour"&&(r.minute=0),(e==="quarter_hour"||e==="hour")&&(r.second=0),e==="day"&&(r.hour=0,r.minute=0,r.second=0),e==="week"){let n=new Date(Date.UTC(r.year,r.month-1,r.day)).getUTCDay(),s=t%7,a=(n-s+7)%7;Object.assign(r,Fn({...r,hour:0,minute:0,second:0},-a,"day"))}return e==="month"&&(r.day=1,r.hour=0,r.minute=0,r.second=0),e==="year"&&(r.month=1,r.day=1,r.hour=0,r.minute=0,r.second=0),r}function go(i,e){return Fn(i,1,e)}function Wc(i,e,t,r,n){return t==="quarter_hour"?i+900*1e3:t==="hour"?i+He:vr(go(e,t),r,n,{after:i})}function Ec(i,e=null,t=null){if(Number.isInteger(t)&&t>=0&&t<=6)return t;let r=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"].indexOf(String(e!=null?e:"").toLowerCase());if(r>=0)return r;if((e==null||e==="language")&&typeof i=="string"){try{let n=typeof Intl.Locale=="function"?new Intl.Locale(i):null;if(!n)return An(i)%7;let s=typeof n.getWeekInfo=="function"?n.getWeekInfo():n.weekInfo,a=s==null?void 0:s.firstDay;if(Number.isInteger(a)&&a>=1&&a<=7)return a%7}catch(n){}return An(i)%7}return 1}function Bc(i,e,t,r,n,s){return i==="rolling"?`rolling:${e}:${n}`:i==="calendar"?`calendar:${e}:${t}:${n}`:i==="shifted_calendar"?`shifted:${e}:${s.amount}:${s.unit}:${t}:${r}:${n}`:`absolute:${t}:${r}`}function vo(i,e={}){var p,f,b,m,y,v,g;if(!i||typeof i!="object")throw new TypeError("A time-window specification is required");let t=$n((p=e.now)!=null?p:Date.now(),"now"),r=e.timeZone;if(typeof r!="string"||!r.trim())throw new TypeError("timeZone must be an IANA time-zone name");let n=Nc(r),s=(f=e.locale)!=null?f:"en-US",a=Ec(s,e.firstWeekday,e.weekStartsOn),o=i.kind,c,l,d;if(o==="absolute"){if(c=$n(i.start,"start"),l=$n(i.end,"end"),l<=c)throw new RangeError("Absolute window end must be after start");d={kind:o,partial:l>t}}else if(o==="rolling"){let _=Number.isFinite(i.durationMs)?i.durationMs:On(i.duration);if(!Number.isFinite(_)||_<=0)throw new RangeError("Rolling duration must be positive");if(_%6e4!==0)throw new RangeError("Rolling duration must be a whole number of minutes");c=Math.floor(t/6e4)*6e4-_,l=t,d={kind:o,durationMs:_,partial:!1}}else if(o==="calendar"||o==="shifted_calendar"){let _=(b=i.period)!=null?b:i.unit;if(!$c.has(_))throw new TypeError(`Unsupported calendar period: ${_}`);let w=bi(t,r,n),k=bo(w,_,a),x=o==="shifted_calendar"?i.shift:{amount:0,unit:_};if(!x||!Number.isInteger(x.amount)||!Fc.has(x.unit))throw new TypeError("shift must contain an integer amount and supported calendar unit");let C=Fn(k,x.amount,x.unit);if(c=vr(C,r,n,{...o==="calendar"&&x.amount===0?{reference:t}:{}}),o==="calendar"&&x.amount===0)l=t;else if(_==="quarter_hour"||_==="hour")l=c+(_==="hour"?He:900*1e3);else{let S=go(C,_);l=vr(S,r,n,{after:c})}d={kind:o,period:_,shift:o==="shifted_calendar"?{...x}:null,weekStartsOn:_==="week"?a:null,partial:o==="calendar"&&x.amount===0}}else throw new TypeError(`Unsupported time-window kind: ${o}`);if(o==="calendar"&&l===c&&c===t&&(l+=1),!(l>c))throw new RangeError("Resolved time window must have a positive duration");let u=(m=i.period)!=null?m:i.unit,h=o==="calendar"||o==="shifted_calendar"?(()=>{let _=bo(bi(t,r,n),u,a),w=vr(_,r,n,{reference:t});return Wc(w,_,u,r,n)})():null;return{start:c,end:l,timeZone:r,interval:"[start,end)",cacheKey:Bc(o,(g=(v=(y=d.period)!=null?y:i.period)!=null?v:i.unit)!=null?g:d.durationMs,c,l,r,d.shift),semantics:{...d,future:!(o==="calendar"&&c===t&&l===t+1)&&(c>t||l>t),rolloverAt:h}}}function _o(i,e=Date.now()){var d,u,h,p;if(!i||!Number.isFinite(i.start)||!Number.isFinite(i.end)||i.end<=i.start||!Number.isFinite(e))throw new TypeError("A valid resolved window and current time are required");let t=f=>({mode:"invalid",reason:f,window:i});if(i.end-i.start>yo)return t(`History window exceeds the supported ${mo}-day limit`);if(i.end>e&&!(((d=i.semantics)==null?void 0:d.kind)==="calendar"&&i.start===e&&i.end===e+1))return t("Future history is not available");if(i.start>=e-Bt||((u=i.semantics)==null?void 0:u.kind)==="rolling"&&i.semantics.durationMs<=Bt)return i.start%6e4!==0||i.end!==e&&i.end%6e4!==0&&!(((h=i.semantics)==null?void 0:h.kind)==="calendar"&&i.end===e+1)?t("Recent historical window boundaries must be aligned to whole minutes"):{mode:"raw",window:i,raw:{start:i.start,end:i.end}};let r=Math.floor(e/He)*He,n=i.start;if(((p=i.semantics)==null?void 0:p.kind)==="rolling"){let f=i.semantics.durationMs;if(!Number.isFinite(f)||f%He!==0)return t("Long rolling windows must contain whole hours");n=r-f}let s=i.end===e,a=s?r:i.end;if(n%He!==0||a%He!==0)return t("Historical statistics require whole UTC-hour boundaries");if(a<=n)return t("Historical statistics require at least one complete hour");let o={start:n,end:a},c=s&&i.end>r?{start:r,end:i.end}:null;return{mode:"statistics",window:{...i,start:n,cacheKey:`${i.cacheKey}:statistics`,acquisition:{mode:"statistics",statistics:o,raw:c},semantics:{...i.semantics,acquisition:"statistics"}},statistics:o,raw:c}}function On(i){if(!i||typeof i!="object"||!Number.isFinite(i.amount)||i.amount<=0)return null;let e={millisecond:1,second:1e3,minute:6e4,hour:He,day:Bt,week:Ac};return e[i.unit]?i.amount*e[i.unit]:null}var He,Bt,Ac,mo,yo,$c,Fc,Oc,xr=L(()=>{ho();He=3600*1e3,Bt=24*He,Ac=7*Bt,mo=366,yo=mo*Bt,$c=new Set(["quarter_hour","hour","day","week","month","year"]),Fc=new Set(["quarter_hour","hour","day","week","month","year"]),Oc={"this week":"this_week",last_week:"previous_week","last week":"previous_week","this month":"this_month",last_month:"previous_month","last month":"previous_month","this year":"this_year",last_year:"previous_year","last year":"previous_year",yearly:"this_year",daily:"today",weekly:"this_week",monthly:"this_month"}});function Nn(i){if(typeof i!="string")return!1;let e=i.trim();return e?!zc.test(e)&&!Lc.test(e)&&!qc.test(e):!1}function ae(i,e=""){return Nn(i)?i.trim():e}var zc,Lc,qc,St=L(()=>{zc=/[;&{}<>"'\\\u0000-\u001f]/,Lc=/\/\*|\*\//,qc=/url\s*\(/i});function Ve(i){if(typeof i!="string")return null;let e=i.trim().toLowerCase();return Gc.includes(e)?e:null}function mi(i,e="easter_eggs"){return!!i&&Object.prototype.hasOwnProperty.call(i,e)}function wo({cardMode:i=null,dashboardMode:e=null,dashboardConflict:t=!1,defaultMode:r=Dn}={}){var s;let n=Ve(i);return n||(t?r:(s=Ve(e))!=null?s:r)}var Gc,Dn,Sr=L(()=>{Gc=Object.freeze(["never","random","always","forced"]),Dn="random"});function Ir(i){let e=i.opacity,t=J(e),r=Number.isFinite(t)&&t>=0&&t<=100,n={...i,opacity:r?t:100};return e!==void 0&&!r&&Object.defineProperty(n,$e,{value:e}),n}function So(i,e){let t=["peak_marker","floor_marker"].filter(r=>Object.prototype.hasOwnProperty.call(e!=null?e:{},r));t.length&&Object.defineProperty(i,Bn,{value:t})}function Pr(i){return typeof i=="string"&&i!==""?i:null}function Hc(i){return i==null||i===""?{entity:null,invalid:!1}:typeof i=="string"&&/^input_select\.[a-z0-9_]+$/i.test(i.trim())?{entity:i.trim(),invalid:!1}:{entity:null,invalid:!0}}function Mo(i){return i!=null&&i!==""&&typeof i!="string"}function de(i,e,t=null,r=null){let n={fixed:i!=null?i:null,entity:e!=null?e:null};Number.isFinite(t)&&(n.percent=t);let s=Pr(r);return s!==null&&(n.attribute=s),Mo(r)&&(n.attribute_invalid=!0),n}function be(i){return typeof i=="string"&&/^[a-z0-9_]+\.[a-z0-9_]+$/i.test(i.trim())}function ht(i){if(typeof i!="string")return null;let e=i.match(/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*%\s*$/);if(!e)return null;let t=parseFloat(e[1]);return Number.isFinite(t)?t:null}function J(i){if(typeof i=="number")return Number.isFinite(i)?i:null;if(typeof i=="string"){let e=i.trim();if(!e)return null;let t=Number(e);return Number.isFinite(t)?t:null}return null}function tt(i,e=null,t=null,r={}){var a,o,c,l,d;let{allowPercent:n=!1}=r,s=e!=null?e:de(t,null);if(i===void 0)return{...s};if(i===null)return de(null,null);if(typeof i=="object"&&!Array.isArray(i)){let u=(o=(a=i.fixed)!=null?a:i.value)!=null?o:null,h=i.entity,p=null,f=null,b=!1;if(h!=null&&h!=="")if(typeof h=="string")p=h.trim(),p&&!be(p)&&(p=null,b=!0);else if(h&&typeof h=="object"&&!Array.isArray(h)){let v=Object.keys(h),g=h.id,_=Object.prototype.hasOwnProperty.call(h,"attribute");typeof g!="string"||!be(g.trim())||_&&(typeof h.attribute!="string"||!h.attribute.trim())||v.some(w=>!["id","attribute"].includes(w))?b=!0:(p=g.trim(),_&&(f=h.attribute.trim()))}else b=!0;Object.prototype.hasOwnProperty.call(i,"attribute")&&(b=!0,p=null,f=null);let m=n?J(i.percent):null,y=de(u,p,m,f);return b&&(y.entity_invalid=!0),y}if(be(i))return de((l=(c=s.fixed)!=null?c:t)!=null?l:null,i,(d=s.percent)!=null?d:null);if(n){let u=ht(i);if(Number.isFinite(u))return de(null,null,u)}return de(i,null)}function Co(i,e){var r,n;let t={above:((r=e==null?void 0:e.peak_marker)==null?void 0:r.show)===!0?1:0,below:(((n=e==null?void 0:e.floor_marker)==null?void 0:n.show)===!0?1:0)+ci(e).length};return i.map(s=>{let a=s.valid&&t[s.lane]<4;return a&&(t[s.lane]+=1),{...s,accepted:a}})}function Po(i,e=null){if(!Array.isArray(i))return{markers:[],invalidList:i!==void 0};let t=i.map((r,n)=>{var D;if(!r||typeof r!="object"||Array.isArray(r))return{id:`generic-${n}`,index:n,valid:!1,accepted:!1,malformed:!0};let s=r.at,a=typeof s=="string"?s.trim():s,o=tt(a,null,null,{allowPercent:!0}),c=s&&typeof s=="object"&&s.entity!==void 0?o.entity:typeof a=="string"&&be(a)?a:null,l=o.entity_invalid===!0||c!=null&&c!==""&&!be(c),d=s&&typeof s=="object"&&s.fixed!==void 0&&s.fixed!==null&&J(s.fixed)===null,u=s&&typeof s=="object"&&Object.prototype.hasOwnProperty.call(s,"percent"),h=!!o.entity||J(o.fixed)!==null||Number.isFinite(o.percent),p=u?!Number.isFinite(o.percent)||o.percent<0||o.percent>100:Number.isFinite(o.percent)&&(o.percent<0||o.percent>100),f=s!=null&&!l&&!d&&h&&!p,b=r.lane===void 0?"below":r.lane,m=b==="above"||b==="below",y=["circle","diamond","triangle","chevron","arrow","pin"],v=r.shape===void 0||y.includes(r.shape),g=_i(r.direction),_=r.direction!==void 0&&!["inward","outward"].includes(typeof r.direction=="string"?r.direction.trim().toLowerCase():""),w=r.label&&typeof r.label=="object"&&!Array.isArray(r.label)?r.label:{},k=Tr(w),x=w.entity,C=x&&typeof x=="object"&&!Array.isArray(x)?x:null,S=typeof x=="string"?x.trim():typeof(C==null?void 0:C.id)=="string"?C.id.trim():"",T=C==null?void 0:C.attribute,M=x!=null&&x!==""&&!be(S)||C&&(Object.keys(C).some(F=>!["id","attribute"].includes(F))||Object.prototype.hasOwnProperty.call(C,"attribute")&&(typeof T!="string"||!T.trim()))||Object.prototype.hasOwnProperty.call(w,"attribute"),P=S&&be(S)&&!M?S:null,A=typeof r.show_marker=="boolean"?r.show_marker:!0;return{id:`generic-${n}`,index:n,source:{...o,entity:typeof o.entity=="string"?o.entity.trim():o.entity},lane:m?b:null,shape:v&&(D=r.shape)!=null?D:"circle",direction:g,invalidDirection:_,showMarker:A,invalidShowMarker:r.show_marker!==void 0&&typeof r.show_marker!="boolean",color:typeof r.color=="string"&&r.color.trim()?r.color:"#888888",label:{show:w.show===!0,text:k.label_text,entity:P,...Pr(T)!==null?{attribute:Pr(T)}:{},showValue:k.label_show_value,showUnit:k.label_show_unit,precision:k.label_precision,invalidShow:k.label_invalid_show,invalidText:k.label_invalid_text,invalidShowValue:k.label_invalid_show_value,invalidShowUnit:k.label_invalid_show_unit,invalidPrecision:k.label_invalid_precision,invalidPrecisionKey:k.label_precision_key,unsupportedUnit:k.label_unsupported_unit,invalidEntity:M},valid:f&&m,invalidSource:!f,invalidPercentage:p,invalidLane:!m,invalidShape:!v,accepted:!1}});return{markers:Co(t,e),invalidList:!1}}function Be(i,e=null){var r;let t=e!=null?e:{color:null};if(i===void 0)return{...t};if(i===null)return{color:null};if(typeof i=="string"&&(i={color:i}),typeof i=="object"&&!Array.isArray(i)){let n=Ce(i,"color")?i.color:(r=t.color)!=null?r:null;if(Object.prototype.hasOwnProperty.call(i,"paint")&&i.paint===null)return{color:n,paint:null};let s=Object.prototype.hasOwnProperty.call(i,"paint")&&i.paint!==void 0,a=t.paint;if(!s&&a===null&&!Ce(i,"color"))return{color:n,paint:null};if(!s&&!a)return{color:n};let o=ro(),c=a!=null?a:t.paint!==null&&t.color?{...o,color:t.color}:o,l=it({bar:{...s?{paint:i.paint}:{},...i.color!==void 0?{color:i.color}:{}}},{bar:{...c,paint:c}},{isCardScope:!1});return{color:s?l.paint.color:n,paint:l.paint,...l[Pe]?{[Pe]:l[Pe]}:{}}}return{color:i}}function yi(i){return i===!0?!0:i===!1?!1:null}function wi(i,e=null){var c,l,d,u,h;let t=e!=null&&e._normalized?e.target_above:e?wi(e):{legacy:!1},r=(l=(c=i==null?void 0:i.target)==null?void 0:c.when_above)==null?void 0:l.paint,n=(u=(d=i==null?void 0:i.target)==null?void 0:d.when_exceeded)==null?void 0:u.fill_color,s=(h=n!=null?n:i==null?void 0:i.above_target_color)!=null?h:void 0;if(r===void 0&&s===void 0)return{...t};if(r===void 0&&!s)return{paint:null,legacy:!0};let a=Be({...r!==void 0?{paint:r}:{paint:{}},...s!==void 0?{color:s}:{}},t),o=a[Pe];return{paint:a.paint,legacy:r===void 0,...o?{[Pe]:o.map(p=>({...p,...p.legacyPath?{legacyPath:n!=null?"target.when_exceeded.fill_color":"above_target_color"}:{}}))}:{}}}function ki(i,e=null){var s,a;if(i!=null&&i._normalized)return i.target_below;let t=e!=null&&e._normalized?e.target_below:e?ki(e):void 0,r=(a=(s=i==null?void 0:i.target)==null?void 0:s.when_below)==null?void 0:a.paint,n=Be(r===void 0?void 0:{paint:r},t?{paint:t.paint}:null);return{paint:n.paint,...n[Pe]?{[Pe]:n[Pe]}:{}}}function Ar(i,e){var s;let t=e==null?void 0:e.baseline,r=i==null?void 0:i.baseline,n={enabled:yi(t==null?void 0:t.enabled),at:t!=null&&t.at?{...t.at}:de(null,null),above:Be(void 0,t==null?void 0:t.above),below:Be(void 0,t==null?void 0:t.below)};return r===void 0?n:r===null?{enabled:null,at:de(null,null),above:{color:null},below:{color:null}}:typeof r!="object"||Array.isArray(r)?{enabled:n.enabled,at:tt(r,n.at,null),above:n.above,below:n.below}:{enabled:(s=yi(r.enabled))!=null?s:n.enabled,at:tt(r.at,n.at,null,{allowPercent:!0}),above:Be(r.above,n.above),below:Be(r.below,n.below)}}function Vc(i,e=null){let t=[...i].sort((r,n)=>r.from-n.from);return t.map((r,n)=>{var a;let s=Number.isFinite(r.to)?r.to:null;return!Number.isFinite(s)&&n<t.length-1&&(s=t[n+1].from),!Number.isFinite(s)&&Number.isFinite(e)&&(s=e),{from:r.from,to:s,color:r.color,label:(a=r.label)!=null?a:null}})}function gi(i){if(!Array.isArray(i))return null;let e=i.filter(t=>Number.isFinite(t==null?void 0:t.from)&&(t==null?void 0:t.color)).map(t=>{var r;return{from:t.from,to:Number.isFinite(t==null?void 0:t.to)?t.to:null,color:t.color,label:(r=t.label)!=null?r:null}});return Vc(e,100)}function ko(i,e=null){var r;if(i===void 0)return{value:null,issue:null};if(i===null)return{value:null,issue:"malformed"};if(i&&typeof i=="object"&&!Array.isArray(i)){if(i.entity!==void 0&&i.entity!==null&&i.entity!=="")return{value:null,issue:"entity"};if(Object.prototype.hasOwnProperty.call(i,"percent")){let s=J(i.percent);return Number.isFinite(s)?{value:de(null,null,s),issue:null}:{value:null,issue:"malformed"}}let n=J((r=i.fixed)!=null?r:i.value);return Number.isFinite(n)?{value:de(n,null),issue:null}:{value:null,issue:"malformed"}}if(typeof i=="string"){let n=i.trim();if(be(n))return{value:null,issue:"entity"};if(n.includes("%")){let s=ht(n);return Number.isFinite(s)?{value:de(null,null,s),issue:null}:{value:null,issue:"malformed_percent"}}}let t=J(i);return Number.isFinite(t)?e==="percent"?{value:de(null,null,t),issue:null}:{value:de(t,null),issue:null}:{value:null,issue:"malformed"}}function Mt(i,e={}){if(!Array.isArray(i))return null;let{legacySegmentSpace:t=null}=e,r=i.map(n=>{var o,c;let s=(n==null?void 0:n.from)===void 0?{value:null,issue:"malformed"}:ko(n.from,t),a=(n==null?void 0:n.to)===void 0?{value:null,issue:null}:n.to===null?{value:null,issue:null}:ko(n.to,t);return n!=null&&n.color?{from:s.value,to:a.value,invalidBoundary:(o=s.issue)!=null?o:a.issue,color:n.color,label:(c=n.label)!=null?c:null}:null}).filter(Boolean);return r.map((n,s)=>{var o;let a=r.slice(s+1).find(c=>!c.invalidBoundary);return{from:n.from?{...n.from}:null,to:n.to?{...n.to}:a!=null&&a.from?{...a.from}:null,...n.invalidBoundary?{invalidBoundary:n.invalidBoundary}:{},color:n.color,label:(o=n.label)!=null?o:null}})}function Rr(i,e,t,r){var b,m,y,v,g,_,w,k,x,C,S,T;let n=e==null?void 0:e.scale,s=i==null?void 0:i.scale,a=`${t}_entity`,o=n==null?void 0:n[t],c=o?Object.prototype.hasOwnProperty.call(o,"fixed_explicit")?de((m=(b=o.fixed)!=null?b:o.value)!=null?m:null,(y=o.entity)!=null?y:null,(v=o.percent)!=null?v:null,o.attribute):tt(o):de((g=e==null?void 0:e[t])!=null?g:r,(_=e==null?void 0:e[a])!=null?_:null),l=o?o.fixed_explicit!==!1&&o.fixed!==null&&o.fixed!==void 0:(e==null?void 0:e[t])!==null&&(e==null?void 0:e[t])!==void 0,d=(M,P)=>(Object.defineProperty(M,"fixed_explicit",{value:P}),M);if((s==null?void 0:s[t])!==void 0){let M=s[t],P=be(M)?l:typeof M=="object"&&M!==null?((w=M.fixed)!=null?w:M.value)!==null&&((k=M.fixed)!=null?k:M.value)!==void 0:M!==null;return d(tt(s[t],c,r),P)}let u=i[a],h=u!=null,p=(C=(x=i[t])!=null?x:h?null:c.fixed)!=null?C:c.entity?null:r,f=(S=u!=null?u:c.entity)!=null?S:null;return d(de(p,f,(T=c.percent)!=null?T:null,c.attribute),i[t]!==null&&i[t]!==void 0||!h&&l)}function $r(i,e){var o,c;let t=(o=i==null?void 0:i.scale)==null?void 0:o.direction,r=(c=e==null?void 0:e.scale)==null?void 0:c.direction,n=l=>l==="normal"||l==="reverse",s=t!==void 0,a=n(t)?t:n(r)?r:"normal";return{min:Rr(i,e,"min",0),max:Rr(i,e,"max",100),direction:a,...s&&!n(t)?{direction_invalid:!0}:{}}}function zn(i){switch(i){case"solid":return"single";case"gradient":return"gradient";case"bands":return"severity";case"soft_bands":return"severity";case"band_gradient":return"severity_gradient";default:return null}}function Gt(i){switch(i){case"single":return"solid";case"gradient":return"gradient";case"severity":return"bands";case"severity_gradient":return"band_gradient";default:return null}}function Ce(i,e){return i!=null&&Object.prototype.hasOwnProperty.call(i,e)}function Uc(i){return[Ce(i,"color")?i.color:void 0,Ce(i==null?void 0:i.bar,"color")?i.bar.color:void 0].some(t=>t!=null)}function Gn(i,e){return e.reduce((t,r)=>t==null?void 0:t[r],i)}function Pt(i){return i!==null&&typeof i=="object"&&!Array.isArray(i)}function Mr(i){return Nn(i)}function Ro(i,e){switch(i){case"color":return Mr(e);case"fill_style":return["solid","gradient","bands","soft_bands","band_gradient"].includes(e);case"solid_fill":return typeof e=="boolean";case"segments":{if(!Array.isArray(e))return!1;let t=Mt(e);return t.length===e.length&&t.every(r=>!r.invalidBoundary&&Mr(r.color))}case"gradient_stops":return Array.isArray(e)&&e.every(t=>{var n;let r=(n=ht(t==null?void 0:t.pos))!=null?n:J(t==null?void 0:t.pos);return Pt(t)&&Number.isFinite(r)&&r>=0&&r<=100&&Mr(t.color)});default:return!1}}function Wn(i,e){var r;let t=i;for(let n of(r=vi[e])!=null?r:[]){let s=Gn(i,n);if(s===void 0)continue;let a=n.at(-1)==="severity"&&Array.isArray(s)?gi(s):null;(n.at(-1)==="color_mode"?Gt(s)!==null:n.at(-1)==="severity"?a!==null&&a.length===s.length&&a.every(c=>Mr(c.color)):Ro(e,s))||(t===i&&(t={...i,bar:{...i==null?void 0:i.bar}},Ce(i==null?void 0:i.bar,Ct)&&Object.defineProperty(t.bar,Ct,{value:i.bar[Ct]})),n.length===1?delete t[n[0]]:delete t.bar[n[1]])}return t}function En(i,e=i){var s;let t=(s=i==null?void 0:i.bar)==null?void 0:s.paint,r=[],n={};if(Ce(i==null?void 0:i.bar,Ct)||t===void 0)return{config:i,paint:t,diagnostics:r,overrides:n};if(!Pt(t))return r.push({kind:"invalid",property:null,input:t}),{config:i,paint:null,diagnostics:r,overrides:n};for(let a of Object.keys(vi)){if(!Ce(t,a)||t[a]===void 0)continue;if(!Ro(a,t[a])){r.push({kind:"invalid",property:a,input:t[a]}),i=Wn(i,a);continue}n[a]=t[a];let o=vi[a].find(c=>Gn(e,c)!=null);o&&r.push({kind:"legacy_conflict",property:a,legacyPath:o.join(".")})}return{config:{...i,bar:{...i==null?void 0:i.bar,...n}},paint:t,diagnostics:r,overrides:n}}function jc(i,e,t){let r={};for(let[n,s]of Object.entries(vi))if(Ce(e,n))r[n]=`bar.paint.${n}`;else{let a=s.find(o=>Gn(i,o)!=null);a&&(r[n]=a.join("."))}return Pt(t)&&Ce(t,"preset")&&t.preset!==void 0&&(r.preset="bar.paint.preset"),Pt(t)&&Ce(t,"opacity")&&t.opacity!==void 0&&(r.opacity="bar.paint.opacity"),r}function Tt(i){i=En(i).config;let e=i==null?void 0:i.bar,t=[[i,"color_mode"],[e,"color_mode"],[e,"fill_style"],[i,"severity"],[i,"segments"],[e,"segments"],[i,"gradient_stops"],[e,"gradient_stops"],[e,"solid_fill"]];return{color:Uc(i),paint:t.some(([r,n])=>Ce(r,n))}}function Lt(i=null,e=null){var s,a,o,c,l,d;let t=(s=i==null?void 0:i.fill_style)!=null?s:null,r=(o=(a=i==null?void 0:i.color_mode)!=null?a:e)!=null?o:null,n=(l=(c=zn(t))!=null?c:r)!=null?l:"severity";return{fill_style:(d=t!=null?t:Gt(n))!=null?d:"bands",color_mode:n}}function Hn(i,e,t,r,{scopeExplicitness:n=null,inheritedExplicitness:s=null,isCardScope:a=!1}={}){let o=(n==null?void 0:n.color)===!0&&n.paint!==!0,c=(s==null?void 0:s.paint)===!0;return o&&(a||!c)?Lt({fill_style:"solid"},null):(i==null?void 0:i.fill_style)!==void 0||(i==null?void 0:i.color_mode)!==void 0||e.color_mode!==void 0?Lt(i,e.color_mode):(t==null?void 0:t.fill_style)!==void 0||(t==null?void 0:t.color_mode)!==void 0||(r==null?void 0:r.color_mode)!==void 0?Lt(t,r==null?void 0:r.color_mode):Lt(null,null)}function Vn(i){return Array.isArray(i)?i.map(e=>{if(!e||typeof e!="object"||Array.isArray(e))return e;let t=ht(e.pos),r=Number.isFinite(t)?t:J(e.pos);return{...e,pos:Number.isFinite(r)?r:e.pos}}):i!=null?i:null}function Un(i,e=null){var r,n,s,a;let t=e?{show:(r=e.show)!=null?r:!1,color:(n=e.color)!=null?n:"#ffffff"}:{show:!1,color:"#ffffff"};return i===void 0?{...t}:typeof i=="boolean"?{show:i,color:"#ffffff"}:i&&typeof i=="object"&&!Array.isArray(i)?{show:(s=i.show)!=null?s:t.show,color:(a=i.color)!=null?a:t.color}:{...t}}function it(i,e,t={}){var A,D,F,$,R,I,N,E,B,j,U,q,H,Q,he,me,ye,oe,fe,we,Re,Te,Se,O,Ie,ke,le,pe;let r=(A=t.scopeExplicitness)!=null?A:Tt(i),n=(F=(D=t.inheritedExplicitness)!=null?D:e==null?void 0:e[Ln])!=null?F:Tt(e),s=($=t.isCardScope)!=null?$:e==null,a=(R=t.rawConfig)!=null?R:i,o=En(i,a),c=En(e);i=o.config,e=c.config;for(let re of o.diagnostics)re.kind==="invalid"&&re.property!==null&&(e=Wn(e,re.property));let l=e==null?void 0:e.bar,d=i==null?void 0:i.bar,u=Ce(l,Ct)?l[Ct]:["percent","scale"].includes(l==null?void 0:l.segment_space)?l.segment_space:null,h=["percent","scale"].includes(d==null?void 0:d.segment_space)?d.segment_space:u,p=d==null?void 0:d.segments,f=i.segments,b=i.severity,m=(I=l==null?void 0:l.segments)!=null?I:null,y=(N=e==null?void 0:e.segments)!=null?N:null,v=(E=e==null?void 0:e.severity)!=null?E:null,g=null,_=(l==null?void 0:l.segment_space)==="percent"||(l==null?void 0:l.segment_space)==="scale"?l.segment_space:null;p!=null?(_=h,g=Mt(p,{legacySegmentSpace:_})):f!=null?g=Mt(f):b!=null?(g=gi(b),_="percent"):m!=null?g=Ce(c.overrides,"segments")?Mt(m,{legacySegmentSpace:u}):m.map(re=>({...re})):y!=null?g=Mt(y):v!=null&&(g=gi(v),_="percent");let w=i!=null&&i.target&&typeof i.target=="object"&&!Array.isArray(i.target)?(B=i.target.when_exceeded)==null?void 0:B.fill_color:void 0,k=e!=null&&e.target&&typeof e.target=="object"&&!Array.isArray(e.target)?(j=e.target.when_exceeded)==null?void 0:j.fill_color:void 0,x=Hn(d,i,l,e,{scopeExplicitness:r,inheritedExplicitness:n,isCardScope:s}),C={direction:["normal","reverse"].includes(d==null?void 0:d.direction)?d.direction:["normal","reverse"].includes(l==null?void 0:l.direction)?l.direction:"normal",...(d==null?void 0:d.direction)!==void 0&&!["normal","reverse"].includes(d.direction)?{direction_invalid:!0}:{},fill_style:x.fill_style,color_mode:x.color_mode,needle:Un(d==null?void 0:d.needle,l==null?void 0:l.needle),solid_fill:(q=(U=d==null?void 0:d.solid_fill)!=null?U:l==null?void 0:l.solid_fill)!=null?q:!1,color:(me=(he=(Q=(H=d==null?void 0:d.color)!=null?H:i.color)!=null?Q:l==null?void 0:l.color)!=null?he:e==null?void 0:e.color)!=null?me:"#4a9eff",gradient_stops:Vn((we=(fe=(oe=(ye=d==null?void 0:d.gradient_stops)!=null?ye:i.gradient_stops)!=null?oe:l==null?void 0:l.gradient_stops)!=null?fe:e==null?void 0:e.gradient_stops)!=null?we:null),severity:g,segments:g,segment_space:_,animated:(O=(Se=(Te=(Re=d==null?void 0:d.animated)!=null?Re:i.animated)!=null?Te:l==null?void 0:l.animated)!=null?Se:e==null?void 0:e.animated)!=null?O:!0,above_target_color:(pe=(le=(ke=(Ie=w!=null?w:i.above_target_color)!=null?Ie:l==null?void 0:l.above_target_color)!=null?ke:k)!=null?le:e==null?void 0:e.above_target_color)!=null?pe:null};Object.defineProperty(C,Ct,{value:h});let S=Pt(o.paint)&&Ce(o.paint,"opacity")&&o.paint.opacity!==void 0,T=l==null?void 0:l.paint,M=Ir({...Pt(T)?T:{},...Pt(o.paint)?o.paint:{},...Object.fromEntries(Object.keys(vi).map(re=>[re,C[re]])),opacity:S?o.paint.opacity:T==null?void 0:T.opacity});!S&&Ce(T,$e)&&Object.defineProperty(M,$e,{value:T[$e]}),S&&Ce(M,$e)&&o.diagnostics.push({kind:"invalid",property:"opacity",input:M[$e]});let P=a;for(let re of o.diagnostics)re.kind==="invalid"&&re.property!==null&&(P=Wn(P,re.property));return Object.defineProperty(M,qt,{value:jc(P,o.overrides,o.paint)}),C.paint=M,o.diagnostics.length&&Object.defineProperty(C,Pe,{value:o.diagnostics}),C}function jn(i){return Math.max(24,i)}function Kc(i,e="left"){let t=typeof i=="string"?i.trim().toLowerCase():"";return["left","above","inside","off","hero"].includes(t)?t:e}function Zc(i,e="medium"){let t=typeof i=="string"?i.trim().toLowerCase():"";return["small","medium","large"].includes(t)?t:e}function Yc(i){return Number.isFinite(i)?Math.min(112,Math.max(12,i)):null}function Fr(i,e){var p,f,b,m,y,v,g,_,w,k,x,C,S,T,M,P,A,D,F,$,R,I,N,E,B;let t=e==null?void 0:e.layout,r=i==null?void 0:i.layout,n=r==null?void 0:r.label,s=r==null?void 0:r.hero,a=t==null?void 0:t.label,o=t==null?void 0:t.hero,c=!e,l=(m=(b=(f=(p=r==null?void 0:r.height)!=null?p:i.height)!=null?f:t==null?void 0:t.height)!=null?b:e==null?void 0:e.height)!=null?m:38,d=(r==null?void 0:r.height)!==void 0||i._height_explicit===!0||!c&&i.height!==void 0||(t==null?void 0:t.height_explicit)===!0||(e==null?void 0:e._height_explicit)===!0,u=Kc((_=(g=(v=(y=n==null?void 0:n.position)!=null?y:i.label_position)!=null?v:a==null?void 0:a.position)!=null?g:t==null?void 0:t.label_position)!=null?_:e==null?void 0:e.label_position,"left"),h=u==="hero"?Yc((w=s==null?void 0:s.value_size)!=null?w:o==null?void 0:o.value_size):null;return{label:{position:u,width:(T=(S=(C=(x=(k=n==null?void 0:n.width)!=null?k:i.label_width)!=null?x:a==null?void 0:a.width)!=null?C:t==null?void 0:t.label_width)!=null?S:e==null?void 0:e.label_width)!=null?T:100},hero:{size:Zc((B=(E=(N=(I=(R=($=(F=(D=(A=(P=(M=s==null?void 0:s.size)!=null?M:n==null?void 0:n.hero_size)!=null?P:n==null?void 0:n.heroSize)!=null?A:i.hero_size)!=null?D:i.heroSize)!=null?F:o==null?void 0:o.size)!=null?$:a==null?void 0:a.hero_size)!=null?R:a==null?void 0:a.heroSize)!=null?I:t==null?void 0:t.hero_size)!=null?N:t==null?void 0:t.heroSize)!=null?E:e==null?void 0:e.hero_size)!=null?B:e==null?void 0:e.heroSize,"medium"),value_size:h},height:jn(l),height_explicit:d}}function Kn(i){if(i==null||i==="")return null;let e=J(i);return Number.isInteger(e)&&e>=0&&e<=20?e:null}function Or(i,e){var s,a,o,c,l,d,u,h;let t=e==null?void 0:e.formatting,r=i==null?void 0:i.formatting,n=(c=(o=(a=(s=r==null?void 0:r.decimal)!=null?s:i.decimal)!=null?a:t==null?void 0:t.decimal)!=null?o:e==null?void 0:e.decimal)!=null?c:null;return{decimal:Kn(n),unit:(h=(u=(d=(l=r==null?void 0:r.unit)!=null?l:i.unit)!=null?d:t==null?void 0:t.unit)!=null?u:e==null?void 0:e.unit)!=null?h:null}}function xo(i){let e=String(i!=null?i:"").trim().toLowerCase();return e==="triangle"||e==="diamond"?e:"diamond"}function _i(i){return(typeof i=="string"?i.trim().toLowerCase():"")==="outward"?"outward":"inward"}function Tr(i,e={}){var u,h,p;let t=i&&typeof i=="object"&&!Array.isArray(i)?i:{},r=Object.prototype.hasOwnProperty.call(t,"text"),n=r&&typeof t.text=="string"?t.text.replace(/\s+/g," ").trim():e.label_text,s=Object.prototype.hasOwnProperty.call(t,"precision"),a=Object.prototype.hasOwnProperty.call(t,"decimal"),o=s?t.precision:t.decimal,c=s||a,l=c?J(o):(u=e.label_precision)!=null?u:null,d=c&&o!==null&&o!==""&&!(Number.isInteger(l)&&l>=0);return{label_text:n!=null?n:null,label_show_value:typeof t.show_value=="boolean"?t.show_value:(h=e.label_show_value)!=null?h:!0,label_show_unit:typeof t.show_unit=="boolean"?t.show_unit:(p=e.label_show_unit)!=null?p:!0,label_precision:d?null:l,label_invalid_show:t.show!==void 0&&typeof t.show!="boolean",label_invalid_text:r&&typeof t.text!="string",label_invalid_show_value:t.show_value!==void 0&&typeof t.show_value!="boolean",label_invalid_show_unit:t.show_unit!==void 0&&typeof t.show_unit!="boolean",label_invalid_precision:d,label_precision_key:d?s?"precision":"decimal":void 0,label_unsupported_unit:Object.prototype.hasOwnProperty.call(t,"unit")}}function Cr(i){let e={};return i.label_text!==null&&i.label_text!==void 0&&(e.label_text=i.label_text),i.label_show_value===!1&&(e.label_show_value=!1),i.label_show_unit===!1&&(e.label_show_unit=!1),i.label_precision!==null&&i.label_precision!==void 0&&(e.label_precision=i.label_precision),i.label_invalid_text&&(e.label_invalid_text=!0),i.label_invalid_show_value&&(e.label_invalid_show_value=!0),i.label_invalid_show_unit&&(e.label_invalid_show_unit=!0),i.label_invalid_show&&(e.label_invalid_show=!0),i.label_invalid_precision&&(e.label_invalid_precision=!0),i.label_invalid_precision&&i.label_precision_key&&(e.label_precision_key=i.label_precision_key),i.label_unsupported_unit&&(e.label_unsupported_unit=!0),e}function To(i){return i!==void 0&&!["inward","outward"].includes(typeof i=="string"?i.trim().toLowerCase():"")}function Xc(i){let e=i==null?void 0:i.target;if(e&&typeof e=="object"&&Object.prototype.hasOwnProperty.call(e,"at"))return tt(e.at,null,null,{allowPercent:!0});if(e!=null&&typeof e!="object"||(i==null?void 0:i.target_entity)!==void 0)return de(typeof e=="object"?null:e,i==null?void 0:i.target_entity)}function Rt(i,e){var h,p,f,b,m,y,v,g,_,w,k,x,C,S,T,M,P,A,D,F,$,R,I,N,E,B,j,U,q,H,Q,he,me,ye,oe,fe,we;let t=e==null?void 0:e.target_marker,r=i==null?void 0:i.target,n=e!=null&&e.target&&typeof e.target=="object"&&!Array.isArray(e.target)?null:(h=e==null?void 0:e.target)!=null?h:null,s=t?{...t,shape:xo(t.shape),direction:_i(t.direction)}:{enabled:null,source:de(null,null),color:(p=e==null?void 0:e.target_color)!=null?p:"#888",show_label:(f=e==null?void 0:e.show_target_label)!=null?f:!1,...Cr(Tr((b=e==null?void 0:e.target)==null?void 0:b.label)),label_decimal:(w=(_=(y=(m=e==null?void 0:e.target)==null?void 0:m.label)==null?void 0:y.precision)!=null?_:(g=(v=e==null?void 0:e.target)==null?void 0:v.label)==null?void 0:g.decimal)!=null?w:null,shape:"diamond",direction:"inward"};if(r&&typeof r=="object"&&!Array.isArray(r)){let Re=Tr(r.label,s),Te={enabled:(x=(k=yi(r.enabled))!=null?k:s.enabled)!=null?x:null,source:tt(r.at,r.at===void 0?s.source:null,null,{allowPercent:!0}),color:(S=(C=r.color)!=null?C:i.target_color)!=null?S:s.color,show_label:(P=(M=(T=r.label)==null?void 0:T.show)!=null?M:i.show_target_label)!=null?P:s.show_label,shape:Object.prototype.hasOwnProperty.call(r,"shape")?xo(r.shape):s.shape,direction:Object.prototype.hasOwnProperty.call(r,"direction")?_i(r.direction):s.direction,...To(r.direction)?{direction_invalid:!0}:{},...Cr(Re)},Se=Re.label_precision;return Se!=null&&(Te.label_decimal=Se,Te.label_precision=Se),Te}let a=(R=($=(D=i.target)!=null?D:(A=s.source)==null?void 0:A.fixed)!=null?$:(F=s.source)==null?void 0:F.value)!=null?R:n,o=(B=(E=(N=i.target_entity)!=null?N:(I=s.source)==null?void 0:I.entity)!=null?E:e==null?void 0:e.target_entity)!=null?B:null,c=i.target===void 0&&i.target_entity===void 0&&(U=(j=s.source)==null?void 0:j.percent)!=null?U:null,l=i.target===void 0&&i.target_entity===void 0&&(H=(q=s.source)==null?void 0:q.attribute)!=null?H:null,d={enabled:(Q=s.enabled)!=null?Q:null,source:de(a,o,c,l),color:(ye=(me=(he=i.target_color)!=null?he:s.color)!=null?me:e==null?void 0:e.target_color)!=null?ye:"#888",show_label:(we=(fe=(oe=i.show_target_label)!=null?oe:s.show_label)!=null?fe:e==null?void 0:e.show_target_label)!=null?we:!1,shape:s.shape,direction:s.direction,...Cr(s)},u=d.label_precision;return u!=null&&(d.label_decimal=u),d}function Zn(i,e=null){var o,c,l,d,u,h,p;let t=e!=null&&e._normalized?e.target_directions:e?Zn(e):null,r=Xc(i),n=i==null?void 0:i.target,s=r!==void 0,a={};for(let f of["above","below"]){let b=n==null?void 0:n[`when_${f}`],m=b&&Object.prototype.hasOwnProperty.call(b,"at"),y=m?tt(b.at,null,null,{allowPercent:!0}):s?r:(c=(o=t==null?void 0:t[f])==null?void 0:o.source)!=null?c:de(null,null),v=(d=(l=t==null?void 0:t[f])==null?void 0:l.marker)!=null?d:Rt({},null);v=Rt(i,{target_marker:v}),v=Rt({target:(u=b==null?void 0:b.marker)!=null?u:{}},{target_marker:v}),delete v.source;let g=m?`target.when_${f}.at`:s?"target.at":(p=(h=t==null?void 0:t[f])==null?void 0:h.sourcePath)!=null?p:"target.at";a[f]={source:y,marker:v,sourcePath:g,sourceScope:m||s?"local":t?"inherited":"default"}}return a}function Jc(i,e){let t=i==null?void 0:i[e];return t&&typeof t=="object"&&!Array.isArray(t)?t:null}function Qc(i,e){var s,a,o;let t=i==null?void 0:i.label,r=t&&typeof t=="object"&&!Array.isArray(t),n=Tr(t,e);return{show:r&&typeof t.show=="boolean"?t.show:(s=e.show_label)!=null?s:!1,text:n.label_text,invalidShow:n.label_invalid_show,showValue:n.label_show_value,showUnit:n.label_show_unit,precision:n.label_invalid_precision?null:(o=(a=n.label_precision)!=null?a:e.label_decimal)!=null?o:null,invalidText:n.label_invalid_text,invalidShowValue:n.label_invalid_show_value,invalidShowUnit:n.label_invalid_show_unit,invalidPrecision:n.label_invalid_precision,precisionKey:n.label_precision_key,unsupportedUnit:n.label_unsupported_unit}}function Io(i,e,t,r={}){var C,S,T,M,P,A,D,F,$;let{legacy:n=!1,defaultColor:s="#888888"}=r,a=e==null?void 0:e[`${t}_marker`],o=Jc(i,t),c=a!=null?a:{show:n&&(C=e==null?void 0:e.show_peak)!=null?C:!1,color:n&&(S=e==null?void 0:e.peak_color)!=null?S:s,show_label:!1,label_decimal:null,label_text:null,label_show_value:!0,label_show_unit:!0,label_precision:null,window:"today",window_spec:zt("today"),direction:"inward"},l=o&&Object.prototype.hasOwnProperty.call(o,"reset"),d=o&&Object.prototype.hasOwnProperty.call(o,"window"),u=o&&Object.prototype.hasOwnProperty.call(o,"window_entity"),h=d?o.window:l?o.reset:(T=c.window)!=null?T:"today",p=!d&&l&&typeof h=="string"&&h.trim().toLowerCase()==="never"?"today":typeof h=="string"?h.trim().toLowerCase():h,f=wr(p),b=kr(f)?zt(f):null,m=!d&&l&&!b,y=u?o.window_entity:c.window_entity,v=Hc(y),g=o==null?void 0:o.label,_=Qc(o,c),w={show:(A=(P=(M=o==null?void 0:o.enabled)!=null?M:n?i.show_peak:void 0)!=null?P:c.show)!=null?A:!1,color:($=(F=(D=o==null?void 0:o.color)!=null?D:n?i.peak_color:void 0)!=null?F:c.color)!=null?$:s,direction:o&&Object.prototype.hasOwnProperty.call(o,"direction")?_i(o.direction):_i(c.direction),...To(o==null?void 0:o.direction)?{direction_invalid:!0}:{},window:f,window_spec:b,...v.entity?{window_entity:v.entity}:u||c.window_entity_invalid?{window_entity:null}:{},...v.invalid||!u&&c.window_entity_invalid?{window_entity_invalid:!0}:{},...!b||!d&&!l&&c.window_invalid?{window_invalid:!0}:{},...m?{window_invalid_source:"reset"}:{}},k=a&&(Object.prototype.hasOwnProperty.call(a,"show_label")||Object.prototype.hasOwnProperty.call(a,"label_decimal")||Object.prototype.hasOwnProperty.call(a,"label_text")||Object.prototype.hasOwnProperty.call(a,"label_show_value")||Object.prototype.hasOwnProperty.call(a,"label_show_unit")||Object.prototype.hasOwnProperty.call(a,"label_precision"));return(t==="floor"||l||d||u||v.entity||g!==void 0||k)&&(w.show_label=_.show,w.label_decimal=_.precision),Object.assign(w,Cr({label_text:_.text,label_show_value:_.showValue===!0?void 0:_.showValue,label_show_unit:_.showUnit===!0?void 0:_.showUnit,label_precision:_.precision,label_invalid_text:_.invalidText,label_invalid_show:_.invalidShow,label_invalid_show_value:_.invalidShowValue,label_invalid_show_unit:_.invalidShowUnit,label_invalid_precision:_.invalidPrecision,label_precision_key:_.precisionKey,label_unsupported_unit:_.unsupportedUnit})),w}function Nr(i,e){return Io(i,e,"peak",{legacy:!0,defaultColor:"#888888"})}function Ao(i,e){return Io(i,e,"floor",{defaultColor:"#888888"})}function $o(i){for(let e of["peak","floor"]){if(!i[e]||typeof i[e]!="object"||Array.isArray(i[e]))continue;let{reset:t,...r}=i[e];i[e]={...r,window:i[`${e}_marker`].window}}}function Yn(i,e){var a,o,c,l,d,u;let t=i.entity,r={...i,_normalized:!0,entity:typeof t=="string"?t.trim():t,name:(a=i.name)!=null?a:null,icon:i.icon};if(t!=null&&t!==""&&(typeof t!="string"||!be(t))&&(r.entity_invalid=!0),So(r,i),i.attribute!==void 0){let h=Pr(i.attribute);h!==null?r.attribute=h:delete r.attribute,Mo(i.attribute)?r.attribute_invalid=!0:delete r.attribute_invalid}let n=(l=(c=(o=i.formatting)==null?void 0:o.decimal)!=null?c:i.decimal)!=null?l:null;n!=null&&n!==""&&Kn(n)===null&&(r.decimal_invalid=!0),r.layout=Fr(i,e),r.scale=$r(i,e),r.bar=it(i,e,{scopeExplicitness:Tt(i),inheritedExplicitness:(d=e==null?void 0:e[Ln])!=null?d:Tt(e),isCardScope:!1}),r.baseline=Ar(i,e),r.formatting=Or(i,e),r.target_marker=Rt(i,e),r.target_directions=Zn(i,e),r.target_above=wi(i,e),r.target_below=ki(i,e),r.peak_marker=Nr(i,e),r.floor_marker=Ao(i,e),$o(r);let s=i.markers===void 0?{markers:Co((u=e==null?void 0:e.generic_markers)!=null?u:[],r),invalidList:(e==null?void 0:e.generic_markers_invalid)===!0}:Po(i.markers,r);return r.generic_markers=s.markers,r.generic_markers_invalid=s.invalidList,r.min=r.scale.min.fixed,r.min_entity=r.scale.min.entity,r.max=r.scale.max.fixed,r.max_entity=r.scale.max.entity,r.height=r.layout.height,r.label_position=r.layout.label.position,r.label_width=r.layout.label.width,r.color_mode=r.bar.color_mode,r.fill_style=r.bar.fill_style,r.solid_fill=r.bar.solid_fill,r.color=r.bar.color,r.gradient_stops=r.bar.gradient_stops,r.severity=r.bar.severity,r.animated=r.bar.animated,r.above_target_color=r.bar.above_target_color,r.decimal=r.formatting.decimal,r.unit=r.formatting.unit,r.target=r.target_marker.source.fixed,r.target_entity=r.target_marker.source.entity,r.target_color=r.target_marker.color,r.show_target_label=r.target_marker.show_label,r.show_peak=r.peak_marker.show,r.peak_color=r.peak_marker.color,r}function Dr(i){var l,d,u,h;let e=Tt(i),t={title:"",label_position:"left",color_mode:"severity",color:"#4a9eff",animated:!0,show_peak:!1,peak_color:"#888888",target:null,target_entity:null,target_color:"#888",show_target_label:!1,above_target_color:null,baseline:null,decimal:null,gradient_stops:null,min:0,min_entity:null,max:100,max_entity:null,height:38,label_width:100,severity:[{from:0,to:33,color:"#4CAF50"},{from:33,to:75,color:"#FF9800"},{from:75,to:100,color:"#F44336"}],...i};t._height_explicit=((l=i==null?void 0:i.layout)==null?void 0:l.height)!==void 0||(i==null?void 0:i.height)!==void 0;let r=t.entities;t.entity&&r==null&&(r=[{entity:t.entity,...t.attribute!==void 0?{attribute:t.attribute}:{},...t.name!==void 0?{name:t.name}:{}}]);let n=r!=null&&!Array.isArray(r);t.entities=(Array.isArray(r)?r:[]).map(p=>typeof p=="string"?{entity:p}:p&&typeof p=="object"&&!Array.isArray(p)?p:{entity:null});let s={...t,_normalized:!0};if(Object.prototype.hasOwnProperty.call(i!=null?i:{},"easter_eggs")){let p=Ve(i.easter_eggs);p?s.easter_eggs=p:s.easter_eggs_invalid=!0}let a=i==null?void 0:i.dashboard_settings;if(a&&typeof a=="object"&&!Array.isArray(a)){if(s.dashboard_settings={...a},Object.prototype.hasOwnProperty.call(a,"easter_eggs")){let p=Ve(a.easter_eggs);p?s.dashboard_settings.easter_eggs=p:s.dashboard_settings_easter_eggs_invalid=!0}}else a!==void 0&&(s.dashboard_settings_invalid=!0);So(s,i),Object.defineProperty(s,Ln,{value:e,enumerable:!1});let o=(h=(u=(d=t.formatting)==null?void 0:d.decimal)!=null?u:t.decimal)!=null?h:null;o!=null&&o!==""&&Kn(o)===null&&(s.decimal_invalid=!0),s.entities_invalid=n,s.layout=Fr(t,null),s.scale=$r(i,null),s.bar=it(t,null,{rawConfig:i,scopeExplicitness:e,inheritedExplicitness:null,isCardScope:!0}),s.baseline=Ar(t,null),s.formatting=Or(t,null),s.target_marker=Rt(t,null),s.target_directions=Zn(i,null),s.target_above=wi(t),s.target_below=ki(t),s.peak_marker=Nr(t,null),s.floor_marker=Ao(t,null),$o(s);let c=Po(t.markers,s);return s.generic_markers=c.markers,s.generic_markers_invalid=c.invalidList,s.entities=t.entities.map(p=>Yn(p,s)),s}var Bn,$e,Pe,qt,Ln,Ct,qn,vi,Ue=L(()=>{Et();In();xr();St();Sr();Bn=Symbol.for("sensor-bar-card-plus.unsupported-extrema-aliases"),$e=Symbol.for("sensor-bar-card-plus.invalid-paint-opacity"),Pe=Symbol.for("sensor-bar-card-plus.bar-paint-diagnostics"),qt=Symbol.for("sensor-bar-card-plus.paint-property-sources");Ln=Symbol("sbcp.paintExplicitness"),Ct=Symbol("sbcp.explicitSegmentSpace");qn={color:[["bar","color"],["color"]],fill_style:[["bar","fill_style"],["bar","color_mode"],["color_mode"]],solid_fill:[["bar","solid_fill"]],segments:[["bar","segments"],["segments"],["severity"]],gradient_stops:[["bar","gradient_stops"],["gradient_stops"]]},vi=qn});function Xn(i,e=null){var s;if(!i)return{stateObj:null,value:void 0,found:!1,available:!1,attributeFound:!1};let t=!["unknown","unavailable"].includes(String((s=i.state)!=null?s:"").trim().toLowerCase());if(typeof e!="string"||e==="")return{stateObj:i,value:i.state,found:!0,available:t,attributeFound:!0};let r=i.attributes,n=r!=null&&Object.prototype.hasOwnProperty.call(r,e);return{stateObj:i,value:n?r[e]:void 0,found:!0,available:t,attributeFound:n}}function xi(i,e,t=null){let r=i==null?void 0:i.states,n=typeof e=="string"&&be(e)?e.trim():null,s=n&&r&&Object.prototype.hasOwnProperty.call(r,n)?r[n]:null;return Xn(s,t)}function Ht(i,e,t=null){let r=xi(i,e,t);if(!r.found||!r.available||!r.attributeFound)return null;let n=r.value,s=parseFloat(n);return Number.isFinite(s)?s:null}function Vt(i,e,t=null){let r=Ht(i,t);if(r!==null)return r;if(e==null||e==="")return null;let n=parseFloat(e);return Number.isFinite(n)?n:null}function Jn(i,e,t){if(!Number.isFinite(i))return null;let r=Number.isFinite(e)?e:0,n=Number.isFinite(t)?t:100;return r+i/100*(n-r)}function ot(i,e,t=null,r=null){var a;if(!e)return null;let n=Ht(i,e.entity,e.attribute);if(n!==null)return n;let s=Vt(i,(a=e.fixed)!=null?a:e.value,null);return s!==null?s:Number.isFinite(e.percent)?Jn(e.percent,t,r):null}function Fo(i,e,t=null){var o,c,l,d,u,h,p,f,b,m,y,v;let r=g=>Number.isFinite(g==null?void 0:g.min)&&Number.isFinite(g==null?void 0:g.max)&&g.min<g.max,n={min:Vt(null,(l=(o=e==null?void 0:e.min)==null?void 0:o.fixed)!=null?l:(c=e==null?void 0:e.min)==null?void 0:c.value),max:Vt(null,(h=(d=e==null?void 0:e.max)==null?void 0:d.fixed)!=null?h:(u=e==null?void 0:e.max)==null?void 0:u.value)};if((p=e==null?void 0:e.min)!=null&&p.entity&&((f=e==null?void 0:e.max)!=null&&f.entity)){let g={min:Ht(i,e.min.entity,e.min.attribute),max:Ht(i,e.max.entity,e.max.attribute)};return r(g)?g:Number.isFinite(g.min)&&Number.isFinite(g.max)&&r(t)?t:e.min.fixed_explicit!==!1&&e.max.fixed_explicit!==!1&&r(n)?n:{min:0,max:100}}let s={min:(b=ot(i,e==null?void 0:e.min))!=null?b:0,max:(m=ot(i,e==null?void 0:e.max))!=null?m:100};if(r(s))return s;let a={min:(y=n.min)!=null?y:0,max:(v=n.max)!=null?v:100};return r(a)?a:{min:0,max:100}}var Si=L(()=>{Ue()});function ed(i,e,t,r=null){return{code:i,message:e,path:t,entity:r}}function Oo(i){var e;return!i||i.entity||Number.isFinite(i.percent)?null:J((e=i.fixed)!=null?e:i.value)}function z(i,e,t,r,n=null){i.warnings.push(ed(e,t,r,n))}function No(i,e,t,r=null){var n;for(let s of(n=e==null?void 0:e[Bn])!=null?n:[])z(i,"markers.unsupported_extremum_alias",`Unsupported ${s}; use ${s.replace("_marker","")} instead.`,`${t}.${s}`,r)}function Mi(i,e,t,r=null){e!=null&&e.attribute_invalid&&z(i,"source.invalid_attribute","Attribute must be a non-empty string; using the entity state.",t,r)}function Ci(i,e,t,r=null){e!=null&&e.entity_invalid&&z(i,"source.invalid_entity_source","Entity source must be an entity ID or `{ id: entity_id, attribute: attribute_name }`; sibling `attribute` is not supported.",t,r)}function td(i,e,t,r=null){var a,o;if((a=e==null?void 0:e.min)!=null&&a.entity&&((o=e==null?void 0:e.max)!=null&&o.entity)){let c=l=>{var d,u;return l.fixed_explicit!==!1&&((d=l.fixed)!=null?d:l.value)!==null&&((u=l.fixed)!=null?u:l.value)!==void 0};c(e.min)!==c(e.max)&&z(i,"scale.orphan_fixed_fallback","Both dynamic scale bounds require a complete fixed fallback pair. The single fixed fallback will not be used if the dynamic pair becomes unavailable.",`${t}.scale`,r)}let n=Oo(e==null?void 0:e.min),s=Oo(e==null?void 0:e.max);Number.isFinite(n)&&Number.isFinite(s)&&n>s&&z(i,"scale.min_gt_max","Scale minimum is greater than maximum.",t,r)}function id(i){var e;return!!i&&(Number.isFinite(J((e=i.fixed)!=null?e:i.value))||Number.isFinite(i.percent)||!!i.entity)}function rd(i,e,t,r=null){var a,o,c,l;let n=((o=(a=e==null?void 0:e.bar)==null?void 0:a.needle)==null?void 0:o.show)===!0,s=((c=e==null?void 0:e.baseline)==null?void 0:c.enabled)!==!1&&id((l=e==null?void 0:e.baseline)==null?void 0:l.at);n&&s&&z(i,"baseline-suppresses-needle","Baseline rendering suppresses the needle marker.",t,r)}function nd(i,e,t,r=null){var n,s;for(let a of["peak_marker","floor_marker"])if((n=e==null?void 0:e[a])!=null&&n.window_entity_invalid&&z(i,`${a}.invalid_window_entity`,"Dropdown Helper must be an input_select entity ID; using the configured static history window.",`${t}.${a==="peak_marker"?"peak":"floor"}.window_entity`,r),(s=e==null?void 0:e[a])!=null&&s.window_invalid){let o=a==="peak_marker"?"Peak":"Floor",c=e[a].window,l=c==null?"unspecified":c;if(typeof l!="string")try{l=JSON.stringify(l)}catch(d){l=String(l)}i.errors.push({code:`${a}.invalid_window`,severity:"error",path:`${t}.${a}.window`,entity:r,area:`${o} marker \xB7 Configured window: ${l}`,window:l,message:`Configured history window \u201C${l}\u201D is invalid or unsupported. ${o} marker is unavailable until a supported window is configured.`})}}function sd(i,e,t,r=null){var n;for(let s of["target_marker","peak_marker","floor_marker"])(n=e==null?void 0:e[s])!=null&&n.direction_invalid&&z(i,`${s}.invalid_direction`,"Invalid marker direction; using inward.",`${t}.${s==="target_marker"?"target":s.replace("_marker","")}.direction`,r)}function ad(i,e,t,r=null){var n;for(let[s,a]of[[e==null?void 0:e.target_marker,"target"],[e==null?void 0:e.peak_marker,"peak"],[e==null?void 0:e.floor_marker,"floor"],...Object.entries(xt(e)).map(([o,c])=>[c.marker,`target.when_${o}.marker`])]){let o=`${t}.${a}.label`;s!=null&&s.label_invalid_show&&z(i,"markers.invalid_label_show","Marker label show must be a boolean; using the existing fallback.",`${o}.show`,r),s!=null&&s.label_invalid_text&&z(i,"markers.invalid_label_text","Marker label text must be a string; ignoring it.",`${o}.text`,r),s!=null&&s.label_invalid_show_value&&z(i,"markers.invalid_label_show_value","Marker label show_value must be a boolean; using the inherited or default value.",`${o}.show_value`,r),s!=null&&s.label_invalid_show_unit&&z(i,"markers.invalid_label_show_unit","Marker label show_unit must be a boolean; using the inherited or default value.",`${o}.show_unit`,r),s!=null&&s.label_invalid_precision&&z(i,"markers.invalid_label_precision","Marker label precision must be a non-negative integer; using the inherited or row precision.",`${o}.${(n=s.label_precision_key)!=null?n:"precision"}`,r),s!=null&&s.label_unsupported_unit&&z(i,"markers.unsupported_label_unit","Marker label unit is no longer supported; use show_unit instead.",`${o}.unit`,r)}}function Qn(i,e,t,r,n=null){var s,a,o,c,l,d,u,h,p;t&&z(i,"markers.invalid_list","Markers must be a list; ignoring the malformed value.",r,n);for(let f of e!=null?e:[]){let b=`${r}[${f.index}]`;if(f.malformed){z(i,"markers.invalid_item","Marker must be an object; ignoring this item.",b,n);continue}Ci(i,f.source,`${b}.at`,n),f.invalidSource&&!f.invalidPercentage&&!((s=f.source)!=null&&s.entity_invalid)&&z(i,"markers.invalid_source","Marker requires a valid fixed value, percentage, or entity source.",`${b}.at`,n),f.invalidPercentage&&z(i,"markers.invalid_percentage","Marker percentage must be between 0 and 100 inclusive.",`${b}.at`,n),f.invalidLane&&z(i,"markers.invalid_lane","Marker lane must be above or below; ignoring this marker.",`${b}.lane`,n),f.invalidShape&&z(i,"markers.invalid_shape","Invalid marker shape; using circle.",`${b}.shape`,n),f.invalidDirection&&z(i,"markers.invalid_direction","Invalid marker direction; using inward.",`${b}.direction`,n),f.invalidShowMarker&&z(i,"markers.invalid_show_marker","Marker show_marker must be a boolean; using true.",`${b}.show_marker`,n),(a=f.label)!=null&&a.invalidEntity&&z(i,"markers.invalid_label_entity","Marker label entity must be an entity ID or `{ id, attribute }`; sibling `label.attribute` is not supported.",`${b}.label.entity`,n),(o=f.label)!=null&&o.invalidShow&&z(i,"markers.invalid_label_show","Marker label show must be a boolean; using the existing fallback.",`${b}.label.show`,n),(c=f.label)!=null&&c.invalidText&&z(i,"markers.invalid_label_text","Marker label text must be a string; ignoring it.",`${b}.label.text`,n),(l=f.label)!=null&&l.invalidShowValue&&z(i,"markers.invalid_label_show_value","Marker label show_value must be a boolean; using the inherited or default value.",`${b}.label.show_value`,n),(d=f.label)!=null&&d.invalidShowUnit&&z(i,"markers.invalid_label_show_unit","Marker label show_unit must be a boolean; using the inherited or default value.",`${b}.label.show_unit`,n),(u=f.label)!=null&&u.invalidPrecision&&z(i,"markers.invalid_label_precision","Marker label precision must be a non-negative integer; using the inherited or row precision.",`${b}.label.${(h=f.label.invalidPrecisionKey)!=null?h:"precision"}`,n),(p=f.label)!=null&&p.unsupportedUnit&&z(i,"markers.unsupported_label_unit","Marker label unit is no longer supported; use show_unit instead.",`${b}.label.unit`,n),f.valid&&!f.accepted&&z(i,"markers.excess_capacity","This marker is not rendered because its lane already has four markers.",b,n)}}function Do(i){var e;return!i||i.entity||Number.isFinite(i.percent)?null:J((e=i.fixed)!=null?e:i.value)}function Wr(i,e,t,r=null,n=!0){if(!Array.isArray(e)||!e.length)return;let s=[];for(let o=0;o<e.length;o+=1){let c=e[o],l=Do(c==null?void 0:c.from),d=Do(c==null?void 0:c.to),u=`${t}.segments[${o}]`;if((c==null?void 0:c.invalidBoundary)==="entity"){n&&z(i,"segments.unsupported_entity_boundary","Entity-backed segment boundaries are not supported; ignoring this segment.",u,r);continue}if((c==null?void 0:c.invalidBoundary)==="malformed_percent"){n&&z(i,"segments.invalid_percentage","Malformed percentage segment boundary; ignoring this segment.",u,r);continue}if(c!=null&&c.invalidBoundary){n&&z(i,"segments.invalid_boundary",'Segment boundary must be a numeric value or a percentage such as "35%"; ignoring this segment.',u,r);continue}n&&Number.isFinite(l)&&Number.isFinite(d)&&l>d&&z(i,"segments.from_gt_to","Segment start is greater than segment end.",u,r),n&&Number.isFinite(l)&&Number.isFinite(d)&&s.push({from:l,to:d,path:u})}let a=[...s].sort((o,c)=>o.from-c.from);for(let o=1;o<a.length;o+=1){let c=a[o-1],l=a[o];l.from<c.to&&z(i,"segments.overlap","Fixed segments overlap.",l.path,r)}}function Er(i,e,t,r=null){if(!Array.isArray(e))return;let n=new Set;for(let s=0;s<e.length;s+=1){if(!e[s]||typeof e[s]!="object"||Array.isArray(e[s])){z(i,"gradient_stops.invalid_stop","Gradient stop must be an object with a position and color; ignoring this stop.",`${t}.gradient_stops[${s}]`,r);continue}let a=J(e[s].pos),o=`${t}.gradient_stops[${s}]`;(typeof e[s].color!="string"||!e[s].color.trim())&&z(i,"gradient_stops.invalid_color","Gradient stop color must be a non-empty CSS color; ignoring this stop.",o,r),Number.isFinite(a)&&(a<0||a>100)&&z(i,"gradient_stops.outside_range","Gradient stop position is outside 0..100.",o,r),Number.isFinite(a)&&(n.has(a)?z(i,"duplicate-gradient-stop-position","Multiple gradient stops use the same position value.",o,r):n.add(a))}}function Wo(i,e,t,r){var a,o,c,l,d,u;let n=(c=(o=(a=i==null?void 0:i.bar)==null?void 0:a.paint)==null?void 0:o[qt])==null?void 0:c[r],s=`bar.paint.${r}`;return n===s?{path:`${t}.bar.paint`,inherited:!1}:n===void 0&&((u=(d=(l=e==null?void 0:e.bar)==null?void 0:l.paint)==null?void 0:d[qt])==null?void 0:u[r])===s?{path:"card.bar.paint",inherited:!0}:{path:`${t}.bar`,inherited:!1}}function Eo(i,e,t,r=null,n=null){var d,u,h,p,f,b,m,y,v,g,_,w,k,x,C,S,T,M,P,A,D,F,$;for(let R of(u=(d=e==null?void 0:e.target_above)==null?void 0:d[Pe])!=null?u:[])z(i,`paint.${R.kind==="invalid"?"invalid_value":"legacy_conflict"}`,R.kind==="legacy_conflict"?`Grouped paint overrides ${R.legacyPath}.`:R.property==="opacity"?"Invalid paint opacity; using 100.":"Invalid grouped paint value; using the legacy, inherited or default value.",`${t}.target.when_above.paint${R.property===null?"":`.${R.property}`}`,r);for(let R of(p=(h=e==null?void 0:e.target_below)==null?void 0:h[Pe])!=null?p:[])z(i,`paint.${R.kind==="invalid"?"invalid_value":"legacy_conflict"}`,R.property==="opacity"?"Invalid paint opacity; using 100.":"Invalid grouped paint value; using the inherited or default value.",`${t}.target.when_below.paint${R.property===null?"":`.${R.property}`}`,r);for(let R of(b=(f=e==null?void 0:e.bar)==null?void 0:f[Pe])!=null?b:[]){let I=`${t}.bar.paint${R.property===null?"":`.${R.property}`}`;z(i,`paint.${R.kind==="invalid"?"invalid_value":"legacy_conflict"}`,R.kind==="legacy_conflict"?`Grouped paint overrides ${R.legacyPath}.`:R.property==="opacity"?"Invalid paint opacity; using 100.":"Invalid grouped paint value; using the legacy, inherited or default value.",I,r)}for(let R of["above","below"]){let I=(m=e==null?void 0:e.baseline)==null?void 0:m[R];for(let N of(y=I==null?void 0:I[Pe])!=null?y:[]){let E=`${t}.baseline.${R}.paint${N.property===null?"":`.${N.property}`}`;z(i,`paint.${N.kind==="invalid"?"invalid_value":"legacy_conflict"}`,N.kind==="legacy_conflict"?`Grouped paint overrides ${N.legacyPath}.`:N.property==="opacity"?"Invalid paint opacity; using 100.":"Invalid grouped paint value; using the legacy, inherited or default value.",E,r)}}(v=e==null?void 0:e.scale)!=null&&v.direction_invalid&&z(i,"scale.invalid_direction","Scale direction must be `normal` or `reverse`; using the inherited or default direction.",`${t}.scale.direction`,r),(g=e==null?void 0:e.bar)!=null&&g.direction_invalid&&z(i,"bar.invalid_direction","Bar direction must be `normal` or `reverse`; using the inherited or default direction.",`${t}.bar.direction`,r),Mi(i,e,`${t}.attribute`,r),Mi(i,(_=e==null?void 0:e.scale)==null?void 0:_.min,`${t}.scale.min.attribute`,r),Mi(i,(w=e==null?void 0:e.scale)==null?void 0:w.max,`${t}.scale.max.attribute`,r),Mi(i,(k=e==null?void 0:e.baseline)==null?void 0:k.at,`${t}.baseline.at.attribute`,r),Ci(i,(x=e==null?void 0:e.scale)==null?void 0:x.min,`${t}.scale.min`,r),Ci(i,(C=e==null?void 0:e.scale)==null?void 0:C.max,`${t}.scale.max`,r),Ci(i,(S=e==null?void 0:e.baseline)==null?void 0:S.at,`${t}.baseline.at`,r),td(i,e==null?void 0:e.scale,t,r);let s=new Set;for(let[R,I]of Object.entries(xt(e))){let N=`${t}.${I.sourcePath}`;s.has(N)||(s.add(N),Mi(i,I.source,`${N}.attribute`,r),Ci(i,I.source,N,r)),(T=I.marker)!=null&&T.direction_invalid&&z(i,"target_marker.invalid_direction","Invalid marker direction; using inward.",`${t}.target.when_${R}.marker.direction`,r)}let a=(M=e==null?void 0:e.target_above)==null?void 0:M.paint;a&&(Wr(i,a.segments,`${t}.target.when_above.paint`,r,!0),Er(i,a.gradient_stops,`${t}.target.when_above.paint`,r));let o=(P=e==null?void 0:e.target_below)==null?void 0:P.paint;o&&(Wr(i,o.segments,`${t}.target.when_below.paint`,r,!0),Er(i,o.gradient_stops,`${t}.target.when_below.paint`,r)),(e==null?void 0:e.decimal_invalid)===!0&&z(i,"formatting.invalid_decimal","Decimal places must be a whole number from 0 to 20; using default formatting.",`${t}.formatting.decimal`,r),rd(i,e,t,r),nd(i,e,t,r),sd(i,e,t,r),ad(i,e,t,r);let c=Wo(e,n,t,"segments");Wr(i,(A=e==null?void 0:e.bar)==null?void 0:A.segments,c.path,r,!c.inherited);let l=Wo(e,n,t,"gradient_stops");l.inherited||Er(i,(D=e==null?void 0:e.bar)==null?void 0:D.gradient_stops,l.path,r);for(let R of["above","below"]){let I=($=(F=e==null?void 0:e.baseline)==null?void 0:F[R])==null?void 0:$.paint;!I||typeof I!="object"||(Wr(i,I.segments,`${t}.baseline.${R}.paint`,r,!0),Er(i,I.gradient_stops,`${t}.baseline.${R}.paint`,r))}}function od(i,e){(e==null?void 0:e.easter_eggs_invalid)===!0&&z(i,"easter_eggs.invalid_value","easter_eggs must be one of never, random, always or forced. The card inherits the dashboard setting or the default random mode.","easter_eggs"),(e==null?void 0:e.dashboard_settings_invalid)===!0&&z(i,"dashboard_settings.invalid_structure","dashboard_settings must be an object. This card does not contribute dashboard settings.","dashboard_settings"),(e==null?void 0:e.dashboard_settings_easter_eggs_invalid)===!0&&z(i,"dashboard_settings.easter_eggs_invalid_value","dashboard_settings.easter_eggs must be one of never, random, always or forced. This definition is ignored and does not contribute a dashboard setting.","dashboard_settings.easter_eggs")}function Br(i){var r,n;let e={warnings:[],errors:[]};if(!i||typeof i!="object")return e;i.entities_invalid===!0&&z(e,"entities.invalid_structure","Entities must be a list; no entity rows were loaded.","entities",null),Eo(e,i,"card"),No(e,i,"card"),Qn(e,i.generic_markers,i.generic_markers_invalid,"markers"),od(e,i);let t=Array.isArray(i.entities)?i.entities:[];for(let s=0;s<t.length;s+=1){let a=t[s],o=(r=a==null?void 0:a.entity)!=null?r:null,c=`entities[${s}]`;if(No(e,a,c,o),!o){z(e,"entities.missing_entity","Entity row is missing an entity id.",c,null);continue}if(((a==null?void 0:a.entity_invalid)===!0||!be(o))&&z(e,"entities.invalid_entity","Entity ID must use the domain.object_id form; this row remains unresolved until corrected.",`${c}.entity`,o),Eo(e,a,c,o,i),Object.prototype.hasOwnProperty.call(a,"markers"))Qn(e,a.generic_markers,a.generic_markers_invalid,`${c}.markers`,o);else{let l=((n=a.generic_markers)!=null?n:[]).filter(d=>{var u,h;return d.valid&&!d.accepted&&((h=(u=i.generic_markers)==null?void 0:u[d.index])==null?void 0:h.accepted)===!0});l.length&&Qn(e,l,!1,`${c}.markers`,o)}}return e}var es=L(()=>{Et();Ue()});function Me(i,e="normal"){if(!Number.isFinite(i))return null;let t=Math.min(100,Math.max(0,i));return e==="reverse"?100-t:t}function It(i,e,t="normal"){let r=Me(i,t),n=Me(e,t);return!Number.isFinite(r)||!Number.isFinite(n)?null:{start:Math.min(r,n),end:Math.max(r,n)}}function pt(i,e,t){if(!Number.isFinite(i))return null;let r=Number.isFinite(e)?e:0,s=(Number.isFinite(t)?t:100)-r||1;return Math.min(100,Math.max(0,(i-r)/s*100))}var Pi=L(()=>{});function zo(i){var a,o,c,l,d;let e=i==null?void 0:i.status;if(e==="pending")return"Historical data is still loading";if(e==="invalid")return"Historical window is invalid or unsupported";let t=(a=i==null?void 0:i.provenance)==null?void 0:a.coverage,r=(l=(c=t==null?void 0:t.reason)!=null?c:(o=t==null?void 0:t.statistics)==null?void 0:o.reason)!=null?l:"",n=(d=i==null?void 0:i.provenance)==null?void 0:d.error,s=typeof(n==null?void 0:n.message)=="string"&&/boundaries|whole UTC-hour|whole hours/.test(n.message);return/attributes/.test(r)?"Entity attributes do not support historical statistics":/metadata/.test(r)?"Long-term statistics are unavailable for this entity":/min\/max/.test(r)?"Required minimum and maximum statistics are unavailable":/units are incompatible/.test(r)?"Statistics and Recorder units are incompatible":/missing|malformed/.test(r)?"Required history intervals are missing":s?"Historical window boundaries are unsupported":e==="stale"?"Cached history is stale; refresh failed":e==="partial"?"History is incomplete":e==="unavailable"?"History is temporarily unavailable":null}function ld(i,e){return e.status==="invalid"?`${i} marker is unavailable because its configured history window is unsupported.`:e.status==="unavailable"?`${i} marker is unavailable until Recorder history can be read.`:e.status==="partial"?e.visible?`${i} marker uses incomplete observations and may miss the true extremum.`:`${i} marker is unavailable because no usable observations were returned.`:e.status==="stale"?e.visible?`${i} marker uses a cached value from the last successful refresh.`:`${i} marker is unavailable because no usable cached value is available.`:""}function Bo(i){if(i==null||i==="")return"unspecified";if(typeof i=="string")return i;try{return JSON.stringify(i)}catch(e){return String(i)}}function Lo(i,e,t){return[["peak","Peak",e],["floor","Floor",t]].flatMap(([r,n,s])=>{var d;if(!(s!=null&&s.enabled))return[];let a=[];if(s.windowHelperIssue){let u=s.windowHelperIssue,h=Bo(u.fallback),p=u.reason==="unavailable"?`Dropdown Helper ${u.helper} is unavailable; using static window \u201C${h}\u201D.`:`Dropdown Helper ${u.helper} selected unsupported option \u201C${u.option}\u201D; using static window \u201C${h}\u201D.`;a.push({code:`history.window_helper.${u.reason}`,severity:"warning",path:`history.${r}.window_entity`,entity:i,area:`${n} marker \xB7 Window helper: ${u.helper}`,reason:u.reason,window:h,message:p})}if(!["invalid","unavailable","partial","stale"].includes(s.status))return a;let o=["partial","stale"].includes(s.status)?"warning":"error",c=Bo(s.window),l=(d=s.reason)!=null?d:"History is unavailable";return a.push({code:`history.marker.${s.status}`,severity:o,path:`history.${r}`,entity:i,area:`${n} marker \xB7 Configured window: ${c}`,window:c,reason:l,message:`${l}. ${ld(n,s)}`}),a})}var qo=L(()=>{});function cd(i){if(!i||typeof i!="object")return{locale:void 0,options:{}};let e=typeof i.language=="string"&&i.language.trim()?i.language.trim():void 0;switch(i.number_format){case"comma_decimal":return{locale:"en-US",options:{}};case"decimal_comma":return{locale:"de",options:{}};case"space_comma":return{locale:"fr",options:{}};case"quote_decimal":return{locale:"de-CH",options:{}};case"none":return{locale:"en-US",options:{useGrouping:!1}};case"system":return{locale:void 0,options:{}};default:return{locale:e,options:{}}}}function ft(i,e=null,t=null){if(!Number.isFinite(i))return String(i);let r=cd(t),n={maximumFractionDigits:2,...r.options};return Number.isInteger(e)&&e>=0&&e<=20?i.toLocaleString(r.locale,{...n,minimumFractionDigits:e,maximumFractionDigits:e}):i.toLocaleString(r.locale,n)}function ts(i){return["h","m","s"].includes(String(i||"").trim())}function is(i,e){if(!e)return String(i);let t=String(e);return`${i}${ts(t)?"":" "}${t}`}function Ri(i,e,t=null,r=null){let n=ft(i,t,r),s=e?String(e):"";return{value:i,number:n,unit:s,text:is(n,s)}}function Ti(i,e,t=null,r={},n=null){let s=typeof r.text=="string"?r.text:"",a=r.showValue===!1||i===null||i===void 0||i===""?"":Number.isFinite(i)?ft(i,t,n):String(i),o=r.showUnit===!1?"":String(e!=null?e:"").trim(),c=[s,a,o].filter(Boolean).join(" ");return{value:Number.isFinite(i)?i:null,semanticText:s,number:a,unit:o,showValue:r.showValue!==!1,showUnit:r.showUnit!==!1,text:c}}function Go(i){let e=String(i);return{value:null,number:e,unit:"",text:e}}var zr=L(()=>{});function Lr(i,e="circle"){return dd.has(i)?i:e}function Ut({id:i,type:e,value:t=null,position:r=null,lane:n,visible:s=!1,color:a=null,label:o=null,labelVisible:c=!1,shape:l="circle",direction:d="inward",showMarker:u=!0}){return{id:i,type:e,value:t,position:r,lane:n,visible:s===!0,color:a,label:o,labelVisible:c===!0,shape:Lr(l),direction:d,showMarker:u!==!1}}function je(i){return!!(typeof(i==null?void 0:i.text)=="string"&&i.text.trim())||(i==null?void 0:i.showValue)!==!1||(i==null?void 0:i.showUnit)!==!1}function qr(i){var s;let e=ci(i),t=i==null?void 0:i.peak_marker,r=i==null?void 0:i.floor_marker,n=((s=i==null?void 0:i.generic_markers)!=null?s:[]).filter(a=>a.accepted);return{below:e.length>0||(r==null?void 0:r.show)===!0||n.some(a=>a.lane==="below"),above:(t==null?void 0:t.show)===!0||n.some(a=>a.lane==="above")}}function Gr(i){var s;let e=ci(i),t=i==null?void 0:i.peak_marker,r=i==null?void 0:i.floor_marker,n=((s=i==null?void 0:i.generic_markers)!=null?s:[]).filter(a=>a.accepted);return{below:e.some(({marker:a})=>(a==null?void 0:a.show_label)===!0&&je({text:a.label_text,showValue:a.label_show_value,showUnit:a.label_show_unit}))||(r==null?void 0:r.show)===!0&&(r==null?void 0:r.show_label)===!0&&je({text:r.label_text,showValue:r.label_show_value,showUnit:r.label_show_unit})||n.some(a=>{var o;return a.lane==="below"&&((o=a.label)==null?void 0:o.show)===!0&&je(a.label)}),above:(t==null?void 0:t.show)===!0&&(t==null?void 0:t.show_label)===!0&&je({text:t.label_text,showValue:t.label_show_value,showUnit:t.label_show_unit})||n.some(a=>{var o;return a.lane==="above"&&((o=a.label)==null?void 0:o.show)===!0&&je(a.label)})}}function Hr({entityConfig:i,targetValue:e=null,targetPosition:t=null,targetPresentation:r=null,targetLabelPresentation:n=null,targetVisible:s=Number.isFinite(t),peakValue:a=null,peakPosition:o=null,peakPresentation:c=null,peakLabelPresentation:l=null,peakVisible:d=Number.isFinite(o),peakStatus:u=null,peakReason:h=null,floorValue:p=null,floorPosition:f=null,floorPresentation:b=null,floorLabelPresentation:m=null,floorVisible:y=Number.isFinite(f),floorStatus:v=null,floorReason:g=null,genericMarkers:_=[]}){var S,T,M,P,A,D,F;let w=i==null?void 0:i.target_marker,k=i==null?void 0:i.peak_marker,x=i==null?void 0:i.floor_marker,C=(w==null?void 0:w.enabled)!==!1;return[Ut({id:"target",type:"target",value:e,position:t,lane:"below",visible:C&&s,color:(S=w==null?void 0:w.color)!=null?S:null,label:n!=null?n:r,labelVisible:C&&(w==null?void 0:w.show_label)===!0&&je({text:w.label_text,showValue:w.label_show_value,showUnit:w.label_show_unit}),shape:(T=w==null?void 0:w.shape)!=null?T:"diamond",direction:(M=w==null?void 0:w.direction)!=null?M:"inward"}),{...Ut({id:"floor",type:"floor",value:p,position:f,lane:"below",visible:(x==null?void 0:x.show)===!0&&y,color:(P=x==null?void 0:x.color)!=null?P:null,label:m!=null?m:b,labelVisible:(x==null?void 0:x.show)===!0&&(x==null?void 0:x.show_label)===!0&&je({text:x.label_text,showValue:x.label_show_value,showUnit:x.label_show_unit}),shape:"triangle",direction:(A=x==null?void 0:x.direction)!=null?A:"inward"}),historyStatus:v,historyReason:g},{...Ut({id:"peak",type:"peak",value:a,position:o,lane:"above",visible:(k==null?void 0:k.show)===!0&&d,color:(D=k==null?void 0:k.color)!=null?D:null,label:l!=null?l:c,labelVisible:(k==null?void 0:k.show)===!0&&(k==null?void 0:k.show_label)===!0&&je({text:k.label_text,showValue:k.label_show_value,showUnit:k.label_show_unit}),shape:"triangle",direction:(F=k==null?void 0:k.direction)!=null?F:"inward"}),historyStatus:u,historyReason:h},..._.map($=>Ut({id:$.id,type:"generic",value:$.value,position:$.position,lane:$.lane,visible:$.visible,color:$.color,label:$.label,labelVisible:$.labelVisible&&je($.label),shape:$.shape,direction:$.direction,showMarker:$.showMarker}))]}var dd,Vr=L(()=>{Et();dd=new Set(["circle","diamond","triangle","chevron","arrow","pin"])});function Ho(i,e,t,r){var u,h,p;let n=xt(i),s=Object.fromEntries(Object.entries(n).map(([f,b])=>[f,{...b,value:ot(e,b.source,t,r)}])),{above:a,below:o}=s,c=Number.isFinite(a.value)&&Number.isFinite(o.value)&&o.value>a.value,l=["above","below"].filter(f=>_n(s[f].source));l.length||(l=["above"]),l.length===2&&(wn(a.source,o.source)||Number.isFinite(a.value)&&a.value===o.value)&&(l=[((u=a.marker)==null?void 0:u.enabled)===!1&&((h=o.marker)==null?void 0:h.enabled)!==!1?"below":"above"]);let d=c?[{code:"target.invalid_ordering",message:"Lower Target threshold is greater than upper Target threshold; both Target paints are suppressed.",path:"target",entity:(p=i==null?void 0:i.entity)!=null?p:null,above:a.value,below:o.value}]:[];return{...s,markerSides:l,invalidOrdering:c,diagnostics:d}}var Vo=L(()=>{Si();Et()});function Uo(i){let e=-1/0;return i.map(t=>(e=Math.max(e,t.p),{...t,p:e}))}function rs(i,e){return e!=="reverse"?i.map(t=>({...t})):Uo(i).map(t=>({...t,p:100-t.p})).reverse()}function Ii(i,e=null){let t=[...i].sort((r,n)=>r.from-n.from);return t.map((r,n)=>{var a;let s=Number.isFinite(r.to)?r.to:null;return!Number.isFinite(s)&&n<t.length-1&&(s=t[n+1].from),!Number.isFinite(s)&&Number.isFinite(e)&&(s=e),{from:r.from,to:s,color:r.color,label:(a=r.label)!=null?a:null}})}function bt(i){if(!i||typeof i!="string")return null;let e=i.replace("#","").trim(),t=e.length===3?e.split("").map(r=>r+r).join(""):e;return/^[0-9a-fA-F]{6}$/.test(t)?{r:parseInt(t.slice(0,2),16),g:parseInt(t.slice(2,4),16),b:parseInt(t.slice(4,6),16)}:null}function Ur(i,e=0,t=100,r=!1){let s=jt(i,e,t).filter(o=>Number.isFinite(o==null?void 0:o.from)&&Number.isFinite(o==null?void 0:o.to)&&o.from<o.to&&(o==null?void 0:o.color)).sort((o,c)=>o.from-c.from);if(!s.length)return[];let a=[];for(let o=0;o<s.length;o++){let c=s[o],l=bt(c.color);if(!l&&!r)continue;let d;o===0?d=c.from:o===s.length-1?d=c.to:d=c.from+(c.to-c.from)/2,(!a.length||a[a.length-1].p!==d)&&a.push({p:d,...l!=null?l:{color:ae(c.color,"#4a9eff")}})}return a}function jo(i,e="#4a9eff",t="normal"){let r=i.filter(a=>Number.isFinite(a==null?void 0:a.from)&&Number.isFinite(a==null?void 0:a.to)&&a.from<a.to&&(a==null?void 0:a.color)).sort((a,o)=>a.from-o.from);if(!r.length)return null;let n=[];for(let a of r){let o=ae(a.color,"#4a9eff");n.push({color:o,p:a.from},{color:o,p:a.to})}return`linear-gradient(to right, ${(t==="reverse"?rs(n,t):n).map(a=>`${a.color} ${a.p}%`).join(", ")})`}function ns(i,e=0,t=100,r="normal"){var n;return jo(jt(i,e,t),(n=i==null?void 0:i.color)!=null?n:"#4a9eff",r)}function jr(){return 1.5}function lt(i,e,t){if(!Array.isArray(i)||!t)return;let r=ae(t,"#4a9eff"),n=Math.min(100,Math.max(0,e)),s=i[i.length-1];s&&s.color===r&&Math.abs(s.p-n)<1e-4||i.push({p:n,color:r})}function Fi(i,e=0,t=100){let n=jt(i,e,t).filter(c=>Number.isFinite(c==null?void 0:c.from)&&Number.isFinite(c==null?void 0:c.to)&&(c==null?void 0:c.color)).sort((c,l)=>c.from-l.from);if(!n.length)return[];let s=jr(),a=s/2,o=[];lt(o,n[0].from,n[0].color);for(let c=0;c<n.length-1;c++){let l=n[c],d=n[c+1],u=l.to,h=l.to-l.from,p=d.to-d.from;h>=s&&p>=s?(lt(o,Math.max(l.from,u-a),l.color),lt(o,Math.min(d.to,u+a),d.color)):(lt(o,u,l.color),lt(o,u,d.color))}return lt(o,n[n.length-1].to,n[n.length-1].color),o}function ss(i,e=0,t=100,r="normal"){let n=rs(Fi(i,e,t),r);return n.length?`linear-gradient(to right, ${n.map(s=>`${s.color} ${s.p}%`).join(", ")})`:null}function Ai(i,e,t){if(i==null)return null;if(typeof i=="object"&&!Array.isArray(i)){let s=J(i.fixed);return Number.isFinite(s)?pt(s,e,t):Number.isFinite(i.percent)?i.percent:null}let r=ht(i);if(Number.isFinite(r))return r;let n=J(i);return Number.isFinite(n)?pt(n,e,t):null}function Oi(i){var e,t;return(t=(e=i==null?void 0:i.fill_style)!=null?e:Gt(i==null?void 0:i.color_mode))!=null?t:"bands"}function Kr(i){return Array.isArray(i)&&i.some(e=>(e==null?void 0:e.from)&&typeof e.from=="object"&&!Array.isArray(e.from)||(e==null?void 0:e.to)&&typeof e.to=="object"&&!Array.isArray(e.to))}function jt(i,e=0,t=100){let r=Number.isFinite(e)?e:0,n=Number.isFinite(t)?t:100,s=(Array.isArray(i==null?void 0:i.segments)?i.segments:[]).filter(a=>!(a!=null&&a.invalidBoundary));if((i==null?void 0:i.segment_space)==="scale"||Kr(s)){let a=s.map(o=>{var c;return{from:Ai(o.from,r,n),to:Ai(o.to,r,n),color:o.color,label:(c=o.label)!=null?c:null}}).filter(o=>Number.isFinite(o.from)&&o.color);return Ii(a,100).filter(o=>Number.isFinite(o.from)&&Number.isFinite(o.to)&&o.from<o.to&&o.color)}return Ii(s,100).filter(a=>Number.isFinite(a.from)&&Number.isFinite(a.to)&&a.from<a.to&&a.color)}function as(i,e,t=0,r=100){let n=Oi(e);if(n==="solid")return ae(e.color,"#4a9eff");if(n==="gradient"||n==="band_gradient"||n==="soft_bands"){let s;if(n==="band_gradient"?s=Ur(e,t,r):n==="soft_bands"?s=Uo(Fi(e,t,r)).map(l=>{let d=bt(l.color);return d?{p:l.p,...d}:null}).filter(Boolean):e.gradient_stops&&e.gradient_stops.length>=2?s=e.gradient_stops.map(l=>{let d=bt(l==null?void 0:l.color),u=J(l==null?void 0:l.pos);return d&&u!==null?{p:u,...d}:null}).filter(Boolean).sort((l,d)=>l.p-d.p):s=[{p:0,r:76,g:175,b:80},{p:50,r:255,g:152,b:0},{p:100,r:244,g:67,b:54}],!s||!s.length)return ae(e.color,"#4a9eff");let a=s[0],o=s[s.length-1];for(let l=0;l<s.length-1;l++)if(i>=s[l].p&&i<=s[l+1].p){a=s[l],o=s[l+1];break}let c=a.p===o.p?0:(i-a.p)/(o.p-a.p);return`rgb(${Math.round(a.r+c*(o.r-a.r))},${Math.round(a.g+c*(o.g-a.g))},${Math.round(a.b+c*(o.b-a.b))})`}for(let s of jt(e,t,r))if(i>=s.from&&i<=s.to)return ae(s.color,"#4a9eff");return ae(e.color,"#4a9eff")}function Zr(i,e="normal"){if(!Array.isArray(i)||!i.length)return null;let t=rs(i,e).map(r=>{let n=r.color!=null?ae(r.color,"#4a9eff"):Yr(r);return n?`${n} ${r.p}%`:null}).filter(Boolean);return t.length?`background:linear-gradient(to right,${t.join(",")});background-repeat:no-repeat;`:null}function os(i,e=0,t=100){let r=Oi(i);return r==="band_gradient"?Ur(i,e,t,!0):r==="soft_bands"?Fi(i,e,t).map(n=>{let s=bt(n.color);return s?{p:n.p,...s}:null}).filter(Boolean).sort((n,s)=>n.p-s.p):i.gradient_stops&&i.gradient_stops.length>=2?i.gradient_stops.map(n=>{let s=bt(n==null?void 0:n.color),a=J(n==null?void 0:n.pos);return s&&a!==null?{p:a,...s}:null}).filter(Boolean).sort((n,s)=>n.p-s.p):[{p:0,r:76,g:175,b:80},{p:50,r:255,g:152,b:0},{p:100,r:244,g:67,b:54}]}function Yr(i){return i?`rgb(${i.r},${i.g},${i.b})`:null}function $i(i){let e=ae(i,"#4a9eff");return`linear-gradient(to right,${e} 0%,${e} 100%)`}function ls(i,e,t=0,r=100,n="normal"){var a;let s=Oi(e);if(e.solid_fill)return $i(i);if(s==="bands")return ns(e,t,r,n);if(s==="soft_bands")return ss(e,t,r,n);if(s==="gradient"||s==="band_gradient"){let o=os(e,t,r);return(a=Zr(o,n))==null?void 0:a.replace(/^background:/,"").replace(/;background-repeat:no-repeat;$/,"")}return $i(i)}function Ni(i,{minValue:e=0,maxValue:t=100,scaleDirection:r="normal",samplePercent:n=0,color:s=as(n,i,e,t)}={}){return{color:s,gradient:ls(s,i,e,t,r)}}var cs=L(()=>{Ue();St();Pi()});function Jr(i,e){if(!i||!e||!Number.isFinite(i.valuePercent)||!Number.isFinite(e.valuePercent))return 600;let t=Number.isFinite(i.baselinePercent)?i.baselinePercent:0,r=Number.isFinite(e.baselinePercent)?e.baselinePercent:0,n=Math.max(Math.abs(e.valuePercent-i.valuePercent),Math.abs(r-t)),s=Math.round(Math.min(600,Math.max(150,600-15*Math.max(0,n-5))));return Number.isFinite(i.baselinePercent)&&Number.isFinite(e.baselinePercent)&&(i.valuePercent-i.baselinePercent)*(e.valuePercent-e.baselinePercent)<0?Math.min(s,300):s}function rt(i){var e;return(e=i==null?void 0:i.bar)!=null&&e.paint?{...i.bar.paint,segment_space:i.bar.segment_space}:i==null?void 0:i.bar}function Yo(i,e=0,t=100,r=!1){return Ur(rt(i),e,t,r)}function Xo(i,e=0,t=100,r="normal"){return ns(rt(i),e,t,r)}function Jo(i,e=0,t=100){return Fi(rt(i),e,t)}function Qo(i,e=0,t=100,r="normal"){return ss(rt(i),e,t,r)}function el(i){return Oi(rt(i))}function tl(i,e=0,t=100){return jt(rt(i),e,t)}function ds(i,e,t=0,r=100){return as(i,rt(e),t,r)}function il(i,e=0,t=100){return os(rt(i),e,t)}function us(i,e,t=0,r=100,n="normal"){return ls(i,rt(e),t,r,n)}function Xr(i,e,t){let r=ae(t,"");if(!r)return null;let n=Math.min(100,Math.max(0,i)),s=Math.min(100,Math.max(0,e));return s<=n?null:`linear-gradient(to right,transparent 0%,transparent ${n}%,${r} ${n}%,${r} ${s}%,transparent ${s}%,transparent 100%)`}function hs(i,e=null){let t=Math.min(100,Math.max(0,i));if(!Number.isFinite(e))return{usesBaseline:!1,start:0,end:t,positive:!0,baseline:null,hidden:t<=0};let r=Math.min(100,Math.max(0,e));return{usesBaseline:!0,start:Math.min(t,r),end:Math.max(t,r),positive:t>=r,baseline:r,hidden:t===r}}function ps(i){return i!=null&&i.endpointSemantics?i.endpointSemantics:i!=null&&i.usesBaseline?i.positive?{left:"baseline",right:"value"}:{left:"value",right:"baseline"}:{left:"scale",right:"value"}}function fs(i){let e=ps(i),t=s=>s==="value"||s==="range"||s==="scale",r=t(e.left)?"6px":"0",n=t(e.right)?"6px":"0";return`${r} ${n} ${n} ${r}`}function bs(i=null,e="normal"){if(!Number.isFinite(i))return null;let t=It(i,100,e);return!t||t.start>=t.end?null:t}function ms(i=null,e="normal"){let t=bs(i,e);return t?{start:t.start,end:t.end,hidden:!1}:null}function hd(i=null,e="normal"){if(!Number.isFinite(i))return null;let t=It(0,i,e);return!t||t.start>=t.end?null:{start:t.start,end:t.end,hidden:!1}}function Ko(i,e,t,r){if(!Number.isFinite(i)||!Number.isFinite(e))return null;let n=Me(i,r),s=Me(e,r),a=r==="reverse";return{start:t==="above"?a?s:n:a?n:s,end:t==="above"?a?n:s:a?s:n,hidden:!1}}function Zo(i){if(!i||!Number.isFinite(i.start)||!Number.isFinite(i.end))return"display:none;clip-path:inset(0 100% 0 0 round 0);";let e=Math.min(100,Math.max(0,i.start));return`display:block;clip-path:inset(0 ${100-Math.min(100,Math.max(0,i.end))}% 0 ${e}% round 0);`}function rl(i,e,t){var a,o,c,l;let r=Number.isFinite(e)?Math.min(100,Math.max(0,e)):null,n=It(0,r,t),s=It(r,100,t);return{below:n?Xr(n.start,n.end,(o=(a=i.baseline)==null?void 0:a.below)==null?void 0:o.color):null,above:s?Xr(s.start,s.end,(l=(c=i.baseline)==null?void 0:c.above)==null?void 0:l.color):null}}function pd(i,e,t,r,n,s,a){var d,u;let o=(d=e==null?void 0:e.baseline)==null?void 0:d[i];if(!o||o.paint===null)return null;let c=i==="below"?It(0,t,s):It(t,100,s);if(!c)return null;if(o.paint&&typeof o.paint=="object"){let{gradient:h}=Ni(o.paint,{minValue:r,maxValue:n,scaleDirection:s,samplePercent:a});if(!h)return null;let p=(u=o.paint.opacity)!=null?u:100;return{paintStyle:`display:block;inset:0;background-image:${h};background-repeat:no-repeat;background-size:100% 100%;${p===100?"":`opacity:${p/100};`}`,revealStyle:At({start:c.start,end:c.end,hidden:!1})}}let l=rl(e,t,s)[i];return l?{paintStyle:Di([l]),revealStyle:"display:block;"}:null}function Di(i){let e=i.filter(Boolean);return e.length?`display:block;inset:0;background-image:${e.join(",")};background-repeat:no-repeat;background-size:100% 100%;`:"display:none;"}function nl(i,e,t=null,r=null,n=0,s=100,a="normal"){let o=rl(i,r,a);return Di([o.below,o.above,us(e,i,n,s,a)])}function ys(i,e){var d,u;let t=typeof e=="number"?`${e}px`:e,r=Math.min(100,Math.max(0,(d=i==null?void 0:i.start)!=null?d:0)),n=Math.min(100,Math.max(0,(u=i==null?void 0:i.end)!=null?u:0));if(i!=null&&i.hidden)return`display:none;height:${t};clip-path:inset(0 100% 0 0 round 0);`;let s="0",a=`${Math.max(0,100-n)}%`,o="0",c=`${r}%`,l=fs(i);return`display:block;height:${t};clip-path:inset(${s} ${a} ${o} ${c} round ${l});`}function At(i){if(!(i!=null&&i.hidden)&&Number.isFinite(i==null?void 0:i.start)&&Number.isFinite(i==null?void 0:i.end)&&i.end>i.start){let e=Math.min(100,Math.max(0,i.start)),t=Math.min(100,Math.max(0,i.end));return`display:block;clip-path:inset(0 ${Math.max(0,100-t)}% 0 ${e}% round 0);`}return"display:none;clip-path:inset(0 100% 0 0 round 0);"}function gs(i,e,t,r,n=null,s=null,a=0,o=100,c="normal",l=0,d=!1,u=n){var $,R,I,N,E,B;let h=Di([Ni(rt(t),{color:r,minValue:a,maxValue:o,scaleDirection:c,samplePercent:l}).gradient]),p=(I=(R=($=t==null?void 0:t.bar)==null?void 0:$.paint)==null?void 0:R.opacity)!=null?I:100,f={id:"base",zIndex:1,visible:!0,paintStyle:p===100?h:`${h}opacity:${p/100};`,revealStyle:"display:block;"},b=["above","below"].map(j=>{var q,H;let U=pd(j,t,s,a,o,c,l);return{id:`baseline-${j}`,zIndex:1,visible:!!U,paintStyle:(q=U==null?void 0:U.paintStyle)!=null?q:"display:none;",revealStyle:(H=U==null?void 0:U.revealStyle)!=null?H:"display:none;"}}),m=Number.isFinite(l)&&l>n,y=d?Ko(n,l,"above",c):ms(n,c),v=t==null?void 0:t.target_above,g=v==null?void 0:v.paint,_=v===void 0?ae((N=t==null?void 0:t.bar)==null?void 0:N.above_target_color,""):"",w=!!y&&(g?d?m:v.legacy||m:!!_&&(!d||m)),k=(w||d&&Number.isFinite(n))&&g?Ni(g,{minValue:a,maxValue:o,scaleDirection:c,samplePercent:l}):null,x=k?Di([k.gradient])+(g.opacity===100?"":`opacity:${((E=g.opacity)!=null?E:100)/100};`):_?`display:block;inset:0;background:${_};`:"display:none;",C={id:"above-target",zIndex:2,visible:w,paintStyle:x,revealStyle:d&&(g||_)&&Number.isFinite(n)?Zo(y):At(w?y:{start:0,end:0,hidden:!0})},S=t==null?void 0:t.target_below,T=S==null?void 0:S.paint,M=Number.isFinite(l)&&l<u,P=d?Ko(u,l,"below",c):hd(u,c),A=!!P&&!!T&&M,D=(A||d&&Number.isFinite(u))&&T?Ni(T,{minValue:a,maxValue:o,scaleDirection:c,samplePercent:l}):null,F={id:"below-target",zIndex:2,visible:A,paintStyle:D?Di([D.gradient])+(T.opacity===100?"":`opacity:${((B=T.opacity)!=null?B:100)/100};`):"display:none;",revealStyle:d&&T&&Number.isFinite(u)?Zo(P):At(A?P:{start:0,end:0,hidden:!0})};return[f,...b,C,F]}function vs(i,e,t,r,n=null,s=null,a=0,o=100,c=!1,l=(p=>(p=(h=>(h=t==null?void 0:t.scale)==null?void 0:h.direction)())!=null?p:"normal")(),d=(b=>(b=(f=>(f=t==null?void 0:t.bar)==null?void 0:f.direction)())!=null?b:"normal")(),u=n){var _,w;let m=Me(i,l),y=Me(s,l),v;if(c)v=hs(100,null);else if(!Number.isFinite(i))v={usesBaseline:Number.isFinite(y),start:0,end:0,positive:!0,baseline:y,hidden:!0,endpointSemantics:{left:"scale",right:"value"}};else if(Number.isFinite(y)){let k=i>=s;v={usesBaseline:!0,start:Math.min(m,y),end:Math.max(m,y),positive:k,baseline:y,hidden:m===y,endpointSemantics:m<=y?{left:"value",right:"baseline"}:{left:"baseline",right:"value"}}}else{let k=d==="reverse";v={usesBaseline:!1,start:k?m:0,end:k?100:m,positive:!0,baseline:null,hidden:k?m>=100:m<=0,endpointSemantics:k?{left:"value",right:"scale"}:{left:"scale",right:"value"}}}let g=gs(v,e,t,r,n,s,a,o,l,i,c,u);return{geometry:v,needleMode:c,paintLayers:g,paintStyle:(w=(_=g[0])==null?void 0:_.paintStyle)!=null?w:"display:none;",revealStyle:ys(v,e)}}function sl(i,e,t=0,r=100,n=null,s=(o=>(o=(a=>(a=e==null?void 0:e.scale)==null?void 0:a.direction)())!=null?o:"normal")()){var u,h,p,f,b,m,y,v,g;let c=(u=e==null?void 0:e.bar)==null?void 0:u.needle;if(!(c!=null&&c.show))return{show:!1,pct:null,color:(h=c==null?void 0:c.color)!=null?h:"#ffffff",borderColor:ct((p=c==null?void 0:c.color)!=null?p:"#ffffff"),edge:"middle"};if(Number.isFinite(n))return{show:!1,pct:null,color:(f=c.color)!=null?f:"#ffffff",borderColor:ct((b=c.color)!=null?b:"#ffffff"),edge:"middle"};if(!Number.isFinite(i))return{show:!1,pct:null,color:(m=c.color)!=null?m:"#ffffff",borderColor:ct((y=c.color)!=null?y:"#ffffff"),edge:"middle"};let l=Math.min(100,Math.max(0,pt(i,t,r))),d=Me(l,s);return{show:!0,pct:d,color:(v=c.color)!=null?v:"#ffffff",borderColor:ct((g=c.color)!=null?g:"#ffffff"),edge:d<=0?"left":d>=100?"right":"middle"}}function _s(i){let e=String(i||"").trim();if(!e)return null;let t=e.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);if(t){let n=t[1],s=n.length===3?n.split("").map(a=>a+a).join(""):n;return{r:parseInt(s.slice(0,2),16),g:parseInt(s.slice(2,4),16),b:parseInt(s.slice(4,6),16)}}let r=e.match(/^rgba?\(([^)]+)\)$/i);if(r){let n=r[1].split(",").map(s=>s.trim());if(n.length>=3)return{r:Math.max(0,Math.min(255,parseFloat(n[0]))),g:Math.max(0,Math.min(255,parseFloat(n[1]))),b:Math.max(0,Math.min(255,parseFloat(n[2])))}}return null}function ws({r:i,g:e,b:t}){let r=i/255,n=e/255,s=t/255,a=Math.max(r,n,s),o=Math.min(r,n,s),c=(a+o)/2;if(a===o)return{h:0,s:0,l:c*100};let l=a-o,d=c>.5?l/(2-a-o):l/(a+o),u;switch(a){case r:u=((n-s)/l+(n<s?6:0))/6;break;case n:u=((s-r)/l+2)/6;break;default:u=((r-n)/l+4)/6;break}return{h:u*360,s:d*100,l:c*100}}function Kt(i){let e=_s(i);if(!e)return"#f3f4f6";let{h:t,s:r,l:n}=ws(e),s=Math.abs(n-90)>=Math.abs(n-10)?90:10,a=Math.max(40,Math.min(100,r));return`hsl(${Math.round(t)} ${Math.round(a)}% ${Math.round(s)}%)`}function $t(i){var e;return(e=i==null?void 0:i.color)!=null?e:"#888888"}function ct(i){return Kt(i)}function Wi(i,e,{height:t,color:r=ds(i.percent,e,i.min,i.max)}={}){var c,l,d,u,h,p,f,b,m,y,v;let n=i.baselinePercent,s=(d=i.baselinePositionPercent)!=null?d:Me(n,(l=(c=e.scale)==null?void 0:c.direction)!=null?l:"normal"),a=(u=e.baseline)==null?void 0:u.at,o=((h=e.baseline)==null?void 0:h.enabled)!==!1&&(Number.isFinite(n)||!!(a!=null&&a.entity)||(a==null?void 0:a.fixed)!==null&&(a==null?void 0:a.fixed)!==void 0||Number.isFinite(a==null?void 0:a.percent));return{animated:e.bar.animated,fill:vs(i.numericValue===null?Number.isFinite(n)?0:null:i.percent,t,e,r,Object.hasOwn(i,"targetPaintPercent")?i.targetPaintPercent:i.targetPercent,n,i.min,i.max,i.needle.show,(f=(p=e.scale)==null?void 0:p.direction)!=null?f:"normal",(m=(b=e.bar)==null?void 0:b.direction)!=null?m:"normal",Object.hasOwn(i,"targetBelowPaintPercent")?i.targetBelowPaintPercent:i.targetPercent),baseline:{configured:o,percent:s,positionPercent:s,scalePercent:n},needle:{...i.needle,configured:((v=(y=e.bar)==null?void 0:y.needle)==null?void 0:v.show)&&!Number.isFinite(n)},markers:i.markers}}var Ei=L(()=>{cs();St();Pi();cs();Pi()});function bd(i,e=""){var s,a,o;let t=String((a=(s=i==null?void 0:i.attributes)==null?void 0:s.device_class)!=null?a:"").trim();if(t){let c={apparent_power:"mdi:flash",battery:"mdi:battery",carbon_dioxide:"mdi:molecule-co2",current:"mdi:current-ac",energy:"mdi:lightning-bolt",gas:"mdi:meter-gas",humidity:"mdi:water-percent",monetary:"mdi:cash",power:"mdi:flash",pressure:"mdi:gauge",temperature:"mdi:thermometer",voltage:"mdi:sine-wave",water:"mdi:water",weight:"mdi:weight",wind_speed:"mdi:weather-windy"};if(c[t])return c[t]}let r=String(e||"").split(".")[0];return(o={sensor:"mdi:eye",binary_sensor:"mdi:radiobox-marked",switch:"mdi:toggle-switch-variant",light:"mdi:lightbulb"}[r])!=null?o:null}function nt(i,e,t){if(!Number.isFinite(i))return null;let r=Number.isFinite(e)?e:0,s=(Number.isFinite(t)?t:100)-r||1;return Math.min(100,Math.max(0,(i-r)/s*100))}function md(i,e,t,r,n,s){var d,u,h;let a=(d=i==null?void 0:i.bar)==null?void 0:d.needle;if(!(a!=null&&a.show)||Number.isFinite(n)||!Number.isFinite(e)){let p=(u=a==null?void 0:a.color)!=null?u:"#ffffff";return{show:!1,percent:null,pct:null,color:p,borderColor:ct(p),edge:"middle"}}let o=(h=a.color)!=null?h:"#ffffff",c=nt(e,t,r),l=Me(c,s);return{show:!0,percent:c,pct:l,positionPercent:l,color:o,borderColor:ct(o),edge:l<=0?"left":l>=100?"right":"middle"}}function al(i,e,t,r,n){var a,o,c;let s=r&&["available","partial","stale"].includes(t==null?void 0:t.status)?J(t==null?void 0:t.value):null;return{value:s,percent:Number.isFinite(s)?nt(s,i,e):null,visible:Number.isFinite(s),status:(a=t==null?void 0:t.status)!=null?a:"pending",enabled:r,window:(o=t==null?void 0:t.configuredWindow)!=null?o:n,windowHelperIssue:(c=t==null?void 0:t.windowHelperIssue)!=null?c:null,reason:r?zo(t!=null?t:{status:"pending"}):null}}function Bi(i){var O,Ie,ke,le,pe,re,Ne,Xe,ge,Le,te,Z,ne,ve,De,Fe,Ae,xe,Je,Ee,qe,We,kt,ie,V,ce,Qe,nr,ra,na,sa,aa,oa,la,ca,da,ua,ha,pa,fa,ba,ma,ya,ga,va,_a,wa,ka,xa,Sa,Ma,Ca,Pa,Ra,Ta,Ia,Aa,$a,Fa,Oa,Na,Da,Wa,Ea,Ba,za,La,qa,Ga;let{hass:e,cardConfig:t,entityConfig:r,entityState:n,historicalExtrema:s,previousScale:a}=i,o=(O=r==null?void 0:r.entity)!=null?O:null,c=Xn(n,r==null?void 0:r.attribute),l=c.found&&!c.available?(Ie=c.stateObj)==null?void 0:Ie.state:null,d=l!=null?l:c.available&&c.attributeFound?c.value:"",u=typeof d=="string"||typeof d=="number"||typeof d=="boolean"?d:"",h=c.available&&c.attributeFound?J(c.value):null,p=(le=(ke=n==null?void 0:n.attributes)==null?void 0:ke.unit_of_measurement)!=null?le:"",f=(pe=r==null?void 0:r.formatting)==null?void 0:pe.unit,b=(re=f!=null?f:p)!=null?re:"",m=h!==null?b:"",{min:y,max:v}=Fo(e,r==null?void 0:r.scale,a),g=(Xe=(Ne=r==null?void 0:r.scale)==null?void 0:Ne.direction)!=null?Xe:"normal",_=h!==null?nt(h,y,v):0,w=h!==null?Me(_,g):null,k=(Le=(ge=r==null?void 0:r.formatting)==null?void 0:ge.decimal)!=null?Le:null,x=(te=e==null?void 0:e.locale)!=null?te:null,C=h===null?Go(u):Ri(h,m,k,x),S=Ho(r,e,y,v),T=S.markerSides.map(se=>{var Wt,at,li;let{marker:Y,value:et}=S[se],sr=(Y==null?void 0:Y.enabled)!==!1,Ge=Number.isFinite(et)?Ti(et,b,(at=(Wt=Y==null?void 0:Y.label_precision)!=null?Wt:Y==null?void 0:Y.label_decimal)!=null?at:k,{text:Y==null?void 0:Y.label_text,showValue:Y==null?void 0:Y.label_show_value,showUnit:Y==null?void 0:Y.label_show_unit},x):null;return Ut({id:se==="above"?"target":"target-below",type:"target",value:et,position:Number.isFinite(et)?Me(nt(et,y,v),g):null,lane:"below",visible:sr&&Number.isFinite(et),color:Y==null?void 0:Y.color,shape:(li=Y==null?void 0:Y.shape)!=null?li:"diamond",direction:Y==null?void 0:Y.direction,label:Ge,labelVisible:sr&&(Y==null?void 0:Y.show_label)===!0&&je({text:Y.label_text,showValue:Y.label_show_value,showUnit:Y.label_show_unit})})}),M=T[0],P=M!=null&&M.visible?M.value:null,A=P!==null?nt(P,y,v):null,D=!S.invalidOrdering&&(((Z=r==null?void 0:r.target_above)==null?void 0:Z.legacy)!==!0||((ne=S.above.marker)==null?void 0:ne.enabled)!==!1)&&Number.isFinite(S.above.value)?nt(S.above.value,y,v):null,F=!S.invalidOrdering&&Number.isFinite(S.below.value)?nt(S.below.value,y,v):null,$=(ve=M==null?void 0:M.position)!=null?ve:null,R=(De=M==null?void 0:M.visible)!=null?De:!1,I=P!==null?Ri(P,b,(Ae=(Fe=S[S.markerSides[0]].marker)==null?void 0:Fe.label_decimal)!=null?Ae:k,x):null,N=M==null?void 0:M.label,E=((xe=r==null?void 0:r.baseline)==null?void 0:xe.enabled)===!1?null:ot(e,(Je=r==null?void 0:r.baseline)==null?void 0:Je.at,y,v),B=Number.isFinite(E)?nt(E,y,v):null,j=Me(B,g),U=Number.isFinite(E),q=al(y,v,s==null?void 0:s.peak,((Ee=r==null?void 0:r.peak_marker)==null?void 0:Ee.show)===!0,(qe=r==null?void 0:r.peak_marker)==null?void 0:qe.window),H=al(y,v,s==null?void 0:s.floor,((We=r==null?void 0:r.floor_marker)==null?void 0:We.show)===!0,(kt=r==null?void 0:r.floor_marker)==null?void 0:kt.window),Q=(V=(ie=r==null?void 0:r.peak_marker)==null?void 0:ie.label_decimal)!=null?V:k,he=(Qe=(ce=r==null?void 0:r.floor_marker)==null?void 0:ce.label_decimal)!=null?Qe:k,me=(ra=(nr=r==null?void 0:r.peak_marker)==null?void 0:nr.label_precision)!=null?ra:Q,ye=(sa=(na=r==null?void 0:r.floor_marker)==null?void 0:na.label_precision)!=null?sa:he,oe=q.visible?Ri(q.value,b,Q,x):null,fe=H.visible?Ri(H.value,b,he,x):null,we=q.visible?Ti(q.value,b,me,{text:(aa=r==null?void 0:r.peak_marker)==null?void 0:aa.label_text,showValue:(oa=r==null?void 0:r.peak_marker)==null?void 0:oa.label_show_value,showUnit:(la=r==null?void 0:r.peak_marker)==null?void 0:la.label_show_unit},x):null,Re=H.visible?Ti(H.value,b,ye,{text:(ca=r==null?void 0:r.floor_marker)==null?void 0:ca.label_text,showValue:(da=r==null?void 0:r.floor_marker)==null?void 0:da.label_show_value,showUnit:(ua=r==null?void 0:r.floor_marker)==null?void 0:ua.label_show_unit},x):null,Te=((ha=r==null?void 0:r.generic_markers)!=null?ha:[]).filter(se=>se.accepted).map(se=>{var Ha,Va,Ua,ja,Ka;let Y=ot(e,se.source,y,v),et=Number.isFinite(Y),sr=(Ha=se.label.precision)!=null?Ha:k,Ge=se.label.entity?xi(e,se.label.entity,se.label.attribute):null,Wt=Ge==null?void 0:Ge.value,at=typeof Wt=="string"?Wt.trim():Wt,li=(Ge==null?void 0:Ge.found)&&Ge.available&&Ge.attributeFound&&at!==null&&at!==void 0&&at!==""&&!["unknown","unavailable"].includes(String(at).trim().toLowerCase()),dc=se.label.entity?li?(Va=J(at))!=null?Va:String(at):null:Y,uc=se.label.entity?li&&(Ka=(ja=(Ua=Ge.stateObj)==null?void 0:Ua.attributes)==null?void 0:ja.unit_of_measurement)!=null?Ka:"":b,hc=se.label.show?Ti(dc,uc,sr,{text:se.label.text,showValue:se.label.showValue,showUnit:se.label.showUnit},x):null;return{id:se.id,value:Y,scalePercent:et?nt(Y,y,v):null,position:et?Me(nt(Y,y,v),g):null,lane:se.lane,visible:et,color:se.color,shape:se.shape,direction:se.direction,showMarker:se.showMarker,label:hc,labelVisible:se.label.show}}),Se=[...T,...Hr({entityConfig:r,targetValue:P,targetPosition:$,targetPresentation:I,targetLabelPresentation:N,targetVisible:R,peakValue:q.value,peakPosition:Me(q.percent,g),peakPresentation:oe,peakLabelPresentation:we,peakVisible:q.visible,peakStatus:q.status,peakReason:q.reason,floorValue:H.value,floorPosition:Me(H.percent,g),floorPresentation:fe,floorLabelPresentation:Re,floorVisible:H.visible,floorStatus:H.status,floorReason:H.reason,genericMarkers:Te}).filter(se=>se.type!=="target")];return{entityId:o,name:(ba=(fa=r==null?void 0:r.name)!=null?fa:(pa=n==null?void 0:n.attributes)==null?void 0:pa.friendly_name)!=null?ba:o,icon:(r==null?void 0:r.icon)===!1?!1:(ga=(ya=r==null?void 0:r.icon)!=null?ya:(ma=n==null?void 0:n.attributes)==null?void 0:ma.icon)!=null?ga:bd(n,o),state:u,numericValue:h,rawUnit:p,min:y,max:v,percent:_,positionPercent:w,displayValue:C.number,displayUnit:C.unit,primaryPresentation:C,unit:C.unit,barColor:(xa=(ka=(_a=(va=r==null?void 0:r.bar)==null?void 0:va.paint)==null?void 0:_a.color)!=null?ka:(wa=r==null?void 0:r.bar)==null?void 0:wa.color)!=null?xa:null,fillStyle:(Ra=(Pa=(Ma=(Sa=r==null?void 0:r.bar)==null?void 0:Sa.paint)==null?void 0:Ma.fill_style)!=null?Pa:(Ca=r==null?void 0:r.bar)==null?void 0:Ca.fill_style)!=null?Ra:null,target:P,targetPercent:A,targetPaintPercent:D,targetBelowPaintPercent:F,targetOrderingInvalid:S.invalidOrdering,targetDiagnostics:S.diagnostics,targetPositionPercent:$,targetDisplay:(Ta=I==null?void 0:I.text)!=null?Ta:null,targetPresentation:I,targetLabelPresentation:N,targetVisible:R,baseline:E,baselinePercent:B,baselinePositionPercent:j,baselineVisible:U,peak:q.value,peakPercent:q.percent,peakDisplay:(Ia=oe==null?void 0:oe.number)!=null?Ia:null,peakPresentation:oe,peakLabelPresentation:we,peakVisible:q.visible,peakStatus:q.status,floor:H.value,floorPercent:H.percent,floorDisplay:(Aa=fe==null?void 0:fe.number)!=null?Aa:null,floorPresentation:fe,floorLabelPresentation:Re,floorVisible:H.visible,floorStatus:H.status,historyDiagnostics:Lo(o,q,H),markers:Se,markerLaneOccupancy:qr(r),markerLabelLaneOccupancy:Gr(r),segments:(Fa=($a=r==null?void 0:r.bar)==null?void 0:$a.segments)!=null?Fa:null,gradientStops:(Na=(Oa=r==null?void 0:r.bar)==null?void 0:Oa.gradient_stops)!=null?Na:null,needle:md(r,h,y,v,B,g),classes:{labelPosition:(Ea=(Wa=(Da=r==null?void 0:r.layout)==null?void 0:Da.label)==null?void 0:Wa.position)!=null?Ea:"left",animated:((Ba=r==null?void 0:r.bar)==null?void 0:Ba.animated)!==!1},attributes:{entity:o,baseHeight:(La=(za=r==null?void 0:r.layout)==null?void 0:za.height)!=null?La:38,heightExplicit:((qa=r==null?void 0:r.layout)==null?void 0:qa.height_explicit)===!0,barAnimated:((Ga=r==null?void 0:r.bar)==null?void 0:Ga.animated)!==!1}}}var ks=L(()=>{Si();Ue();Pi();qo();zr();Vr();Vo();Ei()});function ue(i){return i==null?"":String(i).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function _e(i,e,t){var s,a;if(!(i!=null&&i.style))return!1;let r=t==null?"":String(t);return e.startsWith("--")?(typeof i.style.getPropertyValue=="function"?i.style.getPropertyValue(e):(s=i.style[e])!=null?s:"")===r?!1:(typeof i.style.setProperty=="function"?i.style.setProperty(e,r):i.style[e]=r,!0):((a=i.style[e])!=null?a:"")===r?!1:(i.style[e]=r,!0)}function Qr(i,e){var n;if(!(i!=null&&i.style))return!1;let t=e==null?"":String(e);return((n=i.style.cssText)!=null?n:"")===t?!1:(i.style.cssText=t,!0)}function Ke(i,e,t){var s;if(!(i!=null&&i.dataset))return!1;let r=t==null?"":String(t);return((s=i.dataset[e])!=null?s:"")===r?!1:(i.dataset[e]=r,!0)}function en(i,e){var r;if(!i)return!1;let t=e==null?"":String(e);return((r=i.className)!=null?r:"")===t?!1:(i.className=t,!0)}var tn=L(()=>{});function yd(i,e){var t,r;return i.timestamp-e.timestamp||((t=i.order)!=null?t:0)-((r=e.order)!=null?r:0)}function gd(i){if(!Array.isArray(i))throw new TypeError("Observations must be an array");return i.filter(e=>e&&Number.isFinite(e.timestamp)).map((e,t)=>{var r;return{...e,order:(r=e.order)!=null?r:t,orderKnown:e.orderKnown===!0}}).sort(yd)}function Zt(i){let e=[];for(let t=0;t<i.length;){let r=t+1;for(;r<i.length&&i[r].timestamp===i[t].timestamp;)r+=1;if(r===t+1){e.push(i[t]),t=r;continue}let n=i.slice(t,r);n.length===1||n.every(s=>s.value===n[0].value&&s.state===n[0].state)||n.every(s=>s.orderKnown)&&new Set(n.map(s=>{var a,o;return(o=(a=s.orderDomain)!=null?a:s.origin)!=null?o:"unknown"})).size===1&&new Set(n.map(s=>s.order)).size===n.length?e.push(n.at(-1)):e.push({...n.at(-1),value:null,ambiguous:!0,orderKnown:!1,state:null}),t=r}return e}function ol(i,e,{ordered:t=!1}={}){if(!Number.isFinite(e==null?void 0:e.start)||!Number.isFinite(e==null?void 0:e.end)||e.end<=e.start||e.start%6e4!==0)throw new TypeError("A minute-aligned start and positive window are required");let r=Zt(t?i:gd(i)),n=[],s=0,a=null;for(;s<r.length&&r[s].timestamp<e.start;)a=r[s++];for(let o=e.start;o<e.end;o+=6e4){let c=Math.min(o+6e4,e.end),l={start:o,end:c,min:null,max:null,startState:a,endState:null,ambiguous:!1,numericCount:0},d=h=>{h&&(h.ambiguous&&(l.ambiguous=!0),Number.isFinite(h.value)&&((!l.min||h.value<l.min.value)&&(l.min=h),(!l.max||h.value>l.max.value)&&(l.max=h)))},u=o;for(;s<r.length&&r[s].timestamp<c;){let h=r[s++];h.timestamp>u&&d(a),a=h,u=h.timestamp,Number.isFinite(h.value)&&(l.numericCount+=1),h.timestamp===o&&(l.startState=a)}u<c&&d(a),l.endState=a,n.push(l)}return n}function ll(i,e,t){var l,d,u,h;let r=i.filter(p=>p.end>t.start).map((p,f,b)=>f===b.length-1?{...p}:p),n=(d=(l=i.at(-1))==null?void 0:l.endState)!=null?d:null,s=(h=(u=i.at(-1))==null?void 0:u.end)!=null?h:t.start,a=0;for(;a<e.length&&e[a].timestamp<t.start;)n=e[a++];s=Math.max(s,t.start);let o=()=>{let p=r.at(-1),f=Math.floor(s/6e4)*6e4;return(!p||p.start!==f)&&(p={start:f,end:s,min:null,max:null,startState:n,endState:n,ambiguous:!1,numericCount:0},r.push(p)),p},c=p=>{for(;s<p;){let f=o(),b=Math.min(p,f.start+6e4);n!=null&&n.ambiguous&&(f.ambiguous=!0),Number.isFinite(n==null?void 0:n.value)&&((!f.min||n.value<f.min.value)&&(f.min=n),(!f.max||n.value>f.max.value)&&(f.max=n)),s=b,f.end=s,f.endState=n}};for(;a<e.length&&e[a].timestamp<t.end;a+=1){let p=e[a];c(p.timestamp),n=p;let f=o();Number.isFinite(p.value)&&(f.numericCount+=1),p.timestamp===f.start&&(f.startState=p),f.endState=p}return c(t.end),r}function cl(i,e,t=null){if(!Number.isFinite(e==null?void 0:e.start)||!Number.isFinite(e==null?void 0:e.end)||e.end<=e.start||e.start%6e4!==0)throw new TypeError("A minute-aligned start and positive window are required");let r=null,n=null,s=!0,a=!1,o=0,c=null,l=null;for(let b of i)b.start<e.start||b.end>e.end||(r||(r=b),n&&n.end!==b.start&&(s=!1),n=b,o+=b.numericCount,a||(a=b.ambiguous),b.min&&(!c||b.min.value<c.value)&&(c=b.min),b.max&&(!l||b.max.value>l.value)&&(l=b.max));let d=(!t||t.start<=e.start&&t.end>=e.end)&&(r==null?void 0:r.start)===e.start&&(n==null?void 0:n.end)===e.end&&s,u=r==null?void 0:r.startState,h=!!(u&&u.timestamp<e.start),p=o+(h&&Number.isFinite(u.value)?1:0),f=(b,m)=>{var y;return{value:a?null:(y=m==null?void 0:m.value)!=null?y:null,calculation:b,sampleCount:p,selectedObservation:a?null:m&&m.timestamp<e.start?{...m,boundaryEffective:!0,transitionInWindow:!1}:m,boundaryIncluded:h,orderingAmbiguous:a,requestedBoundsCovered:d,status:a||!d?"partial":m?"available":"unavailable"}};return{min:f("min",c),max:f("max",l)}}var xs=L(()=>{});function Ze(){var i,e;try{return((e=(i=globalThis.window)==null?void 0:i.localStorage)==null?void 0:e.getItem("sbcp.history.debug"))==="1"}catch(t){return!1}}function mt(i){return`${i}-${Date.now().toString(36)}-${++vd}`}function X(){var i,e,t;return(t=(e=(i=globalThis.performance)==null?void 0:i.now)==null?void 0:e.call(i))!=null?t:Date.now()}function G(i,e={}){var t,r;try{(r=(t=globalThis.console)==null?void 0:t.debug)==null||r.call(t,"[SBCP history]",{timestamp:new Date().toISOString(),event:i,...e})}catch(n){}}var vd,Yt,zi=L(()=>{vd=0,Yt=Symbol("history-debug-trace")});function _d(i){var r,n,s;let e=(s=(n=(r=i==null?void 0:i.lu)!=null?r:i==null?void 0:i.last_updated)!=null?n:i==null?void 0:i.lc)!=null?s:i==null?void 0:i.last_changed;if(typeof e=="number"&&Number.isFinite(e))return e>1e12?e:e*1e3;let t=Date.parse(String(e!=null?e:""));return Number.isFinite(t)?t:null}function Ss(i){var e;return(e=i==null?void 0:i.s)!=null?e:i==null?void 0:i.state}function wd(i){var e,t;return(t=(e=i==null?void 0:i.a)!=null?e:i==null?void 0:i.attributes)!=null?t:null}function kd(i,e){var n;let t=String((n=Ss(i))!=null?n:"").trim();if(t.toLowerCase()==="unknown"||t.toLowerCase()==="unavailable")return null;if(!e)return J(Ss(i));let r=wd(i);return!r||!Object.prototype.hasOwnProperty.call(r,e)?null:J(r[e])}function Ms(i){if(!Array.isArray(i)||!i.length)throw new TypeError("At least one history source is required");return i.map(e=>{var n,s,a;let t=typeof e=="string"?e:(n=e==null?void 0:e.entityId)!=null?n:e==null?void 0:e.entity,r=typeof e=="object"&&e&&(s=e.attribute)!=null?s:null;if(typeof t!="string"||!/^[a-z0-9_]+\.[a-z0-9_]+$/i.test(t))throw new TypeError(`Invalid history entity ID: ${t}`);if(r!==null&&(typeof r!="string"||!r.trim()))throw new TypeError("History source attribute must be a non-empty string");return{entityId:t.trim(),attribute:(a=r==null?void 0:r.trim())!=null?a:null}})}function xd(i,e,t,r=Date.now()){var a,o,c,l,d,u;if(!i||typeof i!="object"||Array.isArray(i))throw new TypeError("Home Assistant returned an invalid history response");let n=Ms(e),s=new Map;for(let h of n){let p=i[h.entityId];if(p!==void 0&&!Array.isArray(p))throw new TypeError(`Home Assistant returned an invalid history list for ${h.entityId}`);let f=(p!=null?p:[]).map((g,_)=>{var k;let w=_d(g);return w===null||w>=t.end||w>r?null:{entityId:h.entityId,attribute:h.attribute,timestamp:w,value:kd(g,h.attribute),state:(k=Ss(g))!=null?k:null,boundaryEffective:w<t.start,transitionInWindow:w>=t.start&&w<t.end,order:_,orderKnown:!0,origin:"recorder"}}).filter(Boolean).sort((g,_)=>g.timestamp-_.timestamp||g.order-_.order),b=(a=f.filter(g=>g.timestamp<=t.start).at(-1))!=null?a:null,m=(c=(o=f[0])==null?void 0:o.timestamp)!=null?c:null,y=(d=(l=f.at(-1))==null?void 0:l.timestamp)!=null?d:null,v=ee(h);s.set(v,{source:h,observations:f,status:f.some(g=>Number.isFinite(g.value))?"available":"unavailable",retrievedAt:r,observedThrough:y,requestedWindow:{start:t.start,end:t.end},coverage:{complete:!1,kind:"unknown",reason:"Recorder history does not report retention or interval completeness",requested:{start:t.start,end:t.end},observed:{firstTimestamp:m,lastTimestamp:y},boundaryState:{requested:!0,found:b!==null,timestamp:(u=b==null?void 0:b.timestamp)!=null?u:null},futureInterval:t.end>r}})}return s}function ee(i){var e;return`${i.entityId}\0${(e=i.attribute)!=null?e:""}`}async function Cs(i,e,t,r=Date.now){if(typeof(i==null?void 0:i.callWS)!="function")throw new TypeError("Home Assistant callWS is required");if((t==null?void 0:t.mode)!=="statistics"||!t.statistics)throw new TypeError("A statistics acquisition plan is required");let n=Ms(e),s=[...new Set(n.filter(u=>!u.attribute).map(u=>u.entityId))].sort(),a=s.length?await i.callWS({type:"recorder/get_statistics_metadata",statistic_ids:s}):[];if(!Array.isArray(a))throw new TypeError("Home Assistant returned invalid statistics metadata");let o=new Map(a.filter(u=>u&&typeof u.statistic_id=="string").map(u=>[u.statistic_id,u])),c=new Map(n.map(u=>{var m,y,v,g,_;let h=o.get(u.entityId),p=(g=(v=(y=(m=i.states)==null?void 0:m[u.entityId])==null?void 0:y.attributes)==null?void 0:v.unit_of_measurement)!=null?g:null,f=(_=h==null?void 0:h.display_unit_of_measurement)!=null?_:null,b=u.attribute?"Long-term statistics are not available for entity attributes":h?h.mean_type===2||h.has_mean!==!0&&h.mean_type!==1?"Statistics do not provide min/max":p!==f?"Statistics and entity units are incompatible":null:"Statistics metadata is unavailable";return[ee(u),{source:u,observations:[],statistics:{buckets:[],unit:f},status:"unavailable",retrievedAt:r(),coverage:{complete:!1,kind:b?"incomplete":"unknown",reason:b,requested:{...t.statistics}}}]})),l=s.filter(u=>{var h;return!((h=c.get(ee({entityId:u,attribute:null})))!=null&&h.coverage.reason)}),d=744*60*60*1e3;for(let u=t.statistics.start;l.length&&u<t.statistics.end;){let h=Math.min(t.statistics.end,u+d),p=t.trace,f=p?X():0;p&&G("statistics.websocket.start",{...p,entities:l,start:new Date(u).toISOString(),end:new Date(h).toISOString()});let b=await i.callWS({type:"recorder/statistics_during_period",start_time:new Date(u).toISOString(),end_time:new Date(h).toISOString(),statistic_ids:l,period:"hour",types:["min","max"]});if(p&&G("statistics.websocket.end",{...p,elapsedMs:X()-f,responseCounts:Object.fromEntries(l.map(m=>[m,Array.isArray(b==null?void 0:b[m])?b[m].length:null]))}),!b||typeof b!="object"||Array.isArray(b))throw new TypeError("Home Assistant returned invalid statistics");for(let m of l){let y=c.get(ee({entityId:m,attribute:null})),v=b[m];if(!Array.isArray(v)){y.coverage={...y.coverage,kind:"incomplete",reason:"Statistics are missing for the requested period"};continue}let g=[...v].sort((w,k)=>{var x,C;return((x=w==null?void 0:w.start)!=null?x:1/0)-((C=k==null?void 0:k.start)!=null?C:1/0)}),_=u;for(let w of g){if(!Number.isFinite(w==null?void 0:w.start)||w.start<_||w.start<u||w.start%36e5!==0||w.end!==w.start+36e5||w.end>h||!Number.isFinite(w.min)||!Number.isFinite(w.max)||w.min>w.max){y.coverage={...y.coverage,kind:"incomplete",reason:"Statistics contain missing or malformed hourly buckets",...(w==null?void 0:w.start)!==t.statistics.end-36e5||w.start<_?{otherInvalid:!0}:{}};continue}w.start!==_&&(y.coverage={...y.coverage,kind:"incomplete",reason:"Statistics contain missing or malformed hourly buckets"}),y.statistics.buckets.push({start:w.start,end:w.end,min:w.min,max:w.max}),_=w.end}_!==h&&(y.coverage={...y.coverage,kind:"incomplete",reason:"Statistics contain missing or malformed hourly buckets"})}u=h}for(let u of c.values())u.statistics.buckets.length&&(u.status="available");for(let u of c.values())u.statistics.missingBuckets=Math.max(0,(t.statistics.end-t.statistics.start)/36e5-u.statistics.buckets.length);return c}async function Ps(i,e,t,r=Date.now){var u,h,p,f;if(((u=t.acquisition)==null?void 0:u.mode)!=="statistics")return dl(i,e,t,r);let n=Math.floor(t.end/36e5)*36e5,s={mode:"statistics",statistics:{start:t.start,end:n},trace:t[Yt]},a=t.end>n?{...t,start:n}:null;a&&s.trace&&Object.defineProperty(a,Yt,{value:s.trace});let[o,c]=await Promise.allSettled([Cs(i,e,s,r),a?dl(i,e,a,r):Promise.resolve(null)]);if(o.status==="rejected")throw o.reason;if(c.status==="rejected")throw c.reason;let l=o.value,d=c.value;for(let[b,m]of l){let y=d==null?void 0:d.get(b);m.observations=(h=y==null?void 0:y.observations)!=null?h:[],m.rawWindow=a?{start:a.start,end:a.end}:null,m.statisticsWindow={...s.statistics},m.coverage={...m.coverage,raw:(p=y==null?void 0:y.coverage)!=null?p:null,rawAvailable:a?(y==null?void 0:y.status)==="available":null,statistics:{...m.coverage},requested:{start:t.start,end:t.end}},a&&(!y||y.status!=="available")&&(m.coverage={...m.coverage,kind:"incomplete",reason:(f=m.coverage.reason)!=null?f:"Current-hour Recorder history is unavailable"})}return l}async function dl(i,e,t,r=Date.now){if(typeof(i==null?void 0:i.callWS)!="function")throw new TypeError("Home Assistant callWS is required");let n=Ms(e),s=[...new Set(n.map(d=>d.entityId))].sort(),a=t[Yt],o=a?X():0;a&&G("recorder.websocket.start",{...a,entities:s,start:new Date(t.start).toISOString(),end:new Date(t.end).toISOString(),timeZone:t.timeZone});let c;try{c=await i.callWS({type:"history/history_during_period",start_time:new Date(t.start).toISOString(),end_time:new Date(t.end).toISOString(),entity_ids:s,include_start_time_state:!0,significant_changes_only:!1,minimal_response:n.every(d=>!d.attribute),no_attributes:n.every(d=>!d.attribute)})}catch(d){throw a&&G("recorder.websocket.error",{...a,elapsedMs:X()-o,error:String(d)}),d}a&&G("recorder.websocket.end",{...a,elapsedMs:X()-o,responseCounts:c&&typeof c=="object"&&!Array.isArray(c)?Object.fromEntries(s.map(d=>[d,Array.isArray(c[d])?c[d].length:null])):null});let l=a?X():0;a&&G("recorder.normalization.start",a);try{let d=xd(c,n,t,r());return a&&G("recorder.normalized",{...a,elapsedMs:X()-l,observations:[...d.values()].map(u=>({source:u.source,count:u.observations.length}))}),d}catch(d){throw a&&G("recorder.normalization.error",{...a,elapsedMs:X()-l,error:String(d)}),d}}var Rs=L(()=>{Ue();zi()});function Li(i){var r,n,s;let e=typeof i=="string"?i:(r=i==null?void 0:i.entityId)!=null?r:i==null?void 0:i.entity,t=typeof i=="object"&&i&&(n=i.attribute)!=null?n:null;if(typeof e!="string"||!/^[a-z0-9_]+\.[a-z0-9_]+$/i.test(e.trim()))throw new TypeError(`Invalid history entity ID: ${e}`);if(t!==null&&(typeof t!="string"||!t.trim()))throw new TypeError("History source attribute must be a non-empty string");return{entityId:e.trim(),attribute:(s=t==null?void 0:t.trim())!=null?s:null}}function Oe(i,e={}){var t,r;return{...i,observations:(t=i.observations)!=null?t:[],coverage:{...(r=i.coverage)!=null?r:{}},requestedWindow:i.requestedWindow?{...i.requestedWindow}:null,acquiredWindow:i.acquiredWindow?{...i.acquiredWindow}:null,...e}}function Sd(i){var r;let e=(r=i==null?void 0:i.last_updated)!=null?r:i==null?void 0:i.last_changed,t=e instanceof Date?e.getTime():Date.parse(String(e!=null?e:""));return Number.isFinite(t)?t:null}function Md(i,e){var t,r;return!i||["unknown","unavailable"].includes(String((t=i.state)!=null?t:"").trim().toLowerCase())?null:e?J((r=i.attributes)==null?void 0:r[e]):J(i.state)}function $s(i,e){return i.timestamp-e.timestamp||i.order-e.order}function ul(i,e){let t=0,r=i.length;for(;t<r;){let n=t+r>>>1;i[n].timestamp<=e?t=n+1:r=n}return t?i[t-1]:null}function rn(i,e){var t,r,n,s,a,o,c,l,d;return((r=(t=i.acquisition)==null?void 0:t.mode)!=null?r:"raw")!=="statistics"?i.start:Math.min((l=(c=(a=(n=i.acquisition.raw)==null?void 0:n.start)!=null?a:(s=i.acquisition.statistics)==null?void 0:s.end)!=null?c:(o=e==null?void 0:e.rawWindow)==null?void 0:o.start)!=null?l:i.start,(d=e==null?void 0:e.retainedRawStart)!=null?d:1/0)}function Ts(...i){var t;let e=new Map;for(let r of i.flat()){let n=r.origin==="live"?`live:${r.order}`:`recorder:${(t=r.orderDomain)!=null?t:""}:${r.timestamp}:${r.order}:${String(r.value)}:${String(r.state)}`;e.has(n)||e.set(n,r)}return[...e.values()].sort($s)}function Cd(i,e,t){if(!Array.isArray(i)||!Number.isFinite(e)||!Number.isFinite(t))return!1;let r=e;for(let n of[...i].sort((s,a)=>s.start-a.start))if(!(!Number.isFinite(n==null?void 0:n.start)||!Number.isFinite(n==null?void 0:n.end)||n.end<=e)){if(n.start>t)break;if(n.start!==r)return!1;if(r=n.end,r>t)return!0}return!1}function Pd(i){let e=[];for(let t=0;t<i.length;){let r=i[t].timestamp,n=t+1;for(;n<i.length&&i[n].timestamp===r;)n+=1;let s=i.slice(t,n);if(s.length<=1)e.push(...s);else if(s.every(a=>a.origin==="live"))e.push(...Zt(s));else if(s.every(a=>a.origin!=="live"))e.push(...s);else{let a=s.filter(c=>c.origin!=="live"),o=Zt(s)[0];e.push(...a),o!=null&&o.ambiguous?e.push({...o,origin:"live"}):(o==null?void 0:o.origin)==="live"&&e.push(o)}t=n}return e.sort($s)}function qi(i,e={}){let t=i!=null&&i.connection&&typeof i.connection=="object"?i.connection:i;if(!t||typeof t!="object")throw new TypeError("A Home Assistant connection is required");return Is.has(t)||Is.set(t,new As(e)),Is.get(t)}var As,Is,Fs=L(()=>{Ue();xs();Rs();zi();As=class{constructor({provider:e=Ps,now:t=Date.now,ttlMs:r=3e4,maxEntries:n=128,maxConsumers:s=256,maxLiveObservations:a=5e4,requestTimeoutMs:o=3e4}={}){if(typeof e!="function")throw new TypeError("provider must be a function");this.provider=e,this.now=t,this.ttlMs=r,this.maxEntries=n,this.maxConsumers=s,this.maxLiveObservations=Math.max(1,Math.floor(a)),this.liveCompactionSlack=Math.max(1,Math.min(5e3,Math.floor(this.maxLiveObservations/10))),this.requestTimeoutMs=o,this.cache=new Map,this.inflight=new Map,this.statisticsRetries=new Map,this.generations=new Map,this.sourceEpochs=new Map,this.queue=[],this.flushScheduled=!1,this.consumers=new Map,this.families=new Map,this.sourceHistories=new Map,this.acceptedFlights=new Map,this.acceptedSources=new Map,this.nextFlightId=0,this.nextConsumerId=0,this.liveSequence=0,this.activeBatches=0,this.batchWaiters=[],this.batchGeneration=0,this.retiredBatches=0,this.batchLeases=new Set,this.cacheExpiryTimer=null}request({hass:e,sources:t,window:r,force:n=!1,debugResolutionId:s=null}){if(!r||typeof r.cacheKey!="string"||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.end<=r.start)throw new TypeError("A resolved positive-duration time window is required");if(!Array.isArray(t))throw new TypeError("History sources must be an array");let a=[...new Map(t.map(c=>{let l=Li(c);return[ee(l),l]})).values()],o=a.map(c=>this._requestSource(e,c,r,n,s));return Promise.all(o).then(c=>new Map(c.map((l,d)=>{var p;let u=s?X():0,h=this._decorateForActiveConsumers(a[d],r,l);return s&&G("journal.merge",{resolutionId:s,acquisitionId:(p=l.acquisitionId)!=null?p:null,source:a[d],elapsedMs:X()-u,observations:h.observations.length}),[ee(a[d]),h]})))}_cacheKey(e,t){return`${ee(e)}${t.cacheKey}`}_historyKey(e,t){var r,n;return`${e}${(n=(r=t.acquisition)==null?void 0:r.mode)!=null?n:"raw"}`}_pruneSourceEpoch(e){[...this.sourceHistories.keys()].some(t=>t.startsWith(`${e}`))||[...this.cache.values()].some(t=>ee(t.source)===e)||[...this.inflight.values()].some(t=>t.sourceKey===e)||[...this.statisticsRetries.keys()].some(t=>t.startsWith(`${e}`))||this.sourceEpochs.delete(e)}retryRecentStatistics({hass:e,source:t,window:r,record:n}){var b,m,y,v,g;let s=Li(t),a=(b=n==null?void 0:n.statisticsWindow)==null?void 0:b.end,o=a-36e5;if(!Number.isFinite(a)||this.now()-a>2*36e5||this.now()<a||(y=(m=n.statistics)==null?void 0:m.buckets)!=null&&y.some(_=>_.start===o))return Promise.resolve(null);let c=this._cacheKey(s,r),l=`${c}${o}`;if(this.statisticsRetries.has(l))return this.statisticsRetries.get(l);let d=(v=this.generations.get(c))!=null?v:0,u=(g=this.sourceEpochs.get(ee(s)))!=null?g:0,h=n.acquisitionId,f=this._runBatch(async _=>{if(_.queueTimeout)throw new Error("Statistics retry acquisition queue timed out");let w=Cs(e,[s],{mode:"statistics",statistics:{start:o,end:a}},this.now);_.request=w;let k;try{let x=[w,_.retired.then(()=>{throw new Error("Connection disconnected")})];return Number.isFinite(this.requestTimeoutMs)&&this.requestTimeoutMs>0&&x.push(new Promise((C,S)=>{k=setTimeout(()=>S(new Error("Statistics retry timed out")),this.requestTimeoutMs)})),await Promise.race(x)}finally{clearTimeout(k)}}).then(_=>{var D,F,$,R,I,N,E,B,j,U,q;let w=($=(F=(D=_.get(ee(s)))==null?void 0:D.statistics)==null?void 0:F.buckets)==null?void 0:$[0];if(!w||((R=this.generations.get(c))!=null?R:0)!==d||((I=this.sourceEpochs.get(ee(s)))!=null?I:0)!==u)return null;let k=this.families.get(c),x=(N=this.cache.get(c))!=null?N:k==null?void 0:k.recordMetadata;if(!x||x.acquisitionId!==h||(B=(E=x.statistics)==null?void 0:E.buckets)!=null&&B.some(H=>H.start===o))return null;let C=Math.max(0,((j=x.statistics.missingBuckets)!=null?j:1)-1),S=(U=x.coverage)==null?void 0:U.statistics,T=C===0&&(S==null?void 0:S.kind)==="incomplete"&&!(S!=null&&S.otherInvalid),M=((q=x.coverage)==null?void 0:q.rawAvailable)===!1,P={...x.coverage,...T&&!M?{kind:"unknown",reason:null}:{},...T&&M?{kind:"incomplete",reason:"Current-hour Recorder history is unavailable"}:{},statistics:T?{...S,kind:"unknown",reason:null}:S},A={...x,statistics:{...x.statistics,missingBuckets:C,buckets:[...x.statistics.buckets,w].sort((H,Q)=>H.start-Q.start)},coverage:P};return A.retainedRawStart===o&&delete A.retainedRawStart,this.cache.has(c)&&this.cache.set(c,A),k&&(k.recordMetadata={...A,observations:[]}),this._notify(c,A,!1),A}).catch(()=>null).finally(()=>{this.statisticsRetries.delete(l),this._pruneSourceEpoch(ee(s))});return this.statisticsRetries.set(l,f),f}_covers(e,t){let r=e==null?void 0:e.acquiredWindow;return!r||r.start>t.start?!1:r.end>=t.end}_coverageCovers(e,t,r){var s;if(r!=="statistics"||((s=e==null?void 0:e.coverage)==null?void 0:s.kind)!=="incomplete")return!0;let n=e.coverage.requested;return(n==null?void 0:n.start)===(t==null?void 0:t.start)&&(n==null?void 0:n.end)===(t==null?void 0:t.end)}_requestSource(e,t,r,n,s=null){var g,_,w,k,x,C;let a=this._cacheKey(t,r),o=ee(t),c=(g=this.sourceEpochs.get(o))!=null?g:0,l=(w=(_=r.acquisition)==null?void 0:_.mode)!=null?w:"raw",d=this._touch(a);if(this._coverageCovers(d,r,l)||(d=null),!n&&(!d||!this._covers(d,r))){let S=[...this.cache.entries()].find(([,T])=>{var M,P;return ee(T.source)===ee(t)&&((M=T.acquisitionMode)!=null?M:"raw")===l&&((P=T.sourceEpoch)!=null?P:0)===c&&!T.stale&&this.now()-T.fetchedAt<this.ttlMs&&this._covers(T,r)&&this._coverageCovers(T,r,l)});S&&(d=this._touch(S[0]))}let u=!n&&d&&!d.stale&&((k=d.sourceEpoch)!=null?k:0)===c&&this.now()-d.fetchedAt<this.ttlMs,h=u?this._covers(d,r)&&this._coverageCovers(d,r,l):!1;if(s&&G("cache.check",{resolutionId:s,source:t,force:n,found:!!d,fresh:n?null:!!u,coversRequested:d?u?h:this._covers(d,r):!1,acquiredWindow:(x=d==null?void 0:d.acquiredWindow)!=null?x:null,requestedWindow:{start:r.start,end:r.end}}),u&&h)return s&&G("cache.hit",{resolutionId:s,source:t}),Promise.resolve(Oe(d,{cache:"hit",stale:!1,requestedWindow:{start:r.start,end:r.end}}));s&&G("cache.miss",{resolutionId:s,source:t,force:n});let p=(C=this.generations.get(a))!=null?C:0,f=this.queue.find(S=>{var T,M,P;return S.sourceKey===o&&S.sourceEpoch===c&&S.generation===((T=this.generations.get(S.cacheKey))!=null?T:0)&&(S.cacheKey===a||l==="raw"&&((P=(M=S.window.acquisition)==null?void 0:M.mode)!=null?P:"raw")==="raw")});if(f)return s&&G("acquisition.join_queued",{resolutionId:s,acquisitionId:f.id,source:t}),f.window={...f.window,start:Math.min(f.window.start,r.start),end:Math.max(f.window.end,r.end)},f.promise.then(S=>Oe(S,{requestedWindow:{start:r.start,end:r.end}}));let b=[...this.inflight.values()].find(S=>{var T,M,P;return S.sourceKey===o&&((M=(T=S.window.acquisition)==null?void 0:T.mode)!=null?M:"raw")===l&&S.generation===((P=this.generations.get(S.cacheKey))!=null?P:0)&&S.sourceEpoch===c&&(l!=="statistics"||S.window.start===r.start&&S.window.end===r.end)&&S.window.start<=r.start&&S.window.end>=r.end});if(b)return s&&G("acquisition.join_inflight",{resolutionId:s,acquisitionId:b.id,source:t}),b.promise.then(S=>Oe(S,{requestedWindow:{start:r.start,end:r.end}}));let m,y=new Promise(S=>{m=S}),v={id:++this.nextFlightId,hass:e,source:t,sourceKey:o,window:{...r},requestedWindow:{start:r.start,end:r.end},cacheKey:a,generation:p,resolve:m,promise:y,startedAt:this.now(),sourceEpoch:c};return this.inflight.set(v.id,v),s&&G("acquisition.queued",{resolutionId:s,acquisitionId:v.id,source:t}),this.queue.push(v),this._scheduleFlush(),y.then(S=>Oe(S,{requestedWindow:{start:r.start,end:r.end}}))}_scheduleFlush(){this.flushScheduled||(this.flushScheduled=!0,Promise.resolve().then(()=>this._flush()))}async _runBatch(e){let t=this.batchGeneration,r=!0;if(this.activeBatches>=3?r=await new Promise(c=>{let l={resolve:c,timer:null};Number.isFinite(this.requestTimeoutMs)&&this.requestTimeoutMs>0&&(l.timer=setTimeout(()=>{let d=this.batchWaiters.indexOf(l);d>=0&&this.batchWaiters.splice(d,1),c(!1)},this.requestTimeoutMs)),this.batchWaiters.push(l)}):this.activeBatches+=1,!r)return e({queueTimeout:!0});if(t!==this.batchGeneration)return this.retiredBatches-=1,e({queueTimeout:!0});let n,s=new Promise(c=>{n=c}),a={request:null,generation:t,retired:s,retire:n};this.batchLeases.add(a);let o=()=>{if(this.batchLeases.delete(a),t!==this.batchGeneration){this.retiredBatches-=1;return}let c=this.batchWaiters.shift();c?(clearTimeout(c.timer),c.resolve(!0)):this.activeBatches-=1};try{return await e(a)}finally{a.request?Promise.resolve(a.request).then(o,o):o()}}retireConnection(){this.retiredBatches+=this.activeBatches,this.activeBatches=0,this.batchGeneration+=1;for(let e of this.batchLeases)e.retire();for(let e of this.batchWaiters.splice(0))clearTimeout(e.timer),e.resolve(!1)}async _flush(){this.flushScheduled=!1;let e=this.queue.splice(0),t=new Map;for(let n of e){let s=`${n.window.cacheKey}\0${n.window.timeZone}`;t.has(s)||t.set(s,[]),t.get(s).push(n)}let r=[];for(let n of t.values()){let s=new Map;for(let o of n)s.has(o.sourceKey)||s.set(o.sourceKey,[]),s.get(o.sourceKey).push(o);let a=[...s.values()];for(let o=0;o<a.length;o+=4)r.push(a.slice(o,o+4).flat())}await Promise.all(r.map(n=>this._runBatch(async s=>{var p,f,b,m,y,v,g,_,w,k,x,C,S,T,M,P,A,D,F,$,R,I,N,E,B,j,U,q,H,Q,he,me,ye,oe,fe,we,Re,Te,Se;let a={...n[0].window,start:Math.min(...n.map(O=>O.window.start)),end:Math.max(...n.map(O=>O.window.end))},o=[...new Map(n.map(O=>[O.sourceKey,O.source])).values()];if(((f=(p=a.acquisition)==null?void 0:p.mode)!=null?f:"raw")==="raw"){let O=new Set(n.map(le=>le.sourceKey)),Ie=Math.floor(this.now()/6e4)*6e4-1440*6e4,ke=[...this.consumers.values()].filter(le=>{var pe,re;return O.has(le.sourceKey)&&le.window.cacheKey!==a.cacheKey&&le.window.start>=Ie&&((re=(pe=le.window.acquisition)==null?void 0:pe.mode)!=null?re:"raw")==="raw"});for(let le of ke)a.start=Math.min(a.start,le.window.start),a.end=Math.max(a.end,le.window.end)}let c=Ze(),l=c?{batchId:mt("batch"),acquisitionIds:n.map(O=>O.id)}:null,d=c?X():0;l&&(Object.defineProperty(a,Yt,{value:l}),G("acquisition.batch.start",{...l,sources:o,requestedWindow:{start:a.start,end:a.end},timeZone:a.timeZone}));let u,h=null;try{if(s.queueTimeout)throw new Error("Recorder history acquisition queue timed out");let O=this.provider(n[0].hass,o,a,this.now);s.request=O;let Ie;try{let ke=[O,s.retired.then(()=>{throw new Error("Connection disconnected")})];Number.isFinite(this.requestTimeoutMs)&&this.requestTimeoutMs>0&&ke.push(new Promise((le,pe)=>{Ie=setTimeout(()=>pe(new Error("Recorder history request timed out")),this.requestTimeoutMs)})),u=await Promise.race(ke)}finally{clearTimeout(Ie)}}catch(O){h=O}l&&G(h?"acquisition.batch.error":"acquisition.batch.response",{...l,elapsedMs:X()-d,timeoutMs:this.requestTimeoutMs,error:h?String(h):null});for(let O of n){let Ie=l?X():0;l&&G("acquisition.source.merge.start",{...l,acquisitionId:O.id,source:O.source});let ke=(b=this.generations.get(O.cacheKey))!=null?b:0,le=((m=this.sourceEpochs.get(O.sourceKey))!=null?m:0)===O.sourceEpoch,pe=this.acceptedFlights.get(O.cacheKey),re=`${O.sourceKey}${(v=(y=O.window.acquisition)==null?void 0:y.mode)!=null?v:"raw"}`,Ne=this.acceptedSources.get(re),Xe=O.id<Math.max((g=pe==null?void 0:pe.id)!=null?g:0,(_=Ne==null?void 0:Ne.id)!=null?_:0),ge=u==null?void 0:u.get(O.sourceKey),Le=this.families.get(O.cacheKey),te=(w=this.cache.get(O.cacheKey))!=null?w:Le!=null&&Le.recordMetadata?{...Le.recordMetadata,observations:Le.history.observations}:null,Z;if(Xe){let ne=((k=pe==null?void 0:pe.id)!=null?k:0)>=((x=Ne==null?void 0:Ne.id)!=null?x:0)?pe:Ne;Z=ne!=null&&ne.record?Oe(ne.record,{cache:"superseded"}):{source:O.source,observations:[],status:"stale",stale:!0,coverage:{complete:!1,kind:"unknown",reason:"Superseded acquisition"}}}else if(h&&ke===O.generation&&le)Z=te?Oe(te,{status:"stale",stale:!0,error:h,cache:"stale"}):{source:O.source,observations:[],status:"unavailable",stale:!1,retrievedAt:this.now(),observedThrough:null,requestedWindow:O.requestedWindow,acquiredWindow:null,error:h,coverage:{complete:!1,kind:"unknown",reason:"History provider request failed",requested:O.requestedWindow}},te&&this.cache.has(O.cacheKey)&&this.cache.set(O.cacheKey,Z);else if(ke!==O.generation||!le)Z=te?Oe(te,{stale:!0,cache:"superseded"}):ge?{...ge,status:"stale",stale:!0,coverage:{...ge.coverage,reason:"Superseded by an invalidation"}}:{source:O.source,observations:[],status:"stale",stale:!0,retrievedAt:this.now(),observedThrough:null,requestedWindow:O.requestedWindow,acquiredWindow:{start:a.start,end:a.end},coverage:{complete:!1,kind:"unknown",reason:"Superseded by an invalidation"}};else if(!ge)Z={source:O.source,observations:[],status:"unavailable",stale:!1,retrievedAt:this.now(),observedThrough:null,requestedWindow:O.requestedWindow,acquiredWindow:null,coverage:{complete:!1,kind:"unknown",reason:"History response omitted the requested source",requested:O.requestedWindow}};else{let ne=this.sourceHistories.get(this._historyKey(O.sourceKey,O.window)),ve=((C=ne==null?void 0:ne.observations)!=null?C:[]).filter(V=>V.origin==="live"),De=(S=te==null?void 0:te.observations.filter(V=>V.origin==="live"))!=null?S:[],Fe=Number.isFinite(ne==null?void 0:ne.retentionFloor)?ne.retentionFloor:Number.isFinite(te==null?void 0:te.retentionFloor)?te.retentionFloor:null,Ae=((T=ge.observations)!=null?T:[]).map((V,ce)=>{var Qe;return{timestamp:V.timestamp,value:V.value,state:V.state,order:(Qe=V.order)!=null?Qe:ce,orderKnown:V.orderKnown===!0,origin:V.origin,orderDomain:`recorder:${O.id}`,...V.ambiguous?{ambiguous:!0}:{}}}),xe=Math.min(...[(M=te==null?void 0:te.rawWindow)==null?void 0:M.start,te==null?void 0:te.retainedRawStart].filter(V=>{var ce,Qe;return Number.isFinite(V)&&ge.statisticsWindow&&V<ge.statisticsWindow.end&&!((Qe=(ce=ge.statistics)==null?void 0:ce.buckets)!=null&&Qe.some(nr=>nr.start===V))})),Je=(A=(P=te==null?void 0:te.observations)==null?void 0:P.filter(V=>V.origin==="recorder"&&V.timestamp<xe).at(-1))==null?void 0:A.timestamp,Ee=Number.isFinite(xe)?te.observations.filter(V=>V.origin==="recorder"&&(V.timestamp>=xe||V.timestamp===Je)&&V.timestamp<ge.statisticsWindow.end):[],qe=this.provider===Ps&&!Ee.length&&!De.length&&!ve.length?Ae:Ts(Ae,Ee,De,ve),We=(D=qe.filter(V=>V.timestamp<=O.requestedWindow.start).at(-1))!=null?D:null,kt=($=(F=qe.at(-1))==null?void 0:F.timestamp)!=null?$:null,ie=qe.filter(V=>V.origin==="live").reduce((V,ce)=>Math.max(V,ce.timestamp),-1/0);Z={...ge,observations:qe,observationsOrdered:!0,acquisitionMode:(I=(R=a.acquisition)==null?void 0:R.mode)!=null?I:"raw",sourceEpoch:O.sourceEpoch,...Ee.length?{retainedRawStart:xe}:{},requestedWindow:O.requestedWindow,acquiredWindow:{start:a.start,end:Math.min(a.end,this.now())},...Number.isFinite(Fe)?{retentionFloor:Fe}:{},recorderBoundaryTimestamp:(E=(N=Ae.filter(V=>V.timestamp<=a.start).at(-1))==null?void 0:N.timestamp)!=null?E:null,fetchedAt:this.now(),requestStartedAt:O.startedAt,acquisitionId:O.id,liveThrough:Number.isFinite(ie)?ie:null,observedThrough:kt,coverage:{...ge.coverage,recorderObserved:{...(j=(B=ge.coverage)==null?void 0:B.observed)!=null?j:{}},requested:{...O.requestedWindow},acquisitionRequest:{start:a.start,end:a.end},observed:{...(q=(U=ge.coverage)==null?void 0:U.observed)!=null?q:{}},liveObserved:Number.isFinite(ie)?{firstTimestamp:qe.filter(V=>V.origin==="live").reduce((V,ce)=>Math.min(V,ce.timestamp),1/0),lastTimestamp:ie}:{firstTimestamp:null,lastTimestamp:null},boundaryState:{requested:!0,found:We!==null,timestamp:(H=We==null?void 0:We.timestamp)!=null?H:null,origin:(Q=We==null?void 0:We.origin)!=null?Q:null},futureInterval:O.requestedWindow.end>this.now(),...Number.isFinite(ie)?{liveObservedThrough:ie}:{}},cache:"miss",stale:!1};for(let[V,ce]of this.cache)if(!(V===O.cacheKey||ee(ce.source)!==O.sourceKey||((he=ce.acquisitionMode)!=null?he:"raw")!==Z.acquisitionMode))if(ce.acquiredWindow&&this._covers(Z,ce.acquiredWindow)){let Qe=(oe=(ye=(me=ce.coverage)==null?void 0:me.requested)!=null?ye:ce.requestedWindow)!=null?oe:ce.acquiredWindow;this._coverageCovers(Z,Qe,Z.acquisitionMode)&&this.cache.set(V,Oe(Z,{requestedWindow:ce.requestedWindow,cache:"hit"}))}else(!ce.acquiredWindow||!Z.acquiredWindow||ce.acquiredWindow.start<Z.acquiredWindow.end&&Z.acquiredWindow.start<ce.acquiredWindow.end)&&this.cache.delete(V);this._store(O.cacheKey,Z)}if(!Xe&&ke===O.generation&&le&&(this.acceptedFlights.set(O.cacheKey,{id:O.id,record:Z}),this.acceptedSources.set(re,{id:O.id,record:Z})),l&&G("acquisition.source.result",{...l,acquisitionId:O.id,source:O.source,mergeMs:X()-Ie,observations:(we=(fe=Z.observations)==null?void 0:fe.length)!=null?we:0,status:Z.status,stale:Z.stale,acquiredWindow:(Re=Z.acquiredWindow)!=null?Re:null,coverage:Z.coverage,error:Z.error?String(Z.error):null,superseded:Xe||ke!==O.generation}),O.resolve(Oe(Z)),this.inflight.delete(O.id),[...this.inflight.values()].some(ne=>{var ve,De,Fe,Ae;return ne.sourceKey===O.sourceKey&&((De=(ve=ne.window.acquisition)==null?void 0:ve.mode)!=null?De:"raw")===((Ae=(Fe=O.window.acquisition)==null?void 0:Fe.mode)!=null?Ae:"raw")})||this.acceptedSources.delete(re),this._pruneSourceEpoch(O.sourceKey),[...this.inflight.values()].some(ne=>ne.cacheKey===O.cacheKey)||(this.generations.delete(O.cacheKey),this.acceptedFlights.delete(O.cacheKey)),!Xe&&ke===O.generation&&le){let ne=l?X():0;if(this._notify(O.cacheKey,Z),!Z.stale&&!Z.error&&Z.acquisitionMode==="raw"&&Z.acquiredWindow)for(let[ve,De]of this.families){if(ve===O.cacheKey||!ve.startsWith(`${O.sourceKey}`))continue;let Fe=[...this.consumers.values()].filter(xe=>xe.familyKey===ve);if(!Fe.length||Fe.some(xe=>{var Je,Ee;return((Ee=(Je=xe.window.acquisition)==null?void 0:Je.mode)!=null?Ee:"raw")!=="raw"||!this._covers(Z,xe.window)})||((Se=(Te=De.recordMetadata)==null?void 0:Te.acquisitionId)!=null?Se:0)>O.id||[...this.inflight.values()].some(xe=>xe.cacheKey===ve&&xe.id>O.id))continue;let Ae=this.cache.get(ve);Ae&&this.cache.set(ve,Oe(Z,{requestedWindow:Ae.requestedWindow})),this._notify(ve,Z)}l&&G("journal.notify",{...l,acquisitionId:O.id,source:O.source,elapsedMs:X()-ne})}}})))}_touch(e){let t=this.cache.get(e);return t?(this.cache.delete(e),this.cache.set(e,t),t):null}_store(e,t){var n,s,a,o,c,l,d,u;let r=this.cache.get(e);if(r){let h=(o=(a=(n=r.requestedWindow)==null?void 0:n.end)!=null?a:(s=r.acquiredWindow)==null?void 0:s.end)!=null?o:-1/0,p=(u=(d=(c=t.requestedWindow)==null?void 0:c.end)!=null?d:(l=t.acquiredWindow)==null?void 0:l.end)!=null?u:-1/0;if(h>p||h===p&&Number.isFinite(r.requestStartedAt)&&Number.isFinite(t.requestStartedAt)&&r.requestStartedAt>t.requestStartedAt)return}for(this.cache.delete(e),this.cache.set(e,t);this.cache.size>this.maxEntries;)this.cache.delete(this.cache.keys().next().value);this._scheduleCacheExpiry()}_scheduleCacheExpiry(){var n,s,a;this.cacheExpiryTimer!==null&&clearTimeout(this.cacheExpiryTimer),this.cacheExpiryTimer=null;let e=new Set([...this.consumers.values()].map(o=>o.familyKey)),t=this.now(),r=1/0;for(let[o,c]of this.cache){if(e.has(o))continue;let l=((n=c.fetchedAt)!=null?n:t)+Math.max(0,this.ttlMs);l<=t?this.cache.delete(o):r=Math.min(r,l)}Number.isFinite(r)&&(this.cacheExpiryTimer=setTimeout(()=>{this.cacheExpiryTimer=null,this._scheduleCacheExpiry()},Math.max(1,Math.min(r-t,2147483647)))),(a=(s=this.cacheExpiryTimer)==null?void 0:s.unref)==null||a.call(s)}_recoverRetentionFloor(e,t){var a,o,c,l,d;let r=e==null?void 0:e.retentionFloor;if(!Number.isFinite(r)||!t||t.stale||t.error||t.cache!=="miss"||((a=t.coverage)==null?void 0:a.kind)==="incomplete")return;let n=t.acquiredWindow;if(!n||!Number.isFinite(n.start)||!Number.isFinite(n.end)||n.start>r||n.end<r)return;let s=null;if(t.statisticsWindow&&t.statistics){let u=t.statisticsWindow;Number.isFinite(u.start)&&u.start<=r&&Number.isFinite(u.end)&&u.end>r&&t.statistics.missingBuckets===0&&((c=(o=t.coverage)==null?void 0:o.statistics)==null?void 0:c.kind)!=="incomplete"&&Cd(t.statistics.buckets,u.start,r)?s=Math.max(n.start,u.start):((l=t.coverage)==null?void 0:l.complete)===!0&&t.rawWindow&&t.rawWindow.start<=r&&t.rawWindow.end>=r&&Number.isFinite(t.recorderBoundaryTimestamp)&&t.recorderBoundaryTimestamp<=t.rawWindow.start&&(s=t.rawWindow.start)}else((d=t.coverage)==null?void 0:d.complete)===!0&&Number.isFinite(t.recorderBoundaryTimestamp)&&t.recorderBoundaryTimestamp<=n.start&&(s=n.start);if(s!==null){let u=Math.ceil(s/6e4)*6e4;u<r&&(e.retentionFloor=u)}}_consumerRecord(e,t,r=!0){var h,p,f,b,m,y,v,g,_,w,k,x,C,S,T,M,P;let n=(h=t.observations)!=null?h:[],s=!1;if(r&&t.acquiredWindow){let A=t.statisticsWindow?(p=t.rawWindow)!=null?p:{start:1/0,end:1/0}:t.acquiredWindow,D=[...this.consumers.values()].filter(F=>F.family.history===e.family.history).map(F=>F.window);if(s=Number.isFinite(t.acquisitionId)&&Number.isFinite((f=e.recordMetadata)==null?void 0:f.acquisitionId)&&t.acquisitionId<e.recordMetadata.acquisitionId,s)n=n.filter(F=>F.origin==="live"),t={...t,...e.recordMetadata,requestedWindow:t.requestedWindow};else if(!t.stale&&!t.error){let F=n.filter(I=>I.origin!=="live"&&I.timestamp<A.start).reduce((I,N)=>Math.max(I,N.timestamp),-1/0),$=D.every(I=>I.start>=A.start);e.observations=e.observations.filter(I=>I.origin==="live"||!(I.timestamp>=A.start&&I.timestamp<A.end||$&&I.timestamp===F));let R=new Set(n.filter(I=>I.origin==="live").map(I=>I.order));e.observations.every(I=>I.origin==="live"&&R.has(I.order))&&D.every(I=>t.acquiredWindow.start<=I.start&&t.acquiredWindow.end>=I.end)&&(e.observations=n,r=!1)}s||(e.recordMetadata={...t,observations:[],coverage:{...(b=t.coverage)!=null?b:{}}}),!s&&Number.isFinite(t.liveThrough)&&(e.family.history.liveThrough=Math.max((m=e.family.history.liveThrough)!=null?m:-1/0,t.liveThrough))}r&&this._mergeIntoHistory(e,n);let a=e.family.history;!Number.isFinite(a.retentionFloor)&&Number.isFinite(t.retentionFloor)&&(a.retentionFloor=t.retentionFloor),s||this._recoverRetentionFloor(a,t),!s&&Number.isFinite(a.retentionFloor)&&(t.retentionFloor=a.retentionFloor);let o=e.observations,c=(y=e.family.history.liveThrough)!=null?y:-1/0,l=[...this.consumers.values()].filter(A=>A.family.history===e.family.history).map(A=>rn(A.window,A.recordMetadata)),d=Math.min(rn(e.window,e.recordMetadata),...l),u=(v=e.recordMetadata)!=null?v:{};return Oe({...u,...t,retentionFloor:(g=e.family.history.retentionFloor)!=null?g:null,acquiredWindow:(w=(_=t.acquiredWindow)!=null?_:u.acquiredWindow)!=null?w:null,fetchedAt:(x=(k=t.fetchedAt)!=null?k:u.fetchedAt)!=null?x:null,retrievedAt:(S=(C=t.retrievedAt)!=null?C:u.retrievedAt)!=null?S:null,coverage:{...(T=u.coverage)!=null?T:{},...(M=t.coverage)!=null?M:{}}},{observations:o,observationsOrdered:!0,historyStart:d,liveThrough:Number.isFinite(c)?c:null,observedThrough:Number.isFinite(t.observedThrough)&&Number.isFinite(c)?Math.max(t.observedThrough,c):Number.isFinite(c)?c:(P=t.observedThrough)!=null?P:null,coverage:{...t.coverage,boundaryState:(()=>{var D,F;let A=ul(o,e.window.start);return{requested:!0,found:A!==null,timestamp:(D=A==null?void 0:A.timestamp)!=null?D:null,origin:(F=A==null?void 0:A.origin)!=null?F:null}})(),liveObservedThrough:Number.isFinite(c)?c:null}})}_mergeIntoHistory(e,t){var b;let r=e.observations,n=[...this.consumers.values()].filter(m=>m.observations===r).map(m=>rn(m.window,m.recordMetadata)),s=[...this.cache.values()].filter(m=>m.observations===r).map(m=>{var y,v,g,_;return m.statisticsWindow?Math.min((v=(y=m.rawWindow)==null?void 0:y.start)!=null?v:m.statisticsWindow.end,(g=m.retainedRawStart)!=null?g:1/0):(_=m.acquiredWindow)==null?void 0:_.start}).filter(Number.isFinite),a=Math.min(rn(e.window,e.recordMetadata),...n,...s),o=e.family.history,c=Math.floor(a/36e5);Number.isFinite(o.pruneHour)||(o.pruneHour=c);let l=r.at(-1);if(t.length===1&&t[0].origin==="live"&&l&&t[0].timestamp>l.timestamp){let m=r;if(c>o.pruneHour&&r.length>1&&r[1].timestamp<a){let y=0,v=r.length;for(;y<v;){let _=y+v>>>1;r[_].timestamp<a?y=_+1:v=_}let g=Math.max(0,y-1);for(;g>0&&r[g-1].timestamp===r[g].timestamp;)g-=1;m=r.slice(g),e.observations=m,o.pruneHour=c}m.push(t[0]),this._compactLiveHistory(o);return}let d=Ts(r,t),u=d.filter(m=>m.timestamp<a),h=d.filter(m=>m.timestamp>=a),p=(b=u.at(-1))==null?void 0:b.timestamp,f=u.filter(m=>m.timestamp===p);e.observations=[...f,...h],this._compactLiveHistory(o)}_compactLiveHistory(e){var l,d;let t=e.observations,r=t.filter(u=>u.origin==="live");if(r.length<=this.maxLiveObservations+this.liveCompactionSlack)return;let n=r.length-this.maxLiveObservations,s=(l=r[n])==null?void 0:l.timestamp;if(!Number.isFinite(s))return;let a=(d=r[n-1])==null?void 0:d.timestamp,o=t.filter(u=>u.origin!=="live"||u.timestamp>=s);Number.isFinite(a)&&a<s&&(o.push(...t.filter(u=>u.origin==="live"&&u.timestamp===a)),o.sort($s));let c=Math.ceil(s/6e4)*6e4;e.observations=Pd(o),e.retentionFloor=Number.isFinite(e.retentionFloor)?Math.max(e.retentionFloor,c):c}_decorateForActiveConsumers(e,t,r){var l,d,u;let n=(l=r.observations)!=null?l:[],s=r.observationsOrdered?ul(n,t.start):n.reduce((h,p)=>p.timestamp<=t.start&&(!h||p.timestamp>=h.timestamp)?p:h,null),a=Oe(r,{requestedWindow:{start:t.start,end:t.end},coverage:{...r.coverage,requested:{start:t.start,end:t.end},boundaryState:{requested:!0,found:s!==null,timestamp:(d=s==null?void 0:s.timestamp)!=null?d:null,origin:(u=s==null?void 0:s.origin)!=null?u:null},acquisitionRequest:r.acquiredWindow?{...r.acquiredWindow}:null}}),o=ee(e),c=[...this.consumers.values()].find(h=>h.sourceKey===o&&h.window.cacheKey===t.cacheKey);return c?this._consumerRecord(c,a):a}subscribe(e,t,r){var f,b;if(typeof r!="function")throw new TypeError("A consumer callback is required");if(this.consumers.size>=this.maxConsumers)throw new RangeError("Active history consumer limit reached");let n=Li(e),s=ee(n),a=this._historyKey(s,t),o=this._cacheKey(n,t),c=this.families.get(o);if(!c){let m=this.sourceHistories.get(a);m||(m={key:a,observations:[],refs:0,retentionFloor:null},this.sourceHistories.set(a,m)),m.refs+=1,c={history:m,recordMetadata:null,refs:0},this.families.set(o,c)}c.refs+=1;let l={id:++this.nextConsumerId,source:n,sourceKey:s,window:t,callback:r,familyKey:o,family:c,get observations(){return this.family.history.observations},set observations(m){this.family.history.observations=m},get recordMetadata(){return this.family.recordMetadata},set recordMetadata(m){this.family.recordMetadata=m}},d=this._cacheKey(n,t),u=this.cache.get(d);u&&(!c.recordMetadata||((f=u.acquisitionId)!=null?f:0)>((b=c.recordMetadata.acquisitionId)!=null?b:0))&&this._consumerRecord(l,Oe(u,{cache:"hit"})),this.consumers.set(l.id,l),this._scheduleCacheExpiry();let h=()=>{--l.family.refs===0&&(this.families.delete(l.familyKey),--l.family.history.refs===0&&this.sourceHistories.delete(l.family.history.key),this._pruneSourceEpoch(s))},p=()=>{this.consumers.delete(l.id)&&(h(),this._scheduleCacheExpiry())};return p.updateWindow=m=>{var g,_;let y=this._cacheKey(n,m);if(y!==l.familyKey){let w=l.family.history;h();let k=this.families.get(y);if(!k){let x=this._historyKey(s,m),C=this.sourceHistories.get(x);C||(C=w.key===x?w:{key:x,observations:[],refs:0,retentionFloor:null},this.sourceHistories.set(x,C)),C.refs+=1,k={history:C,recordMetadata:null,refs:0},this.families.set(y,k)}k.refs+=1,l.familyKey=y,l.family=k}l.window=m;let v=this.cache.get(this._cacheKey(n,m));v&&(!l.recordMetadata||((g=v.acquisitionId)!=null?g:0)>((_=l.recordMetadata.acquisitionId)!=null?_:0))&&this._consumerRecord(l,Oe(v,{cache:"hit"})),this._scheduleCacheExpiry()},p.merge=m=>this._consumerRecord(l,m),p}_notify(e,t,r=!0){let[n,s]=e.split(""),a=new Set;for(let o of this.consumers.values())if(!(o.sourceKey!==n||o.window.cacheKey!==s))try{let c=this._consumerRecord(o,t,r&&!a.has(o.family));a.add(o.family),o.callback(c)}catch(c){}}ingestLiveState({source:e,state:t,timestamp:r=null}){var f,b,m,y,v,g,_,w,k,x,C,S,T;let n=Li(e),s=Number.isFinite(r)?r:Sd(t);if(!Number.isFinite(s)||s>this.now())return 0;let a=Md(t,n.attribute),o=ee(n),c=new Set([...this.consumers.values()].map(M=>M.familyKey)),l=new Set([...this.consumers.values()].map(M=>M.observations));for(let[M,P]of this.cache)ee(P.source)!==o||c.has(M)||(!P.acquiredWindow||s<P.acquiredWindow.end||this.now()-P.fetchedAt>=this.ttlMs?this.cache.delete(M):l.has(P.observations)&&(P.observations=P.observations.slice()));this._scheduleCacheExpiry();let d={timestamp:s,value:a,state:(f=t==null?void 0:t.state)!=null?f:null,order:1e12+ ++this.liveSequence,orderKnown:!0,orderDomain:"live",origin:"live"},u=0,h=new Set,p=new Map;for(let M of this.consumers.values())if(M.sourceKey===ee(n)){if(!h.has(M.family.history)){let P=M.observations;p.has(P)?M.observations=p.get(P):(this._mergeIntoHistory(M,[d]),p.set(P,M.observations)),h.add(M.family.history),M.family.history.liveThrough=Math.max((b=M.family.history.liveThrough)!=null?b:-1/0,s)}try{M.callback(this._consumerRecord(M,{source:n,observations:M.observations,status:"partial",stale:((m=M.recordMetadata)==null?void 0:m.stale)===!0,error:(v=(y=M.recordMetadata)==null?void 0:y.error)!=null?v:null,retrievedAt:(_=(g=M.recordMetadata)==null?void 0:g.retrievedAt)!=null?_:null,observedThrough:s,requestedWindow:{start:M.window.start,end:M.window.end},coverage:(k=(w=M.recordMetadata)==null?void 0:w.coverage)!=null?k:{complete:!1,kind:"unknown",reason:"Live samples are reconciled with Recorder asynchronously"}},!1))}catch(P){}u+=1}for(let[M,P]of this.cache){if(ee(P.source)!==o||!c.has(M))continue;let A=(x=this.families.get(M))==null?void 0:x.history;if(A)P.observations=A.observations,P.retentionFloor=(C=A.retentionFloor)!=null?C:null;else{let D=P.observations;p.has(D)||p.set(D,Ts(D,[d])),P.observations=p.get(D)}P.liveThrough=Math.max((S=P.liveThrough)!=null?S:-1/0,s),P.observedThrough=Math.max((T=P.observedThrough)!=null?T:-1/0,s),P.coverage={...P.coverage,liveObservedThrough:P.liveThrough}}return u}invalidate({sources:e=null,windowKey:t=null}={}){var a,o;let r=e?new Set(e.map(c=>ee(Li(c)))):null,n=new Set([...this.cache.keys(),...this.families.keys(),...[...this.inflight.values()].map(c=>c.cacheKey)]),s=new Set;for(let c of n){let[l,d]=c.split("");if(r&&!r.has(l)||t&&d!==t)continue;s.add(l),this.cache.delete(c);let u=this.families.get(c);u!=null&&u.recordMetadata&&(u.recordMetadata={...u.recordMetadata,stale:!0,status:"stale",coverage:{...u.recordMetadata.coverage,complete:!1,reason:"History invalidated; Recorder revalidation is required"}},this._notify(c,{...u.recordMetadata,observations:u.history.observations},!1)),[...this.inflight.values()].some(h=>h.cacheKey===c)?this.generations.set(c,((a=this.generations.get(c))!=null?a:0)+1):this.generations.delete(c)}for(let c of s)this.sourceEpochs.set(c,((o=this.sourceEpochs.get(c))!=null?o:0)+1),this._pruneSourceEpoch(c);this._scheduleCacheExpiry()}clear(){this.invalidate(),this.cache.clear(),this.cacheExpiryTimer!==null&&clearTimeout(this.cacheExpiryTimer),this.cacheExpiryTimer=null,this.consumers.clear(),this.families.clear(),this.sourceHistories.clear(),this.acceptedFlights.clear(),this.acceptedSources.clear(),this.sourceEpochs.clear()}},Is=new WeakMap});function pl(i,e,t,r){var c,l;let n=hl.get(i),s=(c=r==null?void 0:r.start)!=null?c:null,a=(l=r==null?void 0:r.end)!=null?l:null;if(n&&n.start===t.start&&n.end===t.end&&n.acquiredStart===s&&n.acquiredEnd===a)return n.results[e];let o=cl(i,t,r);return hl.set(i,{start:t.start,end:t.end,acquiredStart:s,acquiredEnd:a,results:o}),o[e]}function fl(i,e,t){let r=Os.get(i);if((r==null?void 0:r.start)===e.start&&r.end===e.end&&r.ordered===t&&r.length===i.length)return r.buckets;if(t&&(r!=null&&r.ordered)&&r.start<=e.start&&r.buckets.length&&r.length<=i.length&&r.end<=e.end){let a=r.processed;for(;a<i.length&&i[a].timestamp<e.end;)a+=1;let o=i.slice(r.processed,a);if(!o.some(c=>c.timestamp<r.end)){let c=ll(r.buckets,Zt(o),e);return Os.set(i,{start:e.start,end:e.end,buckets:c,ordered:t,length:i.length,processed:a}),c}}let n=ol(i,e,{ordered:t}),s=i.length;if(t){let a=0,o=i.length;for(;a<o;){let c=a+o>>>1;i[c].timestamp<e.end?a=c+1:o=c}s=a}return r={start:e.start,end:e.end,buckets:n,ordered:t,length:i.length,processed:s},Os.set(i,r),n}function bl(i,e){return Number.isFinite(i==null?void 0:i.retentionFloor)&&i.retentionFloor>e?i.retentionFloor:e}function ml(i,e,t){var u,h,p,f,b;if(((u=t.acquisition)==null?void 0:u.mode)!=="statistics"){let m=bl(i,Math.min(t.start,(h=i.historyStart)!=null?h:t.start));if(m>=t.end)return{value:null,sampleCount:0,selectedObservation:null,boundaryIncluded:!1,orderingAmbiguous:!1,requestedBoundsCovered:!1};let y={start:m,end:t.end};return pl(fl(i.observations,y,i.observationsOrdered===!0),e,t,i.acquiredWindow)}if(!i.statisticsWindow||!i.statistics)return{value:null,sampleCount:0,selectedObservation:null,boundaryIncluded:!1,orderingAmbiguous:!1,requestedBoundsCovered:!1};let r=i.statisticsWindow.end,n=Math.max(t.start,Number.isFinite(i.retainedRawStart)?Math.min(r,i.retainedRawStart):r),s={start:n,end:t.end},a=bl(i,Math.min(n,(p=i.historyStart)!=null?p:n)),o=t.end>n&&a<t.end?pl(fl(i.observations,{start:a,end:t.end},i.observationsOrdered===!0),e,s,i.acquiredWindow):{value:null,sampleCount:0,selectedObservation:null,boundaryIncluded:!1,orderingAmbiguous:!1},c=i.statistics.buckets.filter(m=>m.start>=t.start&&m.end<=Math.min(r,t.end)),l=c.reduce((m,y)=>{let v=y[e];return m===null||(e==="max"?v>m:v<m)?v:m},null),d=l!==null&&(o.value===null||(e==="max"?l>=o.value:l<=o.value));return{...o,value:d?l:o.value,selectedObservation:d?null:o.selectedObservation,sampleCount:c.length+o.sampleCount,requestedBoundsCovered:((f=i.acquiredWindow)==null?void 0:f.start)<=t.start&&((b=i.acquiredWindow)==null?void 0:b.end)>=t.end&&!(Number.isFinite(i.retentionFloor)&&i.retentionFloor>n)}}function Gi(i){var a,o,c,l,d;if(!i||typeof i!="object")throw new TypeError("A historical value specification is required");let e=(a=i.provider)!=null?a:nn;if(e!==nn)throw new TypeError(`Unsupported historical provider: ${e}`);let t=(o=i.source)!=null?o:{entityId:i.entityId,attribute:i.attribute},r=(c=t==null?void 0:t.entityId)!=null?c:t==null?void 0:t.entity,n=(l=t==null?void 0:t.attribute)!=null?l:null;if(typeof r!="string"||!/^[a-z0-9_]+\.[a-z0-9_]+$/i.test(r.trim()))throw new TypeError(`Invalid historical source entity ID: ${r}`);if(n!==null&&(typeof n!="string"||!n.trim()))throw new TypeError("Historical source attribute must be a non-empty string");let s=i.calculation;if(!Rd.has(s))throw new TypeError(`Unsupported historical calculation: ${s}`);if(!i.window||typeof i.window!="object")throw new TypeError("A time-window specification is required");return{provider:e,source:{entityId:r.trim(),attribute:(d=n==null?void 0:n.trim())!=null?d:null},calculation:s,window:i.window}}function Ye({value:i=null,status:e,spec:t,window:r=null,record:n=null,calculation:s=null,now:a}){var d,u,h,p,f,b,m,y,v,g;let o=(d=s==null?void 0:s.selectedObservation)!=null?d:null,c=(u=n==null?void 0:n.status)!=null?u:null,l=e;return e||(n!=null&&n.stale?l="stale":!Number.isFinite(i)&&(n==null?void 0:n.status)==="unavailable"?l="unavailable":s!=null&&s.orderingAmbiguous||(s==null?void 0:s.requestedBoundsCovered)===!1?l="partial":Number.isFinite(i)?((h=n==null?void 0:n.coverage)==null?void 0:h.kind)==="incomplete"?l="partial":l="available":l="unavailable"),{value:Number.isFinite(i)&&!(s!=null&&s.orderingAmbiguous)?i:null,status:l,source:{provider:t.provider,...t.source},calculation:t.calculation,window:r?{start:r.start,end:r.end,timeZone:r.timeZone,interval:r.interval,semantics:{...r.semantics}}:null,freshness:{retrievedAt:(p=n==null?void 0:n.retrievedAt)!=null?p:null,ageMs:Number.isFinite(n==null?void 0:n.retrievedAt)?Math.max(0,a-n.retrievedAt):null,observedThrough:(f=n==null?void 0:n.observedThrough)!=null?f:null,stale:(n==null?void 0:n.stale)===!0,cache:(b=n==null?void 0:n.cache)!=null?b:null},provenance:{sampleCount:(m=s==null?void 0:s.sampleCount)!=null?m:0,selectedTimestamp:(y=o==null?void 0:o.timestamp)!=null?y:null,boundaryIncluded:(v=s==null?void 0:s.boundaryIncluded)!=null?v:!1,coverage:n!=null&&n.coverage?{...n.coverage}:null,providerStatus:c,error:(g=n==null?void 0:n.error)!=null?g:null}}}var nn,Rd,Os,hl,sn,yl=L(()=>{xs();Fs();xr();zi();nn="recorder_history",Rd=new Set(["max","min"]),Os=new WeakMap,hl=new WeakMap;sn=class{constructor({service:e=null,serviceOptions:t={},now:r=Date.now}={}){this.service=e,this.serviceOptions=t,this.now=r}_context(e,t){var u,h,p,f,b,m,y,v,g;let r=t==null?void 0:t.hass;if(!r)throw new TypeError("Home Assistant context is required");let n=(h=t==null?void 0:t.timeZone)!=null?h:(u=r.config)==null?void 0:u.time_zone,s=(f=t==null?void 0:t.locale)!=null?f:(p=r.locale)==null?void 0:p.language,a=(b=t==null?void 0:t.now)!=null?b:this.now(),o=vo(e.window,{now:a,timeZone:n,locale:s,firstWeekday:(y=t==null?void 0:t.firstWeekday)!=null?y:(m=r.locale)==null?void 0:m.first_weekday,weekStartsOn:t==null?void 0:t.weekStartsOn}),c=_o(o,a);if(c.mode==="invalid")throw Object.assign(new RangeError(c.reason),{historyUnavailable:!0});let l=c.window,d=(v=this.service)!=null?v:qi(r,this.serviceOptions);return{hass:r,window:l,service:d,now:(g=t==null?void 0:t.now)!=null?g:this.now()}}pending(e){let t=Gi(e);return Ye({status:"pending",spec:t,now:this.now()})}async resolve(e,t={}){var s,a,o,c,l;let r,n=Ze()?{resolutionId:mt("resolution"),started:X()}:null;try{r=Gi(e);let{hass:d,window:u,service:h,now:p}=this._context(r,t);n&&G("resolution.start",{resolutionId:n.resolutionId,source:r.source,calculation:r.calculation,windowSpec:r.window,window:u,resolvedStart:new Date(u.start).toISOString(),resolvedEnd:new Date(u.end).toISOString()});let b=(await h.request({hass:d,sources:[r.source],window:u,...n?{debugResolutionId:n.resolutionId}:{}})).get(`${r.source.entityId}\0${(s=r.source.attribute)!=null?s:""}`),m=n?X():0,y=b?ml(b,r.calculation,u):{value:null,status:"unavailable",sampleCount:0,boundaryIncluded:!1},v=Ye({value:y.value,spec:r,window:u,record:b,calculation:y,now:p});return n&&G("resolution.end",{resolutionId:n.resolutionId,status:v.status,hasValue:Number.isFinite(v.value),observations:(o=(a=b==null?void 0:b.observations)==null?void 0:a.length)!=null?o:0,calculationMs:X()-m,elapsedMs:X()-n.started,acquiredWindow:(c=b==null?void 0:b.acquiredWindow)!=null?c:null,requestedBoundsCovered:y.requestedBoundsCovered,coverage:v.provenance.coverage,error:v.provenance.error?String(v.provenance.error):null}),v}catch(d){n&&G("resolution.error",{resolutionId:n.resolutionId,elapsedMs:X()-n.started,error:String(d)});let u=r!=null?r:{provider:nn,source:{entityId:"",attribute:null},calculation:(l=e==null?void 0:e.calculation)!=null?l:null};return Ye({status:d!=null&&d.historyUnavailable?"unavailable":"invalid",spec:u,now:this.now(),record:{error:d,coverage:null}})}}watch(e,t,r){var S;if(typeof r!="function")throw new TypeError("A value update callback is required");let n=Ze()?mt("watcher"):null;n&&G("watcher.start",{watcherId:n,spec:e});let s,a;try{s=Gi(e),a=this._context(s,t)}catch(T){return n&&G("watcher.invalid",{watcherId:n,error:String(T)}),r(Ye({status:T!=null&&T.historyUnavailable?"unavailable":"invalid",spec:s!=null?s:{provider:nn,source:{entityId:"",attribute:null},calculation:(S=e==null?void 0:e.calculation)!=null?S:null},now:this.now(),record:{error:T}})),()=>{}}let o=!0,c=0,l=null,d=null,u=null,h=null,p=5e3,f=a.window,b=a,m=null,y=null,v=()=>{var T;return this._context(s,{...t,now:(T=t==null?void 0:t.now)!=null?T:this.now()})},g=()=>{d!==null&&clearTimeout(d),d=null},_=(T,M=null)=>{var B,j,U,q,H;if(!o||!T||M!==null&&M!==c)return;try{b=v()}catch(Q){g(),r(Ye({status:Q!=null&&Q.historyUnavailable?"unavailable":"invalid",spec:s,record:{error:Q},now:this.now()}));return}f=b.window,l==null||l.updateWindow(f),m=T;let P=T.error?`error:${(B=T.acquisitionId)!=null?B:"none"}`:T.acquisitionId,A=y&&!y.done&&P!=null&&P!==y.lastCalculationKey,D=A?X():0;A&&(y.lastCalculationKey=P,G("resolution.calculate.start",{resolutionId:y.resolutionId,acquisitionId:(j=T.acquisitionId)!=null?j:null,observations:(q=(U=T.observations)==null?void 0:U.length)!=null?q:0}));let F=ml(m,s.calculation,f),$=(H=t==null?void 0:t.liveCoverageStart)==null?void 0:H.call(t),R=m.acquiredWindow;!F.requestedBoundsCovered&&Number.isFinite($)&&Number.isFinite(R==null?void 0:R.start)&&R.start<=f.start&&Number.isFinite(R.end)&&R.end>=$&&f.end>=$&&f.end<=this.now()&&(F={...F,requestedBoundsCovered:!0});let I=F.orderingAmbiguous?null:F.value,N=m.stale?"stale":!Number.isFinite(I)&&m.status==="unavailable"?"unavailable":F.orderingAmbiguous||!F.requestedBoundsCovered?"partial":void 0,E=Ye({value:I,status:N,spec:s,window:f,record:m,calculation:F,now:this.now()});y&&!y.done&&(y.lastResult=E,A&&G("resolution.calculate.end",{resolutionId:y.resolutionId,calculationMs:X()-D,status:E.status,hasValue:Number.isFinite(E.value),requestedBoundsCovered:F.requestedBoundsCovered,orderingAmbiguous:F.orderingAmbiguous===!0,providerStatus:E.provenance.providerStatus,stale:E.freshness.stale,error:E.provenance.error?String(E.provenance.error):null,acquiredWindow:R!=null?R:null,liveCoverageStart:$!=null?$:null,coverage:E.provenance.coverage})),r(E),k(m),w()},w=()=>{var A,D,F,$,R,I;let T=(A=m==null?void 0:m.statisticsWindow)==null?void 0:A.end,M=($=(F=(D=m==null?void 0:m.coverage)==null?void 0:D.statistics)==null?void 0:F.reason)!=null?$:"";if(!(Number.isFinite(T)&&!(m!=null&&m.stale)&&(M.startsWith("Statistics contain missing")||M.startsWith("Statistics are missing"))&&this.now()>=T&&this.now()-T<=2*36e5&&!((I=(R=m.statistics)==null?void 0:R.buckets)!=null&&I.some(N=>N.start===T-36e5)))){u!==null&&clearTimeout(u),u=null,h=null,p=5e3;return}h!==T&&(u!==null&&clearTimeout(u),u=null,h=T,p=5e3),u===null&&(u=setTimeout(async()=>{u=null,!(!o||h!==T)&&(await b.service.retryRecentStatistics({hass:b.hass,source:s.source,window:f,record:m}),p=Math.min(p*2,6e4),o&&h===T&&w())},p))},k=(T=m)=>{var D;if(g(),!["calendar","shifted_calendar","rolling"].includes(f.semantics.kind))return;let M=this.now(),P=[Math.floor(M/6e4)*6e4+6e4];if(((D=T==null?void 0:T.observations)!=null?D:[]).some(F=>F.origin==="live"&&F.timestamp===f.end&&F.timestamp<=M)&&P.push(M+1),["calendar","shifted_calendar"].includes(f.semantics.kind)){let F=f.semantics.rolloverAt;Number.isFinite(F)&&F>M&&P.push(F+1)}let A=Math.min(...P.filter(F=>F>M));!Number.isFinite(A)||A<=M||(d=setTimeout(()=>{var R,I,N;if(!o)return;let F=f.cacheKey,$;try{$=v()}catch(E){r(Ye({status:E!=null&&E.historyUnavailable?"unavailable":"invalid",spec:s,record:{error:E},now:this.now()}));return}if($.window.cacheKey!==F||((R=$.window.acquisition)==null?void 0:R.mode)==="statistics"&&((I=m==null?void 0:m.statisticsWindow)==null?void 0:I.end)!==$.window.acquisition.statistics.end){m&&$.window.cacheKey===F&&((N=$.window.acquisition)==null?void 0:N.mode)==="statistics"&&_(m),x(!1);return}b=$,f=$.window,l==null||l.updateWindow(f),m?_(m):k(null)},Math.min(A-M+1,2147483647)))},x=(T=!1)=>{var A,D,F;if(!o)return Promise.resolve(null);y&&!y.done&&(y.done=!0,G("resolution.superseded",{resolutionId:y.resolutionId,elapsedMs:X()-y.started}));try{b=v()}catch($){return g(),r(Ye({status:$!=null&&$.historyUnavailable?"unavailable":"invalid",spec:s,record:{error:$},now:this.now()})),Promise.resolve(null)}f=b.window;let M=++c;y=Ze()?{resolutionId:mt("resolution"),started:X(),done:!1}:null;let P=y;if(y&&G("resolution.start",{watcherId:n,resolutionId:y.resolutionId,source:s.source,calculation:s.calculation,windowSpec:s.window,window:f,force:T,resolvedStart:new Date(f.start).toISOString(),resolvedEnd:new Date(f.end).toISOString(),subscription:{liveCoverageStart:(D=(A=t==null?void 0:t.liveCoverageStart)==null?void 0:A.call(t))!=null?D:null}}),l)l.updateWindow(f);else try{l=b.service.subscribe(s.source,f,$=>_($))}catch($){return y&&(y.done=!0,G("resolution.error",{resolutionId:y.resolutionId,stage:"journal.subscribe",error:String($),elapsedMs:X()-y.started})),r(Ye({status:"unavailable",spec:s,window:f,record:{error:$,observations:[],coverage:{complete:!1,kind:"unknown"}},now:this.now()})),Promise.resolve(null)}return!(m!=null&&m.stale)&&!(m!=null&&m.error)&&!(m&&((F=f.acquisition)==null?void 0:F.mode)==="statistics")&&r(Ye({status:"pending",spec:s,window:f,now:this.now()})),k(m),b.service.request({hass:b.hass,sources:[s.source],window:f,force:T,...P?{debugResolutionId:P.resolutionId}:{}}).then($=>{var I,N,E,B,j,U,q,H,Q,he,me,ye,oe;let R=$.get(`${s.source.entityId}\0${(I=s.source.attribute)!=null?I:""}`);return M===c&&_(R,M),P&&!P.done&&(P.done=!0,G("resolution.end",{resolutionId:P.resolutionId,source:s.source,status:(E=(N=P.lastResult)==null?void 0:N.status)!=null?E:"no_result",hasValue:Number.isFinite((B=P.lastResult)==null?void 0:B.value),observations:(U=(j=R==null?void 0:R.observations)==null?void 0:j.length)!=null?U:0,acquisitionId:(q=R==null?void 0:R.acquisitionId)!=null?q:null,cache:(H=R==null?void 0:R.cache)!=null?H:null,acquiredWindow:(Q=R==null?void 0:R.acquiredWindow)!=null?Q:null,coverage:(oe=(ye=(me=(he=P.lastResult)==null?void 0:he.provenance)==null?void 0:me.coverage)!=null?ye:R==null?void 0:R.coverage)!=null?oe:null,error:R!=null&&R.error?String(R.error):null,elapsedMs:X()-P.started})),R!=null?R:null}).catch($=>(P&&!P.done&&(P.done=!0,G("resolution.error",{resolutionId:P.resolutionId,elapsedMs:X()-P.started,error:String($)})),o&&M===c&&r(Ye({status:"unavailable",spec:s,window:f,record:{error:$,observations:[],coverage:{complete:!1,kind:"unknown"}},now:this.now()})),null))},C=()=>{o&&(y&&!y.done&&(y.done=!0,G("resolution.cancelled",{resolutionId:y.resolutionId,elapsedMs:X()-y.started})),n&&G("watcher.disposed",{watcherId:n,source:s.source}),o=!1,c+=1,g(),u!==null&&clearTimeout(u),u=null,l==null||l(),l=null,m=null)};return C.refresh=()=>x(!0),x(!1),C}ingestLiveState(e,t,r,n=null){var a;return((a=this.service)!=null?a:qi(e,this.serviceOptions)).ingestLiveState({source:t,state:r,timestamp:n})}}});function Ds(i){var e;return["unauthorized","forbidden","invalid_auth"].includes(String((e=i==null?void 0:i.code)!=null?e:"").toLowerCase())}function Ws(i){try{Promise.resolve(i==null?void 0:i()).catch(()=>{})}catch(e){}}var Es,an,Ns,Td,Bs,Xt,zs=L(()=>{Fs();Rs();yl();zi();Es=new WeakMap,an=1e3,Ns=6e4,Td=1e4;Bs=class{constructor(e,t){var r,n;this.connection=e,this.service=qi(t),this.hosts=new Set,this.sourceMap=new Map,this.sourceLiveStarts=new Map,this.lastStates=new Map,this.pendingEvents=[],this.pendingOverflow=!1,this.subscriptionTimer=null,this.subscriptionDelay=an,this.subscribing=!1,this.subscriptionPermanent=!1,this.recoveryTimer=null,this.recoveryDelay=an,this.recoveryFlight=null,this.dirtySources=new Map,this.deniedSources=new Set,this.generation=0,this.connectionEpoch=0,this.online=e.connected!==!1&&t.connected!==!1,this.ready=!1,this.unsubscribe=null,this.liveStartedAt=null,this.debugSubscriptionTimer=null,this.onDisconnect=()=>this.disconnect(),this.onReady=()=>this.reconnect(),(r=e.addEventListener)==null||r.call(e,"disconnected",this.onDisconnect),(n=e.addEventListener)==null||n.call(e,"ready",this.onReady),this.online&&this.subscribe()}updateSources(){let e=new Map;for(let t of this.hosts)for(let r of t.entries.values())e.set(ee(r.spec.source),r.spec.source);for(let t of this.sourceLiveStarts.keys())e.has(t)||this.sourceLiveStarts.delete(t);if(this.online&&this.ready&&typeof this.unsubscribe=="function")for(let t of e.keys())this.sourceLiveStarts.has(t)||this.sourceLiveStarts.set(t,Date.now());this.sourceMap=e;for(let t of this.lastStates.keys())e.has(t)||this.lastStates.delete(t);for(let t of this.dirtySources.keys())e.has(t)||this.dirtySources.delete(t);for(let t of this.deniedSources)e.has(t)||this.deniedSources.delete(t);!this.dirtySources.size&&this.recoveryTimer!==null&&(clearTimeout(this.recoveryTimer),this.recoveryTimer=null)}cancelTimers(){this.subscriptionTimer!==null&&clearTimeout(this.subscriptionTimer),this.recoveryTimer!==null&&clearTimeout(this.recoveryTimer),this.subscriptionTimer=null,this.recoveryTimer=null,this.debugSubscriptionTimer!==null&&clearTimeout(this.debugSubscriptionTimer),this.debugSubscriptionTimer=null}markDirty(e,t=!0){var s;let r=ee(e);if(!this.sourceMap.has(r)||this.deniedSources.has(r))return;let n=this.dirtySources.get(r);this.dirtySources.set(r,{source:e,version:((s=n==null?void 0:n.version)!=null?s:0)+(t?1:0)}),this.scheduleRecovery()}acquisitionFailed(e,t){let r=ee(e);Ds(t)?(this.deniedSources.add(r),this.dirtySources.delete(r)):this.markDirty(e,!1)}scheduleRecovery(){!this.online||!this.hosts.size||!this.dirtySources.size||this.recoveryTimer!==null||this.recoveryFlight||(this.recoveryTimer=setTimeout(()=>{this.recoveryTimer=null,this.recover()},this.recoveryDelay))}recover(){if(!this.online||!this.hosts.size||this.recoveryFlight||!this.dirtySources.size)return;let e=new Map([...this.dirtySources].map(([s,a])=>[s,a.version])),t=new Map;for(let s of this.hosts)for(let a of s.entries.values()){let o=ee(a.spec.source);!e.has(o)||!a.stop||[...this.service.inflight.values()].some(c=>c.sourceKey===o)||(t.has(o)||t.set(o,[]),t.get(o).push(Promise.resolve().then(()=>{var c,l;return(l=(c=a.stop)==null?void 0:c.refresh())!=null?l:null})))}let r=this.connectionEpoch,n=Promise.all([...t].map(async([s,a])=>[s,await Promise.all(a)]));this.recoveryFlight=n,n.then(s=>{var o,c;if(!this.online||r!==this.connectionEpoch)return;let a=!1;for(let[l,d]of e){let u=this.dirtySources.get(l);if(!u||u.version!==d)continue;let h=(c=(o=s.find(([p])=>p===l))==null?void 0:o[1])!=null?c:[];h.some(p=>Ds(p==null?void 0:p.error))?(this.deniedSources.add(l),this.dirtySources.delete(l)):!h.length||h.some(p=>!p||p.stale||p.error||!p.acquiredWindow)?a=!0:this.dirtySources.delete(l)}this.recoveryDelay=a?Math.min(this.recoveryDelay*2,Ns):an}).catch(()=>{this.recoveryDelay=Math.min(this.recoveryDelay*2,Ns)}).finally(()=>{this.recoveryFlight===n&&(this.recoveryFlight=null,this.scheduleRecovery())})}scheduleSubscriptionRetry(){!this.online||!this.hosts.size||this.subscriptionPermanent||this.subscribing||this.subscriptionTimer!==null||(this.subscriptionTimer=setTimeout(()=>{this.subscriptionTimer=null,this.subscribe()},this.subscriptionDelay),this.subscriptionDelay=Math.min(this.subscriptionDelay*2,Ns))}disconnect(){this.online&&(this.online=!1,Ze()&&G("subscription.disconnected",{sources:[...this.sourceMap.values()]}),this.ready=!1,this.liveStartedAt=null,this.sourceLiveStarts.clear(),this.generation+=1,this.connectionEpoch+=1,this.cancelTimers(),this.subscribing=!1,this.recoveryFlight=null,this.dirtySources.clear(),this.deniedSources.clear(),Ws(this.unsubscribe),this.unsubscribe=null,this.lastStates.clear(),this.pendingEvents=[],this.pendingOverflow=!1,this.service.invalidate({sources:[...this.sourceMap.values()]}),this.service.retireConnection())}reconnect(){this.online||(this.online=!0,this.subscribe())}subscribe(){if(this.subscribing||!this.online)return;this.subscribing=!0;let e=++this.generation,t=Ze(),r=t?mt("subscription"):null,n=t?X():0;t&&(G("subscription.start",{subscriptionId:r,generation:e,online:this.online}),this.debugSubscriptionTimer=setTimeout(()=>{this.debugSubscriptionTimer=null,this.subscribing&&e===this.generation&&G("subscription.still_waiting",{subscriptionId:r,elapsedMs:X()-n,sources:[...this.sourceMap.values()]})},3e4));let s=o=>{var d,u,h;if(!this.online||e!==this.generation)return;let c=(d=o==null?void 0:o.data)==null?void 0:d.entity_id,l=(h=(u=o==null?void 0:o.data)==null?void 0:u.new_state)!=null?h:o!=null&&o.time_fired?{state:"unavailable",attributes:{},last_updated:o.time_fired}:null;!c||!l||![...this.sourceMap.values()].some(p=>p.entityId===c)||(this.ready?this.deliver(c,l):this.pendingEvents.length<Td?this.pendingEvents.push({entity:c,state:l}):this.pendingOverflow=!0)},a;try{typeof this.connection.subscribeMessage=="function"?a=this.connection.subscribeMessage(s,{type:"subscribe_events",event_type:"state_changed"},{resubscribe:!1}):typeof this.connection.subscribeEvents=="function"&&(a=this.connection.subscribeEvents(s,"state_changed"))}catch(o){a=Promise.reject(o)}if(!a){this.debugSubscriptionTimer!==null&&clearTimeout(this.debugSubscriptionTimer),this.debugSubscriptionTimer=null,t&&G("subscription.unavailable",{subscriptionId:r,elapsedMs:X()-n}),this.subscribing=!1,this.subscriptionPermanent=!0,this.ready=!0;for(let o of this.hosts)o.activate(!0);return}Promise.resolve(a).then(o=>{if(this.debugSubscriptionTimer!==null&&e===this.generation&&clearTimeout(this.debugSubscriptionTimer),e===this.generation&&(this.debugSubscriptionTimer=null),!this.online||e!==this.generation||!this.hosts.size){t&&G("subscription.superseded",{subscriptionId:r,elapsedMs:X()-n}),Ws(o);return}if(this.unsubscribe=o,t&&G("subscription.ready",{subscriptionId:r,elapsedMs:X()-n,hasUnsubscribe:typeof o=="function",sources:[...this.sourceMap.values()]}),this.liveStartedAt=typeof o=="function"?Date.now():null,this.sourceLiveStarts.clear(),this.liveStartedAt!==null)for(let l of this.sourceMap.keys())this.sourceLiveStarts.set(l,this.liveStartedAt);this.subscribing=!1,this.subscriptionPermanent=!1,this.subscriptionDelay=an;let c=this.ready;(c||this.pendingOverflow)&&this.service.invalidate({sources:[...this.sourceMap.values()]}),this.ready=!0;for(let l of this.hosts)l.activate(!c);for(let{entity:l,state:d}of this.pendingEvents)this.deliver(l,d);if(this.pendingEvents=[],c||this.pendingOverflow)for(let l of this.sourceMap.values())this.markDirty(l);this.pendingOverflow=!1}).catch(o=>{if(this.debugSubscriptionTimer!==null&&e===this.generation&&clearTimeout(this.debugSubscriptionTimer),e===this.generation&&(this.debugSubscriptionTimer=null),!this.online||e!==this.generation)return;t&&G("subscription.error",{subscriptionId:r,elapsedMs:X()-n,error:String(o)}),this.generation+=1,this.subscribing=!1,this.liveStartedAt=null,this.subscriptionPermanent=Ds(o);let c=!this.ready;(c||this.pendingEvents.length||this.pendingOverflow)&&this.service.invalidate({sources:[...this.sourceMap.values()]}),this.ready=!0;for(let l of this.hosts)l.activate(c);for(let{entity:l,state:d}of this.pendingEvents)this.deliver(l,d);this.pendingEvents=[],this.pendingOverflow=!1,this.scheduleSubscriptionRetry()})}deliver(e,t,r=!1){var n;for(let[s,a]of this.sourceMap){if(a.entityId!==e)continue;let o=JSON.stringify([t.last_updated,t.last_changed,t.state,a.attribute?(n=t.attributes)==null?void 0:n[a.attribute]:null]);this.lastStates.get(s)!==o&&(this.lastStates.set(s,o),r&&(this.service.invalidate({sources:[a]}),this.markDirty(a)),this.service.ingestLiveState({source:a,state:t}))}}update(e){var r;let t=typeof this.connection.connected=="boolean"?this.connection.connected:e.connected;if(t===!1?this.disconnect():t===!0&&!this.online&&this.reconnect(),this.online&&this.ready&&!this.unsubscribe)for(let n of new Set([...this.sourceMap.values()].map(s=>s.entityId))){let s=(r=e.states)==null?void 0:r[n];s&&this.deliver(n,s,!0)}}close(){var e,t,r,n;this.online=!1,this.ready=!1,this.liveStartedAt=null,this.sourceLiveStarts.clear(),this.generation+=1,this.connectionEpoch+=1,this.cancelTimers(),this.subscribing=!1,this.dirtySources.clear(),this.deniedSources.clear(),Ws(this.unsubscribe),this.unsubscribe=null,(t=(e=this.connection).removeEventListener)==null||t.call(e,"disconnected",this.onDisconnect),(n=(r=this.connection).removeEventListener)==null||n.call(r,"ready",this.onReady),this.lastStates.clear(),this.pendingEvents=[],Es.delete(this.connection)}},Xt=class{constructor(){this.entries=new Map,this.results=new Map,this.attached=!1,this.hass=null,this.hub=null,this.onChange=null}setConsumers(e,t=this.onChange){var n;let r=new Map;for(let{id:s,spec:a}of e){if(typeof s!="string"||!s||r.has(s))throw new TypeError("Historical consumer IDs must be unique strings");let o=Gi(a),c=JSON.stringify(o),l=this.entries.get(s);r.set(s,(l==null?void 0:l.signature)===c?l:{id:s,spec:o,signature:c,stop:null})}for(let[s,a]of this.entries)r.get(s)!==a&&((n=a.stop)==null||n.call(a),this.results.delete(s));this.entries=r,this.onChange=t,this.sync()}getResult(e){var t;return(t=this.results.get(e))!=null?t:null}setHass(e,t=null,r=this.onChange){var s,a;let n=(s=this.hass)==null?void 0:s.connection;this.hass=e;for(let o of this.entries.values())o.context&&(o.context.hass=e);n!==(e==null?void 0:e.connection)&&this.leave(),t!==null?this.setConsumers(t,r):this.sync(),(a=this.hub)==null||a.update(e)}attach(){this.attached=!0,this.sync()}detach(){this.attached=!1,this.leave()}sync(){var e;if(!this.attached||!this.entries.size||!((e=this.hass)!=null&&e.connection)||typeof this.hass.connection!="object"){this.leave();return}if(!this.hub){let t=this.hass.connection,r=Es.get(t);r||(r=new Bs(t,this.hass),Es.set(t,r)),this.hub=r,r.hosts.add(this)}if(this.hub.updateSources(),!this.hub.ready&&Ze())for(let t of this.entries.values())t.debugWaiting||(t.debugWaiting=!0,G("consumer.waiting_for_subscription",{consumerId:t.id,source:t.spec.source,calculation:t.spec.calculation,windowSpec:t.spec.window,online:this.hub.online}));this.hub.ready&&this.activate(!1)}activate(e){var r;if(!this.attached||!((r=this.hub)!=null&&r.online)||!this.hub.ready)return;let t=new sn({service:this.hub.service});for(let n of this.entries.values()){if(n.debugWaiting=!1,n.starting)continue;if(n.stop){e&&n.stop.refresh();continue}let s={hass:this.hass,liveCoverageStart:()=>{var d;return!o.online||!o.ready||typeof o.unsubscribe!="function"||!Number.isFinite(o.liveStartedAt)?null:(d=o.sourceLiveStarts.get(ee(n.spec.source)))!=null?d:null}};n.context=s;let a=n,o=this.hub,c=Ze();n.starting=!0;let l=t.watch(n.spec,s,d=>{var u,h,p,f,b;if(this.attached&&this.entries.get(n.id)===a&&this.hub){if(this.results.set(n.id,d),c){let m=`${d.status}:${Number.isFinite(d.value)}:${!!((u=d.provenance)!=null&&u.error)}`;m!==n.debugResultSignature&&(n.debugResultSignature=m,G("consumer.result",{consumerId:n.id,source:n.spec.source,calculation:n.spec.calculation,status:d.status,hasValue:Number.isFinite(d.value),error:(h=d.provenance)!=null&&h.error?String(d.provenance.error):null}))}(p=d.provenance)!=null&&p.error&&((f=this.hub)!=null&&f.online)&&this.hub.acquisitionFailed(n.spec.source,d.provenance.error);try{(b=this.onChange)==null||b.call(this,n.id,d)}catch(m){c&&G("consumer.notification.error",{consumerId:n.id,error:String(m)})}}else c&&G("consumer.result_discarded",{consumerId:n.id,source:n.spec.source,reason:"Host detached or consumer replaced"})});n.starting=!1,this.attached&&this.entries.get(n.id)===a&&this.hub===o?n.stop=l:l()}}leave(){var t;for(let r of this.entries.values())(t=r.stop)==null||t.call(r),r.stop=null,r.context=null;if(this.results.clear(),!this.hub)return;let e=this.hub;this.hub=null,e.hosts.delete(this),e.hosts.size?e.updateSources():e.close()}}});function gl(i,e,t=(r=>(r=i==null?void 0:i[`${e}_marker`])==null?void 0:r.window_spec)()){var n;return JSON.stringify([i.entity,(n=i.attribute)!=null?n:null,e,t])}function vl(i,e,t=null){var l,d,u,h;let r=i==null?void 0:i[`${e}_marker`],n=r==null?void 0:r.window_entity;if(!n)return{window:r==null?void 0:r.window,windowSpec:(l=r==null?void 0:r.window_spec)!=null?l:null,helperIssue:null};let s=(d=t==null?void 0:t.states)==null?void 0:d[n],a=typeof(s==null?void 0:s.state)=="string"?s.state.trim():"";if(!s||!a||["unknown","unavailable"].includes(a.toLowerCase()))return{window:r.window,windowSpec:(u=r.window_spec)!=null?u:null,helperIssue:{helper:n,fallback:r.window,reason:"unavailable",option:a||null}};let o=wr(a.toLowerCase()),c=kr(o)?zt(o):null;return c?{window:o,windowSpec:c,helperIssue:null}:{window:r.window,windowSpec:(h=r.window_spec)!=null?h:null,helperIssue:{helper:n,fallback:r.window,reason:"invalid",option:a}}}function Jt(i,e=null){let t=i.flatMap(r=>["peak","floor"].flatMap(n=>{var o;let s=r==null?void 0:r[`${n}_marker`],a=vl(r,n,e);return!(s!=null&&s.show)||!a.windowSpec||typeof r.entity!="string"||!/^[a-z0-9_]+\.[a-z0-9_]+$/i.test(r.entity)?[]:[{id:gl(r,n,a.windowSpec),spec:{source:{entityId:r.entity,attribute:(o=r.attribute)!=null?o:null},calculation:n==="peak"?"max":"min",window:a.windowSpec}}]}));return[...new Map(t.map(r=>[r.id,r])).values()]}function Hi(i,e,t=null){return Object.fromEntries(["peak","floor"].map(r=>{var a;let n=vl(e,r,t),s=n.windowSpec?(a=i.getResult(gl(e,r,n.windowSpec)))!=null?a:{value:null,status:"pending"}:{value:null,status:"invalid"};return[r,{...s,configuredWindow:n.window,...n.helperIssue?{windowHelperIssue:n.helperIssue}:{}}]}))}var Ls=L(()=>{xr()});function kl(i,e){var n,s,a,o,c;let t=l=>{if(dt(l)){e(l);for(let d of["cards","card","elements"]){let u=l[d];Array.isArray(u)?u.forEach(t):t(u)}}},r=l=>{var d,u;dt(l)&&((d=l.cards)==null||d.forEach(t),(u=l.sections)==null||u.forEach(r))};if(Array.isArray(i==null?void 0:i.views))for(let l of i.views)Array.isArray(l==null?void 0:l.cards)&&l.cards.forEach(t),(n=l==null?void 0:l.sections)==null||n.forEach(r),t((s=l==null?void 0:l.header)==null?void 0:s.card),t((a=l==null?void 0:l.footer)==null?void 0:a.card),(c=(o=l==null?void 0:l.sidebar)==null?void 0:o.sections)==null||c.forEach(r)}function Ad(i){let e=[];return kl(i,t=>{t.type===wl&&Object.hasOwn(t,"preset_library")&&e.push(t)}),e}function $d(i){let e=new Map;kl(i,n=>{var a;if(n.type!==wl)return;let s=n.dashboard_settings;if(dt(s))for(let o of Id){if(!Object.hasOwn(s,o))continue;let c=(a=e.get(o))!=null?a:[];c.push(s[o]),e.set(o,c)}});let t={},r={};for(let[n,s]of e)s.length>1?Object.defineProperty(r,n,{value:s.length,enumerable:!0}):Object.defineProperty(t,n,{value:s[0],enumerable:!0});return{dashboardSettings:t,dashboardSettingConflicts:r}}function dt(i){if(i===null||typeof i!="object"||Array.isArray(i))return!1;let e=Object.getPrototypeOf(i);return e===Object.prototype||e===null}function Qt(i){if(Array.isArray(i))return Object.freeze(i.map(Qt));if(!dt(i))return i;let e={};for(let t of Object.keys(i))Object.defineProperty(e,t,{value:Qt(i[t]),enumerable:!0});return Object.freeze(e)}function Hs({dashboardPath:i,status:e,presets:t,conflicts:r={},libraryCount:n=0,diagnostic:s,dashboardSettings:a={},dashboardSettingConflicts:o={},revision:c}){return Object.freeze({dashboardPath:i,status:e,presets:Qt(t),conflicts:Qt(r),libraryCount:n,dashboardSettings:Qt(a),dashboardSettingConflicts:Qt(o),diagnostic:s?Object.freeze({...s}):null,revision:c})}function qs(i=null,e="registry_unavailable",t="Dashboard paint presets are unavailable."){return Hs({dashboardPath:i,status:"empty",presets:{},conflicts:{},dashboardSettings:{},dashboardSettingConflicts:{},diagnostic:{code:e,path:Vi,message:t},revision:0})}function st(i){return Array.isArray(i)?`[${i.map(st).join(",")}]`:dt(i)?`{${Object.keys(i).sort().map(e=>`${JSON.stringify(e)}:${st(i[e])}`).join(",")}}`:JSON.stringify(i)}function Fd(i){var n;let e=Ad(i);if(e.length>0){let s=new Map;for(let c of e){let l=c.preset_library,d=dt(l)&&Object.hasOwn(l,"paint")&&dt(l.paint)?l.paint:{};for(let u of Object.keys(d)){let h=(n=s.get(u))!=null?n:[];h.push(d[u]),s.set(u,h)}}let a={},o={};for(let[c,l]of s)l.length>1?Object.defineProperty(o,c,{value:l.length,enumerable:!0}):Object.defineProperty(a,c,{value:l[0],enumerable:!0});return{status:"ready",presets:a,conflicts:o,libraryCount:e.length,diagnostic:null}}let t=i==null?void 0:i.sbcp_fragments;if(t===void 0)return{status:"empty",presets:{},diagnostic:{code:"paint_presets_missing",path:Vi,message:"Dashboard has no sbcp_fragments.paint_presets registry."}};if(!dt(t))return{status:"empty",presets:{},diagnostic:{code:"paint_fragments_malformed",path:"sbcp_fragments",message:"Dashboard sbcp_fragments must be an object."}};let r=t.paint_presets;return r===void 0?{status:"empty",presets:{},diagnostic:{code:"paint_presets_missing",path:Vi,message:"Dashboard has no sbcp_fragments.paint_presets registry."}}:dt(r)?{status:"ready",presets:r,libraryCount:0,diagnostic:null}:{status:"empty",presets:{},diagnostic:{code:"paint_presets_malformed",path:Vi,message:"Dashboard paint_presets must be an object."}}}function Od(i,e){i.snapshot=e;for(let t of[...i.consumers])t.receive(e)}function on(i,e){var t;i.snapshot=e;try{(t=i.onChange)==null||t.call(i,e)}catch(r){}}function _l(i,e){var n,s,a,o,c,l,d,u;let t={dashboardPath:i.dashboardPath,status:e.status,presets:e.presets,conflicts:(n=e.conflicts)!=null?n:{},libraryCount:(s=e.libraryCount)!=null?s:0,dashboardSettings:(a=e.dashboardSettings)!=null?a:{},dashboardSettingConflicts:(o=e.dashboardSettingConflicts)!=null?o:{},diagnostic:e.diagnostic},r=i.snapshot;r.status===t.status&&((c=r.diagnostic)==null?void 0:c.code)===((l=t.diagnostic)==null?void 0:l.code)&&((d=r.diagnostic)==null?void 0:d.message)===((u=t.diagnostic)==null?void 0:u.message)&&r.libraryCount===t.libraryCount&&st(r.conflicts)===st(t.conflicts)&&st(r.presets)===st(t.presets)&&st(r.dashboardSettings)===st(t.dashboardSettings)&&st(r.dashboardSettingConflicts)===st(t.dashboardSettingConflicts)||Od(i,Hs({...t,revision:r.revision+1}))}function xl(i){let e=i.eventUnsubscribe;i.eventUnsubscribe=null;try{Promise.resolve(e==null?void 0:e()).catch(()=>{})}catch(t){}}function Ui(i){if(!i.active||!i.online||!i.consumers.size)return Promise.resolve();if(i.refreshGeneration+=1,i.inflight)return i.refreshQueued=!0,i.inflight;let e=i.refreshGeneration;i.refreshQueued=!1;let t=(async()=>{var n;try{let s=await i.connection.sendMessagePromise({type:"lovelace/config",url_path:i.dashboardPath});if(!i.active||!i.online||e!==i.refreshGeneration)return;_l(i,{...Fd(s),...$d(s)})}catch(s){if(!i.active||!i.online||e!==i.refreshGeneration)return;_l(i,{status:"error",presets:{},conflicts:{},dashboardSettings:{},dashboardSettingConflicts:{},diagnostic:{code:"dashboard_config_unavailable",path:Vi,message:String((n=s==null?void 0:s.message)!=null?n:s)}})}})();i.inflight=t.finally(()=>{i.inflight===r&&(i.inflight=null,i.refreshQueued&&i.active&&i.online&&i.consumers.size&&Ui(i))});let r=i.inflight;return r}function Nd(i){var t,r,n,s;if(!i.active)return;i.active=!1,i.refreshGeneration+=1,i.eventGeneration+=1,xl(i),(r=(t=i.connection).removeEventListener)==null||r.call(t,"disconnected",i.onDisconnected),(s=(n=i.connection).removeEventListener)==null||s.call(n,"ready",i.onReady);let e=ln.get(i.connection);(e==null?void 0:e.get(i.dashboardPath))===i&&e.delete(i.dashboardPath),e!=null&&e.size||ln.delete(i.connection)}function Vs(i){if(!i.active||!i.online||!i.consumers.size||i.eventPending||i.eventUnsubscribe||typeof i.connection.subscribeEvents!="function")return;let e=++i.eventGeneration;i.eventPending=!0;let t;try{t=i.connection.subscribeEvents(r=>{!i.active||!i.online||e!==i.eventGeneration||(r==null?void 0:r.event_type)==="lovelace_updated"&&Ui(i)},"lovelace_updated")}catch(r){t=Promise.reject(r)}Promise.resolve(t).then(r=>{if(!i.active||!i.online||e!==i.eventGeneration||!i.consumers.size){try{Promise.resolve(r==null?void 0:r()).catch(()=>{})}catch(n){}return}i.eventPending=!1,i.eventUnsubscribe=r}).catch(()=>{e===i.eventGeneration&&(i.eventPending=!1)})}function Gs(i,e){if(!(!i.active||i.online===e)){if(i.online=e,!e){i.eventGeneration+=1,i.eventPending=!1,i.refreshGeneration+=1,i.refreshQueued=!1,xl(i);return}Vs(i),Ui(i)}}function Dd(i,e,t){var s,a;let r=ln.get(i);r||(r=new Map,ln.set(i,r));let n=r.get(e);return n?(Gs(n,t),n):(n={connection:i,dashboardPath:e,consumers:new Set,active:!0,online:t,eventGeneration:0,eventPending:!1,eventUnsubscribe:null,refreshGeneration:0,refreshQueued:!1,inflight:null,snapshot:Hs({dashboardPath:e,status:"loading",presets:{},conflicts:{},dashboardSettings:{},dashboardSettingConflicts:{},diagnostic:null,revision:0})},n.onDisconnected=()=>Gs(n,!1),n.onReady=()=>Gs(n,!0),(s=i.addEventListener)==null||s.call(i,"disconnected",n.onDisconnected),(a=i.addEventListener)==null||a.call(i,"ready",n.onReady),r.set(e,n),t&&(Vs(n),Ui(n)),n)}function Sl(i){var t;return typeof i!="string"?null:((t=i.split("/").filter(Boolean)[0])!=null?t:"")||null}function Us(i=globalThis.location){var e;return Sl((e=i==null?void 0:i.pathname)!=null?e:"")}function Ml(i,e,t){let r={onChange:t,entry:null,dashboardPath:null,snapshot:qs(),receive(n){on(this,n)},getSnapshot(){return this.snapshot},update(n,s=(a=>(a=this.dashboardPath)!=null?a:Us())()){let o=Sl(s);this.dashboardPath=o;let c=n==null?void 0:n.connection,l=!!(c&&c.connected!==!1&&(n==null?void 0:n.connected)!==!1);if(!c||typeof c!="object"&&typeof c!="function")return this.entry&&this.unsubscribeEntry(),on(this,qs(o,"connection_unavailable","Home Assistant WebSocket connection is unavailable.")),this.snapshot;if(!o)return this.entry&&this.unsubscribeEntry(),on(this,qs(null,"dashboard_unavailable","Dashboard URL path is unavailable.")),this.snapshot;let d=Dd(c,o,l);return d!==this.entry&&(this.entry&&this.unsubscribeEntry(),this.entry=d,d.consumers.add(this),on(this,d.snapshot),d.online&&d.snapshot.status==="loading"&&(Vs(d),d.inflight||Ui(d))),this.snapshot},unsubscribeEntry(){let n=this.entry;this.entry=null,n&&(n.consumers.delete(this),n.consumers.size||Nd(n))},unsubscribe(){this.unsubscribeEntry(),this.onChange=null,this.dashboardPath=null}};return r.update(i,e),r}var ln,Vi,wl,Id,Cl=L(()=>{ln=new WeakMap,Vi="sbcp_fragments.paint_presets",wl="custom:sensor-bar-card-plus",Id=Object.freeze(["easter_eggs"])});function cn(i,e){let t=Us();if(i._paintPresetHandle){i._paintPresetHandle.update(i._hass,t);return}let r,n=s=>{!r||i._paintPresetHandle!==r||i._paintPresetRegistry===s||(i._paintPresetRegistry=s,e(r))};r=Ml(i._hass,t,n),i._paintPresetHandle=r;try{n(r.getSnapshot())}catch(s){}}function ei(i,e={status:"loading",presets:{}}){let t=i._paintPresetHandle;i._paintPresetHandle=null,i._paintPresetRegistry=e,t==null||t.unsubscribe()}var js=L(()=>{Cl()});function ti(i){if(i===null||typeof i!="object"||Array.isArray(i))return!1;let e=Object.getPrototypeOf(i);return e===Object.prototype||e===null}function Ki(i){if(Array.isArray(i))return i.map(Ki);if(!ti(i))return i;let e={};for(let t of Object.keys(i))Object.defineProperty(e,t,{value:Ki(i[t]),enumerable:!0,writable:!0,configurable:!0});return e}function ji(i,{preset:e=!1,canonical:t=!1}={}){var c,l;if(!ti(i))return{paint:null,issue:{property:null,reason:"definition_must_be_object"}};if(e){let d=Object.keys(i).find(u=>!Wd.has(u));if(d)return{paint:null,issue:{property:d,reason:"unsupported_preset_property"}}}let r=Ki(i);e&&!Object.prototype.hasOwnProperty.call(r,"segments")&&(r.segments=gr());let n=null,s=null;(e||t)&&Object.prototype.hasOwnProperty.call(r,"opacity")&&r.opacity!==void 0&&(n=Ir({opacity:r.opacity}),e&&(s={authored:!0,value:n.opacity,invalid:Object.prototype.hasOwnProperty.call(n,$e)}),delete r.opacity),t&&(r.segments===null&&delete r.segments,r.gradient_stops===null&&delete r.gradient_stops);let a=it({bar:{paint:r}},null,{isCardScope:!0}),o=(c=a[Pe])!=null?c:[];return o.length?{paint:null,issue:{property:(l=o[0].property)!=null?l:null,reason:"invalid_paint_property"}}:(n&&(a.paint.opacity=n.opacity,Object.prototype.hasOwnProperty.call(n,$e)&&Object.defineProperty(a.paint,$e,{value:n[$e]})),{paint:a.paint,issue:null,presetOpacity:s})}function Pl(i){if(!ti(i))return{paint:null,issue:{property:null,reason:"definition_must_be_object"}};let e=Ki(i);return Object.prototype.hasOwnProperty.call(i,$e)&&Object.defineProperty(e,$e,{value:i[$e]}),{paint:e,issue:null}}function Bd(i){return Ir({opacity:i==null?void 0:i.opacity}).opacity}function Zs(i){let e=typeof i=="string"&&i.trim()?i:Tn;return ji({fill_style:"bands",color:e,solid_fill:!1,segments:gr()}).paint}function zd(i){return ti(i==null?void 0:i.presets)?i.presets:null}function Ld(i){let e=Ki(i);return delete e.preset,e}function qd(i,e,t){let r={...i,...e,opacity:t};return delete r.preset,delete r.color_mode,delete r.severity,r}function yt(i,e,t,r=null){return{code:i,severity:"warning",path:Ed,reference:e,fallback:t,...r?{reason:r}:{}}}function Gd(i){return i==null||i.status==="loading"}function Hd(i){var e;return(i==null?void 0:i.status)==="error"||["connection_unavailable","dashboard_unavailable","dashboard_config_unavailable"].includes((e=i==null?void 0:i.diagnostic)==null?void 0:e.code)}function Ks({paint:i,registry:e,inheritedPaint:t=null,themeAccent:r,canonicalPaint:n=!1}={}){var x,C,S,T,M,P;let s=n?Pl(t):ji(t,{canonical:!0}),a=(x=s.paint)!=null?x:Zs(r),o=[],c=ti(i),l=c?Ld(i):{},d=c&&Object.prototype.hasOwnProperty.call(i,"preset"),u=d?i.preset:null,h=typeof u=="string"&&u.trim()!=="";i!==void 0&&!c&&o.push(yt("paint_definition_invalid",null,s.paint?"inherited":"default","definition_must_be_object"));let p=a,f=s.paint?"inherited":"default",b=null;if(d){if(u===null)f=s.paint?"inherited":"default";else if(!h)o.push(yt("paint_preset_reference_invalid",u,s.paint?"inherited":"default","reference_must_be_nonempty_string"));else if(!Gd(e)){let A=zd(e);if(Hd(e))o.push(yt("paint_registry_unavailable",u,s.paint?"inherited":"default",(S=(C=e==null?void 0:e.diagnostic)==null?void 0:C.code)!=null?S:"registry_unavailable"));else if(ti(e==null?void 0:e.conflicts)&&Object.prototype.hasOwnProperty.call(e.conflicts,u))o.push(yt("paint_preset_conflict",u,s.paint?"inherited":"default"));else if(!A||!Object.prototype.hasOwnProperty.call(A,u))o.push(yt("paint_preset_missing",u,s.paint?"inherited":"default"));else{let D=ji(A[u],{preset:!0});D.issue?o.push(yt("paint_preset_invalid",u,s.paint?"inherited":"default",D.issue.reason)):(p=D.paint,f="preset",b=D.presetOpacity,b!=null&&b.invalid&&o.push({code:"paint_opacity_invalid",severity:"warning",path:"paint.opacity",reference:u,fallback:"default_opacity"}))}}}let m=!0;if(Object.keys(l).length&&!n){let A={...l};delete A.opacity;let D=Object.keys(A).length?ji(A):{issue:null};D.issue&&(m=!1,o.push(yt("paint_definition_invalid",u,s.paint?"inherited":"default",D.issue.reason)),p=a,f=s.paint?"inherited":"default")}let y=m?l:Object.fromEntries(Object.prototype.hasOwnProperty.call(l,"opacity")?[["opacity",l.opacity]]:[]),g=Object.prototype.hasOwnProperty.call(l,"opacity")&&l.opacity!==void 0?l.opacity:f==="preset"?p.opacity:Bd(t),_=qd(p,y,g),k=(T=(n?Pl(_):ji(_,{canonical:!0})).paint)!=null?T:Zs(r);return!s.paint&&t!=null&&o.push(yt("inherited_paint_invalid",u,"default",(P=(M=s.issue)==null?void 0:M.reason)!=null?P:"invalid_paint_definition")),Object.prototype.hasOwnProperty.call(k,$e)&&o.push({code:"paint_opacity_invalid",severity:"warning",path:"paint.opacity",reference:h?u:null,fallback:"default_opacity"}),{paint:k,diagnostics:o,source:f}}function ut(i){var e;return Object.fromEntries(Object.keys((e=i==null?void 0:i[qt])!=null?e:{}).filter(t=>Object.prototype.hasOwnProperty.call(i,t)).map(t=>[t,i[t]]))}function ii({inheritedPaint:i,paint:e,registry:t,themeAccent:r}={}){let n=ut(i),s={...i};delete s.preset;let a=Ks({paint:n,registry:t,inheritedPaint:s,themeAccent:r,canonicalPaint:!0}),o={...i!=null?i:{}};delete o.preset;let c=Ks({paint:o,registry:t,inheritedPaint:Zs(r),themeAccent:r,canonicalPaint:!0}),l=ut(e),d=Object.prototype.hasOwnProperty.call(l,"preset")&&l.preset===null,u=Ks({paint:l,registry:t,inheritedPaint:d?c.paint:a.paint,themeAccent:r,canonicalPaint:!0});return{paint:u.paint,diagnostics:[...d?[]:a.diagnostics,...u.diagnostics],source:u.source}}var Wd,Ed,dn=L(()=>{Ue();In();Wd=new Set(["fill_style","color","solid_fill","segments","gradient_stops","opacity"]),Ed="paint.preset"});function Yd(i,e){return e.reduce((t,r)=>t==null?void 0:t[r],i)}function Zi(i){return Zd.some(e=>{var r;let t=(r=Yd(i,e.path))==null?void 0:r.preset;return typeof t=="string"&&t.trim()!==""})}function Ft(i,e,t){if(i==null)return{paint:i,diagnostics:[]};if(i.preset===void 0&&(e==null?void 0:e.preset)===void 0)return{paint:i,diagnostics:[]};let r=e&&e!==i,n=ii({inheritedPaint:e!=null?e:i,paint:r?i:{},registry:t});return{...n,diagnostics:n.diagnostics.map(s=>!r&&s.fallback==="inherited"?{...s,fallback:"default"}:s)}}var Vd,Ud,jd,Kd,Zd,Yi=L(()=>{Ue();dn();Vd={id:"bar",path:["bar","paint"],aliases:qn,normalize(i,e){return it(i,e?{...e,bar:it(e,null)}:null,{isCardScope:!e,inheritedExplicitness:Tt(e)}).paint}},Ud=["above","below"].map(i=>({id:`baseline-${i}`,path:["baseline",i,"paint"],aliases:{color:[["baseline",i,"color"]]},shorthands:[{path:["baseline"],property:"at"},{path:["baseline",i],property:"color"}],normalize(e,t){var s,a;let r=Be((s=t==null?void 0:t.baseline)==null?void 0:s[i]),n=Be((a=e==null?void 0:e.baseline)==null?void 0:a[i],r);return n.paint!==void 0?n.paint:n.color?Be({paint:{},color:n.color}).paint:void 0}})),jd={id:"target-above",path:["target","when_above","paint"],aliases:{color:[["target","when_exceeded","fill_color"],["above_target_color"]]},shorthands:[{path:["target"],property:"at",entityPath:["target_entity"]}],normalize(i,e){return wi(i,e).paint}},Kd={id:"target-below",path:["target","when_below","paint"],aliases:{},shorthands:[{path:["target"],property:"at",entityPath:["target_entity"]}],normalize(i,e){return ki(i,e).paint}},Zd=[Vd,...Ud,jd,Kd]});function Xi(i,e,t){var s,a;let r={},n=[];for(let o of Xd){let c=(s=i==null?void 0:i[o])==null?void 0:s.paint,l=(a=e==null?void 0:e[o])==null?void 0:a.paint;if(c===null||(c==null?void 0:c.preset)===void 0&&(l==null?void 0:l.preset)===void 0)continue;let d=Ft(c,l,t);r[o]=d.paint,n.push(...d.diagnostics.map(u=>({...u,path:`${o}.${u.path}`})))}return{paints:r,diagnostics:n}}var Xd,Ys=L(()=>{Yi();Xd=["above","below"]});function ri(i,e,t){return{legacy:(i==null?void 0:i.legacy)===!0,...Ft(i==null?void 0:i.paint,e==null?void 0:e.paint,t)}}function ni(i,e,t){return Ft(i==null?void 0:i.paint,e==null?void 0:e.paint,t)}var Xs=L(()=>{Yi()});function Ot(i){var l,d,u,h,p,f,b;if(!i)return"";let e=Number.isFinite(i.position)?i.position:0,t=ae($t(i),"#888888"),r=Kt(t),n=i.visible?"":"none",s=i.type==="target"?"diamond":i.type==="generic"?"circle":"triangle",a=Lr(i.shape,s),o=(l=i.lane)!=null?l:i.type==="peak"?"above":"below",c=`<g class="marker-shape-paths">
    <path data-shape="circle" d="M8 1A7 7 0 1 0 8 15A7 7 0 1 0 8 1Z"></path>
    <path data-shape="diamond" d="M8 1L15 8L8 15L1 8Z"></path>
    <path data-shape="chevron" d="M2 2L8 8L14 2 M2 8L8 14L14 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path data-shape="arrow" d="M8 15 L3 3 H6 L8 7 L10 3 H13 Z"></path>
    <path data-shape="pin" fill-rule="evenodd" d="M8 15.5 C7.1 14 3 9.7 3 6 A5 5 0 1 1 13 6 C13 9.7 8.9 14 8 15.5 Z M8 4.2 A1.8 1.8 0 1 0 8 7.8 A1.8 1.8 0 1 0 8 4.2 Z"></path>
  </g>`;if(i.type==="generic"){let m=o==="above"?["peak-inset","peak-outset"]:["target-inset","target-outset"];return`
    <div class="generic-marker" data-marker-id="${ue(i.id)}" data-shape="${a}" data-lane="${o}" data-direction="${(d=i.direction)!=null?d:"inward"}" data-show-marker="${i.showMarker===!1?"false":"true"}" style="left:${e}%;--marker-color:${t};--marker-contrast-color:${r};display:${n};">
      <div class="${m[0]}"></div>
      <div class="${m[1]}"></div>
      <svg class="marker-shape-svg" data-shape="${a}" data-lane="${o}" data-direction="${(u=i.direction)!=null?u:"inward"}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${c}</svg>
    </div>`}return i.type==="target"||i.type==="floor"?`
    <div class="${`${i.type}-marker`}" data-marker-id="${ue(i.id)}" data-shape="${a}" data-lane="${o}" data-direction="${(h=i.direction)!=null?h:"inward"}" style="left:${e}%;--marker-color:${t};--marker-contrast-color:${r};display:${n};">
      <div class="${i.type}-inset"></div>
      <div class="${i.type}-outset"></div>
      <svg class="marker-shape-svg" data-shape="${a}" data-lane="${o}" data-direction="${(p=i.direction)!=null?p:"inward"}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${c}</svg>
    </div>`:`
    <div class="peak-marker" data-shape="${a}" data-lane="${o}" data-direction="${(f=i.direction)!=null?f:"inward"}" style="left:${e}%;--marker-color:${t};--marker-contrast-color:${r};display:${n};">
      <div class="peak-outset"></div>
      <div class="peak-inset"></div>
      <svg class="marker-shape-svg" data-shape="${a}" data-lane="${o}" data-direction="${(b=i.direction)!=null?b:"inward"}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${c}</svg>
    </div>`}function si(i,e){var a,o,c,l,d;if(!i||!e)return;let t=e.type==="generic"?"circle":e.type==="peak"||e.type==="floor"?"triangle":"diamond",r=Lr(e.shape,t);Ke(i,"shape",r),Ke(i,"lane",(a=e.lane)!=null?a:e.type==="peak"?"above":"below"),Ke(i,"direction",(o=e.direction)!=null?o:"inward"),e.type==="generic"&&Ke(i,"showMarker",e.showMarker===!1?"false":"true");let n=(c=i.querySelector)==null?void 0:c.call(i,".marker-shape-svg");n&&(Ke(n,"shape",r),Ke(n,"lane",(l=e.lane)!=null?l:e.type==="peak"?"above":"below"),Ke(n,"direction",(d=e.direction)!=null?d:"inward")),_e(i,"display",e.visible?"":"none"),e.visible&&Number.isFinite(e.position)&&_e(i,"left",`${e.position}%`);let s=ae($t(e),"#888888");_e(i,"--marker-color",s),_e(i,"--marker-contrast-color",Kt(s))}function Jd(i,e){let t=new Map([...i.children].filter(s=>s.matches(".bar-paint-layer[data-layer]")).map(s=>[s.dataset.layer,s])),r=new Set(e.map(s=>s.id));for(let[s,a]of t)r.has(s)||a.remove();let n=i.firstElementChild;for(let s of e){let a=t.get(s.id);a||(a=i.ownerDocument.createElement("div"),a.className="bar-paint-layer",a.dataset.layer=s.id);let o=`z-index:${s.zIndex};${s.paintStyle}${s.revealStyle}`;a.getAttribute("style")!==o&&a.setAttribute("style",o),a!==n&&i.insertBefore(a,n),n=a.nextElementSibling}}function Rl(i){var r;let e=ae(i.color,"#ffffff"),t=ae(i.borderColor,"#f3f4f6");return i.configured?`
      <div class="needle-layer">
        <div class="needle-marker" data-edge="${i.edge}" style="left:${(r=i.pct)!=null?r:0}%;--needle-color:${e};--needle-border-color:${t};display:${i.show?"block":"none"};"></div>
      </div>`:""}function un(i,e,{revealDuration:t=600}={}){var d,u,h,p,f,b,m,y;let r=i.querySelector(".bar-fill-reveal"),n=i.querySelector(".baseline-indicator");if(r&&(Qr(r,`${e.fill.revealStyle};--sbcp-reveal-duration:${t}ms`),en(r,`bar-fill-reveal${e.fill.needleMode?" needle-mode":""}${e.animated?"":" no-anim"}`),Jd(r,e.fill.paintLayers)),n){let v=(d=e.baseline.positionPercent)!=null?d:e.baseline.percent;_e(n,"display",Number.isFinite(v)?"block":"none"),Number.isFinite(v)&&_e(n,"left",`${v}%`)}let s=i.querySelector(".needle-marker");if(!e.needle.configured)(u=i.querySelector(".needle-layer"))==null||u.remove(),s=null;else if(!s){let v=i.querySelector(".bar-track");v&&(v.insertAdjacentHTML("beforeend",Rl(e.needle)),s=v.querySelector(".needle-marker"))}s&&(_e(s,"display",e.needle.show?"block":"none"),_e(s,"left",`${(h=e.needle.pct)!=null?h:0}%`),_e(s,"--needle-color",ae(e.needle.color,"#ffffff")),_e(s,"--needle-border-color",ae(e.needle.borderColor,"#f3f4f6")),Ke(s,"edge",e.needle.edge));let a=e.markers,o=v=>{var g;return(g=a.find(_=>_.id===v||_.type===v))!=null?g:null},c=a.filter(v=>v.type==="target"),l=new Map([...(f=(p=i.querySelectorAll)==null?void 0:p.call(i,".target-marker"))!=null?f:[]].map(v=>{var g;return[(g=v.dataset.markerId)!=null?g:"target",v]}));for(let[v,g]of l)c.some(_=>_.id===v)||g.remove();for(let v of c){let g=l.get(v.id);if(!g){let _=i.querySelector(".bar-track");_==null||_.insertAdjacentHTML("beforeend",Ot(v)),g=[...(b=_==null?void 0:_.querySelectorAll(".target-marker"))!=null?b:[]].find(w=>w.dataset.markerId===v.id)}si(g,v)}si(i.querySelector(".peak-marker"),o("peak")),si(i.querySelector(".floor-marker"),o("floor")),((y=(m=i.querySelectorAll)==null?void 0:m.call(i,".generic-marker[data-marker-id]"))!=null?y:[]).forEach(v=>{si(v,o(v.dataset.markerId))})}function hn(i,{insideContent:e=""}={}){var p;let t=i.fill,r=(p=i.baseline.positionPercent)!=null?p:i.baseline.percent,n=i.needle,s=i.baseline.configured?`<div class="baseline-indicator" aria-hidden="true" style="${Number.isFinite(r)?`left:${r}%;display:block;`:"display:none;"}"></div>`:"",a=f=>{var b;return(b=i.markers.find(m=>m.id===f||m.type===f))!=null?b:null},o=Ot(a("peak")),c=i.markers.filter(f=>f.type==="target").map(Ot).join(""),l=Ot(a("floor")),d=i.markers.filter(f=>f.type==="generic").map(Ot).join(""),u=Rl(n),h=t.paintLayers.map(f=>{let b=ue(`z-index:${f.zIndex};${f.paintStyle}${f.revealStyle}`);return`
                  <div class="bar-paint-layer" data-layer="${f.id}" style="${b}"></div>`}).join("");return`<div class="bar-track">
                <div class="bar-fill-reveal${t.needleMode?" needle-mode":""}${i.animated?"":" no-anim"}" style="${ue(t.revealStyle)}">
${h}
                </div>
                ${s}
                ${e}
                ${o}
                ${c}
                ${l}
                ${d}
                ${u}
              </div>`}var Js=L(()=>{Vr();Ei();tn();St()});function Al(i,e,t){if(!eu.includes(t))return{action:"none"};let r=e&&typeof e=="object"&&!Array.isArray(e)?e:null;return r&&Object.prototype.hasOwnProperty.call(r,t)?r[t]:Object.prototype.hasOwnProperty.call(i!=null?i:{},t)?i[t]:tu[t]}function Il(i){return(i==null?void 0:i.action)!=="none"}function pn(i,e){var r,n,s;let t=typeof i.composedPath=="function"?i.composedPath():[i.target];for(let a of t){if(!a||a===e)break;if(a.nodeType!==1)continue;let o=(r=a.tagName)==null?void 0:r.toLowerCase(),c=(n=a.getAttribute)==null?void 0:n.call(a,"role");if((s=a.matches)!=null&&s.call(a,'button,a,input,select,textarea,summary,[contenteditable="true"],[role="button"],[role="link"],[role="slider"],[role="switch"],[role="checkbox"],[role="radio"]')||o!=null&&o.startsWith("ha-")&&a.tabIndex>=0||c&&["button","link","slider","switch","checkbox","radio"].includes(c))return!0}return i.defaultPrevented===!0}function $l(i,{resolveAction:e,dispatchAction:t,label:r}={}){if(!i||typeof i.addEventListener!="function"||typeof i.setAttribute!="function"||typeof i.removeAttribute!="function"||typeof e!="function"||typeof t!="function")return()=>{};let n=C=>e(C),s=C=>Il(n(C)),a=s("tap_action");a?(i.setAttribute("role","button"),i.setAttribute("tabindex","0"),r&&i.setAttribute("aria-label",r)):(i.removeAttribute("role"),i.removeAttribute("tabindex"),i.removeAttribute("aria-label"));let o=null,c=null,l=null,d=!1,u=!1,h=null,p=0,f=()=>{c!==null&&clearTimeout(c),c=null},b=()=>{l!==null&&clearTimeout(l),l=null,d=!1},m=()=>{h!==null&&clearTimeout(h),h=null,u=!1},y=()=>{m(),u=!0,h=setTimeout(m,0)},v=C=>{let S=n(C);Il(S)&&t({config:S,action:iu[C]})},g=C=>{C.button!==void 0&&C.button!==0||pn(C,i)||(m(),o={id:C.pointerId,held:!1,startedAt:C.timeStamp},f(),c=setTimeout(()=>{o&&(o.held=!0,b(),v("hold_action"))},Tl))},_=C=>{if(!o||o.id!==void 0&&C.pointerId!==o.id)return;let S=o;if(C.timeStamp-S.startedAt>=Tl&&!S.held&&(S.held=!0,b(),v("hold_action")),o=null,f(),y(),!(S.held||pn(C,i))){if(s("double_tap_action")){d?(b(),v("double_tap_action")):(d=!0,l=setTimeout(()=>{d=!1,l=null,v("tap_action")},ru));return}v("tap_action")}},w=()=>{o!=null&&o.held&&y(),o=null,f()},k=C=>{!a||C.repeat||pn(C,i)||C.key!=="Enter"&&C.key!==" "||(C.preventDefault(),m(),p=Date.now()+500,v("tap_action"))},x=C=>{if(u){m();return}C.detail!==0||Date.now()<p||pn(C,i)||v("tap_action")};return i.addEventListener("pointerdown",g),i.addEventListener("pointerup",_),i.addEventListener("pointercancel",w),i.addEventListener("lostpointercapture",w),i.addEventListener("keydown",k),i.addEventListener("click",x),()=>{f(),b(),m(),i.removeEventListener("pointerdown",g),i.removeEventListener("pointerup",_),i.removeEventListener("pointercancel",w),i.removeEventListener("lostpointercapture",w),i.removeEventListener("keydown",k),i.removeEventListener("click",x)}}var eu,tu,iu,Tl,ru,Fl=L(()=>{eu=Object.freeze(["tap_action","hold_action","double_tap_action"]),tu=Object.freeze({tap_action:Object.freeze({action:"more-info"}),hold_action:Object.freeze({action:"none"}),double_tap_action:Object.freeze({action:"none"})}),iu=Object.freeze({tap_action:"tap",hold_action:"hold",double_tap_action:"double_tap"}),Tl=500,ru=250});function nu(i){let e=i>>>0;return function(){e=e+1831565813>>>0;let r=e;return r=Math.imul(r^r>>>15,r|1),r^=r+Math.imul(r^r>>>7,r|61),((r^r>>>14)>>>0)/4294967296}}function su(){let i=globalThis.crypto;if(i&&typeof i.getRandomValues=="function"){let e=new Uint32Array(1);return i.getRandomValues(e),e[0]}return Math.floor(Math.random()*4294967295)}function Ol(i=su()){let e=nu(i);return e.seed=i,e}function W(i,e,t){return!Number.isFinite(e)||!Number.isFinite(t)||t<=e?e:e+i()*(t-e)}function gt(i,e,t){return Math.floor(W(i,e,t+1))}function fn(i,e){let t=[...i];for(let r=t.length-1;r>0;r-=1){let n=Math.floor(e()*(r+1));[t[r],t[n]]=[t[n],t[r]]}return t}var Ji=L(()=>{});function Nt(i,e,t){return Math.min(t,Math.max(e,i))}function ze(i,e,t,r={}){var f,b,m;let n=e.width,s=e.height,a=Math.min((f=r.maxWidth)!=null?f:i.maxWidth,n*.62),o=(b=r.minWidth)!=null?b:i.minWidth,c=(m=r.maxHeight)!=null?m:s*.9,l=Math.min(a,n*.62,c*i.aspect),d=Math.max(o,l),u=r.preferLarge?Math.max(o,d*.78):o,h=W(t,u,d),p=h/i.aspect;return p>c&&(p=c,h=p*i.aspect),h=Math.max(o,h),p=h/i.aspect,{width:h,height:p}}function vt(){return{}}function _t(i,e){for(let[t,r]of Object.entries(e))i[`--sbcp-${t}`]=r;return i}function Dl(i,e,t,r=null){let n=Qs.includes(r)?r:Qs[Math.floor(t()*Qs.length)],{width:s,height:a}=ze(i,e,t,{maxWidth:i.maxWidth,preferLarge:!0}),o=Nt(Math.min(e.width,e.height)*.025,1,7),c=n.includes("left"),l=n.includes("top"),d=c?-s*.2-o:e.width-s*.8+o,u=l?-a*.2-o:e.height-a*.8+o,h=(c?-1:1)*s*1.02,p=(l?-1:1)*a*1.02,f=au[n],b=vt();return Object.assign(b,{left:K(d),top:K(u),width:K(s),height:K(a),transformOrigin:"50% 50%",animationDuration:`${Math.round(W(t,...ai.peek))}ms`,animationDelay:`${Math.round(W(t,0,450))}ms`}),{style:_t(b,{"from-x":K(h),"from-y":K(p),rotation:`${f}deg`,"rotation-from":`${(f*1.18).toFixed(2)}deg`,"rotation-to":`${f}deg`,"scale-from":"0.68"}),corner:n}}function Wl(i,e,t,r={}){var u,h;let n=r.width&&r.height?{width:r.width,height:r.height}:ze(i,e,t,{maxWidth:r.maxWidth,preferLarge:!0}),s=Number.isFinite(i.baseY)?i.baseY:1,a=(u=r.left)!=null?u:Nt((e.width-n.width)/2,0,Math.max(0,e.width-n.width)),o=e.height-n.height*s+1,c=i.id==="tree"||i.id==="tree-micro",l=i.id==="snowman",d=vt();return Object.assign(d,{left:K(a),top:K(o),width:K(n.width),height:K(n.height),transformOrigin:"50% 100%",animationDuration:`${Math.round(W(t,c?5400:4800,c?7e3:6400))}ms`,animationDelay:`${Math.round((h=r.delay)!=null?h:W(t,0,1100))}ms`}),_t(d,{rotation:`${W(t,-3,3).toFixed(2)}deg`,"rotation-to":`${W(t,-2,2).toFixed(2)}deg`}),{style:d,width:n.width,height:n.height,animation:c?"grow":l?"bounce":"pop"}}function El(i,e,t,r={}){var d,u;let n=r.width&&r.height?{width:r.width,height:r.height}:ze(i,e,t,{maxWidth:r.maxWidth,preferLarge:!0}),s=Number.isFinite(i.anchorY)?i.anchorY:.05,a=Number.isFinite(i.anchorX)?i.anchorX:.5,o=(d=r.left)!=null?d:Nt(W(t,0,Math.max(0,e.width-n.width)),0,Math.max(0,e.width-n.width)),c=Number.isFinite(i.topOffset)?i.topOffset:-n.height*s-2,l=vt();return Object.assign(l,{left:K(o),top:K(c),width:K(n.width),height:K(n.height),transformOrigin:`${(a*100).toFixed(2)}% ${(s*100).toFixed(2)}%`,animationDuration:`${Math.round(W(t,...ai.swing))}ms`,animationDelay:`${Math.round((u=r.delay)!=null?u:W(t,0,1e3))}ms`}),_t(l,{amplitude:`${(W(t,6,13)*(t()<.5?-1:1)).toFixed(2)}deg`,drop:K(n.height*.7)}),{style:l,width:n.width,height:n.height}}function Bl(i,e,t,r={}){var d,u,h,p;let n=(d=r.width)!=null?d:W(t,i.minWidth,Math.min(i.maxWidth,e.width*.09)),s=n/i.aspect,a=(u=r.duration)!=null?u:W(t,...ai.snowfall),o=(h=r.delay)!=null?h:W(t,-a,1e4),c=vt();Object.assign(c,{left:K((p=r.left)!=null?p:W(t,0,Math.max(0,e.width-n))),top:K(-s),width:K(n),height:K(s),animationDuration:`${Math.round(a)}ms`,animationDelay:`${Math.round(o)}ms`,animationIterationCount:"1",animationTimingFunction:"linear",transformOrigin:"50% 50%"});let l=W(t,-30,30);return _t(c,{distance:K(e.height+s*2.2),drift:K(W(t,-e.width*.1,e.width*.1)),"rotation-from":`${l.toFixed(2)}deg`,"rotation-to":`${(l+W(t,35,190)*(t()<.5?-1:1)).toFixed(2)}deg`,opacity:W(t,.52,.9).toFixed(2)})}function bn(i,e,t,r={}){var o,c,l,d,u,h,p,f,b;let n=(o=r.width)!=null?o:ze(i,e,t).width,s=n/i.aspect,a=vt();return Object.assign(a,{left:K((c=r.left)!=null?c:0),top:K((l=r.top)!=null?l:0),width:K(n),height:K(s),animationDuration:`${Math.round((d=r.duration)!=null?d:W(t,...ai.travel))}ms`,animationDelay:`${Math.round((u=r.delay)!=null?u:0)}ms`}),_t(a,{distance:K((h=r.distance)!=null?h:e.width+n*2),bob:K((p=r.bob)!=null?p:W(t,3,8)),rotation:`${((f=r.rotation)!=null?f:W(t,-2.2,2.2)).toFixed(2)}deg`,flip:r.direction===-1?"-1":"1",diagonal:K((b=r.diagonal)!=null?b:0)})}function zl(i,e,t,r={}){var c,l,d,u;let n=(c=r.width)!=null?c:W(t,i.minWidth,Math.min(i.maxWidth,e.width*.12)),s=n/i.aspect,a=W(t,-25,25),o=vt();return Object.assign(o,{left:K((l=r.left)!=null?l:W(t,0,Math.max(0,e.width-n))),top:K((d=r.top)!=null?d:W(t,0,Math.max(0,e.height-s))),width:K(n),height:K(s),animationDuration:`${Math.round(W(t,...ai.twinkle))}ms`,animationDelay:`${Math.round((u=r.delay)!=null?u:W(t,0,900))}ms`,transformOrigin:"50% 50%"}),_t(o,{rotation:`${a.toFixed(2)}deg`,opacity:W(t,.65,.95).toFixed(2)})}function Ll(i,e,t,r={}){var l,d,u;let n=r.width&&r.height?{width:r.width,height:r.height}:ze(i,e,t,{maxWidth:r.maxWidth}),s=Nt(Math.min(e.width,e.height)*.05,2,14),a=Math.max(s,e.width-n.width-s),o=Math.max(s,e.height-n.height-s),c=vt();return Object.assign(c,{left:K((l=r.left)!=null?l:Nt(W(t,s,a),s,a)),top:K((d=r.top)!=null?d:Nt(W(t,s,o),s,o)),width:K(n.width),height:K(n.height),animationDuration:`${Math.round(W(t,...ai.pop))}ms`,animationDelay:`${Math.round((u=r.delay)!=null?u:W(t,0,700))}ms`}),_t(c,{rotation:`${W(t,-6,6).toFixed(2)}deg`,"rotation-to":`${W(t,-3,3).toFixed(2)}deg`}),{style:c,width:n.width,height:n.height}}function ql({asset:i,dimensions:e,random:t}){var u,h,p;if(!i)return null;let{width:r,height:n}=ze(i,e,t,{maxWidth:Math.min(i.maxWidth,44)}),s=i.role==="top"||i.role==="corner",a=Nt(Math.min(e.width,e.height)*.05,3,12),c=t()<.5?a:Math.max(a,e.width-r-a),l=s?-n*((u=i.anchorY)!=null?u:.03)+1:e.height-n*((h=i.baseY)!=null?h:1)+1,d=vt();return Object.assign(d,{left:K(c),top:K(l),width:K(r),height:K(n),opacity:"0.96",transformOrigin:s?`50% ${(((p=i.anchorY)!=null?p:.03)*100).toFixed(2)}%`:"50% 100%",animationDuration:`${Math.round(W(t,12e3,2e4))}ms`}),_t(d,{amplitude:`${W(t,2,4.5).toFixed(2)}deg`}),{asset:i,family:"always",style:d}}var cp,ai,Qs,Nl,K,au,mn=L(()=>{Ji();cp=Object.freeze(["peek","fall","travel","swing","pop","twinkle"]),ai=Object.freeze({peek:[5e3,6500],snowfall:[1e4,15e3],travel:[5e3,6700],swing:[4800,6500],pop:[4400,6100],twinkle:[3400,5e3]}),Qs=Object.freeze(["top-left","top-right","bottom-left","bottom-right"]),Nl=`
ha-card { position: relative; }
.sbcp-seasonal {
  position: absolute;
  inset: 0;
  z-index: 30;
  overflow: hidden;
  pointer-events: none;
  contain: layout paint style;
  isolation: isolate;
}
.sbcp-seasonal-item {
  position: absolute;
  display: block;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-user-drag: none;
  transform-origin: 50% 50%;
  animation-fill-mode: both;
  animation-timing-function: cubic-bezier(0.22, 0.61, 0.36, 1);
  will-change: transform, opacity;
  backface-visibility: hidden;
}
.sbcp-seasonal-item[data-seasonal-family="peek"] { animation-name: sbcp-seasonal-peek; }
.sbcp-seasonal-item[data-seasonal-family="fall"] {
  animation-name: sbcp-seasonal-snowfall;
  animation-timing-function: linear;
}
.sbcp-seasonal-item[data-seasonal-family="travel"] { animation-name: sbcp-seasonal-travel; }
.sbcp-seasonal-item[data-seasonal-family="swing"] { animation-name: sbcp-seasonal-swing; }
.sbcp-seasonal-item[data-seasonal-family="pop"] { animation-name: sbcp-seasonal-pop; }
.sbcp-seasonal-item[data-seasonal-family="twinkle"] { animation-name: sbcp-seasonal-twinkle; }
.sbcp-seasonal-item[data-seasonal-animation="grow"] { animation-name: sbcp-seasonal-grow; }
.sbcp-seasonal-item[data-seasonal-animation="bounce"] { animation-name: sbcp-seasonal-bounce; }
/* White/icy flakes need a faint edge on pale card surfaces. Only snowflakes
   receive this treatment, and only after the card surface is measured. */
.sbcp-seasonal[data-surface="light"] .sbcp-seasonal-item[data-seasonal-family="fall"] {
  filter: drop-shadow(0 0 1px rgba(31, 58, 77, 0.55));
}
.sbcp-seasonal-item[data-seasonal-persistent="true"] {
  animation-name: sbcp-seasonal-sway;
  animation-iteration-count: infinite;
  animation-direction: alternate;
  animation-timing-function: ease-in-out;
}
.sbcp-seasonal[data-reduced-motion="true"] .sbcp-seasonal-item {
  animation-name: sbcp-seasonal-fade;
  animation-timing-function: ease-in-out;
  animation-iteration-count: 1;
  will-change: opacity;
}
.sbcp-seasonal[data-reduced-motion="true"] .sbcp-seasonal-item[data-seasonal-persistent="true"] {
  animation: none !important;
  opacity: 1;
}
@keyframes sbcp-seasonal-peek {
  0% { opacity: 0; transform: translate3d(var(--sbcp-from-x), var(--sbcp-from-y), 0) rotate(var(--sbcp-rotation-from)) scale(var(--sbcp-scale-from)); }
  14% { opacity: 1; }
  32% { opacity: 1; transform: translate3d(0, 0, 0) rotate(var(--sbcp-rotation)) scale(1); }
  64% { opacity: 1; transform: translate3d(0, 0, 0) rotate(var(--sbcp-rotation)) scale(1); }
  86% { opacity: 1; }
  100% { opacity: 0; transform: translate3d(var(--sbcp-from-x), var(--sbcp-from-y), 0) rotate(var(--sbcp-rotation-from)) scale(var(--sbcp-scale-from)); }
}
@keyframes sbcp-seasonal-snowfall {
  0% { opacity: 0; transform: translate3d(0, 0, 0) rotate(var(--sbcp-rotation-from)); }
  8% { opacity: var(--sbcp-opacity); }
  92% { opacity: var(--sbcp-opacity); }
  100% { opacity: 0; transform: translate3d(var(--sbcp-drift), var(--sbcp-distance), 0) rotate(var(--sbcp-rotation-to)); }
}
@keyframes sbcp-seasonal-travel {
  0% { opacity: 0; transform: translate3d(0, 0, 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  8% { opacity: 1; }
  25% { transform: translate3d(calc(var(--sbcp-distance) * 0.25), calc(var(--sbcp-bob) * -1), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  50% { transform: translate3d(calc(var(--sbcp-distance) * 0.5), calc(var(--sbcp-diagonal) * 0.55), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  75% { transform: translate3d(calc(var(--sbcp-distance) * 0.75), calc(var(--sbcp-bob) * -1 + var(--sbcp-diagonal) * 0.8), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  92% { opacity: 1; }
  100% { opacity: 0; transform: translate3d(var(--sbcp-distance), var(--sbcp-diagonal), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
}
@keyframes sbcp-seasonal-swing {
  0% { opacity: 0; transform: translate3d(0, calc(var(--sbcp-drop) * -1), 0) rotate(0deg); }
  14% { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg); }
  26% { transform: rotate(var(--sbcp-amplitude)); }
  44% { transform: rotate(calc(var(--sbcp-amplitude) * -0.72)); }
  62% { transform: rotate(calc(var(--sbcp-amplitude) * 0.44)); }
  78% { transform: rotate(calc(var(--sbcp-amplitude) * -0.22)); }
  92% { opacity: 1; transform: rotate(0deg); }
  100% { opacity: 0; transform: translate3d(0, calc(var(--sbcp-drop) * -0.6), 0) rotate(0deg); }
}
@keyframes sbcp-seasonal-pop {
  0% { opacity: 0; transform: scale(0.55) rotate(var(--sbcp-rotation)); }
  18% { opacity: 1; transform: scale(1.07) rotate(0deg); }
  30% { transform: scale(1) rotate(0deg); }
  74% { opacity: 1; transform: scale(1) rotate(0deg); }
  100% { opacity: 0; transform: scale(0.94) rotate(var(--sbcp-rotation-to)); }
}
@keyframes sbcp-seasonal-grow {
  0% { opacity: 0; transform: translate3d(0, 16%, 0) scaleY(0.12) scaleX(0.84); }
  18% { opacity: 1; transform: translate3d(0, 0, 0) scaleY(1.05) scaleX(1); }
  32% { transform: translate3d(0, 0, 0) scaleY(1) scaleX(1); }
  78% { opacity: 1; transform: translate3d(0, 0, 0) scaleY(1) scaleX(1); }
  100% { opacity: 0; transform: translate3d(0, 0, 0) scaleY(0.96) scaleX(1); }
}
@keyframes sbcp-seasonal-bounce {
  0% { opacity: 0; transform: translate3d(0, 22%, 0) scale(0.72); }
  20% { opacity: 1; transform: translate3d(0, -4%, 0) scale(1.04); }
  34% { transform: translate3d(0, 0, 0) scale(1); }
  76% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  100% { opacity: 0; transform: translate3d(0, 2%, 0) scale(0.96); }
}
@keyframes sbcp-seasonal-twinkle {
  0% { opacity: 0; transform: scale(0.35) rotate(var(--sbcp-rotation)); }
  18% { opacity: var(--sbcp-opacity); transform: scale(1) rotate(var(--sbcp-rotation)); }
  40% { opacity: calc(var(--sbcp-opacity) * 0.5); transform: scale(0.82) rotate(var(--sbcp-rotation)); }
  60% { opacity: var(--sbcp-opacity); transform: scale(1.05) rotate(var(--sbcp-rotation)); }
  82% { opacity: calc(var(--sbcp-opacity) * 0.35); transform: scale(0.9) rotate(var(--sbcp-rotation)); }
  100% { opacity: 0; transform: scale(0.4) rotate(var(--sbcp-rotation)); }
}
@keyframes sbcp-seasonal-sway {
  0% { transform: rotate(calc(var(--sbcp-amplitude) * -1)) translate3d(0, 0, 0); }
  100% { transform: rotate(var(--sbcp-amplitude)) translate3d(0, 1px, 0); }
}
@keyframes sbcp-seasonal-fade {
  0% { opacity: 0; }
  14% { opacity: 1; }
  82% { opacity: 1; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .sbcp-seasonal .sbcp-seasonal-item {
    animation-name: sbcp-seasonal-fade;
    animation-timing-function: ease-in-out;
    animation-iteration-count: 1;
    will-change: opacity;
  }
  .sbcp-seasonal .sbcp-seasonal-item[data-seasonal-persistent="true"] {
    animation: none !important;
    opacity: 1;
  }
}
`,K=i=>`${Math.round(i*100)/100}px`;au=Object.freeze({"bottom-left":45,"bottom-right":-45,"top-left":135,"top-right":-135})});function ou(i=new Date){return new Date(i.getFullYear(),i.getMonth(),i.getDate()+1)}function Gl(i,{month:e,days:t}){return!!i&&i.getMonth()===e&&Array.isArray(t)&&t.includes(i.getDate())}function Hl(){er!==null&&(clearTimeout(er),er=null)}function Vl(){if(Hl(),!Qi.size)return;let i=new Date,e=Math.max(1e3,ou(i).getTime()-i.getTime()+250);er=setTimeout(()=>{er=null;for(let t of[...Qi])try{t()}catch(r){}Vl()},e)}function Ul(i){if(typeof i!="function")return()=>{};Qi.add(i),Vl();let e=!0;return()=>{e&&(e=!1,Qi.delete(i),Qi.size||Hl())}}var Qi,er,ea=L(()=>{Qi=new Set,er=null});var jl,Kl=L(()=>{jl=Object.freeze({"bauble-emerald":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Emerald Christmas bauble">
  <title>Emerald Christmas bauble</title>
  <defs>
    <radialGradient id="sbcpBaubleEmerald" cx=".34" cy=".28" r=".82">
      <stop offset="0" stop-color="#9df5b9"/>
      <stop offset=".28" stop-color="#3fc47f"/>
      <stop offset=".62" stop-color="#148052"/>
      <stop offset=".88" stop-color="#0a5b3b"/>
      <stop offset="1" stop-color="#043a25"/>
    </radialGradient>
    <linearGradient id="sbcpBaubleEmeraldCap" x1="28" y1="12" x2="37" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff0b6"/>
      <stop offset=".42" stop-color="#e8b64b"/>
      <stop offset="1" stop-color="#9c6113"/>
    </linearGradient>
    <radialGradient id="sbcpBaubleEmeraldGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#c8ffe0" stop-opacity=".7"/>
      <stop offset="1" stop-color="#c8ffe0" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="sbcpBaubleEmeraldClip">
      <circle cx="32" cy="39.5" r="20.5"/>
    </clipPath>
    <g id="sbcpBaubleEmeraldMotif">
      <path d="M32 33.4V46.6M32 33.4 26.9 38.5M32 33.4 37.1 38.5M32 40.2 27.9 44.3M32 40.2 36.1 44.3M32 45.4 29 42.4M32 45.4 35 42.4" fill="none" stroke="#ffdda0" stroke-width=".9" stroke-linecap="round"/>
      <circle cx="32" cy="33.2" r="1.35" fill="#ffe7b5"/>
      <circle cx="26.9" cy="38.5" r=".8" fill="#ffe7b5"/>
      <circle cx="37.1" cy="38.5" r=".8" fill="#ffe7b5"/>
      <circle cx="27.9" cy="44.3" r=".65" fill="#ffe7b5"/>
      <circle cx="36.1" cy="44.3" r=".65" fill="#ffe7b5"/>
    </g>
  </defs>

  <g id="sbcpBaubleEmeraldSwing">
    <path d="M32 2.4C30.5 2.4 29.2 3.7 29.2 5.2C29.2 6.7 30.5 8 32 8C33.5 8 34.8 6.7 34.8 5.2C34.8 3.7 33.5 2.4 32 2.4Z" fill="none" stroke="#7a4a12" stroke-width="2.5"/>
    <path d="M32 2.4C30.5 2.4 29.2 3.7 29.2 5.2C29.2 6.7 30.5 8 32 8C33.5 8 34.8 6.7 34.8 5.2C34.8 3.7 33.5 2.4 32 2.4Z" fill="none" stroke="url(#sbcpBaubleEmeraldCap)" stroke-width="1.35"/>
    <path d="M30.3 4.1C30.6 3.5 31.2 3.1 31.8 3" fill="none" stroke="#fff4c9" stroke-width=".65" stroke-linecap="round"/>
    <path d="M30.7 8.3H33.3L33.9 13.3C34 14.2 33.3 14.9 32.4 14.9H31.6C30.7 14.9 30 14.2 30.1 13.3Z" fill="url(#sbcpBaubleEmeraldCap)" stroke="#8a5312" stroke-width=".45"/>
    <path d="M30.5 11.1H33.5" stroke="#9b6215" stroke-width=".5" opacity=".55"/>
    <path d="M27.4 17.3C27.4 15.5 28.8 14.2 30.5 14.2H33.5C35.2 14.2 36.6 15.5 36.6 17.3L35.5 23.2C35.3 24.4 34.3 25.3 33.1 25.3H31C29.8 25.3 28.8 24.4 28.6 23.2Z" fill="url(#sbcpBaubleEmeraldCap)" stroke="#8a5312" stroke-width=".65"/>
    <path d="M29.8 16.2V22.4M32 16V23.2M34.2 16.2V22.3" stroke="#b97f24" stroke-width=".65" opacity=".55"/>
    <path d="M28.2 18.2C29.4 17.7 34.6 17.7 35.8 18.2" fill="none" stroke="#fff1bd" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="32" cy="22.9" rx="5.4" ry="1.8" fill="#031f14" opacity=".35"/>

    <circle cx="32" cy="39.5" r="20.5" fill="url(#sbcpBaubleEmerald)" stroke="#03301f" stroke-width="1.1"/>
    <g clip-path="url(#sbcpBaubleEmeraldClip)">
      <ellipse cx="42" cy="53.5" rx="13.5" ry="9" fill="#031f14" opacity=".32"/>
      <path d="M12.6 35.8C13.8 25.6 21.3 19.2 31.4 18.5" fill="none" stroke="#c8ffe0" stroke-width="1.4" stroke-linecap="round" opacity=".22"/>
      <g opacity=".76">
        <use href="#sbcpBaubleEmeraldMotif"/>
        <use href="#sbcpBaubleEmeraldMotif" transform="rotate(60 32 39.5)" opacity=".55"/>
        <use href="#sbcpBaubleEmeraldMotif" transform="rotate(120 32 39.5)" opacity=".55"/>
      </g>
      <circle cx="22.8" cy="47.7" r="1" fill="#ffd490" opacity=".75"/>
      <circle cx="41.6" cy="46.9" r="1.2" fill="#ffd490" opacity=".75"/>
      <circle cx="38.3" cy="50.9" r=".8" fill="#ffd490" opacity=".6"/>
      <ellipse cx="24" cy="31.5" rx="3.7" ry="7.4" transform="rotate(29 24 31.5)" fill="url(#sbcpBaubleEmeraldGlow)"/>
      <ellipse cx="23.5" cy="30.2" rx="1.45" ry="4.2" transform="rotate(28 23.5 30.2)" fill="#fff4ea" opacity=".72"/>
      <circle cx="22.1" cy="26.6" r="1.15" fill="#ffffff" opacity=".82"/>
      <path d="M47.2 46.4C48.4 42.7 48.2 38.8 46.6 35.3" fill="none" stroke="#c8ffe0" stroke-width=".9" stroke-linecap="round" opacity=".3"/>
      <path d="M15.9 38.4C16.3 32.2 20 26.8 25.7 23.8" fill="none" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" opacity=".22"/>
    </g>
    <path d="M32 59.4C25.9 59.4 20.6 56.6 17.2 52.3" fill="none" stroke="#c8ffe0" stroke-width=".8" stroke-linecap="round" opacity=".35"/>
  </g>
</svg>`,"bauble-ruby":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Ruby Christmas bauble">
  <title>Ruby Christmas bauble</title>
  <defs>
    <radialGradient id="sbcpBaubleRuby" cx=".34" cy=".28" r=".82">
      <stop offset="0" stop-color="#ff9c88"/>
      <stop offset=".28" stop-color="#ee4c56"/>
      <stop offset=".62" stop-color="#c01c35"/>
      <stop offset=".88" stop-color="#8c0b23"/>
      <stop offset="1" stop-color="#5e0618"/>
    </radialGradient>
    <linearGradient id="sbcpBaubleRubyCap" x1="28" y1="12" x2="37" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff0b6"/>
      <stop offset=".42" stop-color="#e8b64b"/>
      <stop offset="1" stop-color="#9c6113"/>
    </linearGradient>
    <radialGradient id="sbcpBaubleRubyGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffd4c8" stop-opacity=".7"/>
      <stop offset="1" stop-color="#ffd4c8" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="sbcpBaubleRubyClip">
      <circle cx="32" cy="39.5" r="20.5"/>
    </clipPath>
    <g id="sbcpBaubleRubyMotif">
      <path d="M32 33.4V46.6M32 33.4 26.9 38.5M32 33.4 37.1 38.5M32 40.2 27.9 44.3M32 40.2 36.1 44.3M32 45.4 29 42.4M32 45.4 35 42.4" fill="none" stroke="#ffdda0" stroke-width=".9" stroke-linecap="round"/>
      <circle cx="32" cy="33.2" r="1.35" fill="#ffe7b5"/>
      <circle cx="26.9" cy="38.5" r=".8" fill="#ffe7b5"/>
      <circle cx="37.1" cy="38.5" r=".8" fill="#ffe7b5"/>
      <circle cx="27.9" cy="44.3" r=".65" fill="#ffe7b5"/>
      <circle cx="36.1" cy="44.3" r=".65" fill="#ffe7b5"/>
    </g>
  </defs>

  <g id="sbcpBaubleRubySwing">
    <path d="M32 2.4C30.5 2.4 29.2 3.7 29.2 5.2C29.2 6.7 30.5 8 32 8C33.5 8 34.8 6.7 34.8 5.2C34.8 3.7 33.5 2.4 32 2.4Z" fill="none" stroke="#7a4a12" stroke-width="2.5"/>
    <path d="M32 2.4C30.5 2.4 29.2 3.7 29.2 5.2C29.2 6.7 30.5 8 32 8C33.5 8 34.8 6.7 34.8 5.2C34.8 3.7 33.5 2.4 32 2.4Z" fill="none" stroke="url(#sbcpBaubleRubyCap)" stroke-width="1.35"/>
    <path d="M30.3 4.1C30.6 3.5 31.2 3.1 31.8 3" fill="none" stroke="#fff4c9" stroke-width=".65" stroke-linecap="round"/>
    <path d="M30.7 8.3H33.3L33.9 13.3C34 14.2 33.3 14.9 32.4 14.9H31.6C30.7 14.9 30 14.2 30.1 13.3Z" fill="url(#sbcpBaubleRubyCap)" stroke="#8a5312" stroke-width=".45"/>
    <path d="M30.5 11.1H33.5" stroke="#9b6215" stroke-width=".5" opacity=".55"/>
    <path d="M27.4 17.3C27.4 15.5 28.8 14.2 30.5 14.2H33.5C35.2 14.2 36.6 15.5 36.6 17.3L35.5 23.2C35.3 24.4 34.3 25.3 33.1 25.3H31C29.8 25.3 28.8 24.4 28.6 23.2Z" fill="url(#sbcpBaubleRubyCap)" stroke="#8a5312" stroke-width=".65"/>
    <path d="M29.8 16.2V22.4M32 16V23.2M34.2 16.2V22.3" stroke="#b97f24" stroke-width=".65" opacity=".55"/>
    <path d="M28.2 18.2C29.4 17.7 34.6 17.7 35.8 18.2" fill="none" stroke="#fff1bd" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="32" cy="22.9" rx="5.4" ry="1.8" fill="#4e0614" opacity=".35"/>

    <circle cx="32" cy="39.5" r="20.5" fill="url(#sbcpBaubleRuby)" stroke="#5b0718" stroke-width="1.1"/>
    <g clip-path="url(#sbcpBaubleRubyClip)">
      <ellipse cx="42" cy="53.5" rx="13.5" ry="9" fill="#4f0413" opacity=".32"/>
      <path d="M12.6 35.8C13.8 25.6 21.3 19.2 31.4 18.5" fill="none" stroke="#ffb9a6" stroke-width="1.4" stroke-linecap="round" opacity=".22"/>
      <g opacity=".76">
        <use href="#sbcpBaubleRubyMotif"/>
        <use href="#sbcpBaubleRubyMotif" transform="rotate(60 32 39.5)" opacity=".55"/>
        <use href="#sbcpBaubleRubyMotif" transform="rotate(120 32 39.5)" opacity=".55"/>
      </g>
      <circle cx="22.8" cy="47.7" r="1" fill="#ffd490" opacity=".75"/>
      <circle cx="41.6" cy="46.9" r="1.2" fill="#ffd490" opacity=".75"/>
      <circle cx="38.3" cy="50.9" r=".8" fill="#ffd490" opacity=".6"/>
      <ellipse cx="24" cy="31.5" rx="3.7" ry="7.4" transform="rotate(29 24 31.5)" fill="url(#sbcpBaubleRubyGlow)"/>
      <ellipse cx="23.5" cy="30.2" rx="1.45" ry="4.2" transform="rotate(28 23.5 30.2)" fill="#fff4ea" opacity=".72"/>
      <circle cx="22.1" cy="26.6" r="1.15" fill="#ffffff" opacity=".82"/>
      <path d="M47.2 46.4C48.4 42.7 48.2 38.8 46.6 35.3" fill="none" stroke="#ffc4b1" stroke-width=".9" stroke-linecap="round" opacity=".3"/>
      <path d="M15.9 38.4C16.3 32.2 20 26.8 25.7 23.8" fill="none" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" opacity=".22"/>
    </g>
    <path d="M32 59.4C25.9 59.4 20.6 56.6 17.2 52.3" fill="none" stroke="#ffb09d" stroke-width=".8" stroke-linecap="round" opacity=".35"/>
  </g>
</svg>`,"bauble-violet":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Violet Christmas bauble">
  <title>Violet Christmas bauble</title>
  <defs>
    <radialGradient id="sbcpBaubleViolet" cx=".34" cy=".28" r=".82">
      <stop offset="0" stop-color="#d3b6ff"/>
      <stop offset=".28" stop-color="#9b6fe8"/>
      <stop offset=".62" stop-color="#7040c2"/>
      <stop offset=".88" stop-color="#4a238e"/>
      <stop offset="1" stop-color="#2c105f"/>
    </radialGradient>
    <linearGradient id="sbcpBaubleVioletCap" x1="28" y1="12" x2="37" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff0b6"/>
      <stop offset=".42" stop-color="#e8b64b"/>
      <stop offset="1" stop-color="#9c6113"/>
    </linearGradient>
    <radialGradient id="sbcpBaubleVioletGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#e6d4ff" stop-opacity=".7"/>
      <stop offset="1" stop-color="#e6d4ff" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="sbcpBaubleVioletClip">
      <circle cx="32" cy="39.5" r="20.5"/>
    </clipPath>
    <g id="sbcpBaubleVioletMotif">
      <path d="M32 33.4V46.6M32 33.4 26.9 38.5M32 33.4 37.1 38.5M32 40.2 27.9 44.3M32 40.2 36.1 44.3M32 45.4 29 42.4M32 45.4 35 42.4" fill="none" stroke="#ffdda0" stroke-width=".9" stroke-linecap="round"/>
      <circle cx="32" cy="33.2" r="1.35" fill="#ffe7b5"/>
      <circle cx="26.9" cy="38.5" r=".8" fill="#ffe7b5"/>
      <circle cx="37.1" cy="38.5" r=".8" fill="#ffe7b5"/>
      <circle cx="27.9" cy="44.3" r=".65" fill="#ffe7b5"/>
      <circle cx="36.1" cy="44.3" r=".65" fill="#ffe7b5"/>
    </g>
  </defs>

  <g id="sbcpBaubleVioletSwing">
    <path d="M32 2.4C30.5 2.4 29.2 3.7 29.2 5.2C29.2 6.7 30.5 8 32 8C33.5 8 34.8 6.7 34.8 5.2C34.8 3.7 33.5 2.4 32 2.4Z" fill="none" stroke="#7a4a12" stroke-width="2.5"/>
    <path d="M32 2.4C30.5 2.4 29.2 3.7 29.2 5.2C29.2 6.7 30.5 8 32 8C33.5 8 34.8 6.7 34.8 5.2C34.8 3.7 33.5 2.4 32 2.4Z" fill="none" stroke="url(#sbcpBaubleVioletCap)" stroke-width="1.35"/>
    <path d="M30.3 4.1C30.6 3.5 31.2 3.1 31.8 3" fill="none" stroke="#fff4c9" stroke-width=".65" stroke-linecap="round"/>
    <path d="M30.7 8.3H33.3L33.9 13.3C34 14.2 33.3 14.9 32.4 14.9H31.6C30.7 14.9 30 14.2 30.1 13.3Z" fill="url(#sbcpBaubleVioletCap)" stroke="#8a5312" stroke-width=".45"/>
    <path d="M30.5 11.1H33.5" stroke="#9b6215" stroke-width=".5" opacity=".55"/>
    <path d="M27.4 17.3C27.4 15.5 28.8 14.2 30.5 14.2H33.5C35.2 14.2 36.6 15.5 36.6 17.3L35.5 23.2C35.3 24.4 34.3 25.3 33.1 25.3H31C29.8 25.3 28.8 24.4 28.6 23.2Z" fill="url(#sbcpBaubleVioletCap)" stroke="#8a5312" stroke-width=".65"/>
    <path d="M29.8 16.2V22.4M32 16V23.2M34.2 16.2V22.3" stroke="#b97f24" stroke-width=".65" opacity=".55"/>
    <path d="M28.2 18.2C29.4 17.7 34.6 17.7 35.8 18.2" fill="none" stroke="#fff1bd" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="32" cy="22.9" rx="5.4" ry="1.8" fill="#1a073c" opacity=".35"/>

    <circle cx="32" cy="39.5" r="20.5" fill="url(#sbcpBaubleViolet)" stroke="#250b52" stroke-width="1.1"/>
    <g clip-path="url(#sbcpBaubleVioletClip)">
      <ellipse cx="42" cy="53.5" rx="13.5" ry="9" fill="#1a073c" opacity=".32"/>
      <path d="M12.6 35.8C13.8 25.6 21.3 19.2 31.4 18.5" fill="none" stroke="#e6d4ff" stroke-width="1.4" stroke-linecap="round" opacity=".22"/>
      <g opacity=".76">
        <use href="#sbcpBaubleVioletMotif"/>
        <use href="#sbcpBaubleVioletMotif" transform="rotate(60 32 39.5)" opacity=".55"/>
        <use href="#sbcpBaubleVioletMotif" transform="rotate(120 32 39.5)" opacity=".55"/>
      </g>
      <circle cx="22.8" cy="47.7" r="1" fill="#ffd490" opacity=".75"/>
      <circle cx="41.6" cy="46.9" r="1.2" fill="#ffd490" opacity=".75"/>
      <circle cx="38.3" cy="50.9" r=".8" fill="#ffd490" opacity=".6"/>
      <ellipse cx="24" cy="31.5" rx="3.7" ry="7.4" transform="rotate(29 24 31.5)" fill="url(#sbcpBaubleVioletGlow)"/>
      <ellipse cx="23.5" cy="30.2" rx="1.45" ry="4.2" transform="rotate(28 23.5 30.2)" fill="#fff4ea" opacity=".72"/>
      <circle cx="22.1" cy="26.6" r="1.15" fill="#ffffff" opacity=".82"/>
      <path d="M47.2 46.4C48.4 42.7 48.2 38.8 46.6 35.3" fill="none" stroke="#e6d4ff" stroke-width=".9" stroke-linecap="round" opacity=".3"/>
      <path d="M15.9 38.4C16.3 32.2 20 26.8 25.7 23.8" fill="none" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" opacity=".22"/>
    </g>
    <path d="M32 59.4C25.9 59.4 20.6 56.6 17.2 52.3" fill="none" stroke="#e6d4ff" stroke-width=".8" stroke-linecap="round" opacity=".35"/>
  </g>
</svg>`,bell:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Christmas bell">
  <title>Christmas bell</title>
  <defs>
    <linearGradient id="sbcpBellGold" x1="16" y1="18" x2="48" y2="50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff4c2"/>
      <stop offset=".28" stop-color="#f8d670"/>
      <stop offset=".62" stop-color="#e0a637"/>
      <stop offset="1" stop-color="#9d6114"/>
    </linearGradient>
    <linearGradient id="sbcpBellRim" x1="14" y1="42" x2="50" y2="49" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffeaa4"/>
      <stop offset=".55" stop-color="#e8b446"/>
      <stop offset="1" stop-color="#a76a18"/>
    </linearGradient>
    <linearGradient id="sbcpBellRibbon" x1="22" y1="10" x2="42" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f25a52"/>
      <stop offset="1" stop-color="#a9152d"/>
    </linearGradient>
    <radialGradient id="sbcpBellGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe6a0" stop-opacity=".35"/>
      <stop offset="1" stop-color="#ffe6a0" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <g id="sbcpBellSwing">
    <circle cx="32" cy="6.4" r="3.1" fill="none" stroke="#7c4c10" stroke-width="2.2"/>
    <circle cx="32" cy="6.4" r="3.1" fill="none" stroke="url(#sbcpBellGold)" stroke-width="1.15"/>
    <path d="M30.9 4.8C31.4 4.2 32.2 4 32.9 4.2" fill="none" stroke="#fff4c6" stroke-width=".7" stroke-linecap="round"/>
    <rect x="29.8" y="9.2" width="4.4" height="2.2" rx=".8" fill="#d39b32" stroke="#8b5a15" stroke-width=".45"/>

    <g id="sbcpBellBody">
      <path d="M32 13.4C24.1 13.4 20.6 19.7 20.6 27.9C20.6 35.5 17.6 40.6 14.3 44.2C22.5 47.8 41.5 47.8 49.7 44.2C46.4 40.6 43.4 35.5 43.4 27.9C43.4 19.7 39.9 13.4 32 13.4Z" fill="url(#sbcpBellGold)" stroke="#8a5512" stroke-width=".9"/>
      <path d="M24.1 17.5C21.9 21.6 21.6 27.2 21.4 32.2C21.2 37.7 18.6 41.5 16.4 43.4" fill="none" stroke="#fff6cc" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>
      <path d="M38.8 16.9C41.1 21.4 42.1 26.5 42.2 31.1C42.4 36.8 44.4 40.4 46.4 42.7" fill="none" stroke="#9b6216" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>
      <path d="M22.8 37.3C28.4 39.5 35.7 39.6 41.3 37.4" fill="none" stroke="#b77b1d" stroke-width=".9" stroke-linecap="round" opacity=".55"/>
      <path d="M25.2 24.1C27.7 22.4 36.2 22.2 38.9 24" fill="none" stroke="#c88f27" stroke-width="1" stroke-linecap="round" opacity=".5"/>
      <circle cx="32" cy="31.3" r="1.15" fill="#a86b18" opacity=".65"/>
      <circle cx="27.8" cy="31.3" r=".78" fill="#a86b18" opacity=".5"/>
      <circle cx="36.2" cy="31.3" r=".78" fill="#a86b18" opacity=".5"/>
      <path d="M27.9 25.8 28.4 26.3 27.9 26.8 27.4 26.3Z" fill="#fff1b5" opacity=".8"/>
      <path d="M36.1 27.7 36.6 28.2 36.1 28.7 35.6 28.2Z" fill="#fff1b5" opacity=".7"/>
      <path d="M17.1 44.4C23.7 46.9 40.3 46.9 46.9 44.4" fill="none" stroke="#8a5512" stroke-width="1" opacity=".35"/>
    </g>

    <g id="sbcpBellRimGroup">
      <ellipse cx="32" cy="44.4" rx="17.8" ry="3.5" fill="url(#sbcpBellRim)" stroke="#84500f" stroke-width=".85"/>
      <path d="M16.4 43.2C23.1 45 40.9 45 47.6 43.2" fill="none" stroke="#fff1b0" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>
      <path d="M17.1 46C24.4 47.2 39.6 47.2 46.9 46" fill="none" stroke="#8a5512" stroke-width=".6" opacity=".4"/>
    </g>

    <g id="sbcpBellClapper">
      <path d="M32 46.8V49" stroke="#8a5512" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="32" cy="51.2" r="3.2" fill="url(#sbcpBellGold)" stroke="#8a5512" stroke-width=".7"/>
      <circle cx="30.9" cy="50.2" r=".95" fill="#fff8d8" opacity=".8"/>
    </g>

    <g id="sbcpBellRibbonGroup">
      <path d="M31.7 14.7C28.4 10.3 22.7 9.6 20.8 12.6C18.9 15.6 22.3 19.6 31.7 17.3Z" fill="url(#sbcpBellRibbon)" stroke="#741024" stroke-width=".65"/>
      <path d="M32.3 14.7C35.6 10.3 41.3 9.6 43.2 12.6C45.1 15.6 41.7 19.6 32.3 17.3Z" fill="url(#sbcpBellRibbon)" stroke="#741024" stroke-width=".65"/>
      <path d="M31.7 17.6C28.9 22.4 27.6 27.3 27.8 32.4C29.7 28.8 31.2 24.4 32.1 19.5Z" fill="url(#sbcpBellRibbon)" stroke="#741024" stroke-width=".55"/>
      <path d="M32.3 17.6C35.1 22.4 36.4 27.3 36.2 32.4C34.3 28.8 32.8 24.4 31.9 19.5Z" fill="url(#sbcpBellRibbon)" stroke="#741024" stroke-width=".55"/>
      <path d="M23.1 12.5C24.5 12.1 26.1 12.8 27.2 14.1M40.9 12.5C39.5 12.1 37.9 12.8 36.8 14.1" fill="none" stroke="#ff9d8e" stroke-width=".9" stroke-linecap="round" opacity=".6"/>
      <path d="M29.5 16.4C30.7 17.1 33.3 17.1 34.5 16.4" fill="none" stroke="#ffbcae" stroke-width=".75" stroke-linecap="round" opacity=".65"/>
      <circle cx="32" cy="16.5" r="2" fill="#e8414b" stroke="#7e1024" stroke-width=".55"/>
      <circle cx="31.4" cy="15.8" r=".55" fill="#ffbcb0" opacity=".8"/>
    </g>
  </g>
</svg>`,"candy-cane":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Candy cane">
  <title>Candy cane</title>
  <defs>
    <linearGradient id="sbcpCaneRed" x1="18" y1="16" x2="31" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f75a58"/>
      <stop offset=".5" stop-color="#d52b3f"/>
      <stop offset="1" stop-color="#981127"/>
    </linearGradient>
    <linearGradient id="sbcpCaneShade" x1="16" y1="24" x2="38" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#7d0d21" stop-opacity="0"/>
      <stop offset=".55" stop-color="#7d0d21" stop-opacity=".14"/>
      <stop offset="1" stop-color="#7d0d21" stop-opacity=".42"/>
    </linearGradient>
    <mask id="sbcpCaneMask">
      <path d="M23 58V29.5C23 16.8 35.2 12.8 40.6 20.7C45.1 26.3 41.5 30.8 36.4 28.7" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
    </mask>
  </defs>

  <g id="sbcpCane">
    <path d="M23 58V29.5C23 16.8 35.2 12.8 40.6 20.7C45.1 26.3 41.5 30.8 36.4 28.7" fill="none" stroke="#5f0a1a" stroke-width="14.8" stroke-linecap="round" stroke-linejoin="round"/>
    <g mask="url(#sbcpCaneMask)">
      <path d="M23 58V29.5C23 16.8 35.2 12.8 40.6 20.7C45.1 26.3 41.5 30.8 36.4 28.7" fill="none" stroke="#fffaf0" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
      <g transform="rotate(-31 26 38)">
        <g fill="url(#sbcpCaneRed)">
          <rect x="4" y="0" width="6.4" height="72" rx="1.4"/>
          <rect x="18" y="0" width="6.4" height="72" rx="1.4"/>
          <rect x="32" y="0" width="6.4" height="72" rx="1.4"/>
          <rect x="46" y="0" width="6.4" height="72" rx="1.4"/>
          <rect x="-10" y="0" width="6.4" height="72" rx="1.4"/>
          <rect x="-24" y="0" width="6.4" height="72" rx="1.4"/>
        </g>
      </g>
      <path d="M23 58V29.5C23 16.8 35.2 12.8 40.6 20.7C45.1 26.3 41.5 30.8 36.4 28.7" fill="none" stroke="url(#sbcpCaneShade)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <g mask="url(#sbcpCaneMask)">
      <path d="M23 58V29.5C23 16.8 35.2 12.8 40.6 20.7C45.1 26.3 41.5 30.8 36.4 28.7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".45" transform="translate(-2.4 -1.2)"/>
      <path d="M23 57V30.5" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity=".55" transform="translate(-3.2 -1.4)"/>
    </g>
    <path d="M24.5 30C24.5 20.5 31.5 15.6 37.7 18.4" fill="none" stroke="#ffb5ab" stroke-width="1" stroke-linecap="round" opacity=".5"/>
    <path d="M18 59.2H28.2" stroke="#3c0712" stroke-width="1.2" stroke-linecap="round" opacity=".35"/>
  </g>
</svg>`,"ho-ho-ho":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64" width="160" height="64" role="img" aria-label="Ho ho ho!">
  <title>Ho ho ho!</title>
  <defs>
    <linearGradient id="sbcpHoRed" x1="0" y1="0" x2="0" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff7d66"/>
      <stop offset=".42" stop-color="#e63a4d"/>
      <stop offset="1" stop-color="#ab112c"/>
    </linearGradient>
    <linearGradient id="sbcpHoGreen" x1="0" y1="48" x2="16" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3ea974"/>
      <stop offset="1" stop-color="#0c5a3c"/>
    </linearGradient>
    <linearGradient id="sbcpHoGold" x1="150" y1="0" x2="159" y2="11" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff2b8"/>
      <stop offset="1" stop-color="#d79a2a"/>
    </linearGradient>
    <g id="sbcpHoUnit">
      <g transform="translate(1.3 2.3)" fill="none" stroke="#670b1d" stroke-width="8.3" stroke-linecap="round" stroke-linejoin="round" opacity=".92">
        <path d="M0 0V28M12 0V28M0 14H12"/>
        <path d="M26.5 6.6C30.9 6.6 33.9 9.6 33.9 14C33.9 18.4 30.9 21.4 26.5 21.4C22.1 21.4 19.1 18.4 19.1 14C19.1 9.6 22.1 6.6 26.5 6.6Z"/>
      </g>
      <g fill="none" stroke="url(#sbcpHoRed)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 0V28M12 0V28M0 14H12"/>
        <path d="M26.5 6.6C30.9 6.6 33.9 9.6 33.9 14C33.9 18.4 30.9 21.4 26.5 21.4C22.1 21.4 19.1 18.4 19.1 14C19.1 9.6 22.1 6.6 26.5 6.6Z"/>
      </g>
      <g fill="none" stroke="#ffe2ca" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity=".45">
        <path d="M-1.2 -1V13M10.8 -1V13M-1 13H4.7"/>
        <path d="M24.8 5.4C21.8 6.2 20 9.2 19.9 12.9"/>
      </g>
    </g>
  </defs>

  <g id="sbcpHoLettering">
    <g id="sbcpHoUnit1" transform="translate(8 18) rotate(-5)">
      <use href="#sbcpHoUnit"/>
    </g>
    <g id="sbcpHoUnit2" transform="translate(56 26) rotate(4)">
      <use href="#sbcpHoUnit"/>
    </g>
    <g id="sbcpHoUnit3" transform="translate(104 16) rotate(-4)">
      <use href="#sbcpHoUnit"/>
    </g>
    <g id="sbcpHoBang" transform="translate(148 22)" stroke-linecap="round">
      <path d="M0 0V22" fill="none" stroke="#670b1d" stroke-width="8.3" opacity=".92" transform="translate(1.3 2.3)"/>
      <path d="M0 0V22" fill="none" stroke="url(#sbcpHoRed)" stroke-width="6"/>
      <path d="M-1.2 0V11.5" fill="none" stroke="#ffe2ca" stroke-width="1.05" opacity=".45"/>
      <circle cx="1.3" cy="32.3" r="3.3" fill="#670b1d" opacity=".92"/>
      <circle cx="0" cy="30" r="3.3" fill="url(#sbcpHoRed)"/>
      <circle cx="-1.1" cy="28.9" r=".95" fill="#ffe2ca" opacity=".6"/>
    </g>
  </g>

  <g id="sbcpHoDecor">
    <path d="M154.5 1.2C155 4.4 156.5 5.9 159.3 6.4C156.5 6.9 155 8.4 154.5 11.6C154 8.4 152.5 6.9 149.7 6.4C152.5 5.9 154 4.4 154.5 1.2Z" fill="url(#sbcpHoGold)"/>
    <g fill="#ffe9a8">
      <circle cx="2" cy="7" r="1" opacity=".9"/>
      <circle cx="47" cy="8" r=".85" opacity=".8"/>
      <circle cx="95" cy="5" r=".9" opacity=".75"/>
      <circle cx="35" cy="59" r=".8" opacity=".75"/>
      <circle cx="82" cy="60" r=".85" opacity=".8"/>
      <circle cx="137" cy="55" r=".8" opacity=".7"/>
    </g>
  </g>
</svg>`,"present-green":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Wrapped green Christmas present">
  <title>Wrapped green Christmas present</title>
  <defs>
    <linearGradient id="sbcpPresentGreenBox" x1="15" y1="28" x2="49" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#56c88d"/>
      <stop offset=".5" stop-color="#1b9a62"/>
      <stop offset="1" stop-color="#07553a"/>
    </linearGradient>
    <linearGradient id="sbcpPresentGreenLid" x1="11" y1="22" x2="53" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#7cdda8"/>
      <stop offset=".55" stop-color="#26ae73"/>
      <stop offset="1" stop-color="#0c6c48"/>
    </linearGradient>
    <linearGradient id="sbcpPresentGreenRibbon" x1="27" y1="10" x2="38" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff9ea"/>
      <stop offset=".42" stop-color="#efd39a"/>
      <stop offset="1" stop-color="#b58a44"/>
    </linearGradient>
    <linearGradient id="sbcpPresentGreenLidTop" x1="16" y1="18" x2="48" y2="27" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#a2efc1"/>
      <stop offset="1" stop-color="#34b97d"/>
    </linearGradient>
    <clipPath id="sbcpPresentGreenBoxClip">
      <rect x="14.5" y="31" width="35" height="23.5" rx="1.8"/>
    </clipPath>
  </defs>

  <g id="sbcpPresentGreen">
    <path d="M12.4 24.2C12.4 22.7 13.6 21.5 15.1 21.5H48.9C50.4 21.5 51.6 22.7 51.6 24.2V28.8C51.6 30.3 50.4 31.5 48.9 31.5H15.1C13.6 31.5 12.4 30.3 12.4 28.8Z" fill="url(#sbcpPresentGreenLid)" stroke="#06432d" stroke-width=".9"/>
    <path d="M15.2 21.9C18.4 20.4 25.1 19.6 32 19.6C38.9 19.6 45.6 20.4 48.8 21.9" fill="none" stroke="#b8f7d2" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>
    <path d="M14.5 31H49.5V53C49.5 54.4 48.4 55.5 47 55.5H17C15.6 55.5 14.5 54.4 14.5 53Z" fill="url(#sbcpPresentGreenBox)" stroke="#6f0a1c" stroke-width=".9"/>
    <g clip-path="url(#sbcpPresentGreenBoxClip)">
      <path d="M17 33C23.5 31.5 29.2 31.2 35.2 31.8" fill="none" stroke="#aef4cb" stroke-width="2.6" stroke-linecap="round" opacity=".28"/>
      <path d="M43 32.4C45.8 33.2 47.8 35.2 49.2 38.3" fill="none" stroke="#ff9c86" stroke-width="1.1" stroke-linecap="round" opacity=".35"/>
      <circle cx="20.8" cy="39.8" r="1" fill="#f4e3c0" opacity=".45"/>
      <circle cx="26.4" cy="48.1" r=".85" fill="#ffd9b0" opacity=".38"/>
      <circle cx="42.6" cy="42.7" r="1" fill="#ffd9b0" opacity=".4"/>
      <circle cx="45.2" cy="49.8" r=".75" fill="#ffd9b0" opacity=".35"/>
      <path d="M18.8 45.1C19.3 44.2 20.7 44.1 21.3 45M22.2 39.2 22.8 38.5 23.4 39.2 22.8 39.9Z" fill="#ffd9b0" opacity=".4"/>
      <path d="M41.9 35.2 42.5 34.5 43.1 35.2 42.5 35.9Z" fill="#ffd9b0" opacity=".4"/>
      <path d="M14.5 47.4C22 50.3 31.7 50.4 39.8 48.2" fill="none" stroke="#043326" stroke-width="1.1" stroke-linecap="round" opacity=".22"/>
    </g>
    <path d="M31 31.2H34.2V55.2H31Z" fill="url(#sbcpPresentGreenRibbon)"/>
    <path d="M14.8 37.1H49.2V40.3H14.8Z" fill="url(#sbcpPresentGreenRibbon)"/>
    <path d="M31.4 31.4V55M15 37.5H49.2" stroke="#9c7a44" stroke-width=".45" opacity=".45"/>

    <g id="sbcpPresentGreenBow">
      <path d="M31.8 23.4C27.9 18.2 22.7 15.2 19.7 16.8C16.3 18.6 17.3 23.8 22.3 25.1C25.7 26 29.2 25.1 31.8 23.4Z" fill="url(#sbcpPresentGreenRibbon)" stroke="#9c7a44" stroke-width=".7"/>
      <path d="M32.2 23.4C36.1 18.2 41.3 15.2 44.3 16.8C47.7 18.6 46.7 23.8 41.7 25.1C38.3 26 34.8 25.1 32.2 23.4Z" fill="url(#sbcpPresentGreenRibbon)" stroke="#946212" stroke-width=".7"/>
      <ellipse cx="32" cy="24.2" rx="10.5" ry="1.7" fill="#043326" opacity=".16"/>
      <path d="M31.5 23.4C28.4 29.5 26.2 33.5 23.4 36.1C25.6 36.4 28.4 35.3 30.5 32.8C31.8 31.2 32.4 28.7 32.5 26.1Z" fill="url(#sbcpPresentGreenRibbon)" stroke="#946212" stroke-width=".6"/>
      <path d="M32.5 23.4C35.6 29.5 37.8 33.5 40.6 36.1C38.4 36.4 35.6 35.3 33.5 32.8C32.2 31.2 31.6 28.7 31.5 26.1Z" fill="url(#sbcpPresentGreenRibbon)" stroke="#946212" stroke-width=".6"/>
      <path d="M20.9 18.7C19.2 20.2 19.5 22.9 21.7 24.2M43.1 18.7C44.8 20.2 44.5 22.9 42.3 24.2" fill="none" stroke="#8a6a3a" stroke-width=".7" stroke-linecap="round" opacity=".5"/>
      <path d="M23.2 17.9C24.3 17.4 25.9 18 27.3 19.2M40.8 17.9C39.7 17.4 38.1 18 36.7 19.2" fill="none" stroke="#fff5dd" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>
      <path d="M24.9 31.8C26.6 30.2 28.2 28.2 29.4 25.8M39.1 31.8C37.4 30.2 35.8 28.2 34.6 25.8" fill="none" stroke="#a8781c" stroke-width=".65" stroke-linecap="round" opacity=".55"/>
      <path d="M30.1 22.6C30.9 23.3 33.1 23.3 33.9 22.6" fill="none" stroke="#fffaf0" stroke-width=".8" stroke-linecap="round" opacity=".65"/>
      <circle cx="32" cy="22.9" r="1.7" fill="url(#sbcpPresentGreenRibbon)" stroke="#946212" stroke-width=".55"/>
      <circle cx="31.5" cy="22.4" r=".5" fill="#fff6d7" opacity=".8"/>
    </g>
  </g>
</svg>`,"present-red":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Wrapped Christmas present">
  <title>Wrapped Christmas present</title>
  <defs>
    <linearGradient id="sbcpPresentBox" x1="15" y1="28" x2="49" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f05a51"/>
      <stop offset=".5" stop-color="#cc263b"/>
      <stop offset="1" stop-color="#8c0d24"/>
    </linearGradient>
    <linearGradient id="sbcpPresentLid" x1="11" y1="22" x2="53" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff7160"/>
      <stop offset=".55" stop-color="#d92f43"/>
      <stop offset="1" stop-color="#a5132b"/>
    </linearGradient>
    <linearGradient id="sbcpPresentRibbon" x1="27" y1="10" x2="38" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff4c6"/>
      <stop offset=".42" stop-color="#f1c65b"/>
      <stop offset="1" stop-color="#b77b1c"/>
    </linearGradient>
    <linearGradient id="sbcpPresentLidTop" x1="16" y1="18" x2="48" y2="27" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff9782"/>
      <stop offset="1" stop-color="#e74552"/>
    </linearGradient>
    <clipPath id="sbcpPresentBoxClip">
      <rect x="14.5" y="31" width="35" height="23.5" rx="1.8"/>
    </clipPath>
  </defs>

  <g id="sbcpPresent">
    <path d="M12.4 24.2C12.4 22.7 13.6 21.5 15.1 21.5H48.9C50.4 21.5 51.6 22.7 51.6 24.2V28.8C51.6 30.3 50.4 31.5 48.9 31.5H15.1C13.6 31.5 12.4 30.3 12.4 28.8Z" fill="url(#sbcpPresentLid)" stroke="#6f0a1c" stroke-width=".9"/>
    <path d="M15.2 21.9C18.4 20.4 25.1 19.6 32 19.6C38.9 19.6 45.6 20.4 48.8 21.9" fill="none" stroke="#ff9c86" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>
    <path d="M14.5 31H49.5V53C49.5 54.4 48.4 55.5 47 55.5H17C15.6 55.5 14.5 54.4 14.5 53Z" fill="url(#sbcpPresentBox)" stroke="#6f0a1c" stroke-width=".9"/>
    <g clip-path="url(#sbcpPresentBoxClip)">
      <path d="M17 33C23.5 31.5 29.2 31.2 35.2 31.8" fill="none" stroke="#ff8d77" stroke-width="2.6" stroke-linecap="round" opacity=".28"/>
      <path d="M43 32.4C45.8 33.2 47.8 35.2 49.2 38.3" fill="none" stroke="#ff9c86" stroke-width="1.1" stroke-linecap="round" opacity=".35"/>
      <circle cx="20.8" cy="39.8" r="1" fill="#ffd9b0" opacity=".45"/>
      <circle cx="26.4" cy="48.1" r=".85" fill="#ffd9b0" opacity=".38"/>
      <circle cx="42.6" cy="42.7" r="1" fill="#ffd9b0" opacity=".4"/>
      <circle cx="45.2" cy="49.8" r=".75" fill="#ffd9b0" opacity=".35"/>
      <path d="M18.8 45.1C19.3 44.2 20.7 44.1 21.3 45M22.2 39.2 22.8 38.5 23.4 39.2 22.8 39.9Z" fill="#ffd9b0" opacity=".4"/>
      <path d="M41.9 35.2 42.5 34.5 43.1 35.2 42.5 35.9Z" fill="#ffd9b0" opacity=".4"/>
      <path d="M14.5 47.4C22 50.3 31.7 50.4 39.8 48.2" fill="none" stroke="#7f0920" stroke-width="1.1" stroke-linecap="round" opacity=".22"/>
    </g>
    <path d="M31 31.2H34.2V55.2H31Z" fill="url(#sbcpPresentRibbon)"/>
    <path d="M14.8 37.1H49.2V40.3H14.8Z" fill="url(#sbcpPresentRibbon)"/>
    <path d="M31.4 31.4V55M15 37.5H49.2" stroke="#8d5c11" stroke-width=".45" opacity=".45"/>

    <g id="sbcpPresentBow">
      <path d="M31.8 23.4C27.9 18.2 22.7 15.2 19.7 16.8C16.3 18.6 17.3 23.8 22.3 25.1C25.7 26 29.2 25.1 31.8 23.4Z" fill="url(#sbcpPresentRibbon)" stroke="#946212" stroke-width=".7"/>
      <path d="M32.2 23.4C36.1 18.2 41.3 15.2 44.3 16.8C47.7 18.6 46.7 23.8 41.7 25.1C38.3 26 34.8 25.1 32.2 23.4Z" fill="url(#sbcpPresentRibbon)" stroke="#946212" stroke-width=".7"/>
      <ellipse cx="32" cy="24.2" rx="10.5" ry="1.7" fill="#7a0a1c" opacity=".16"/>
      <path d="M31.5 23.4C28.4 29.5 26.2 33.5 23.4 36.1C25.6 36.4 28.4 35.3 30.5 32.8C31.8 31.2 32.4 28.7 32.5 26.1Z" fill="url(#sbcpPresentRibbon)" stroke="#946212" stroke-width=".6"/>
      <path d="M32.5 23.4C35.6 29.5 37.8 33.5 40.6 36.1C38.4 36.4 35.6 35.3 33.5 32.8C32.2 31.2 31.6 28.7 31.5 26.1Z" fill="url(#sbcpPresentRibbon)" stroke="#946212" stroke-width=".6"/>
      <path d="M20.9 18.7C19.2 20.2 19.5 22.9 21.7 24.2M43.1 18.7C44.8 20.2 44.5 22.9 42.3 24.2" fill="none" stroke="#a8781c" stroke-width=".7" stroke-linecap="round" opacity=".5"/>
      <path d="M23.2 17.9C24.3 17.4 25.9 18 27.3 19.2M40.8 17.9C39.7 17.4 38.1 18 36.7 19.2" fill="none" stroke="#fff1bb" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>
      <path d="M24.9 31.8C26.6 30.2 28.2 28.2 29.4 25.8M39.1 31.8C37.4 30.2 35.8 28.2 34.6 25.8" fill="none" stroke="#a8781c" stroke-width=".65" stroke-linecap="round" opacity=".55"/>
      <path d="M30.1 22.6C30.9 23.3 33.1 23.3 33.9 22.6" fill="none" stroke="#fff6d7" stroke-width=".8" stroke-linecap="round" opacity=".65"/>
      <circle cx="32" cy="22.9" r="1.7" fill="url(#sbcpPresentRibbon)" stroke="#946212" stroke-width=".55"/>
      <circle cx="31.5" cy="22.4" r=".5" fill="#fff6d7" opacity=".8"/>
    </g>
  </g>
</svg>`,reindeer:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64" width="96" height="64" role="img" aria-label="Reindeer">
  <title>Reindeer</title>
  <defs>
    <linearGradient id="sbcpDeerFur" x1="30" y1="26" x2="48" y2="52" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#d79a68"/>
      <stop offset=".48" stop-color="#b06c40"/>
      <stop offset="1" stop-color="#7b4426"/>
    </linearGradient>
    <linearGradient id="sbcpDeerHeadFur" x1="67" y1="22" x2="79" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#dda474"/>
      <stop offset=".6" stop-color="#b97145"/>
      <stop offset="1" stop-color="#8b502d"/>
    </linearGradient>
    <linearGradient id="sbcpDeerScarfRed" x1="54" y1="31" x2="70" y2="42" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f0524d"/>
      <stop offset="1" stop-color="#b41d35"/>
    </linearGradient>
    <radialGradient id="sbcpDeerNose" cx=".36" cy=".32" r=".78">
      <stop offset="0" stop-color="#ff9a8b"/>
      <stop offset=".45" stop-color="#ef3b41"/>
      <stop offset="1" stop-color="#a70f24"/>
    </radialGradient>
    <radialGradient id="sbcpDeerCheek" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#e8836f" stop-opacity=".62"/>
      <stop offset="1" stop-color="#e8836f" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <g id="sbcpDeerAntlers" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#4e2b18" stroke-width="4.1">
      <path d="M69.6 22.5C68.5 17.3 67.4 12.4 65.1 7.7"/>
      <path d="M68.7 17.1C64.6 14.7 61.8 11.2 60.4 7.4"/>
      <path d="M67.9 13.1C63.2 12.2 60.1 10.2 57.9 7.7"/>
      <path d="M67 9.5C64.1 7.9 62.4 5.8 61.2 3.4"/>
      <path d="M74.2 21.7C75.4 16.2 77.4 11.4 80.2 6.4"/>
      <path d="M77.1 13.4C81.2 11.2 84.1 8.6 86.4 5.5"/>
      <path d="M78.1 9.6C82 9.1 84.9 7.6 87.2 5.7"/>
    </g>
    <g stroke="#d4a578" stroke-width="2">
      <path d="M69.6 22.5C68.5 17.3 67.4 12.4 65.1 7.7"/>
      <path d="M68.7 17.1C64.6 14.7 61.8 11.2 60.4 7.4"/>
      <path d="M67.9 13.1C63.2 12.2 60.1 10.2 57.9 7.7"/>
      <path d="M67 9.5C64.1 7.9 62.4 5.8 61.2 3.4"/>
      <path d="M74.2 21.7C75.4 16.2 77.4 11.4 80.2 6.4"/>
      <path d="M77.1 13.4C81.2 11.2 84.1 8.6 86.4 5.5"/>
      <path d="M78.1 9.6C82 9.1 84.9 7.6 87.2 5.7"/>
    </g>
    <g fill="#f3d4ad" stroke="none">
      <circle cx="60.4" cy="7.4" r="1.5"/>
      <circle cx="57.9" cy="7.7" r="1.4"/>
      <circle cx="61.2" cy="3.4" r="1.4"/>
      <circle cx="80.2" cy="6.4" r="1.5"/>
      <circle cx="86.4" cy="5.5" r="1.4"/>
      <circle cx="87.2" cy="5.7" r="1.25"/>
    </g>
  </g>

  <g id="sbcpDeerFarLegs" fill="none" stroke-linecap="round">
    <g id="sbcpDeerFarBackLeg">
      <path d="M34.5 43.5C33.3 48.8 32.6 53.4 33.4 57.8" stroke="#5f351e" stroke-width="4.4"/>
      <path d="M34.5 43.5C33.3 48.8 32.6 53.4 33.4 57.8" stroke="#e0ad80" stroke-width="1.2" opacity=".45"/>
      <rect x="30.9" y="56.3" width="5.4" height="4" rx="1.5" fill="#3e2115"/>
    </g>
    <g id="sbcpDeerFarFrontLeg">
      <path d="M61.5 44C62.4 49 62.6 53.5 62.3 57.6" stroke="#5f351e" stroke-width="4.4"/>
      <path d="M61.5 44C62.4 49 62.6 53.5 62.3 57.6" stroke="#e0ad80" stroke-width="1.2" opacity=".45"/>
      <rect x="59.7" y="56.1" width="5.4" height="4" rx="1.5" fill="#3e2115"/>
    </g>
  </g>

  <g id="sbcpDeerTail">
    <path d="M24.8 34.2C21.3 31.9 17.6 32.8 17.1 35.6C16.6 38.6 20.2 40.6 24 38.6Z" fill="url(#sbcpDeerFur)" stroke="#5b321c" stroke-width="1"/>
    <path d="M19.9 33.9C18.8 35.3 20.1 37.4 22.7 37.5" fill="none" stroke="#f6e1c2" stroke-width="1.5" stroke-linecap="round"/>
  </g>

  <g id="sbcpDeerBody">
    <path d="M22.8 37.6C22.3 31.6 30.4 27.4 42.6 27.4C53.3 27.4 61.2 31 62.8 36.6C64.2 41.6 58.8 46.4 50.1 47.2C41.2 48 32.1 46.6 26.6 43.5C23.8 41.9 22.9 39.9 22.8 37.6Z" fill="url(#sbcpDeerFur)" stroke="#5b321c" stroke-width="1.05"/>
    <path d="M27.1 31.4C34.3 28.9 44.6 28.8 52.7 31.2" fill="none" stroke="#eab182" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
    <path d="M30.1 42.2C37.3 45.3 47.2 45.8 55.7 43.7C53.6 46 48.7 47.6 43.3 47.7C38.7 47.8 34.2 46.7 31.3 44.8Z" fill="#f3dcbb" opacity=".7"/>
    <path d="M28.2 39.4C37.2 42.4 49.8 42.4 58.3 39.2" fill="none" stroke="#8d502d" stroke-width=".9" stroke-linecap="round" opacity=".3"/>
    <g fill="none" stroke="#8d502d" stroke-width=".7" stroke-linecap="round" opacity=".32">
      <path d="M31 33.6C34 32.5 37.4 32.1 40.6 32.3"/>
      <path d="M28.6 35.7C31.7 34.8 34.8 34.4 37.8 34.5"/>
      <path d="M54.7 44.5C53.8 46.2 53.3 48.1 53.1 50"/>
    </g>
  </g>

  <g id="sbcpDeerNearLegs" fill="none" stroke-linecap="round">
    <g id="sbcpDeerNearBackLeg">
      <path d="M39.8 44.2C38.5 49.3 37.9 54.1 38.9 58.5" stroke="#6d3b20" stroke-width="4.6"/>
      <path d="M38.2 45.8C37.5 50.1 37.3 54 38 57.1" stroke="#c18153" stroke-width="1.25" opacity=".55"/>
      <path d="M38.9 58.4H37.4" stroke="#3e2115" stroke-width="4.8"/>
      <rect x="35.4" y="56.9" width="6.4" height="4.2" rx="1.6" fill="#3e2115"/>
      <rect x="35.9" y="57.4" width="4.2" height="1" rx=".5" fill="#9b6a48" opacity=".55"/>
    </g>
    <g id="sbcpDeerNearFrontLeg">
      <path d="M55.7 45C55.2 50.1 56.1 54.4 57.5 58.2" stroke="#6d3b20" stroke-width="4.6"/>
      <path d="M54.4 46.4C54.2 50.6 54.8 54.2 55.8 57" stroke="#c18153" stroke-width="1.25" opacity=".55"/>
      <path d="M57.5 58.1H56" stroke="#3e2115" stroke-width="4.8"/>
      <rect x="54.2" y="56.6" width="6.4" height="4.2" rx="1.6" fill="#3e2115"/>
      <rect x="54.7" y="57.1" width="4.2" height="1" rx=".5" fill="#9b6a48" opacity=".55"/>
    </g>
  </g>

  <g id="sbcpDeerNeck">
    <path d="M53.8 36.2C55.5 30.6 60.4 26.2 67.2 24.4L74.1 23.2C77.4 23.4 79 26.2 78.3 29.6L76.7 36.1C74.8 41.8 69.4 45.3 63.99 45.1Z" fill="url(#sbcpDeerHeadFur)" stroke="#5b321c" stroke-width="1.05"/>
    <path d="M56.9 36.8C58.8 32.1 62.8 28.5 68.2 27" fill="none" stroke="#f0b889" stroke-width="1.25" stroke-linecap="round" opacity=".45"/>
  </g>

  <g id="sbcpDeerHead">
    <path d="M68.4 23.2C69.1 19.3 73.2 17 77.1 18C81.3 19.1 84.4 22.7 85.9 27.6C87.1 31.5 85 34.5 81.1 35.4L73.2 37C69.5 37.6 66.5 34.8 66.7 31.2C66.8 28.3 67.4 25.5 68.4 23.2Z" fill="url(#sbcpDeerHeadFur)" stroke="#5b321c" stroke-width="1.05"/>
    <path d="M78.2 18.3C74.8 17.1 71.2 18.4 69.4 21.3" fill="none" stroke="#eab182" stroke-width="1.35" stroke-linecap="round" opacity=".55"/>
    <ellipse cx="79.4" cy="31.3" rx="4.6" ry="3.2" fill="#e9c39d" opacity=".5"/>
    <ellipse cx="72.4" cy="31.5" rx="4.2" ry="2.6" fill="url(#sbcpDeerCheek)"/>
    <path d="M76 29.1C77.1 27.9 79 27.8 80.2 28.8" fill="none" stroke="#63351f" stroke-width=".85" stroke-linecap="round" opacity=".3"/>
  </g>

  <g id="sbcpDeerEar">
    <path d="M69.7 22.4C66.4 20.2 65.7 16.4 68 15.5C70.3 14.6 72.4 17.4 72.8 20.7Z" fill="url(#sbcpDeerHeadFur)" stroke="#5b321c" stroke-width=".95"/>
    <path d="M69.6 20.6C68.1 19.3 67.8 17.5 68.6 17.1C69.5 16.7 70.4 18 70.6 19.5" fill="none" stroke="#f3c59a" stroke-width="1" stroke-linecap="round" opacity=".7"/>
  </g>

  <g id="sbcpDeerFace">
    <ellipse cx="78.5" cy="27.7" rx="3.8" ry="3.1" fill="#5a301c"/>
    <ellipse cx="79.6" cy="28.9" rx="2.2" ry="1.7" fill="#3c1e12"/>
    <circle cx="79.3" cy="27.2" r="1.25" fill="#fff8ec"/>
    <circle cx="80.7" cy="30" r=".55" fill="#d9ac7c" opacity=".65"/>
    <circle cx="87.3" cy="31.7" r="3.15" fill="url(#sbcpDeerNose)"/>
    <circle cx="86.2" cy="30.7" r="1.15" fill="#ffd7c6" opacity=".8"/>
    <circle cx="88.4" cy="32.6" r=".7" fill="#7d0a1c" opacity=".45"/>
    <path d="M82.6 34.7C83.6 35.4 84.8 35.4 85.7 34.7" fill="none" stroke="#65351f" stroke-width=".7" stroke-linecap="round" opacity=".55"/>
  </g>

  <g id="sbcpDeerScarf">
    <path d="M55.7 31.5C59.8 34.5 65.8 35.2 71.2 33.3L72.4 37.5C66.7 40.2 59.7 39.2 54.9 35.9Z" fill="url(#sbcpDeerScarfRed)" stroke="#78142a" stroke-width=".85"/>
    <path d="M57.6 32.3C61.8 34.7 66.5 34.9 70.4 33.7" fill="none" stroke="#ffb0a1" stroke-width="1" stroke-linecap="round" opacity=".55"/>
    <path d="M56.4 35.8C53.1 37.8 50.1 41.1 49.3 45.2C52.9 43.7 56.2 41.2 58.7 38.2Z" fill="url(#sbcpDeerScarfRed)" stroke="#78142a" stroke-width=".8"/>
    <path d="M49.3 45.2 47.8 48.6M51.2 43.9 50.1 47.7M53.3 42.5 52.6 46.2" stroke="#8c1730" stroke-width="1.05" stroke-linecap="round"/>
    <path d="M60.3 36.9C61.2 35.7 63 35.3 64.2 36.1C65.4 36.9 65.5 38.6 64.7 39.8" fill="none" stroke="#f7c164" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="64.1" cy="40.1" r="1.55" fill="#f6c453" stroke="#9e6418" stroke-width=".55"/>
    <circle cx="63.7" cy="39.7" r=".5" fill="#fff0b8"/>
  </g>
</svg>`,"santa-face":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Santa Claus face">
  <title>Santa Claus face</title>
  <defs>
    <linearGradient id="sbcpSantaHat" x1="18" y1="6" x2="42" y2="22" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff7064"/>
      <stop offset=".48" stop-color="#dd2c40"/>
      <stop offset="1" stop-color="#9a1028"/>
    </linearGradient>
    <linearGradient id="sbcpSantaFur" x1="16" y1="18" x2="46" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fffdf8"/>
      <stop offset=".56" stop-color="#f4eadb"/>
      <stop offset="1" stop-color="#d9c6b0"/>
    </linearGradient>
    <linearGradient id="sbcpSantaSkin" x1="22" y1="24" x2="43" y2="43" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd9b8"/>
      <stop offset=".6" stop-color="#f5b98d"/>
      <stop offset="1" stop-color="#dd9368"/>
    </linearGradient>
    <radialGradient id="sbcpSantaPom" cx=".35" cy=".3" r=".8">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".68" stop-color="#f6ecdd"/>
      <stop offset="1" stop-color="#d5c1a9"/>
    </radialGradient>
    <radialGradient id="sbcpSantaCheek" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ec8b78" stop-opacity=".62"/>
      <stop offset="1" stop-color="#ec8b78" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sbcpSantaBrim" x1="14" y1="19" x2="50" y2="27" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fffdf8"/>
      <stop offset=".7" stop-color="#f7eee2"/>
      <stop offset="1" stop-color="#dfcfbb"/>
    </linearGradient>
  </defs>

  <g id="sbcpSantaFace">
    <g id="sbcpSantaBeard">
      <path d="M14.6 27.1C13.6 34.6 15.4 43.4 19.6 48.8C23.6 54 28.4 56.3 32 56.3C35.6 56.3 40.4 54 44.4 48.8C48.6 43.4 50.4 34.6 49.4 27.1C45.8 30.6 39.6 32.3 32 32.3C24.4 32.3 18.2 30.6 14.6 27.1Z" fill="url(#sbcpSantaFur)" stroke="#c5b09a" stroke-width=".85"/>
      <g fill="#f3e9da">
        <circle cx="19.9" cy="47.2" r="5.2"/>
        <circle cx="25.3" cy="51.8" r="5.5"/>
        <circle cx="32" cy="54.1" r="5.6"/>
        <circle cx="38.7" cy="51.8" r="5.5"/>
        <circle cx="44.1" cy="47.2" r="5.2"/>
      </g>
      <g fill="none" stroke="#d6c3ad" stroke-width=".75" stroke-linecap="round" opacity=".5">
        <path d="M21.5 43.8C21.8 46.3 22.9 48.4 24.3 49.9"/>
        <path d="M27.6 46.8C27.9 49.2 28.7 51.3 29.5 52.8"/>
        <path d="M36.4 46.8C36.1 49.2 35.3 51.3 34.5 52.8"/>
        <path d="M42.5 43.8C42.2 46.3 41.1 48.4 39.7 49.9"/>
      </g>
      <path d="M16.8 29.5C18.2 30.8 20.4 31.7 22.8 32.2" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>
    </g>

    <g id="sbcpSantaEars">
      <ellipse cx="17.8" cy="32.8" rx="3.1" ry="4.2" fill="url(#sbcpSantaSkin)" stroke="#c98661" stroke-width=".75"/>
      <ellipse cx="46.2" cy="32.8" rx="3.1" ry="4.2" fill="url(#sbcpSantaSkin)" stroke="#c98661" stroke-width=".75"/>
      <path d="M17 31.5C16.4 32.7 16.5 34.2 17.3 35.3M47 31.5C47.6 32.7 47.5 34.2 46.7 35.3" fill="none" stroke="#e6a27d" stroke-width=".7" stroke-linecap="round"/>
    </g>

    <g id="sbcpSantaFaceSkin">
      <path d="M18.8 25.2C18.8 33.7 23.8 41.1 32 43.7C40.2 41.1 45.2 33.7 45.2 25.2C40.4 28.2 24 28.3 18.8 25.2Z" fill="url(#sbcpSantaSkin)" stroke="#c98661" stroke-width=".75"/>
      <ellipse cx="23.7" cy="35.1" rx="4.1" ry="3.2" fill="url(#sbcpSantaCheek)"/>
      <ellipse cx="40.3" cy="35.1" rx="4.1" ry="3.2" fill="url(#sbcpSantaCheek)"/>
      <path d="M20.1 26.3C21.9 27.1 23.9 27.6 26 27.8" fill="none" stroke="#ffe4ca" stroke-width="1.05" stroke-linecap="round" opacity=".65"/>
    </g>

    <g id="sbcpSantaBrows">
      <path d="M22.9 28.6C24.6 27.4 27 27.4 28.7 28.6" fill="none" stroke="#fff6e8" stroke-width="2.35" stroke-linecap="round"/>
      <path d="M35.3 28.6C37 27.4 39.4 27.4 41.1 28.6" fill="none" stroke="#fff6e8" stroke-width="2.35" stroke-linecap="round"/>
    </g>

    <g id="sbcpSantaEyes">
      <ellipse cx="26.3" cy="31" rx="1.15" ry="1.55" fill="#3c211a"/>
      <ellipse cx="37.7" cy="31" rx="1.15" ry="1.55" fill="#3c211a"/>
      <circle cx="26" cy="30.5" r=".42" fill="#fffdf6"/>
      <circle cx="37.4" cy="30.5" r=".42" fill="#fffdf6"/>
      <path d="M24.6 33.2C25.6 33.7 26.8 33.7 27.8 33.2M36.2 33.2C37.2 33.7 38.4 33.7 39.4 33.2" fill="none" stroke="#c98661" stroke-width=".55" stroke-linecap="round" opacity=".55"/>
    </g>

    <g id="sbcpSantaNose">
      <circle cx="32" cy="35.3" r="3.35" fill="#f0a57d" stroke="#c97c59" stroke-width=".55"/>
      <circle cx="31" cy="34.2" r="1.15" fill="#ffd9c2" opacity=".85"/>
      <path d="M30.5 37.7C31.5 38.1 32.5 38.1 33.5 37.7" fill="none" stroke="#cc7f5b" stroke-width=".55" stroke-linecap="round" opacity=".55"/>
    </g>

    <g id="sbcpSantaMustache">
      <path d="M31.4 40.2C29 37.8 25.2 37.5 23 39.6C21.2 41.3 22 43.6 24.2 43.5C26.9 43.3 29.3 41.8 31.4 40.2ZM32.6 40.2C35 37.8 38.8 37.5 41 39.6C42.8 41.3 42 43.6 39.8 43.5C37.1 43.3 34.7 41.8 32.6 40.2Z" fill="#c1a98f" opacity=".3"/>
      <path d="M32 39.2C30.2 36.6 26.2 36.2 23.8 38.2C21.7 40.1 22.7 42.7 25.3 42.4C28.2 42 30.2 40.6 32 39.2Z" fill="url(#sbcpSantaFur)" stroke="#cbb49c" stroke-width=".6"/>
      <path d="M32 39.2C33.8 36.6 37.8 36.2 40.2 38.2C42.3 40.1 41.3 42.7 38.7 42.4C35.8 42 33.8 40.6 32 39.2Z" fill="url(#sbcpSantaFur)" stroke="#cbb49c" stroke-width=".6"/>
      <path d="M24.8 38.8C26.6 38.4 28.5 38.6 30.2 39.4M39.2 38.8C37.4 38.4 35.5 38.6 33.8 39.4" fill="none" stroke="#ffffff" stroke-width=".9" stroke-linecap="round" opacity=".85"/>
    </g>

    <g id="sbcpSantaMouth">
      <path d="M29.3 44.1C30.8 45.2 33.2 45.2 34.7 44.1" fill="none" stroke="#a9554b" stroke-width="1" stroke-linecap="round"/>
      <path d="M30.4 44.7C31.4 45.3 32.6 45.3 33.6 44.7" fill="none" stroke="#f4a293" stroke-width=".6" stroke-linecap="round" opacity=".7"/>
    </g>

    <g id="sbcpSantaHatGroup">
      <path d="M15.4 22.4C15 15.5 18.4 8.8 25 5.4C30 2.8 37 3.4 40.8 7.4C42.3 9 42.6 11 41.6 12.8C40.3 15.2 37.8 16.3 36.4 20.2L36.2 22.4Z" fill="url(#sbcpSantaHat)" stroke="#681226" stroke-width=".9"/>
      <path d="M18.6 20.8C18.1 15 21.3 10.1 26.2 7.2" fill="none" stroke="#ff9583" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
      <path d="M28.2 13.4C32.2 16.4 36.4 18.7 41.4 20.2" fill="none" stroke="#8b0e24" stroke-width="1" stroke-linecap="round" opacity=".35"/>
      <path d="M38.2 7.2C40 8.2 41.4 9.8 42 11.8" fill="none" stroke="#ff9c8a" stroke-width=".9" stroke-linecap="round" opacity=".55"/>

      <g id="sbcpSantaPomGroup">
        <circle cx="43.4" cy="9.6" r="5" fill="url(#sbcpSantaPom)" stroke="#c9b49d" stroke-width=".55"/>
        <circle cx="41.4" cy="7.6" r="2.1" fill="#fffdf9"/>
        <circle cx="45.6" cy="8.2" r="1.8" fill="#f9f1e6"/>
        <circle cx="46" cy="11.6" r="1.7" fill="#eadbc9"/>
        <path d="M41.8 12.1C42.9 13 44.5 13.1 45.6 12.4" fill="none" stroke="#cdb9a2" stroke-width=".7" stroke-linecap="round" opacity=".7"/>
      </g>

      <g id="sbcpSantaBrimGroup">
        <path d="M13.9 20.7C17.1 18.6 25.2 17.8 32.2 18.1C39.2 18.4 46.9 19.5 50.1 21.4C51.4 22.2 51.4 25.4 50 26.4C45.9 28.4 39.5 29 32.1 29C24.6 29 17.9 28.3 14 26.3C12.6 25.5 12.6 22 13.9 20.7Z" fill="url(#sbcpSantaBrim)" stroke="#c8b39c" stroke-width=".8"/>
        <path d="M16.1 23.5C21.7 21.7 28 21 34 21.1C40 21.2 45.6 21.9 49.1 23.2" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>
        <path d="M15.7 25.3C20.8 26.8 26.2 27.5 32.1 27.5C38 27.5 43.5 26.8 48.5 25.4" fill="none" stroke="#c2ad96" stroke-width=".8" stroke-linecap="round" opacity=".5"/>
        <path d="M21.4 21.6C23.1 21.1 25.3 20.7 27.4 20.5M38.5 20.6C40.3 20.8 42 21.1 43.5 21.5" fill="none" stroke="#cbb7a1" stroke-width=".65" stroke-linecap="round" opacity=".5"/>
      </g>
    </g>
  </g>
</svg>`,"santa-hat":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Santa hat">
  <title>Santa hat</title>
  <defs>
    <linearGradient id="sbcpHatRed" x1="18" y1="14" x2="50" y2="52" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff6a5e"/>
      <stop offset=".45" stop-color="#e03743"/>
      <stop offset="1" stop-color="#9d1429"/>
    </linearGradient>
    <linearGradient id="sbcpHatShade" x1="34" y1="24" x2="50" y2="50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#8d1025" stop-opacity="0"/>
      <stop offset="1" stop-color="#7a0d21" stop-opacity=".72"/>
    </linearGradient>
    <linearGradient id="sbcpHatFur" x1="16" y1="48" x2="48" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fffdf7"/>
      <stop offset=".55" stop-color="#f4e9d8"/>
      <stop offset="1" stop-color="#d9c6b1"/>
    </linearGradient>
    <radialGradient id="sbcpHatPom" cx=".36" cy=".3" r=".8">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".62" stop-color="#f7efe2"/>
      <stop offset="1" stop-color="#d7c5af"/>
    </radialGradient>
  </defs>

  <g id="sbcpHatBody">
    <path d="M15.4 51.6C14.2 39.2 18.6 27.4 26.8 19.2C32.4 13.4 39.6 10.2 44.4 12.1C48.8 13.9 50.6 18.6 49.4 23.2C49 24.9 48.2 26.3 47 27.3C47.9 35.3 48.6 43.4 48.9 51.6Z" fill="url(#sbcpHatRed)"/>
    <path d="M15.4 51.6C14.2 39.2 18.6 27.4 26.8 19.2C32.4 13.4 39.6 10.2 44.4 12.1C48.8 13.9 50.6 18.6 49.4 23.2C49 24.9 48.2 26.3 47 27.3C47.9 35.3 48.6 43.4 48.9 51.6Z" fill="url(#sbcpHatShade)"/>
    <path d="M20.5 45.5C19.8 36.2 22.9 27.9 28.1 22.1C31.5 18.3 35.6 15.4 39.3 14.3" fill="none" stroke="#ff9a86" stroke-width="2.1" stroke-linecap="round" opacity=".55"/>
    <path d="M31.4 20.1C38.5 24.7 43 31 44.9 39.2" fill="none" stroke="#8f1024" stroke-width="1.25" stroke-linecap="round" opacity=".36"/>
    <path d="M44.7 14.2C47.2 15.3 48.4 17.8 48.1 20.5C47.8 23.1 46.1 24.9 44.1 25.6" fill="none" stroke="#ff8f7d" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>
    <path d="M15.4 51.6C14.2 39.2 18.6 27.4 26.8 19.2C32.4 13.4 39.6 10.2 44.4 12.1C48.8 13.9 50.6 18.6 49.4 23.2C49 24.9 48.2 26.3 47 27.3C47.9 35.3 48.6 43.4 48.9 51.6Z" fill="none" stroke="#671524" stroke-width="1.1" stroke-linejoin="round"/>
  </g>

  <g id="sbcpHatPomGroup">
    <ellipse cx="48" cy="27.8" rx="5.4" ry="2.6" fill="#5c1120" opacity=".28"/>
    <circle cx="50" cy="24.1" r="5.4" fill="url(#sbcpHatPom)"/>
    <circle cx="46.3" cy="21.7" r="2.5" fill="#fffdf8"/>
    <circle cx="53.1" cy="22.2" r="2.7" fill="#fffaf2"/>
    <circle cx="54" cy="26.1" r="2.3" fill="#eee2d1"/>
    <circle cx="47" cy="27.6" r="2.6" fill="#f7efe3"/>
    <circle cx="50.4" cy="24" r="3.4" fill="url(#sbcpHatPom)"/>
    <path d="M47.4 21.2C48.7 19.9 50.6 19.6 52 20.4" fill="none" stroke="#cbb8a3" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
  </g>

  <g id="sbcpHatBrim">
    <rect x="13.9" y="47.3" width="36.3" height="11.6" rx="5.7" fill="url(#sbcpHatFur)"/>
    <path d="M17.2 57.1C18.4 59 21 60 24 60H40.4C44 60 46.8 59 48.1 56.9" fill="none" stroke="#c5b09a" stroke-width="1.1" stroke-linecap="round" opacity=".55"/>
    <path d="M18.2 52.2C22 50.9 27.1 50.3 32.1 50.3C37.2 50.3 42.4 50.9 46 52.2" fill="none" stroke="#fffdf8" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>
    <path d="M20.2 55.1C21.6 54.4 23.4 54 25 54M29.1 53.7C31 53.5 33 53.5 34.9 53.7M39 54C40.7 54.4 42.4 54.8 43.8 55.5" fill="none" stroke="#c9b59f" stroke-width=".85" stroke-linecap="round" opacity=".62"/>
    <circle id="sbcpHatAttach" cx="32" cy="55.3" r="1.25" fill="#c4ad95" opacity=".55"/>
    <circle cx="32" cy="55" r=".55" fill="#fffaf1" opacity=".9"/>
    <path d="M13.9 52.6V53.2C13.9 56.4 16.5 59 19.7 59H44.3C47.5 59 50.2 56.4 50.2 53.2V52.6" fill="none" stroke="#8f7a66" stroke-width=".75" stroke-linecap="round" opacity=".35"/>
  </g>
</svg>`,"sleigh-santa":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64" width="96" height="64" role="img" aria-label="Santa riding in a sleigh">
  <title>Santa riding in a sleigh</title>
  <defs>
    <linearGradient id="sbcpSleighSantaRed" x1="24" y1="18" x2="62" y2="50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f65b52"/>
      <stop offset=".42" stop-color="#c92339"/>
      <stop offset="1" stop-color="#7f0d22"/>
    </linearGradient>
    <linearGradient id="sbcpSleighSantaGold" x1="10" y1="40" x2="88" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffe7a0"/>
      <stop offset=".45" stop-color="#f0bd4c"/>
      <stop offset="1" stop-color="#a96b17"/>
    </linearGradient>
    <linearGradient id="sbcpSleighSantaCream" x1="40" y1="16" x2="60" y2="42" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fffaf1"/>
      <stop offset="1" stop-color="#e0c9a5"/>
    </linearGradient>
    <linearGradient id="sbcpSleighSantaGreen" x1="29" y1="26" x2="40" y2="40" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#48b47b"/>
      <stop offset="1" stop-color="#12623f"/>
    </linearGradient>
    <linearGradient id="sbcpSleighSantaSkin" x1="50" y1="14" x2="62" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd9b8"/>
      <stop offset="1" stop-color="#e8a477"/>
    </linearGradient>
    <radialGradient id="sbcpSleighSantaCheek" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ee8f7f" stop-opacity=".62"/>
      <stop offset="1" stop-color="#ee8f7f" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="sbcpSleighSantaBodyClip">
      <path d="M19 16.5C14 21.2 14.7 32.7 21.4 41.2C27.6 49.2 41.5 51.2 57.5 49.7C69.5 48.5 78.8 42.6 82.7 33.6L84.7 27.2C85 24.2 81.8 22.9 79.8 25.1L76.2 30.1C73.2 36.6 66.5 40.2 56 40.7L35.2 41.2C28.7 41.2 25.8 36.1 25.8 30.2V18.6C25.8 15.3 23.2 14.1 19 16.5Z"/>
    </clipPath>
  </defs>

  <g id="sbcpSleighSantaRunners">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M17 50.8C14.2 52.3 14.7 55 18.5 56.4L63 56.4C74.5 56.4 82.5 50.2 83.7 42" stroke="#7b4a10" stroke-width="4.2" opacity=".62"/>
      <path d="M17 50.8C14.2 52.3 14.7 55 18.5 56.4L63 56.4C74.5 56.4 82.5 50.2 83.7 42" stroke="#d9a338" stroke-width="2.4" opacity=".8"/>
      <path d="M9.5 54.2C6.8 56.8 9.6 60 15.6 60L67 60C78.6 60 87.4 53.8 88.4 44.1" stroke="#7b4a10" stroke-width="5.2"/>
      <path d="M9.5 54.2C6.8 56.8 9.6 60 15.6 60L67 60C78.6 60 87.4 53.8 88.4 44.1" stroke="url(#sbcpSleighSantaGold)" stroke-width="3.3"/>
      <path d="M8.2 53.7C6.2 55.5 7.3 57.6 10.9 58.1" stroke="#fff0b6" stroke-width="1" opacity=".8"/>
      <path d="M88.4 44.1C88.8 41.2 86.7 39.2 84.3 40.1C81.9 41 82.5 44.2 85 44.5" stroke="#7b4a10" stroke-width="3.2"/>
      <path d="M88.4 44.1C88.8 41.2 86.7 39.2 84.3 40.1C81.9 41 82.5 44.2 85 44.5" stroke="url(#sbcpSleighSantaGold)" stroke-width="1.9"/>
      <path d="M21 48.5 20 57.7M50.5 48.2 50.5 58.7M70.5 45.8 72.2 58.2" stroke="#7b4a10" stroke-width="3.4"/>
      <path d="M21 48.5 20 57.7M50.5 48.2 50.5 58.7M70.5 45.8 72.2 58.2" stroke="url(#sbcpSleighSantaGold)" stroke-width="1.9"/>
    </g>
  </g>

  <g id="sbcpSleighSantaGift">
    <rect x="28.6" y="28.2" width="11.4" height="11.8" rx="1.1" fill="url(#sbcpSleighSantaGreen)" stroke="#0c4a30" stroke-width=".75"/>
    <rect x="28.6" y="28.2" width="11.4" height="2.9" rx="1.1" fill="#9ae2b8" opacity=".35"/>
    <path d="M34.3 28.4V40M28.9 35H39.7" stroke="#f8ead0" stroke-width="1.75"/>
    <path d="M34.3 28C32.5 26.4 31.6 24.4 33 23.6C34.4 22.8 34.9 25.5 34.7 27.5C35.5 25 37.5 23.5 38.4 24.9C39.3 26.2 36.8 27.7 34.7 28.2" fill="#f8ead0" stroke="#b28c54" stroke-width=".5"/>
  </g>

  <g id="sbcpSleighSantaFigure">
    <path d="M39.8 42L40.2 29.8C41.2 26.5 45.8 23.8 51.5 24.2L57.8 26.2L58.4 42Z" fill="url(#sbcpSleighSantaRed)" stroke="#6b1022" stroke-width=".9"/>
    <path d="M39.5 36.2H58.4V40H39.5Z" fill="#3e1118"/>
    <rect x="47.8" y="35.7" width="4.4" height="4.7" rx=".8" fill="url(#sbcpSleighSantaGold)" stroke="#8a5714" stroke-width=".45"/>
    <rect x="50.7" y="36.9" width="1" height="2.4" rx=".4" fill="#7a4a10"/>
    <path d="M42 29.5C44.8 27.7 48.2 27.2 51.5 28" fill="none" stroke="#ff9d87" stroke-width="1.1" stroke-linecap="round" opacity=".5"/>

    <path d="M48.4 21.2C48.2 25.6 50.6 30.2 54.7 31.6C58.6 32.9 62.4 30.5 63.5 26.4L63.7 21.8C59.7 24.1 53.5 24.2 48.4 21.2Z" fill="url(#sbcpSleighSantaCream)" stroke="#b9a286" stroke-width=".8"/>
    <path d="M50.6 24.1C51.9 26.1 54.1 27.3 56.4 27.2M55.4 29.3C56.7 30.1 58.2 30.1 59.5 29.4" fill="none" stroke="#cdb89c" stroke-width=".85" stroke-linecap="round" opacity=".8"/>
    <circle cx="55.1" cy="19.9" r="5.5" fill="url(#sbcpSleighSantaSkin)" stroke="#b97a55" stroke-width=".8"/>
    <ellipse cx="59.1" cy="22.1" rx="3.4" ry="2.2" fill="url(#sbcpSleighSantaCheek)"/>
    <ellipse cx="56.9" cy="18.9" rx=".75" ry="1.05" fill="#402018"/>
    <circle cx="57.1" cy="18.5" r=".35" fill="#fff8ed"/>
    <path d="M55.7 17.1C56.5 16.5 57.5 16.5 58.2 17" fill="none" stroke="#f5e8d8" stroke-width=".8" stroke-linecap="round"/>
    <circle cx="60.5" cy="21.2" r="2.2" fill="#efad87" stroke="#c9825d" stroke-width=".45"/>
    <circle cx="59.9" cy="20.5" r=".7" fill="#ffe0c9" opacity=".8"/>
    <path d="M58.9 23.7C57.8 24.9 56.1 25.1 54.8 24.3M58.9 23.7C59.9 24.9 61.5 25.1 62.7 24.4" fill="none" stroke="#fffaf1" stroke-width="1.85" stroke-linecap="round"/>

    <path d="M49.4 16.7C48.6 13.7 47.9 10.2 49.5 8.5C51.1 6.8 53.8 7.5 55.7 10.2L58.8 15.2Z" fill="url(#sbcpSleighSantaRed)" stroke="#6b1022" stroke-width=".75"/>
    <path d="M47.8 15.3C50.4 13.7 57.1 13.3 61.6 14.4L61.2 17.4C56.9 16.5 50.8 16.8 47.4 18.1Z" fill="url(#sbcpSleighSantaCream)" stroke="#bda88c" stroke-width=".7"/>
    <path d="M49.9 14.9C51.9 13.9 55.8 13.6 58.9 14.1" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".9"/>
    <circle cx="47.6" cy="7.9" r="3.6" fill="#f8efe0" stroke="#cfbba3" stroke-width=".55"/>
    <circle cx="46.4" cy="7.2" r="1.5" fill="#fffdf8"/>
    <path d="M45.4 9.9C46.6 10.7 48.4 10.7 49.5 9.9" fill="none" stroke="#d9c7b1" stroke-width=".7" stroke-linecap="round"/>
  </g>

  <g id="sbcpSleighSantaBodyGroup">
    <path d="M19 16.5C14 21.2 14.7 32.7 21.4 41.2C27.6 49.2 41.5 51.2 57.5 49.7C69.5 48.5 78.8 42.6 82.7 33.6L84.7 27.2C85 24.2 81.8 22.9 79.8 25.1L76.2 30.1C73.2 36.6 66.5 40.2 56 40.7L35.2 41.2C28.7 41.2 25.8 36.1 25.8 30.2V18.6C25.8 15.3 23.2 14.1 19 16.5Z" fill="url(#sbcpSleighSantaRed)" stroke="#5f0c1d" stroke-width="1.1" stroke-linejoin="round"/>
    <g clip-path="url(#sbcpSleighSantaBodyClip)">
      <path d="M20.4 18.2C17.2 22.6 17.7 31.6 22.4 38.6" fill="none" stroke="#ff8a78" stroke-width="2" stroke-linecap="round" opacity=".5"/>
      <path d="M28.6 42.6C42 47.6 60.5 46.4 76.3 37.5" fill="none" stroke="#7a0a20" stroke-width="4.8" stroke-linecap="round" opacity=".45"/>
    </g>
    <path d="M27.5 39.8C39.8 43.6 58.6 43.2 75.8 34.8" fill="none" stroke="url(#sbcpSleighSantaGold)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M23.8 46.6C37.4 50.4 60 49.6 73.4 44.6" fill="none" stroke="#f3c35c" stroke-width=".95" stroke-linecap="round" opacity=".65"/>
    <path d="M31.2 44.1C34.1 40.7 39.6 39.8 42.3 42.8C44.8 45.7 42.4 49.1 38.6 48.6C35.7 48.2 34.3 46.1 35.5 44.3" fill="none" stroke="url(#sbcpSleighSantaGold)" stroke-width="1.25" stroke-linecap="round"/>
    <circle cx="43.1" cy="43.1" r="1" fill="#ffe6a1"/>
  </g>

  <g id="sbcpSleighSantaArm">
    <path d="M53.5 29.2C59.8 28.8 65.5 30.6 69.3 33.4L67.7 38.4C63.2 35.8 58.1 34.3 52.4 34.6Z" fill="url(#sbcpSleighSantaRed)" stroke="#6b1022" stroke-width=".75"/>
    <path d="M67.1 32.4 69.6 38.2 72 36.9 69.7 31.2Z" fill="url(#sbcpSleighSantaCream)" stroke="#bda88c" stroke-width=".55"/>
    <circle cx="73.2" cy="35.2" r="2.5" fill="#d83545" stroke="#781327" stroke-width=".55"/>
    <path d="M73.9 33.9C74.6 34.4 74.8 35.3 74.4 35.9" fill="none" stroke="#ff9c8c" stroke-width=".8" stroke-linecap="round"/>
    <path d="M74.8 35.5C78.7 34.8 82.3 33.5 85.2 31.8" fill="none" stroke="#d6a23c" stroke-width="1" stroke-linecap="round" stroke-dasharray="2.2 1.6" opacity=".85"/>
  </g>
</svg>`,sleigh:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64" width="96" height="64" role="img" aria-label="Santa's sleigh">
  <title>Santa's sleigh</title>
  <defs>
    <linearGradient id="sbcpSleighRed" x1="24" y1="18" x2="62" y2="50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f65b52"/>
      <stop offset=".42" stop-color="#c92339"/>
      <stop offset="1" stop-color="#7f0d22"/>
    </linearGradient>
    <linearGradient id="sbcpSleighGold" x1="10" y1="40" x2="88" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffe7a0"/>
      <stop offset=".45" stop-color="#f0bd4c"/>
      <stop offset="1" stop-color="#a96b17"/>
    </linearGradient>
    <linearGradient id="sbcpSleighGreen" x1="42" y1="22" x2="54" y2="39" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#48b47b"/>
      <stop offset="1" stop-color="#12623f"/>
    </linearGradient>
    <linearGradient id="sbcpSleighBlue" x1="47" y1="30" x2="56" y2="39" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#71c7ef"/>
      <stop offset="1" stop-color="#21628f"/>
    </linearGradient>
    <linearGradient id="sbcpSleighCream" x1="40" y1="16" x2="60" y2="42" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff6df"/>
      <stop offset="1" stop-color="#e4c791"/>
    </linearGradient>
    <clipPath id="sbcpSleighBodyClip">
      <path d="M19 16.5C14 21.2 14.7 32.7 21.4 41.2C27.6 49.2 41.5 51.2 57.5 49.7C69.5 48.5 78.8 42.6 82.7 33.6L84.7 27.2C85 24.2 81.8 22.9 79.8 25.1L76.2 30.1C73.2 36.6 66.5 40.2 56 40.7L35.2 41.2C28.7 41.2 25.8 36.1 25.8 30.2V18.6C25.8 15.3 23.2 14.1 19 16.5Z"/>
    </clipPath>
  </defs>

  <g id="sbcpSleighRunners">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M17 50.8C14.2 52.3 14.7 55 18.5 56.4L63 56.4C74.5 56.4 82.5 50.2 83.7 42" stroke="#7b4a10" stroke-width="4.2" opacity=".62"/>
      <path d="M17 50.8C14.2 52.3 14.7 55 18.5 56.4L63 56.4C74.5 56.4 82.5 50.2 83.7 42" stroke="#d9a338" stroke-width="2.4" opacity=".8"/>
      <path d="M9.5 54.2C6.8 56.8 9.6 60 15.6 60L67 60C78.6 60 87.4 53.8 88.4 44.1" stroke="#7b4a10" stroke-width="5.2"/>
      <path d="M9.5 54.2C6.8 56.8 9.6 60 15.6 60L67 60C78.6 60 87.4 53.8 88.4 44.1" stroke="url(#sbcpSleighGold)" stroke-width="3.3"/>
      <path d="M8.2 53.7C6.2 55.5 7.3 57.6 10.9 58.1" stroke="#fff0b6" stroke-width="1" opacity=".8"/>
      <path d="M88.4 44.1C88.8 41.2 86.7 39.2 84.3 40.1C81.9 41 82.5 44.2 85 44.5" stroke="#7b4a10" stroke-width="3.2"/>
      <path d="M88.4 44.1C88.8 41.2 86.7 39.2 84.3 40.1C81.9 41 82.5 44.2 85 44.5" stroke="url(#sbcpSleighGold)" stroke-width="1.9"/>
      <path d="M21 48.5 20 57.7M50.5 48.2 50.5 58.7M70.5 45.8 72.2 58.2" stroke="#7b4a10" stroke-width="3.4"/>
      <path d="M21 48.5 20 57.7M50.5 48.2 50.5 58.7M70.5 45.8 72.2 58.2" stroke="url(#sbcpSleighGold)" stroke-width="1.9"/>
    </g>
  </g>

  <g id="sbcpSleighPresents">
    <g id="sbcpSleighGiftRed">
      <rect x="29.5" y="27.5" width="13" height="12.5" rx="1.2" fill="url(#sbcpSleighRed)" stroke="#6c1020" stroke-width=".8"/>
      <rect x="29.5" y="27.5" width="13" height="3.2" rx="1.2" fill="#ff8a72" opacity=".4"/>
      <path d="M35.9 27.7V39.8M29.8 34.9H42.2" stroke="url(#sbcpSleighCream)" stroke-width="2"/>
      <path d="M35.9 27.3C33.9 25.5 32.7 23.6 34.3 22.7C35.9 21.8 36.4 24.6 36.3 26.9C37.2 24.2 39.4 22.2 40.5 23.7C41.6 25.2 38.8 26.9 36.4 27.6" fill="url(#sbcpSleighCream)" stroke="#9e6a22" stroke-width=".6"/>
    </g>
    <g id="sbcpSleighGiftGreen">
      <rect x="41.2" y="21.4" width="11.8" height="18.6" rx="1.2" fill="url(#sbcpSleighGreen)" stroke="#0c4a30" stroke-width=".8"/>
      <rect x="41.2" y="21.4" width="11.8" height="3.4" rx="1.2" fill="#9ae2b8" opacity=".33"/>
      <path d="M47.1 21.6V40.2M41.5 30.6H52.7" stroke="#f8ead0" stroke-width="1.9"/>
      <path d="M47.1 21.2C45.1 19.4 44.1 17.3 45.6 16.4C47.1 15.5 47.7 18.5 47.5 20.7C48.4 18 50.7 16.3 51.7 17.8C52.7 19.3 49.9 20.9 47.6 21.5" fill="#f8ead0" stroke="#b28c54" stroke-width=".55"/>
    </g>
    <g id="sbcpSleighGiftBlue">
      <rect x="47.4" y="30.2" width="9.4" height="9.8" rx="1" fill="url(#sbcpSleighBlue)" stroke="#16455f" stroke-width=".75"/>
      <rect x="47.4" y="30.2" width="9.4" height="2.5" rx="1" fill="#b6eaff" opacity=".4"/>
      <path d="M52.1 30.4V39.9M47.7 35.1H56.5" stroke="#f8e7c3" stroke-width="1.55"/>
      <path d="M52.1 30C50.6 28.6 50 27 51.1 26.4C52.2 25.8 52.7 28 52.5 29.6C53.2 27.6 54.9 26.4 55.6 27.5C56.3 28.6 54.2 29.7 52.5 30.2" fill="#f8e7c3" stroke="#ad854c" stroke-width=".5"/>
    </g>
  </g>

  <g id="sbcpSleighBodyGroup">
    <path d="M19 16.5C14 21.2 14.7 32.7 21.4 41.2C27.6 49.2 41.5 51.2 57.5 49.7C69.5 48.5 78.8 42.6 82.7 33.6L84.7 27.2C85 24.2 81.8 22.9 79.8 25.1L76.2 30.1C73.2 36.6 66.5 40.2 56 40.7L35.2 41.2C28.7 41.2 25.8 36.1 25.8 30.2V18.6C25.8 15.3 23.2 14.1 19 16.5Z" fill="url(#sbcpSleighRed)" stroke="#5f0c1d" stroke-width="1.1" stroke-linejoin="round"/>
    <g clip-path="url(#sbcpSleighBodyClip)">
      <path d="M20.4 18.2C17.2 22.6 17.7 31.6 22.4 38.6" fill="none" stroke="#ff8a78" stroke-width="2" stroke-linecap="round" opacity=".5"/>
      <path d="M28.6 42.6C42 47.6 60.5 46.4 76.3 37.5" fill="none" stroke="#7a0a20" stroke-width="4.8" stroke-linecap="round" opacity=".45"/>
      <path d="M26 28.5C26 35.3 29.8 39.9 36.2 39.9" fill="none" stroke="#8b1026" stroke-width="1.4" opacity=".55"/>
    </g>
    <path d="M27.5 39.8C39.8 43.6 58.6 43.2 75.8 34.8" fill="none" stroke="url(#sbcpSleighGold)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M23.8 46.6C37.4 50.4 60 49.6 73.4 44.6" fill="none" stroke="#f3c35c" stroke-width=".95" stroke-linecap="round" opacity=".65"/>
    <path d="M31.2 44.1C34.1 40.7 39.6 39.8 42.3 42.8C44.8 45.7 42.4 49.1 38.6 48.6C35.7 48.2 34.3 46.1 35.5 44.3" fill="none" stroke="url(#sbcpSleighGold)" stroke-width="1.25" stroke-linecap="round"/>
    <circle cx="43.1" cy="43.1" r="1" fill="#ffe6a1"/>
    <path d="M18.5 20.8C17.1 24.6 17.6 29.8 19.8 33.4" fill="none" stroke="#ffb2a0" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
  </g>

  <g id="sbcpSleighCushion">
    <path d="M27.8 39.3C35.2 36.4 48.2 36.2 57.6 38.3L58.9 41.4C48.4 39.5 38.2 39.7 29.2 42.4Z" fill="#671021" stroke="#4d0a18" stroke-width=".6"/>
    <path d="M29.4 39.7C38 37.5 47.8 37.5 56.8 39.3" fill="none" stroke="#a9273c" stroke-width=".8" opacity=".65"/>
  </g>
</svg>`,"snowflake-micro":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Snowflake micro">
  <title>Snowflake micro</title>
  <defs>
    <radialGradient id="sbcpSnowMicroIce" cx="32" cy="32" r="29" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#d9f5ff"/>
      <stop offset=".58" stop-color="#afe6f9"/>
      <stop offset="1" stop-color="#74c4e9"/>
    </radialGradient>
    <g id="sbcpSnowMicroArm">
      <path d="M32 31V8.2" fill="none" stroke="url(#sbcpSnowMicroIce)" stroke-width="3.1" stroke-linecap="round"/>
      <path d="M32 15.4 26.2 9.6M32 15.4 37.8 9.6" fill="none" stroke="url(#sbcpSnowMicroIce)" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M32 2.9 35.8 6.9 32 10.9 28.2 6.9Z" fill="#effbff" stroke="#91d5f0" stroke-width=".45"/>
      <circle cx="26.2" cy="9.6" r="1.65" fill="#effbff" stroke="#91d5f0" stroke-width=".35"/>
      <circle cx="37.8" cy="9.6" r="1.65" fill="#effbff" stroke="#91d5f0" stroke-width=".35"/>
    </g>
  </defs>
  <g fill="none" stroke-linejoin="round">
    <use href="#sbcpSnowMicroArm"/>
    <use href="#sbcpSnowMicroArm" transform="rotate(60 32 32)"/>
    <use href="#sbcpSnowMicroArm" transform="rotate(120 32 32)"/>
    <use href="#sbcpSnowMicroArm" transform="rotate(180 32 32)"/>
    <use href="#sbcpSnowMicroArm" transform="rotate(240 32 32)"/>
    <use href="#sbcpSnowMicroArm" transform="rotate(300 32 32)"/>
    <circle cx="32" cy="32" r="5.8" fill="#e8faff" stroke="url(#sbcpSnowMicroIce)" stroke-width="2.1"/>
    <circle cx="32" cy="32" r="1.7" fill="#ffffff" stroke="#91d5f0" stroke-width=".35"/>
  </g>
</svg>`,snowflake:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Snowflake">
  <title>Snowflake</title>
  <defs>
    <radialGradient id="sbcpSnowIce" cx="32" cy="32" r="30" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#c7effd"/>
      <stop offset=".55" stop-color="#8fd7f3"/>
      <stop offset="1" stop-color="#5db8e1"/>
    </radialGradient>
    <linearGradient id="sbcpSnowTip" x1="32" y1="2" x2="32" y2="9" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#bfeafa"/>
    </linearGradient>
    <g id="sbcpSnowArm">
      <path d="M32 31.2V5.8" fill="none" stroke="url(#sbcpSnowIce)" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M32 13.2 26.7 7.9M32 13.2 37.3 7.9" fill="none" stroke="#86d1ee" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M32 20.4 27.7 16.1M32 20.4 36.3 16.1" fill="none" stroke="#86d1ee" stroke-width="1.55" stroke-linecap="round"/>
      <path d="M32 25.8 28.8 22.6M32 25.8 35.2 22.6" fill="none" stroke="#86d1ee" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M32 1.9 34.1 5.6 32 9.3 29.9 5.6Z" fill="url(#sbcpSnowTip)" stroke="#7cc9ec" stroke-width=".45"/>
      <path d="M32 29.4V24" fill="none" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" opacity=".65"/>
    </g>
  </defs>

  <g id="sbcpSnowflake" fill="none" stroke-linejoin="round">
    <g id="sbcpSnowArms">
      <use href="#sbcpSnowArm"/>
      <use href="#sbcpSnowArm" transform="rotate(60 32 32)"/>
      <use href="#sbcpSnowArm" transform="rotate(120 32 32)"/>
      <use href="#sbcpSnowArm" transform="rotate(180 32 32)"/>
      <use href="#sbcpSnowArm" transform="rotate(240 32 32)"/>
      <use href="#sbcpSnowArm" transform="rotate(300 32 32)"/>
    </g>
    <g id="sbcpSnowCore">
      <path d="M32 27.7 35.8 29.9V34.1L32 36.3 28.2 34.1V29.9Z" fill="#e8faff" stroke="#7cc9ec" stroke-width="1.35"/>
      <path d="M32 27.7 35.8 29.9 32 32.1 28.2 29.9Z" fill="#ffffff" opacity=".7"/>
      <path d="M28.2 34.1 32 32.1 35.8 34.1" fill="none" stroke="#b2e7fa" stroke-width=".6"/>
      <circle cx="32" cy="32.1" r="1.1" fill="#ffffff" stroke="#8bd1ee" stroke-width=".3"/>
    </g>
    <g id="sbcpSnowDust" fill="#d6f4ff">
      <circle cx="43.9" cy="38.7" r=".65" opacity=".65"/>
      <circle cx="20.1" cy="38.7" r=".65" opacity=".65"/>
      <circle cx="43.9" cy="25.3" r=".65" opacity=".65"/>
      <circle cx="20.1" cy="25.3" r=".65" opacity=".65"/>
    </g>
  </g>
</svg>`,snowman:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Friendly Christmas snowman">
  <title>Christmas snowman</title>
  <defs>
    <radialGradient id="sbcpSnowmanBodyFill" cx=".38" cy=".28" r=".82">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".55" stop-color="#f4fbff"/>
      <stop offset=".82" stop-color="#d9edf8"/>
      <stop offset="1" stop-color="#b6d9ea"/>
    </radialGradient>
    <radialGradient id="sbcpSnowmanHead" cx=".38" cy=".26" r=".8">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".6" stop-color="#f7fcff"/>
      <stop offset="1" stop-color="#c8e5f2"/>
    </radialGradient>
    <linearGradient id="sbcpSnowmanHatFill" x1="24" y1="8" x2="40" y2="19" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#35404d"/>
      <stop offset=".55" stop-color="#1b232d"/>
      <stop offset="1" stop-color="#0b1016"/>
    </linearGradient>
    <linearGradient id="sbcpSnowmanScarfFill" x1="24" y1="29" x2="41" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff7370"/>
      <stop offset=".55" stop-color="#df3445"/>
      <stop offset="1" stop-color="#a9132b"/>
    </linearGradient>
    <radialGradient id="sbcpSnowmanCheek" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffb0a4" stop-opacity=".7"/>
      <stop offset="1" stop-color="#ffb0a4" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <g id="sbcpSnowmanBodyGroup">
    <ellipse cx="32" cy="61" rx="13" ry="2.2" fill="#2d5162" opacity=".18"/>
    <circle cx="32" cy="50.5" r="10.5" fill="url(#sbcpSnowmanBodyFill)" stroke="#8eb9cd" stroke-width=".9"/>
    <circle cx="32" cy="36.8" r="7.8" fill="url(#sbcpSnowmanBodyFill)" stroke="#8eb9cd" stroke-width=".8"/>
    <circle cx="32" cy="24.4" r="6.4" fill="url(#sbcpSnowmanHead)" stroke="#8eb9cd" stroke-width=".8"/>
    <path d="M24.8 44.4C27.2 42.7 30.4 42 32.4 44.5" fill="none" stroke="#c4e3f1" stroke-width=".8" stroke-linecap="round" opacity=".65"/>
    <path d="M26.5 53.8C28.8 52.6 31.6 52.4 33.8 53.9" fill="none" stroke="#c4e3f1" stroke-width=".7" stroke-linecap="round" opacity=".55"/>
  </g>

  <g id="sbcpSnowmanArms">
    <path d="M24.2 34.6 16.8 30.4M16.8 30.4l-3.1.5M16.8 30.4l-1.3-2.8" fill="none" stroke="#7b4a2a" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M39.8 34.6 47.2 30.4M47.2 30.4l3.1.5M47.2 30.4l1.3-2.8" fill="none" stroke="#7b4a2a" stroke-width="1.5" stroke-linecap="round"/>
  </g>

  <g id="sbcpSnowmanFace">
    <ellipse cx="26.7" cy="26.7" rx="2.3" ry="1.5" fill="url(#sbcpSnowmanCheek)"/>
    <ellipse cx="37.3" cy="26.7" rx="2.3" ry="1.5" fill="url(#sbcpSnowmanCheek)"/>
    <circle cx="29.2" cy="23.1" r="1.05" fill="#1b2730"/>
    <circle cx="34.8" cy="23.1" r="1.05" fill="#1b2730"/>
    <circle cx="29.5" cy="22.8" r=".32" fill="#ffffff" opacity=".85"/>
    <circle cx="35.1" cy="22.8" r=".32" fill="#ffffff" opacity=".85"/>
    <path d="M32 24.7 38.6 27.2 32 29.1Z" fill="#f28c28" stroke="#b75d11" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M30.1 27.4c.4.5 1 .8 1.9.9M33.9 27.4c-.4.5-1 .8-1.9.9" fill="none" stroke="#56646c" stroke-width=".55" stroke-linecap="round" opacity=".65"/>
    <g fill="#25323c">
      <circle cx="27.8" cy="30.6" r=".55"/>
      <circle cx="30.1" cy="31.4" r=".55"/>
      <circle cx="32.4" cy="31.7" r=".55"/>
      <circle cx="34.7" cy="31.4" r=".55"/>
      <circle cx="37" cy="30.6" r=".55"/>
    </g>
  </g>

  <g id="sbcpSnowmanScarfGroup">
    <path d="M25.2 29.5c2.1 1.7 4.4 2.4 6.8 2.4s4.7-.7 6.8-2.4" fill="none" stroke="url(#sbcpSnowmanScarfFill)" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M38.4 30.2c1.2 2 1.6 3.6 1.5 5.1l-2.9-.5c.2-1.4-.1-2.5-.8-3.6Z" fill="url(#sbcpSnowmanScarfFill)" stroke="#8f0d24" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M38.3 34.4c.8-.1 1.7-.1 2.5.1" stroke="#ff9a8f" stroke-width=".55" stroke-linecap="round" opacity=".8"/>
  </g>

  <g id="sbcpSnowmanHatGroup">
    <path d="M25.6 18.2c.2-4 1.4-6.9 3.4-8.6 1.8-1.5 4.2-1.5 6 0 2 1.7 3.2 4.6 3.4 8.6Z" fill="url(#sbcpSnowmanHatFill)" stroke="#0a0f14" stroke-width=".55"/>
    <path d="M24.2 18.4h15.6c1 0 1.7.8 1.7 1.7s-.8 1.7-1.7 1.7H24.2c-1 0-1.7-.8-1.7-1.7s.8-1.7 1.7-1.7Z" fill="url(#sbcpSnowmanHatFill)" stroke="#0a0f14" stroke-width=".6"/>
    <path d="M26.3 17.4h11.4" stroke="#df3445" stroke-width="1.5"/>
    <path d="M28.7 11.2c1.8-1 4.8-1 6.6 0" fill="none" stroke="#566574" stroke-width=".55" stroke-linecap="round" opacity=".55"/>
  </g>

  <g id="sbcpSnowmanButtons" fill="#2a3741">
    <circle cx="32" cy="36.2" r=".85"/>
    <circle cx="32" cy="40.1" r=".85"/>
    <circle cx="32" cy="44" r=".85"/>
  </g>

  <g id="sbcpSnowmanSnow" fill="#eef9ff" opacity=".9">
    <circle cx="12.4" cy="52.8" r=".9"/>
    <circle cx="50.2" cy="47.2" r=".75"/>
    <circle cx="47.8" cy="56.2" r="1.05"/>
    <circle cx="18.2" cy="21.4" r=".65"/>
    <circle cx="15.8" cy="37.8" r=".55"/>
  </g>
</svg>`,"sparkle-cluster":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Golden and icy sparkles">
  <title>Golden and icy sparkles</title>
  <defs>
    <radialGradient id="sbcpSparkGold" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fffdf0"/>
      <stop offset=".3" stop-color="#ffe9a8"/>
      <stop offset=".72" stop-color="#f4c04c"/>
      <stop offset="1" stop-color="#d18a1d"/>
    </radialGradient>
    <radialGradient id="sbcpSparkIce" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".38" stop-color="#e5f8ff"/>
      <stop offset=".78" stop-color="#a5dff6"/>
      <stop offset="1" stop-color="#63b6df"/>
    </radialGradient>
    <radialGradient id="sbcpSparkHalo" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe9a8" stop-opacity=".38"/>
      <stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/>
    </radialGradient>
    <path id="sbcpSparkStar" d="M0-24C1.5-8 6-3.5 22 0 6 3.5 1.5 8 0 24-1.5 8-6 3.5-22 0-6-3.5-1.5-8 0-24Z"/>
  </defs>
  <g id="sbcpSparkUno">
    <circle cx="24" cy="25" r="20" fill="url(#sbcpSparkHalo)"/>
    <use href="#sbcpSparkStar" transform="translate(24 25) scale(.62)" fill="url(#sbcpSparkGold)" stroke="#c68b23" stroke-width=".35"/>
    <use href="#sbcpSparkStar" transform="translate(24 25) scale(.2)" fill="#fffceb" opacity=".85"/>
  </g>
  <g id="sbcpSparkDos">
    <circle cx="47" cy="17" r="11" fill="url(#sbcpSparkHalo)" opacity=".7"/>
    <use href="#sbcpSparkStar" transform="translate(47 17) scale(.3)" fill="url(#sbcpSparkIce)" stroke="#8fd0ec" stroke-width=".25"/>
    <use href="#sbcpSparkStar" transform="translate(47 17) scale(.09)" fill="#ffffff"/>
  </g>
  <g id="sbcpSparkTres">
    <use href="#sbcpSparkStar" transform="translate(43 45) scale(.19)" fill="url(#sbcpSparkGold)"/>
    <use href="#sbcpSparkStar" transform="translate(43 45) scale(.06)" fill="#fffdf4"/>
  </g>
  <g id="sbcpSparkCuatro">
    <use href="#sbcpSparkStar" transform="translate(14 47) scale(.11)" fill="url(#sbcpSparkIce)"/>
    <use href="#sbcpSparkStar" transform="translate(55 34) scale(.085)" fill="url(#sbcpSparkGold)"/>
  </g>
  <g id="sbcpSparkDust" fill="#fff5cd">
    <circle cx="8" cy="18" r="1.1" opacity=".85"/>
    <circle cx="34" cy="8" r=".95" opacity=".7"/>
    <circle cx="57" cy="14" r=".8" opacity=".65"/>
    <circle cx="52" cy="55" r=".9" opacity=".6"/>
    <circle cx="24" cy="56" r="1" opacity=".65"/>
    <circle cx="36" cy="35" r=".7" opacity=".55"/>
  </g>
</svg>`,"sparkle-gold":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Golden sparkle">
  <title>Golden sparkle</title>
  <defs>
    <radialGradient id="sbcpSparkSingleGold" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fffdf0"/>
      <stop offset=".28" stop-color="#ffe9a8"/>
      <stop offset=".7" stop-color="#f4c04c"/>
      <stop offset="1" stop-color="#d18a1d"/>
    </radialGradient>
    <radialGradient id="sbcpSparkSingleHalo" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe9a8" stop-opacity=".4"/>
      <stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="32" cy="32" r="29" fill="url(#sbcpSparkSingleHalo)"/>
  <path d="M32 3C33.9 23 39.5 28.6 59 30.5 39.5 32.4 33.9 38 32 58 30.1 38 24.5 32.4 5 30.5 24.5 28.6 30.1 23 32 3Z" fill="url(#sbcpSparkSingleGold)" stroke="#c68b23" stroke-width=".5"/>
  <path d="M32 15C33.1 25.9 36.2 29 47 30 36.2 31 33.1 34.1 32 45 30.9 34.1 27.8 31 17 30 27.8 29 30.9 25.9 32 15Z" fill="#fff7cf" opacity=".5"/>
  <circle cx="32" cy="30.5" r="2.2" fill="#fffef5"/>
</svg>`,"sparkle-ice":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Icy sparkle">
  <title>Icy sparkle</title>
  <defs>
    <radialGradient id="sbcpSparkSingleIce" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".32" stop-color="#e7f9ff"/>
      <stop offset=".72" stop-color="#a7dff7"/>
      <stop offset="1" stop-color="#62b5df"/>
    </radialGradient>
    <radialGradient id="sbcpSparkSingleIceHalo" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#c9f1ff" stop-opacity=".38"/>
      <stop offset="1" stop-color="#c9f1ff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="32" cy="32" r="29" fill="url(#sbcpSparkSingleIceHalo)"/>
  <path d="M32 3C33.9 23 39.5 28.6 59 30.5 39.5 32.4 33.9 38 32 58 30.1 38 24.5 32.4 5 30.5 24.5 28.6 30.1 23 32 3Z" fill="url(#sbcpSparkSingleIce)" stroke="#74c4e6" stroke-width=".5"/>
  <path d="M32 14C33.1 25.5 36.3 28.7 47 30 36.3 31.3 33.1 34.5 32 46 30.9 34.5 27.7 31.3 17 30 27.7 28.7 30.9 25.5 32 14Z" fill="#ffffff" opacity=".55"/>
  <circle cx="32" cy="30.5" r="2.2" fill="#ffffff"/>
</svg>`,"tree-micro":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Christmas tree micro">
  <title>Christmas tree micro</title>
  <defs>
    <linearGradient id="sbcpTreeMicroGreen" x1="20" y1="24" x2="44" y2="54" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#36a074"/>
      <stop offset="1" stop-color="#0d5138"/>
    </linearGradient>
    <linearGradient id="sbcpTreeMicroGold" x1="26" y1="2" x2="38" y2="16" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff4c0"/>
      <stop offset="1" stop-color="#d09124"/>
    </linearGradient>
    <radialGradient id="sbcpTreeMicroOrn" cx=".35" cy=".3" r=".8">
      <stop offset="0" stop-color="#ff9d86"/>
      <stop offset=".5" stop-color="#df3749"/>
      <stop offset="1" stop-color="#8f0f28"/>
    </radialGradient>
  </defs>
  <path d="M28.8 46H35.2L36 56.5H28Z" fill="#7b4a2a" stroke="#4e2a16" stroke-width=".8"/>
  <path d="M32 24 12 50C16.6 48.4 20.8 50 25.2 48.5 29.2 50 32 48.5 32 48.5 32 48.5 34.8 50 38.8 48.5 43.2 50 47.4 48.4 52 50Z" fill="url(#sbcpTreeMicroGreen)" stroke="#073423" stroke-width="1"/>
  <path d="M32 13 19.5 38C23 36.6 26.4 38.1 29.8 36.8 31 37.3 33 37.3 34.2 36.8 37.6 38.1 41 36.6 44.5 38Z" fill="#1f805a" stroke="#0a4932" stroke-width=".8"/>
  <path d="M32 6.8 24 25.5C26.7 24.5 29.2 25.7 32 24.7 34.8 25.7 37.3 24.5 40 25.5Z" fill="#2b9569" stroke="#0a4932" stroke-width=".7"/>
  <circle cx="23.8" cy="45.2" r="2.5" fill="url(#sbcpTreeMicroOrn)" stroke="#7b0d22" stroke-width=".5"/>
  <circle cx="38.6" cy="42.9" r="2.1" fill="#f3c95c" stroke="#946113" stroke-width=".5"/>
  <circle cx="31.9" cy="36.7" r="2.2" fill="#58b2df" stroke="#174d73" stroke-width=".5"/>
  <circle cx="35.7" cy="28.5" r="1.8" fill="url(#sbcpTreeMicroOrn)" stroke="#7b0d22" stroke-width=".4"/>
  <circle cx="27.5" cy="30.2" r="1.6" fill="#f8e6c5" stroke="#a1804d" stroke-width=".4"/>
  <circle cx="18.9" cy="46.3" r="1.2" fill="#ffe9a8"/>
  <circle cx="29.8" cy="47.2" r="1.1" fill="#ffe9a8"/>
  <circle cx="44.2" cy="47.4" r="1.2" fill="#ffe9a8"/>
  <path d="M32 1.4 34.8 6 40 6.8 36.2 10.5 37.1 15.6 32 13.1 26.9 15.6 27.8 10.5 24 6.8 29.2 6Z" fill="url(#sbcpTreeMicroGold)" stroke="#a66a18" stroke-width=".6" stroke-linejoin="round"/>
</svg>`,tree:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Decorated Christmas tree">
  <title>Decorated Christmas tree</title>
  <defs>
    <linearGradient id="sbcpTreeGreenBack" x1="18" y1="30" x2="48" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1b7652"/>
      <stop offset="1" stop-color="#0a412e"/>
    </linearGradient>
    <linearGradient id="sbcpTreeGreenMid" x1="20" y1="26" x2="46" y2="51" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#29916a"/>
      <stop offset="1" stop-color="#126146"/>
    </linearGradient>
    <linearGradient id="sbcpTreeGreenFront" x1="22" y1="20" x2="42" y2="42" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#46ac7e"/>
      <stop offset="1" stop-color="#1b7755"/>
    </linearGradient>
    <linearGradient id="sbcpTreeGold" x1="26" y1="2" x2="38" y2="16" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff5c2"/>
      <stop offset=".45" stop-color="#ffd766"/>
      <stop offset="1" stop-color="#c8851c"/>
    </linearGradient>
    <radialGradient id="sbcpTreeStarGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe9a1" stop-opacity=".52"/>
      <stop offset="1" stop-color="#ffe9a1" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sbcpTreeTrunk" x1="29" y1="49" x2="35" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#a56d3f"/>
      <stop offset="1" stop-color="#5c341d"/>
    </linearGradient>
    <radialGradient id="sbcpTreeOrnRed" cx=".35" cy=".28" r=".8">
      <stop offset="0" stop-color="#ff9d86"/>
      <stop offset=".45" stop-color="#e1394b"/>
      <stop offset="1" stop-color="#8f0f28"/>
    </radialGradient>
    <radialGradient id="sbcpTreeOrnGold" cx=".35" cy=".28" r=".8">
      <stop offset="0" stop-color="#fff4c0"/>
      <stop offset=".45" stop-color="#f0bc4a"/>
      <stop offset="1" stop-color="#9d6413"/>
    </radialGradient>
    <radialGradient id="sbcpTreeOrnBlue" cx=".35" cy=".28" r=".8">
      <stop offset="0" stop-color="#c8ecff"/>
      <stop offset=".45" stop-color="#4fa6d4"/>
      <stop offset="1" stop-color="#1d5d8b"/>
    </radialGradient>
    <radialGradient id="sbcpTreeOrnCream" cx=".35" cy=".28" r=".8">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".6" stop-color="#f3dfba"/>
      <stop offset="1" stop-color="#c5a570"/>
    </radialGradient>
  </defs>

  <g id="sbcpTreeGlow">
    <circle cx="32" cy="8" r="13" fill="url(#sbcpTreeStarGlow)"/>
  </g>

  <g id="sbcpTreeTrunkGroup">
    <ellipse cx="32" cy="58" rx="13" ry="2.6" fill="#031b12" opacity=".2"/>
    <path d="M28.7 48.5H35.4L36.2 57.5C36.3 58.2 35.7 58.8 35 58.8H29C28.3 58.8 27.7 58.2 27.8 57.5Z" fill="url(#sbcpTreeTrunk)" stroke="#4e2a16" stroke-width=".7"/>
    <path d="M30.6 50.4C30.4 53 30.5 55.5 31 57.7M33.8 50.2C34 52.4 34 54.8 33.8 57.1" fill="none" stroke="#c08c5b" stroke-width=".6" stroke-linecap="round" opacity=".55"/>
  </g>

  <g id="sbcpTreeBranches">
    <path d="M32 26.5 7.8 52.2C11.6 50.7 15.6 52.3 19.8 50.8C23.8 52.4 27.9 50.6 32 52.2C36.1 50.6 40.2 52.4 44.2 50.8C48.4 52.3 52.4 50.7 56.2 52.2Z" fill="url(#sbcpTreeGreenBack)" stroke="#073423" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M32 28.8 10.8 51C14.8 49.6 18.2 51.1 22.2 49.7C25.4 51.2 29.2 49.6 32 51C34.8 49.6 38.6 51.2 41.8 49.7C45.8 51.1 49.2 49.6 53.2 51Z" fill="url(#sbcpTreeGreenMid)"/>
    <path d="M32 20.2 15 42.6C18.8 41.1 22 42.7 25.8 41.3C28.8 42.8 31 41.2 34 42.8C37 41.2 39.6 42.7 43.2 41.2C43.9 41.5 44.3 41.8 44.9 42.1Z" fill="url(#sbcpTreeGreenBack)" stroke="#073423" stroke-width=".7"/>
    <path d="M32 22.2 17.2 41.6C20.6 40.3 23.6 41.7 26.8 40.5C29.4 41.9 31.6 40.4 34 41.8C36.4 40.4 38.8 41.8 41.4 40.4C41.9 40.7 42.4 40.9 42.9 41.2Z" fill="url(#sbcpTreeGreenFront)"/>
    <path d="M32 14.4 22.1 30.9C24.5 29.9 27.1 31.1 29.5 30.1C30.8 30.6 31.7 30.7 32.9 30.4C34.6 31.2 36.3 31.1 38.2 30.2C40.2 31.1 41.5 31.1 42.2 31.2Z" fill="url(#sbcpTreeGreenMid)"/>
    <path d="M32 16.4 23.6 30.2C25.8 29.3 28.1 30.4 30.3 29.5C31.2 29.9 31.9 30 32.8 29.8C34.4 30.6 35.9 30.5 37.5 29.8C38.9 30.4 40.1 30.4 40.7 30.5Z" fill="url(#sbcpTreeGreenFront)"/>
  </g>

  <g id="sbcpTreeSnow" fill="none" stroke="#e8fbff" stroke-linecap="round">
    <path d="M9.5 51.4C13 50.1 16.5 51.4 19.5 50.5M22.1 48.4C25 49.6 28.1 48.4 31 49.4M35.8 49.1C38.6 48.1 41.4 49.5 44.3 48.4M48.5 50.6C51.4 51.4 53.7 50.4 55.4 50.9" stroke-width=".95" opacity=".7"/>
    <path d="M16.9 41.2C19.9 40.2 22.5 41.2 25.4 40.3M29.8 39.2C32 40.2 34.6 39.2 37 40.1M39.9 40.6C41.4 40 42.9 40.2 44.3 40.7" stroke-width=".85" opacity=".6"/>
    <path d="M23.8 30.1C25.8 29.4 27.7 30.1 29.6 29.5M34.5 29.1C36.1 29.8 37.7 29.6 39.4 29.2" stroke-width=".8" opacity=".55"/>
  </g>

  <g id="sbcpTreeLights">
    <g fill="#ffe6a0">
      <circle cx="18.9" cy="47.1" r="2.5" opacity=".13"/>
      <circle cx="18.9" cy="47.1" r="1" opacity=".95"/>
      <circle cx="35.8" cy="44.8" r="2.7" opacity=".14"/>
      <circle cx="35.8" cy="44.8" r="1.1" opacity=".95"/>
      <circle cx="46.2" cy="48.3" r="2.4" opacity=".12"/>
      <circle cx="46.2" cy="48.3" r=".95" opacity=".9"/>
      <circle cx="27.1" cy="41.8" r="2.3" opacity=".12"/>
      <circle cx="27.1" cy="41.8" r=".9" opacity=".9"/>
      <circle cx="39.3" cy="39.3" r="2.5" opacity=".13"/>
      <circle cx="39.3" cy="39.3" r="1" opacity=".95"/>
      <circle cx="23.6" cy="34.9" r="2.2" opacity=".11"/>
      <circle cx="23.6" cy="34.9" r=".85" opacity=".88"/>
      <circle cx="34.2" cy="32.7" r="2.2" opacity=".12"/>
      <circle cx="34.2" cy="32.7" r=".9" opacity=".92"/>
    </g>
    <g stroke="#fff5c8" stroke-width=".65" stroke-linecap="round" opacity=".9">
      <path d="M18.9 44.7V45.7M18.9 48.5V49.5M17.5 47.1H18.5M19.3 47.1H20.3"/>
      <path d="M39.3 37.2V38.2M39.3 40.4V41.4M37.7 39.3H38.7M39.9 39.3H40.9"/>
    </g>
  </g>

  <g id="sbcpTreeOrnaments">
    <g>
      <circle cx="22.7" cy="48.2" r="2.45" fill="url(#sbcpTreeOrnRed)" stroke="#7b0d22" stroke-width=".45"/>
      <circle cx="21.8" cy="47.2" r=".7" fill="#ffd3c5" opacity=".85"/>
    </g>
    <g>
      <circle cx="40.6" cy="46.9" r="2.25" fill="url(#sbcpTreeOrnGold)" stroke="#8b5611" stroke-width=".45"/>
      <circle cx="39.8" cy="46" r=".62" fill="#fff5c8" opacity=".9"/>
    </g>
    <g>
      <circle cx="31.6" cy="43.6" r="2.3" fill="url(#sbcpTreeOrnBlue)" stroke="#15496d" stroke-width=".45"/>
      <circle cx="30.8" cy="42.7" r=".65" fill="#e2f7ff" opacity=".9"/>
    </g>
    <g>
      <circle cx="37.1" cy="36.1" r="2.05" fill="url(#sbcpTreeOrnRed)" stroke="#7b0d22" stroke-width=".4"/>
      <circle cx="36.4" cy="35.3" r=".58" fill="#ffd3c5" opacity=".85"/>
    </g>
    <g>
      <circle cx="27.2" cy="38.3" r="1.95" fill="url(#sbcpTreeOrnCream)" stroke="#9c7b45" stroke-width=".4"/>
      <circle cx="26.5" cy="37.6" r=".55" fill="#ffffff"/>
    </g>
    <g>
      <circle cx="25.3" cy="32.4" r="1.75" fill="url(#sbcpTreeOrnGold)" stroke="#8b5611" stroke-width=".4"/>
      <circle cx="24.7" cy="31.7" r=".5" fill="#fff5c8"/>
    </g>
    <g>
      <circle cx="35.6" cy="28.4" r="1.6" fill="url(#sbcpTreeOrnBlue)" stroke="#15496d" stroke-width=".35"/>
      <circle cx="35.1" cy="27.8" r=".45" fill="#e2f7ff"/>
    </g>
    <g>
      <circle cx="45.7" cy="50.3" r="1.65" fill="url(#sbcpTreeOrnBlue)" stroke="#15496d" stroke-width=".35"/>
      <circle cx="45.1" cy="49.7" r=".45" fill="#e2f7ff"/>
    </g>
  </g>

  <g id="sbcpTreeStar">
    <circle cx="32" cy="8" r="8.5" fill="url(#sbcpTreeStarGlow)"/>
    <path d="M32 1.6 34.9 6.1 40.2 6.9 36.3 10.6 37.2 15.8 32 13.3 26.8 15.8 27.7 10.6 23.8 6.9 29.1 6.1Z" fill="url(#sbcpTreeGold)" stroke="#a66a18" stroke-width=".65" stroke-linejoin="round"/>
    <path d="M32 4.1 33.6 7 36.7 7.5 34.4 9.7 34.9 12.7 32 11.3 29.1 12.7 29.6 9.7 27.3 7.5 30.4 7Z" fill="#fff4b8" opacity=".55"/>
    <path d="M32 1.9V4.4" stroke="#fffbe2" stroke-width=".8" stroke-linecap="round"/>
  </g>
</svg>`})});function lu(i=new Date){return Gl(i,Zl)}var Zl,cu,du,Yl,Xl=L(()=>{ea();Kl();Zl=Object.freeze({month:11,days:Object.freeze([24,25,26])});cu=[{id:"santa-hat",label:"Santa hat",family:"peek",role:"corner",aspect:1,minWidth:20,maxWidth:56,minCardWidth:84,minCardHeight:64},{id:"santa-face",label:"Santa Claus",family:"peek",role:"corner",aspect:1,minWidth:22,maxWidth:58,minCardWidth:92,minCardHeight:68},{id:"snowflake",label:"Detailed snowflake",family:"fall",role:"snow",aspect:1,minWidth:14,maxWidth:38,minCardWidth:64,minCardHeight:52},{id:"snowflake-micro",label:"Micro snowflake",family:"fall",role:"snow",aspect:1,minWidth:10,maxWidth:22,minCardWidth:44,minCardHeight:36},{id:"reindeer",label:"Reindeer",family:"travel",role:"reindeer",aspect:1.5,minWidth:36,maxWidth:92,minCardWidth:120,minCardHeight:64},{id:"sleigh",label:"Sleigh with presents",family:"travel",role:"sleigh",aspect:1.5,minWidth:48,maxWidth:112,minCardWidth:150,minCardHeight:64},{id:"sleigh-santa",label:"Sleigh with Santa",family:"travel",role:"sleigh",aspect:1.5,minWidth:48,maxWidth:112,minCardWidth:150,minCardHeight:64},{id:"bauble-ruby",label:"Ruby bauble",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"bauble-emerald",label:"Emerald bauble",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"bauble-violet",label:"Violet bauble",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"bell",label:"Christmas bell",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"candy-cane",label:"Candy cane",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:28/64,anchorX:36/64,topOffset:0},{id:"tree",label:"Detailed Christmas tree",family:"pop",role:"bottom",aspect:1,minWidth:32,maxWidth:104,minCardWidth:72,minCardHeight:64,baseY:58/64},{id:"tree-micro",label:"Micro Christmas tree",family:"pop",role:"bottom",aspect:1,minWidth:26,maxWidth:58,minCardWidth:48,minCardHeight:40,baseY:57/64},{id:"present-red",label:"Red/gold present",family:"pop",role:"bottom",aspect:1,minWidth:18,maxWidth:56,minCardWidth:60,minCardHeight:48,baseY:55/64},{id:"present-green",label:"Green/champagne present",family:"pop",role:"bottom",aspect:1,minWidth:18,maxWidth:56,minCardWidth:60,minCardHeight:48,baseY:55/64},{id:"snowman",label:"Snowman",family:"pop",role:"bottom",aspect:1,minWidth:20,maxWidth:58,minCardWidth:64,minCardHeight:54,baseY:60/64},{id:"ho-ho-ho",label:"Ho ho ho! lettering",family:"pop",role:"pop",aspect:2.5,minWidth:88,maxWidth:160,minCardWidth:190,minCardHeight:64},{id:"sparkle-cluster",label:"Sparkle cluster",family:"twinkle",role:"sparkle",aspect:1,minWidth:14,maxWidth:52,minCardWidth:40,minCardHeight:32},{id:"sparkle-gold",label:"Single golden sparkle",family:"twinkle",role:"sparkle",aspect:1,minWidth:12,maxWidth:34,minCardWidth:36,minCardHeight:28},{id:"sparkle-ice",label:"Single icy sparkle",family:"twinkle",role:"sparkle",aspect:1,minWidth:12,maxWidth:34,minCardWidth:36,minCardHeight:28}],du=Object.freeze(cu.map(i=>Object.freeze({...i,svg:jl[i.id]}))),Yl=Object.freeze({id:"christmas",name:"Christmas",occasion:"christmas",calendar:Zl,isActive:lu,assets:du,familyCounts:Object.freeze({fall:Object.freeze({min:1,max:3}),twinkle:Object.freeze({min:2,max:4})})})});function Jl(i,e){var n;let t=Number(e==null?void 0:e.width)||0,r=Number(e==null?void 0:e.height)||0;return((n=i==null?void 0:i.assets)!=null?n:[]).filter(s=>t>=s.minCardWidth&&r>=s.minCardHeight)}var Ql=L(()=>{Ji()});function Dt(i,e,t){return Math.min(t,Math.max(e,i))}function tr(i){return i.width<230||i.height<74?3:i.width<420||i.height<120?4:6}function pu(i,e){let t=e.reduce((n,[,s])=>n+s,0),r=i()*t;for(let[n,s]of e)if(r-=s,r<=0)return n;return e.at(-1)[0]}function ec(i){var e,t,r,n;return(i!=null&&i.corner?1:0)+((t=(e=i==null?void 0:i.bottom)==null?void 0:e.length)!=null?t:0)+((n=(r=i==null?void 0:i.top)==null?void 0:r.length)!=null?n:0)+(i!=null&&i.travel?i.travel.reindeer.length+1:0)+(i!=null&&i.pop?1:0)+(i!=null&&i.asset?1:0)}function fu(i,e,t,r={}){var y,v;if(!i.length)return[];let n=Dt(Math.min(e.width,e.height)*.045,4,18),s=Math.max(n,(y=r.minLeft)!=null?y:n),a=Math.min(e.width-n,(v=r.maxRight)!=null?v:e.width-n),o=Math.max(40,a-s),c=W(t,5,11),l=o/i.length,d=i.map(g=>ze(g,e,t,{maxWidth:Math.min(g.maxWidth,Math.max(g.minWidth,l-c)),maxHeight:e.height*.9,preferLarge:!0})),u=d.reduce((g,_)=>g+_.width,0)+c*(i.length-1),h=u>o?Math.max(.55,(o-c*(i.length-1))/(u-c*(i.length-1))):1,p=d.map(g=>g.width*h),f=d.map(g=>g.height*h),b=p.reduce((g,_)=>g+_,0)+c*(i.length-1),m=s+Math.max(0,(o-b)/2);return i.map((g,_)=>{let w=Wl(g,e,t,{left:m,width:p[_],height:f[_],delay:W(t,120,1100)});return m+=p[_]+c,{asset:g,family:"pop",animation:w.animation,style:w.style}})}function bu(i,e,t,r={}){var u,h;if(!i.length)return[];let n=Dt(Math.min(e.width,e.height)*.04,4,16),s=Math.max(n,(u=r.minLeft)!=null?u:n),a=Math.min(e.width-n,(h=r.maxRight)!=null?h:e.width-n),o=Math.max(40,a-s),c=W(t,5,10),l=o/i.length,d=i.map(p=>ze(p,e,t,{maxWidth:Math.min(p.maxWidth,Math.max(p.minWidth,l-c)),maxHeight:e.height*.42,preferLarge:!0}));return i.map((p,f)=>{let b=d[f],m=s+f*l+Math.max(0,(l-b.width)/2)+W(t,-2,2),y=El(p,e,t,{left:m,width:b.width,height:b.height,delay:W(t,100,1200)});return{asset:p,family:"swing",style:y.style}})}function mu(i,e,t){let r=i.travel;if(!r)return[];let n=Math.min(118,e.width*.34),s=ze(r.sleigh,e,t,{maxWidth:n}),a=ze(r.reindeer[0],e,t,{maxWidth:Math.min(96,e.width*.3)}),o=Dt(e.width*.014,5,12),c=r.reindeer.length,l=s.width+o+c*a.width+(c-1)*3,d=Math.max(s.height,a.height),u=W(e.height*.1,Math.max(e.height*.1,e.height-d-e.height*.1)),h=r.direction,p=W(t,7200,8700),f=W(t,200,850),b=W(t,3,7),m=W(t,-2.2,2.2),y=t()<.5?W(t,-e.height*.06,e.height*.06):0,v=h===1?-l-24:e.width+24,g=h*(e.width+l+48),_=(x,C)=>h===1?v+x:v+(l-x-C),w=[];w.push({asset:r.sleigh,family:"travel",style:bn(r.sleigh,e,t,{left:_(0,s.width),top:u+d-s.height,width:s.width,height:s.height,distance:g,direction:h,duration:p,delay:f,bob:b,diagonal:y,rotation:m})});let k=s.width+o;return r.reindeer.forEach((x,C)=>{let S=u+d-a.height+(C%2===0?0:1);w.push({asset:x,family:"travel",style:bn(x,e,t,{left:_(k,a.width),top:S,width:a.width,height:a.height,distance:g,direction:h,duration:p,delay:f,bob:b,diagonal:y,rotation:m})}),k+=a.width+3}),w}function yu(i,e,t){var l;let r=(l=i.snowTypes)!=null?l:[];if(!r.length)return[];let n=e.width<260||e.height<90,s=Math.round(e.width*e.height/(n?9e3:7500)),a=Dt(s,n?5:8,n?9:16),o=[],c=Math.min(a,Math.max(n?Math.min(a,5):8,Math.round(a*12e3/22e3)));for(let d=0;d<a;d+=1){let u=r[d%r.length],h=Math.min(u.maxWidth,Math.max(u.minWidth,e.width*.055)),p=W(t,u.minWidth,Math.max(u.minWidth,h)),f=W(t,1e4,15e3),b=d<c?-((d+1)/(c+1))*f:W(t,250,1e4);o.push({asset:u,family:"fall",removeOnEnd:!0,style:Bl(u,e,t,{width:p,duration:f,delay:b})})}return o}function gu(i,e,t){var r;return((r=i.sparkles)!=null?r:[]).map((n,s)=>{let a=W(t,n.minWidth,Math.min(n.maxWidth,e.width*.12));return{asset:n,family:"twinkle",style:zl(n,e,t,{width:a,left:W(t,0,Math.max(0,e.width-a)),top:W(t,0,Math.max(0,e.height-a)),delay:150+s*220+W(t,0,260)})}})}function tc({scene:i,dimensions:e,random:t}){var l,d;if(!i)return{items:[],duration:0,principalCount:0};let r=[],n=i.corner?Dl(i.corner,e,t):null;n&&r.push({asset:i.corner,family:"peek",style:n.style});let s=n&&["top-right","bottom-right"].includes(n.corner),a=n&&["top-left","bottom-left"].includes(n.corner),o=s?{maxRight:e.width*.62}:a?{minLeft:e.width*.38}:{};if(r.push(...fu((l=i.bottom)!=null?l:[],e,t,o)),r.push(...bu((d=i.top)!=null?d:[],e,t,o)),r.push(...mu(i,e,t)),i.pop){let u=Ll(i.pop,e,t);r.push({asset:i.pop,family:"pop",style:u.style})}if(i.asset){let u=ze(i.asset,e,t).width,h=u/i.asset.aspect,p=t()<.5?1:-1,f=W(t,e.height*.12,Math.max(e.height*.12,e.height-h-e.height*.12)),b=p===1?-u:e.width;r.push({asset:i.asset,family:"travel",style:bn(i.asset,e,t,{left:b,top:f,width:u,height:h,direction:p,distance:p*(e.width+u*2),diagonal:t()<.5?W(t,-e.height*.06,e.height*.06):0})})}r.push(...yu(i,e,t)),r.push(...gu(i,e,t));let c=r.reduce((u,h)=>Math.max(u,parseFloat(h.style.animationDuration||"0")+parseFloat(h.style.animationDelay||"0")),0);return{items:r,duration:Math.max(c,3500),principalCount:ec(i)}}var uu,hu,yn,ic=L(()=>{mn();Ji();Ql();uu=Object.freeze([["bottom",18],["top",17],["travel",16],["snowy-bottom",20],["peek",12],["single",7]]),hu=Object.freeze(["corner","bottom","top","pop","reindeer","sleigh"]);yn=class{constructor(e,t){this.collection=e,this.random=t,this.decks=new Map}eligible(e){return Jl(this.collection,e)}_pool(e,t,r=null){let n=this.eligible(t).filter(s=>s.role===e);return r&&r.role===e?[r]:n}_drawPool(e,t,r=!1){if(!e.length||t<=0)return[];let n=e.map(l=>l.id).sort().join("|"),s=this.decks.get(n);s||(s=fn(e,this.random),this.decks.set(n,s));let a=[],o=new Set,c=0;for(;a.length<t&&c<t*e.length+12;){c+=1;let l=null;for(;s.length;){let d=s.pop();if(r||!o.has(d.id)){l=d;break}}if(l||(s=fn(e,this.random),this.decks.set(n,s),o.clear(),l=s.pop()),!l)break;a.push(l),o.add(l.id),o.size>=e.length&&a.length<t&&o.clear()}return a}_drawRole(e,t,r,n=null){return this._drawPool(this._pool(e,t,n),r)}_snowTypes(e,t=null){let r=this._pool("snow",e,t);return r.length?this._drawPool(r,Math.min(2,r.length)):[]}_sparkles(e,t){return this._drawRole("sparkle",e,t)}drawPersistent(e){let t=this.eligible(e).filter(r=>r.role!=="snow"&&r.role!=="sparkle"&&r.maxWidth<=56&&r.aspect<=1.6);return t.length?t[Math.floor(this.random()*t.length)]:null}_travel(e,t=null){let r=(t==null?void 0:t.role)==="sleigh"?t:this._drawRole("sleigh",e,1)[0];if(!r)return null;let n=this.random()<.55?1:2,s=this._drawRole("reindeer",e,n,(t==null?void 0:t.role)==="reindeer"?t:null);return s.length?{sleigh:r,reindeer:s,direction:this.random()<.5?1:-1}:null}_bottomAssets(e,t,r=!1){let n=this.eligible(e).filter(d=>d.id==="tree"||d.id==="tree-micro"),s=this.eligible(e).filter(d=>d.role==="bottom"&&d.id!=="tree"&&d.id!=="tree-micro"),a=Math.min(t,t>=3&&this.random()<.5?2:1),o=this._drawPool(n,a),c=this._drawPool(s,t-o.length),l=[...o,...c];if(r&&l.length>=2&&!l.some(d=>d.id==="snowman")){let d=this.eligible(e).filter(h=>h.id==="snowman"),u=this._drawPool(d,1)[0];u&&(l[l.length-1]=u)}return l.slice(0,t)}_single(e,t=null,r=null){if(t)return t.role==="snow"?this._sceneSnowfall(e,t):t.role==="sparkle"?this._sceneSparkles(e,t):t.role==="sleigh"||t.role==="reindeer"?{type:"single-travel",asset:t,snow:!1,sparkles:[]}:t.role==="bottom"?{type:"bottom",bottom:[t],top:[],corner:null,snow:!1,sparkles:[]}:t.role==="top"?{type:"top",bottom:[],top:[t],corner:null,snow:!1,sparkles:[]}:t.role==="corner"?{type:"peek",bottom:[],top:[],corner:t,snow:!1,sparkles:[]}:{type:"single",pop:t,bottom:[],top:[],corner:null,snow:!1,sparkles:[]};let n=this.eligible(e).filter(a=>hu.includes(a.role)&&(!r||a.family===r));if(!n.length)return null;let s=this._drawPool(n,1)[0];return s?s.role==="sleigh"||s.role==="reindeer"?{type:"single-travel",asset:s,snow:!1,sparkles:[]}:this._single(e,s):null}_sceneBottom(e,t=null){let r=e.width<190||e.height<76,n=Dt(gt(this.random,r?1:2,r?2:4),1,tr(e));return{type:"bottom",bottom:t?this._drawRole("bottom",e,n).filter(a=>a.family===t):this._bottomAssets(e,n),top:[],corner:null,snow:!1,sparkles:[]}}_sceneTop(e,t=null){let r=e.width<190||e.height<76,n=Dt(gt(this.random,2,r?3:5),1,tr(e)),s=this._drawRole("top",e,n).filter(a=>!t||a.family===t);return{type:"top",bottom:[],top:s,corner:null,snow:!1,sparkles:[]}}_sceneSnowyBottom(e){let t=tr(e),r=e.width<190||e.height<76,n=Dt(gt(this.random,1,Math.min(r?2:3,t)),1,t),s=this._bottomAssets(e,n,!0),a=this._snowTypes(e);return{type:"snowy-bottom",bottom:s,top:[],corner:null,snow:a.length>0,snowTypes:a,sparkles:[]}}_scenePeek(e){var a;let t=(a=this._drawRole("corner",e,1)[0])!=null?a:null;if(!t)return null;let r=Math.max(0,Math.min(tr(e)-1,gt(this.random,1,2))),n=this.random()<.5,s=n?this._drawRole("top",e,r):this._drawRole("bottom",e,r);return{type:"peek",corner:t,bottom:n?[]:s,top:n?s:[],snow:!1,sparkles:[]}}_sceneTravel(e){let t=this._travel(e);if(!t)return null;let r=this.random()<.55?this._snowTypes(e):[];return{type:"travel",travel:t,snow:r.length>0,snowTypes:r,sparkles:[]}}_sceneSnowfall(e,t=null){let r=this._snowTypes(e,t);return r.length?{type:"snowfall",snowTypes:r,snow:!0,sparkles:[]}:null}_sceneSparkles(e,t=null){let r=t?[t]:this._sparkles(e,gt(this.random,2,5));return r.length?{type:"sparkles",sparkles:r}:null}create(e,t=null,r={}){var d;let{forcedAsset:n=null,family:s=null}=r,a=null,o=t==="random"?null:t;if(n&&!o)a=this._single(e,n,s);else if(o==="snowfall")a=this._sceneSnowfall(e,n);else if(o==="sparkles")a=this._sceneSparkles(e,n);else if(o==="bottom")a=n?this._single(e,n):this._sceneBottom(e,s);else if(o==="top")a=n?this._single(e,n):this._sceneTop(e,s);else if(o==="travel"){let u=this._travel(e,n),h=this.random()<.4?this._snowTypes(e):[];a=u?{type:"travel",travel:u,snow:h.length>0,snowTypes:h,sparkles:[]}:null}else o==="peek"?a=this._scenePeek(e):o==="single"?a=this._single(e,n,s):o==="snowy-bottom"?a=this._sceneSnowyBottom(e):o==="mixed"&&(a=null);if(!a){let u=this.eligible(e).some(f=>f.role==="sleigh")&&this.eligible(e).some(f=>f.role==="reindeer")&&e.width>=280,h=uu.filter(([f])=>f!=="travel"||u).filter(([f])=>f!=="snowfall"||this.eligible(e).some(b=>b.role==="snow")).filter(([f])=>f!=="sparkles"||this.eligible(e).some(b=>b.role==="sparkle")),p=pu(this.random,h);p==="bottom"?a=this._sceneBottom(e):p==="top"?a=this._sceneTop(e):p==="travel"?a=this._sceneTravel(e):p==="snowy-bottom"?a=this._sceneSnowyBottom(e):p==="peek"?a=this._scenePeek(e):p==="single"?a=this._single(e,n,s):p==="snowfall"?a=this._sceneSnowfall(e):p==="sparkles"&&(a=this._sceneSparkles(e))}if(!a)return null;let c=ec(a),l=!!n||o==="snowfall"||o==="sparkles";if(!l&&!a.snow&&this.random()<(a.type==="peek"?.45:.3)){let u=this._snowTypes(e);u.length&&(a.snow=!0,a.snowTypes=u)}return!l&&a.type!=="sparkles"&&!((d=a.sparkles)!=null&&d.length)&&this.random()<.35&&(a.sparkles=this._sparkles(e,gt(this.random,2,5))),a.principalCount=c,a.maxPrincipals=tr(e),a}}});function vu(i){var t;if(!i||typeof i!="object")return"data:image/svg+xml,";if(ta.has(i))return ta.get(i);let e=`data:image/svg+xml,${encodeURIComponent((t=i==null?void 0:i.svg)!=null?t:"")}`;return ta.set(i,e),e}var ta,gn,rc=L(()=>{ta=new WeakMap;gn=class{constructor(e,t={}){var r,n,s,a,o,c;this.host=e,this.document=(n=(r=t.document)!=null?r:e==null?void 0:e.ownerDocument)!=null?n:globalThis.document,this.window=(o=(a=t.window)!=null?a:(s=this.document)==null?void 0:s.defaultView)!=null?o:globalThis.window,this.collectionId=(c=t.collectionId)!=null?c:"seasonal",this.root=null,this.reducedMotionOverride=typeof t.reducedMotion=="boolean"?t.reducedMotion:null,this.reducedMotion=!!this.reducedMotionOverride,this.mediaQuery=null,this._boundMediaChange=l=>{this.reducedMotionOverride===null&&this.setReducedMotion(!!(l!=null&&l.matches))},this._boundAnimationEnd=l=>{var u;let d=l==null?void 0:l.target;((u=d==null?void 0:d.dataset)==null?void 0:u.seasonalRemoveOnEnd)==="true"&&d.remove()}}mount(){if(this.root)return this.root;if(!this.host||!this.document||typeof this.host.append!="function")return null;let e=this.document.createElement("div");return!e||typeof e.setAttribute!="function"||typeof e.append!="function"?null:(e.className="sbcp-seasonal",e.setAttribute("aria-hidden","true"),e.setAttribute("role","presentation"),e.setAttribute("inert",""),e.dataset.seasonalCollection=this.collectionId,this.root=e,e.addEventListener("animationend",this._boundAnimationEnd),this.host.append(e),this._watchReducedMotion(),this.setReducedMotion(this._readReducedMotion()),e)}_readReducedMotion(){var e,t,r;if(this.reducedMotionOverride!==null)return this.reducedMotionOverride;try{return!!((r=(t=(e=this.window)==null?void 0:e.matchMedia)==null?void 0:t.call(e,"(prefers-reduced-motion: reduce)"))!=null&&r.matches)}catch(n){return!1}}_watchReducedMotion(){var e,t,r;if(!(this.mediaQuery||typeof((e=this.window)==null?void 0:e.matchMedia)!="function"))try{this.mediaQuery=this.window.matchMedia("(prefers-reduced-motion: reduce)"),typeof this.mediaQuery.addEventListener=="function"?this.mediaQuery.addEventListener("change",this._boundMediaChange):(r=(t=this.mediaQuery).addListener)==null||r.call(t,this._boundMediaChange)}catch(n){this.mediaQuery=null}}setReducedMotion(e){this.reducedMotion=!!e,this.root&&(this.root.dataset.reducedMotion=String(this.reducedMotion))}_createItem(e,t){var o,c,l,d,u;let r=this.document;if(!r)return null;let n=r.createElement("img");n.className="sbcp-seasonal-item",n.alt="",n.setAttribute("aria-hidden","true"),n.setAttribute("draggable","false"),n.decoding="async",n.loading="eager",n.src=vu(e.asset),n.dataset.seasonalAsset=e.asset.id,n.dataset.seasonalFamily=t?"always":e.family,t?n.dataset.seasonalPersistent="true":n.dataset.seasonalKind="effect",e.animation&&(n.dataset.seasonalAnimation=e.animation),e.removeOnEnd&&(n.dataset.seasonalRemoveOnEnd="true");for(let[h,p]of Object.entries((o=e.style)!=null?o:{}))h.startsWith("--")?n.style.setProperty(h,String(p)):n.style[h]=String(p);let s=Number.parseFloat(String((l=(c=e.style)==null?void 0:c.width)!=null?l:"")),a=Number.parseFloat(String((u=(d=e.style)==null?void 0:d.height)!=null?u:""));return Number.isFinite(s)&&(n.width=Math.max(1,Math.round(s))),Number.isFinite(a)&&(n.height=Math.max(1,Math.round(a))),n}_updateSurfaceTone(){var t,r,n,s,a,o,c,l;if(!this.root||!this.host)return;let e="dark";try{let d=(l=(n=(r=(t=this.window)==null?void 0:t.getComputedStyle)==null?void 0:r.call(t,this.host))==null?void 0:n.backgroundColor)!=null?l:(c=(o=(a=(s=this.document)==null?void 0:s.defaultView)==null?void 0:a.getComputedStyle)==null?void 0:o.call(a,this.host))==null?void 0:c.backgroundColor,u=String(d!=null?d:"").match(/rgba?\(([^)]+)\)/);if(u){let[h,p,f,b=1]=u[1].split(",").map(Number);Number.isFinite(b)&&b>.05&&(e=(.2126*h+.7152*p+.0722*f)/255>.6?"light":"dark")}}catch(d){}this.root.dataset.surface=e}showEffect(e){let t=this.mount();if(t){this._updateSurfaceTone(),this.clearEffect();for(let r of e!=null?e:[]){let n=this._createItem(r,!1);n&&t.append(n)}}}clearEffect(){if(this.root)for(let e of[...this.root.querySelectorAll('[data-seasonal-kind="effect"]')])e.remove()}showPersistent(e){let t=this.mount();if(!t)return;this._updateSurfaceTone(),this.clearPersistent();let r=this._createItem(e,!0);r&&t.append(r)}clearPersistent(){if(this.root)for(let e of[...this.root.querySelectorAll('[data-seasonal-persistent="true"]')])e.remove()}clear(){this.clearEffect(),this.clearPersistent()}destroy(){var e,t;this.mediaQuery&&(typeof this.mediaQuery.removeEventListener=="function"?this.mediaQuery.removeEventListener("change",this._boundMediaChange):(t=(e=this.mediaQuery).removeListener)==null||t.call(e,this._boundMediaChange)),this.mediaQuery=null,this.root&&(this.root.removeEventListener("animationend",this._boundAnimationEnd),this.root.remove()),this.root=null}}});var oi,vn,nc=L(()=>{ea();Xl();mn();ic();Sr();rc();Ji();oi=Object.freeze({initialDelay:Object.freeze([1e3,5e3]),randomInterval:Object.freeze([300*1e3,1200*1e3]),forcedInitialDelay:Object.freeze([600,1400]),forcedInterval:Object.freeze([8e3,14e3]),layoutRetryDelay:180,layoutRetryLimit:6}),vn=class{constructor({getConfig:e=()=>({}),getDashboard:t=()=>({status:"empty",settings:{},settingConflicts:{}}),getHost:r=()=>null,getDimensions:n=()=>null,collection:s=Yl,random:a=Ol(),now:o=()=>new Date,document:c=null,window:l=null,reducedMotion:d,subscribeBoundary:u=Ul}={}){this.getConfig=e,this.getDashboard=t,this.getHost=r,this.getDimensions=n,this.collection=s,this.random=a,this.now=o,this.document=c,this.window=l,this.reducedMotion=d,this.subscribeBoundary=u,this.selector=new yn(s,a),this.overlay=null,this._mode=null,this._active=!1,this._destroyed=!1,this._shown=!1,this._effectActive=!1,this._persistentActive=!1,this._timer=null,this._effectTimer=null,this._calendarUnsubscribe=null,this._visibilityAttached=!1,this._layoutRetries=0,this._boundVisibility=()=>this._handleVisibilityChange()}get mode(){return this._mode}_doc(){var e,t,r,n;return(n=(r=(t=this.document)!=null?t:(e=this.getHost())==null?void 0:e.ownerDocument)!=null?r:globalThis.document)!=null?n:null}_win(){var e,t,r,n;return(n=(r=(t=this.window)!=null?t:(e=this._doc())==null?void 0:e.defaultView)!=null?r:globalThis.window)!=null?n:null}_dimensions(){var n;let e=(n=this.getDimensions)==null?void 0:n.call(this),t=Number(e==null?void 0:e.width),r=Number(e==null?void 0:e.height);return!Number.isFinite(t)||!Number.isFinite(r)||t<24||r<24?null:{width:t,height:r}}_ensureOverlay(){var t,r,n;if(this.overlay)return this.overlay;let e=(t=this.getHost)==null?void 0:t.call(this);return e?(this.overlay=new gn(e,{document:this._doc(),window:this._win(),collectionId:(n=(r=this.collection)==null?void 0:r.id)!=null?n:"seasonal",reducedMotion:this.reducedMotion}),this.overlay.mount()?this.overlay:(this.overlay=null,null)):null}_ensureCalendar(){this._calendarUnsubscribe||this._destroyed||(this._calendarUnsubscribe=this.subscribeBoundary(()=>{this._destroyed||this.sync()}))}_releaseCalendar(){var e;(e=this._calendarUnsubscribe)==null||e.call(this),this._calendarUnsubscribe=null}_isCalendarActive(){var e,t;try{return!!((t=(e=this.collection)==null?void 0:e.isActive)!=null&&t.call(e,this.now()))}catch(r){return!1}}_resolveMode(){var o,c,l,d,u,h,p;let e=(c=(o=this.getConfig)==null?void 0:o.call(this))!=null?c:{},t=(d=(l=this.getDashboard)==null?void 0:l.call(this))!=null?d:{},r=mi(e)?Ve(e.easter_eggs):null,n=Ve((u=t.settings)==null?void 0:u.easter_eggs),s=Number((h=t.settingConflicts)==null?void 0:h.easter_eggs)>1,a=!r;return{mode:wo({cardMode:r,dashboardMode:n,dashboardConflict:s,defaultMode:Dn}),inherits:a,dashboardStatus:(p=t.status)!=null?p:"empty"}}sync(){this._destroyed=!1;let e=this._resolveMode();if(e.mode==="never"){this._mode="never",this._shown=!1,this._deactivate({releaseCalendar:!0});return}if(e.inherits&&e.dashboardStatus==="loading"){this._calendarUnsubscribe||this._ensureCalendar(),this._deactivate({releaseCalendar:!1});return}let t=e.mode;if(t==="forced"?this._releaseCalendar():this._ensureCalendar(),!(t==="forced"||this._isCalendarActive())){this._shown=!1,this._mode=t,this._deactivate({releaseCalendar:!1});return}if(this._mode!==t&&(this._cancelTimer(),this._endEffect({schedule:!1}),this._stopPersistent()),this._mode=t,this._active=!0,!this._ensureOverlay()){this._scheduleLayoutRetry();return}if(t==="always"){this._ensurePersistent();return}if(this._stopPersistent(),this._ensureVisibilityListener(),!(this._effectActive||this._timer)){if(t==="random"){this._shown?this._scheduleNext():this._scheduleInitial();return}t==="forced"&&this._scheduleInitial(!0)}}_deactivate({releaseCalendar:e}){this._active=!1,this._cancelTimer(),this._endEffect({schedule:!1}),this._stopPersistent(),this._detachVisibilityListener(),this.overlay&&(this.overlay.destroy(),this.overlay=null),e&&this._releaseCalendar()}_ensureVisibilityListener(){if(this._visibilityAttached)return;let e=this._doc();e!=null&&e.addEventListener&&(e.addEventListener("visibilitychange",this._boundVisibility),this._visibilityAttached=!0)}_detachVisibilityListener(){var e,t;this._visibilityAttached&&((t=(e=this._doc())==null?void 0:e.removeEventListener)==null||t.call(e,"visibilitychange",this._boundVisibility),this._visibilityAttached=!1)}_handleVisibilityChange(){var t;if(this._destroyed||!this._active)return;if(((t=this._doc())==null?void 0:t.visibilityState)==="hidden"){this._cancelTimer(),this._effectActive&&this._endEffect({schedule:!1});return}this._effectActive||this._timer||(this._mode==="random"?this._shown?this._scheduleNext():this._scheduleInitial():this._mode==="forced"&&this._scheduleInitial(!0))}_cancelTimer(){this._timer!==null&&(clearTimeout(this._timer),this._timer=null)}_schedule(e,t){this._cancelTimer(),this._timer=setTimeout(()=>{this._timer=null,!(this._destroyed||!this._active)&&e()},Math.max(0,t))}_scheduleInitial(e=!1){var r;if(((r=this._doc())==null?void 0:r.visibilityState)==="hidden")return;let t=e?oi.forcedInitialDelay:oi.initialDelay;this._schedule(()=>this._playEffect(),W(this.random,...t))}_scheduleNext(){var t;if(((t=this._doc())==null?void 0:t.visibilityState)==="hidden")return;let e=this._mode==="forced"?oi.forcedInterval:oi.randomInterval;this._schedule(()=>this._playEffect(),W(this.random,...e))}_scheduleLayoutRetry(){this._layoutRetries>=oi.layoutRetryLimit||(this._layoutRetries+=1,this._schedule(()=>{this._mode==="always"?this._ensurePersistent():this._playEffect()},oi.layoutRetryDelay))}_playEffect(){if(this._destroyed||!this._active||this._effectActive)return;let e=this._dimensions();if(!e){this._scheduleLayoutRetry();return}let t=this.selector.create(e);if(!t){this._scheduleLayoutRetry();return}let r=tc({scene:t,dimensions:e,random:this.random});if(!r.items.length||!this._ensureOverlay()){this._scheduleLayoutRetry();return}this._layoutRetries=0,this.overlay.showEffect(r.items),this._effectActive=!0,this._shown=!0,this._effectTimer=setTimeout(()=>{this._effectTimer=null,this._endEffect()},Math.max(500,r.duration+220))}_endEffect({schedule:e=!0}={}){var t;this._effectTimer!==null&&(clearTimeout(this._effectTimer),this._effectTimer=null),(t=this.overlay)==null||t.clearEffect(),this._effectActive=!1,!(!e||this._destroyed||!this._active)&&(this._mode==="random"||this._mode==="forced")&&this._scheduleNext()}_ensurePersistent(){if(this._persistentActive)return;let e=this._dimensions();if(!e){this._scheduleLayoutRetry();return}let t=this.selector.drawPersistent(e),r=t?ql({asset:t,dimensions:e,random:this.random}):null;if(!r||!this._ensureOverlay()){this._scheduleLayoutRetry();return}this._layoutRetries=0,this.overlay.showPersistent(r),this._persistentActive=!0}_stopPersistent(){var e;(e=this.overlay)==null||e.clearPersistent(),this._persistentActive=!1}destroy(){this._destroyed=!0,this._active=!1,this._layoutRetries=0,this._cancelTimer(),this._endEffect({schedule:!1}),this._stopPersistent(),this._detachVisibilityListener(),this._releaseCalendar(),this.overlay&&(this.overlay.destroy(),this.overlay=null),this._mode=null}}});function wt(i,e){if(!i||typeof e!="string"||!be(e))return null;let t=e.trim();return Object.prototype.hasOwnProperty.call(i,t)?i[t]:null}var ir,sc=L(()=>{Et();lr();Mn();Cn();Rn();Ue();Si();es();ks();Vr();tn();St();zr();zs();Ls();js();dn();Yi();Ys();Xs();Ei();Js();Fl();mn();nc();Sr();ir=class extends HTMLElement{static async getConfigElement(){return or("sensor-bar-card-plus-editor")}constructor(){super(),this.attachShadow({mode:"open"}),this._baseDomReady=!1,this._config={},this._actionConfig={},this._diagnostics={warnings:[],errors:[]},this._baseDiagnostics=this._diagnostics,this._paintPresetHandle=null,this._paintPresetRegistry={status:"loading",presets:{}},this._paintPresetEntityPaints=new WeakMap,this._paintPresetEntityBaselinePaints=new WeakMap,this._paintPresetEntityTargetAbove=new WeakMap,this._paintPresetEntityTargetBelow=new WeakMap,this._paintPresetDiagnostics=[],this._lastDiagnosticsSignature=null,this._seasonalEngine=null,this._hass=null,this._historicalRuntime=new Xt,this._historyDiagnostics=new Map,this._historicalUpdate=()=>{this._historicalUpdateScheduled||(this._historicalUpdateScheduled=!0,Promise.resolve().then(()=>{this._historicalUpdateScheduled=!1,this._historicalRuntime.attached&&this._update()}))},this._rowScales=new WeakMap,this._rowGeneration=0,this._rowPresence=[],this._leftModeResponsiveHistory=new WeakMap,this._rendered=!1,this._rowActionCleanup=[],this._resizeObserver=null,this._densityPassScheduled=!1,this._densityPassDirty=!1,this._densityPassFrame=null,this._densityPassRetries=0,this._boundWindowResize=()=>{this._repositionAllTargetLabels(),this._schedulePostLayoutDensityPass()},this._markerHover=null,this._boundMarkerPointerOver=e=>this._handleMarkerPointerOver(e),this._boundMarkerPointerOut=e=>this._handleMarkerPointerOut(e),this._ensureBaseDom()}connectedCallback(){var e;this._historicalRuntime.attach(),this._syncPaintPresetRegistry(),this._tooltipController=yr(this.shadowRoot),window.addEventListener("resize",this._boundWindowResize,{passive:!0}),this._setupResizeObserver(),(e=this._config)!=null&&e.entities&&this._hass&&this._attachRowActionHandlers(this.shadowRoot.querySelectorAll(".row[data-entity]")),this._syncSeasonal(),this._schedulePostLayoutDensityPass()}disconnectedCallback(){var e,t;this._historicalRuntime.detach(),ei(this),this._refreshPaintPresetResolutions(),(e=this._tooltipController)==null||e.destroy(),this._tooltipController=null,this._rowGeneration+=1,this._clearRowActionHandlers(),window.removeEventListener("resize",this._boundWindowResize),this._clearMarkerHover(),(t=this._seasonalEngine)==null||t.destroy(),this._disconnectResizeObserver(),this._densityPassFrame&&(cancelAnimationFrame(this._densityPassFrame),this._densityPassFrame=null),this._densityPassScheduled=!1,this._densityPassDirty=!1}setConfig(e){var r;if(!e.entities&&!e.entity)throw new Error("You must define entities or entity");this._rendered=!1,this._clearRowActionHandlers(),this._rowGeneration+=1;let t=this._config;this._actionConfig=e,this._config=this.normalizeCardConfig(e),this._rowScales=new WeakMap,this._reconcileRowHistory((r=t==null?void 0:t.entities)!=null?r:[]),this._historicalRuntime.setConsumers(Jt(this._config.entities,this._hass),this._historicalUpdate),this._targetDiagnostics=new Map,this._historyDiagnostics.clear(),this._baseDiagnostics=Br(this._config),this._diagnostics=this._baseDiagnostics,this._refreshPaintPresetResolutions(),this._logDiagnostics(),this._syncPaintPresetRegistry(),this._render(),this._syncSeasonal()}_reconcileRowHistory(e){var l,d,u,h;let t=(p,f="")=>{if(Array.isArray(p))return p.map(t);if(p&&typeof p=="object")return Object.fromEntries(Object.keys(p).sort().filter(b=>!["severity","segment_space","label_precision_key"].includes(b)).map(b=>[b,t(p[b],b)]));if(f==="fixed")return Vt(null,p);if(/color/i.test(f)&&typeof p=="string"&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(p.trim())){let b=p.trim().slice(1).toLowerCase();return`#${b.length===3?b.split("").map(m=>m+m).join(""):b}`}return p},r=p=>{var f;return JSON.stringify(t({entity:p.entity,name:p.name,icon:(f=p.icon)!=null?f:null,layout:p.layout,scale:{direction:p.scale.direction,...Object.fromEntries(["min","max"].map(b=>[b,{...p.scale[b],fixed_explicit:p.scale[b].fixed_explicit!==!1}]))},bar:p.bar,baseline:p.baseline,formatting:p.formatting,target_marker:p.target_marker,peak_marker:p.peak_marker,floor_marker:p.floor_marker,generic_markers:p.generic_markers}))},n=new Set(e),s=new Map,a=new Map(e.map(p=>[p,r(p)]));for(let p of this._config.entities){let f=r(p),b=[...n].find(m=>a.get(m)===f);b&&(s.set(p,b),n.delete(b))}let o=this._config.entities.filter(p=>!s.has(p));for(let p of o){let f=[...n].filter(m=>m.entity===p.entity),b=o.filter(m=>m.entity===p.entity);f.length!==1||b.length!==1||(s.set(p,f[0]),n.delete(f[0]))}let c=new WeakMap;for(let[p,f]of s)((d=(l=f.layout)==null?void 0:l.label)==null?void 0:d.position)==="left"&&((h=(u=p.layout)==null?void 0:u.label)==null?void 0:h.position)==="left"&&this._leftModeResponsiveHistory.has(f)&&c.set(p,this._leftModeResponsiveHistory.get(f));this._leftModeResponsiveHistory=c}_clearRowActionHandlers(){this._rowActionCleanup.forEach(e=>e()),this._rowActionCleanup=[]}_attachRowActionHandlers(e){this._clearRowActionHandlers(),e.forEach(t=>{var o,c;let r=Number(t.dataset.rowIndex),n=t.dataset.entity,a=$l(t,{resolveAction:l=>{var u;let d=Array.isArray((u=this._actionConfig)==null?void 0:u.entities)?this._actionConfig.entities[r]:null;return Al(this._actionConfig,d,l)},label:(c=(o=t.getAttribute)==null?void 0:o.call(t,"aria-label"))!=null?c:n,dispatchAction:({config:l,action:d})=>{let u={...this._actionConfig,entity:n,[d==="double_tap"?"double_tap_action":`${d}_action`]:l},h=new CustomEvent("hass-action",{bubbles:!0,composed:!0,detail:{config:u,action:d}});this.dispatchEvent(h)}});this._rowActionCleanup.push(a)})}_logDiagnostics(){var r;let e=(r=this._diagnostics)!=null?r:{warnings:[],errors:[]},t=JSON.stringify(e);t!==this._lastDiagnosticsSignature&&(this._lastDiagnosticsSignature=t,e.warnings.forEach(n=>{console.warn(`[sensor-bar-card-plus] ${n.message}`,n)}),e.errors.forEach(n=>{console.warn(`[sensor-bar-card-plus] ${n.message}`,n)}))}normalizeCardConfig(e){return Dr(e)}normalizeEntityConfig(e,t){return Yn(e,t)}normalizeResolvableValue(e,t,r=null){return de(e,t,r)}_looksLikeEntityId(e){return be(e)}_parsePercentLiteral(e){return ht(e)}_getFiniteNumber(e){return J(e)}normalizeStructuredResolvableValue(e,t=null,r=null,n={}){return tt(e,t,r,n)}normalizeBaselineDirectionConfig(e,t=null){return Be(e,t)}normalizeBaselineConfig(e,t){return Ar(e,t)}inferSegmentEndValues(e,t=null){return Ii(e,t)}normalizeSeverityToSegments(e){return gi(e)}_hasResolvableMagnitude(e){return!!e&&(Number.isFinite(this._getFiniteNumber(e.fixed))||Number.isFinite(e.percent))}normalizeGaugeSegments(e){return Mt(e)}normalizeScaleBound(e,t,r,n){return Rr(e,t,r,n)}normalizeScaleConfig(e,t){return $r(e,t)}_fillStyleToColorMode(e){return zn(e)}_colorModeToFillStyle(e){return Gt(e)}_normalizeBarModeConfig(e=null,t=null){return Lt(e,t)}_resolveNormalizedBarMode(e,t,r,n){return Hn(e,t,r,n)}_normalizeGradientStops(e){return Vn(e)}normalizeNeedleConfig(e,t=null){return Un(e,t)}normalizeBarConfig(e,t){return it(e,t)}normalizeLayoutConfig(e,t){return Fr(e,t)}_clampSupportedRowHeight(e){return jn(e)}normalizeFormattingConfig(e,t){return Or(e,t)}normalizeTargetMarkerConfig(e,t){return Rt(e,t)}normalizePeakMarkerConfig(e,t){return Nr(e,t)}_normalizeOptionalEnabled(e){return yi(e)}set hass(e){var s,a;let t=this._hass;this._hass=e,this._syncPaintPresetRegistry();let r=(a=(s=this._config)==null?void 0:s.entities)!=null?a:[],n=r.some(o=>{var c,l;return((c=o.peak_marker)==null?void 0:c.window_entity)||((l=o.floor_marker)==null?void 0:l.window_entity)});if(this._historicalRuntime.setHass(e,n?Jt(r,e):null,this._historicalUpdate),!!this._config.entities){if(!t){this._update(),this._syncSeasonal();return}this._shouldUpdate(t,e)&&this._update(t)}}_resolve(e){var c,l,d,u,h,p,f,b;let t=e!=null&&e._normalized?e:this.normalizeEntityConfig(e,this._config),r=wt((c=this._hass)==null?void 0:c.states,t.entity),n=this._paintPresetEntityBaselinePaints.get(e),s=(l=this._paintPresetEntityTargetAbove.get(e))!=null?l:ri(t.target_above,this._config.target_above,this._paintPresetRegistry),a=(d=this._paintPresetEntityTargetBelow.get(e))!=null?d:ni(t.target_below,this._config.target_below,this._paintPresetRegistry),o=n?{...t.baseline}:t.baseline;if(n)for(let m of["above","below"])Object.prototype.hasOwnProperty.call(n,m)&&(o[m]={...(u=t.baseline)==null?void 0:u[m],paint:n[m]});return{...t,...this._paintPresetEntityPaints.get(e)?{bar:{...t.bar,paint:this._paintPresetEntityPaints.get(e)}}:{},...n?{baseline:o}:{},target_above:s,target_below:a,icon:t.icon===!1?!1:(f=(p=t.icon)!=null?p:(h=r==null?void 0:r.attributes)==null?void 0:h.icon)!=null?f:this._getDefaultEntityIcon(r,t.entity),name:(b=t.name)!=null?b:null}}_refreshPaintPresetResolutions(){var u,h,p,f,b,m,y,v,g,_,w;if(this._paintPresetEntityPaints=new WeakMap,this._paintPresetEntityBaselinePaints=new WeakMap,this._paintPresetEntityTargetAbove=new WeakMap,this._paintPresetEntityTargetBelow=new WeakMap,this._paintPresetDiagnostics=[],this._diagnostics=(u=this._baseDiagnostics)!=null?u:{warnings:[],errors:[]},!this._config)return;let e=this._paintPresetAuthoringDiagnostics(),t=ut(this._config.bar.paint),r=(h=this._config.entities)!=null?h:[],n=Xi(this._config.baseline,null,this._paintPresetRegistry),s=ri(this._config.target_above,null,this._paintPresetRegistry),a=ni(this._config.target_below,null,this._paintPresetRegistry),o=n.diagnostics.map(k=>({...k,path:`baseline.${k.path}`,entity:null}));o.push(...s.diagnostics.map(k=>({...k,path:`target.when_above.${k.path}`,entity:null}))),o.push(...a.diagnostics.map(k=>({...k,path:`target.when_below.${k.path}`,entity:null})));let c=(p=this._baseDiagnostics)!=null?p:{warnings:[],errors:[]};if(!Object.prototype.hasOwnProperty.call(t,"preset")&&!r.some(k=>{var x;return Object.prototype.hasOwnProperty.call(ut((x=k.bar)==null?void 0:x.paint),"preset")})&&!Object.keys(n.paints).length&&!o.length&&((b=(f=this._config.target_above)==null?void 0:f.paint)==null?void 0:b.preset)===void 0&&((y=(m=this._config.target_below)==null?void 0:m.paint)==null?void 0:y.preset)===void 0&&!r.some(k=>{var x,C;return((C=(x=k.target_above)==null?void 0:x.paint)==null?void 0:C.preset)!==void 0})&&!r.some(k=>{var x,C;return((C=(x=k.target_below)==null?void 0:x.paint)==null?void 0:C.preset)!==void 0})&&!r.some(k=>["above","below"].some(x=>{var C,S,T;return((T=(S=(C=k.baseline)==null?void 0:C[x])==null?void 0:S.paint)==null?void 0:T.preset)!==void 0}))){this._paintPresetDiagnostics=e,this._diagnostics={...c,warnings:[...(v=c.warnings)!=null?v:[],...e]};return}let l=Object.prototype.hasOwnProperty.call(t,"preset"),d=l?ii({inheritedPaint:this._config.bar.paint,paint:{},registry:this._paintPresetRegistry}):{paint:this._config.bar.paint,diagnostics:[]};o.push(...d.diagnostics.map(k=>({...k,path:`bar.${k.path}`})));for(let k of r){let x=ri(k.target_above,this._config.target_above,this._paintPresetRegistry);this._paintPresetEntityTargetAbove.set(k,x),o.push(...x.diagnostics.map(P=>({...P,path:`entities.${k.entity}.target.when_above.${P.path}`,entity:k.entity})));let C=ni(k.target_below,this._config.target_below,this._paintPresetRegistry);this._paintPresetEntityTargetBelow.set(k,C),o.push(...C.diagnostics.map(P=>({...P,path:`entities.${k.entity}.target.when_below.${P.path}`,entity:k.entity})));let S=Xi(k.baseline,this._config.baseline,this._paintPresetRegistry);Object.keys(S.paints).length&&this._paintPresetEntityBaselinePaints.set(k,S.paints),o.push(...S.diagnostics.map(P=>({...P,path:`entities.${k.entity}.baseline.${P.path}`,entity:k.entity})));let T=ut((g=k.bar)==null?void 0:g.paint);if(!l&&!Object.prototype.hasOwnProperty.call(T,"preset"))continue;let M=Ft((_=k.bar)==null?void 0:_.paint,this._config.bar.paint,this._paintPresetRegistry);this._paintPresetEntityPaints.set(k,M.paint),o.push(...M.diagnostics.map(P=>({...P,path:`entities.${k.entity}.bar.${P.path}`,entity:k.entity})))}this._paintPresetDiagnostics=[...e,...o],this._diagnostics={...c,warnings:[...(w=c.warnings)!=null?w:[],...e,...o.map(k=>{var x;return{...k,message:`${k.code}: ${(x=k.reference)!=null?x:"paint"}`}})]}}_paintPresetAuthoringDiagnostics(){var n,s;let e=(n=this._actionConfig)==null?void 0:n.preset_library,t=e&&typeof e=="object"&&!Array.isArray(e)?e.paint:null,r=(s=this._paintPresetRegistry)==null?void 0:s.conflicts;return!t||typeof t!="object"||Array.isArray(t)||!r||typeof r!="object"||Array.isArray(r)?[]:Object.keys(t).filter(a=>Object.hasOwn(r,a)&&Number.isInteger(r[a])&&r[a]>1).map(a=>({code:"paint_preset_duplicate_definition",severity:"warning",path:`preset_library.paint.${a}`,area:"Shared Paint Presets",reference:a,ownerCount:r[a],message:`Paint preset "${a}" is defined by ${r[a]} Cards in this dashboard. Rename or remove this definition so only one Card defines it.`}))}_syncPaintPresetRegistry(){var s,a,o;let e=Array.isArray((s=this._actionConfig)==null?void 0:s.entities)?this._actionConfig.entities:[],t=Zi(this._actionConfig)||e.some(Zi),r=Object.hasOwn((a=this._actionConfig)!=null?a:{},"preset_library"),n=this._seasonalNeedsDashboardRegistry();if(!this.isConnected||!((o=this._hass)!=null&&o.connection)||!(t||r||n)){this._paintPresetHandle&&(ei(this),this._refreshPaintPresetResolutions());return}cn(this,()=>{var c;this._refreshPaintPresetResolutions(),this._logDiagnostics(),this._syncSeasonal(),(c=this._config)!=null&&c.entities&&this._hass?this._update():this._syncUniversalMessages()})}_seasonalNeedsDashboardRegistry(){let e=this._actionConfig;return e?Object.hasOwn(e,"dashboard_settings")||!mi(e)?!0:Ve(e.easter_eggs)===null:!1}_seasonalDashboardSnapshot(){var t,r,n,s;let e=(t=this._paintPresetRegistry)!=null?t:{};return{status:this._paintPresetHandle?(r=e.status)!=null?r:"loading":"unavailable",settings:(n=e.dashboardSettings)!=null?n:{},settingConflicts:(s=e.dashboardSettingConflicts)!=null?s:{}}}_ensureSeasonalEngine(){var e,t,r;return this._seasonalEngine||(this._seasonalEngine=new vn({getConfig:()=>{var n;return(n=this._config)!=null?n:{}},getDashboard:()=>this._seasonalDashboardSnapshot(),getHost:()=>{var n,s,a;return(a=(s=(n=this.shadowRoot)==null?void 0:n.querySelector)==null?void 0:s.call(n,"ha-card"))!=null?a:null},getDimensions:()=>{var s,a,o,c,l,d;let n=(c=(o=(a=(s=this.shadowRoot)==null?void 0:s.querySelector)==null?void 0:a.call(s,"ha-card"))==null?void 0:o.getBoundingClientRect)==null?void 0:c.call(o);return{width:(l=n==null?void 0:n.width)!=null?l:0,height:(d=n==null?void 0:n.height)!=null?d:0}},document:(e=this.ownerDocument)!=null?e:globalThis.document,window:(r=(t=this.ownerDocument)==null?void 0:t.defaultView)!=null?r:globalThis.window})),this._seasonalEngine}_syncSeasonal(){var t;if(!this.isConnected||!this._hass||!this._config)return;if(mi(this._config)&&Ve(this._config.easter_eggs)==="never"){(t=this._seasonalEngine)==null||t.destroy();return}this._ensureSeasonalEngine().sync()}_seasonalDiagnostics(){var n,s,a;let e=[],t=Number((s=(n=this._paintPresetRegistry)==null?void 0:n.dashboardSettingConflicts)==null?void 0:s.easter_eggs),r=(a=this._actionConfig)==null?void 0:a.dashboard_settings;return Number.isInteger(t)&&t>1&&r&&typeof r=="object"&&!Array.isArray(r)&&Object.hasOwn(r,"easter_eggs")&&e.push({code:"dashboard_settings.easter_eggs_duplicate_definition",severity:"warning",path:"dashboard_settings.easter_eggs",area:"Seasonal decorations",reference:"easter_eggs",ownerCount:t,message:`dashboard_settings.easter_eggs is defined by ${t} Cards in this dashboard and is ignored. Cards without an explicit easter_eggs value use the built-in random mode.`}),e}_getDefaultEntityIcon(e,t=""){var a,o,c;let r=String((o=(a=e==null?void 0:e.attributes)==null?void 0:a.device_class)!=null?o:"").trim();if(r){let l={apparent_power:"mdi:flash",battery:"mdi:battery",carbon_dioxide:"mdi:molecule-co2",current:"mdi:current-ac",energy:"mdi:lightning-bolt",gas:"mdi:meter-gas",humidity:"mdi:water-percent",monetary:"mdi:cash",power:"mdi:flash",pressure:"mdi:gauge",temperature:"mdi:thermometer",voltage:"mdi:sine-wave",water:"mdi:water",weight:"mdi:weight",wind_speed:"mdi:weather-windy"};if(l[r])return l[r]}let n=String(t||"").split(".")[0];return(c={sensor:"mdi:eye",binary_sensor:"mdi:radiobox-marked",switch:"mdi:toggle-switch-variant",light:"mdi:lightbulb"}[n])!=null?c:null}_shouldUpdate(e,t){var r,n,s,a,o,c,l,d,u,h,p,f,b;if(!this._config||!this._config.entities||((r=e==null?void 0:e.locale)==null?void 0:r.number_format)!==((n=t==null?void 0:t.locale)==null?void 0:n.number_format)||((s=e==null?void 0:e.locale)==null?void 0:s.language)!==((a=t==null?void 0:t.locale)==null?void 0:a.language))return!0;for(let m of this._config.entities){let y=this._resolve(m),v=[m.entity,(c=(o=y.scale)==null?void 0:o.min)==null?void 0:c.entity,(d=(l=y.scale)==null?void 0:l.max)==null?void 0:d.entity,(h=(u=y.baseline)==null?void 0:u.at)==null?void 0:h.entity,...Za(y),(p=y.peak_marker)==null?void 0:p.window_entity,(f=y.floor_marker)==null?void 0:f.window_entity,...((b=y.generic_markers)!=null?b:[]).filter(g=>g.accepted).flatMap(g=>{var _,w;return[(_=g.source)==null?void 0:_.entity,(w=g.label)==null?void 0:w.entity]})].filter(Boolean);for(let g of v){let _=wt(e==null?void 0:e.states,g),w=wt(t==null?void 0:t.states,g);if(_!==w)return!0}}return!1}_setStyleIfChanged(e,t,r){return _e(e,t,r)}_setStyleTextIfChanged(e,t){return Qr(e,t)}_setTextIfChanged(e,t){var n;if(!e)return!1;let r=t==null?"":String(t);return((n=e.textContent)!=null?n:"")===r?!1:(e.textContent=r,!0)}_setDatasetIfChanged(e,t,r){return Ke(e,t,r)}_setClassNameIfChanged(e,t){return en(e,t)}_repositionAllTargetLabels(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".row[data-entity]").forEach(e=>{this._positionTargetLabel(e),this._positionMarkerValueLabel(e,".peak-value-label",".peak-marker"),this._positionMarkerValueLabel(e,".floor-value-label",".floor-marker"),this._positionGenericMarkerLabels(e)})}_positionGenericMarkerLabels(e){var t,r;((r=(t=e.querySelectorAll)==null?void 0:t.call(e,".generic-value-label[data-marker-id]"))!=null?r:[]).forEach(n=>{let s=n.dataset.markerId;this._positionMarkerValueLabel(e,`.generic-value-label[data-marker-id="${s}"]`,`.generic-marker[data-marker-id="${s}"]`)})}_positionTargetLabel(e){for(let t of e.querySelectorAll(".target-value-label[data-marker-id]")){let r=t.dataset.markerId;this._positionMarkerValueLabel(e,`.target-value-label[data-marker-id="${r}"]`,`.target-marker[data-marker-id="${r}"]`)}}_getMarkerLabel(e){var n;let t=e==null?void 0:e.closest(".row");if(!t)return null;if(e.matches(".generic-marker[data-marker-id]")){let s=e.dataset.markerId;return(n=[...t.querySelectorAll(".generic-value-label[data-marker-id]")].find(a=>a.dataset.markerId===s))!=null?n:null}let r=e.matches(".target-marker")?`.target-value-label[data-marker-id="${e.dataset.markerId}"]`:e.matches(".peak-marker")?".peak-value-label":e.matches(".floor-marker")?".floor-value-label":null;return r?t.querySelector(r):null}_getGenericMarkerForLabel(e){var n,s;let t=e==null?void 0:e.closest(".row"),r=(n=e==null?void 0:e.dataset)==null?void 0:n.markerId;return!t||!r?null:(s=[...t.querySelectorAll(".generic-marker[data-marker-id]")].find(a=>a.dataset.markerId===r))!=null?s:null}_setMarkerHover(e){var r;let t=this._getMarkerLabel(e);if(!t||e.style.display==="none"||getComputedStyle(t).visibility!=="visible"){this._clearMarkerHover(e);return}((r=this._markerHover)==null?void 0:r.label)!==t&&(this._clearMarkerHover(),t.dataset.markerHovered="true",this._markerHover={marker:e,label:t})}_clearMarkerHover(e=null){!this._markerHover||e&&this._markerHover.marker!==e||(delete this._markerHover.label.dataset.markerHovered,this._markerHover=null)}_handleMarkerPointerOver(e){var n,s,a;if(e.pointerType==="touch")return;let t=(s=(n=e.target)==null?void 0:n.closest)==null?void 0:s.call(n,'.generic-value-label[data-show-marker="false"], .generic-marker, .target-marker, .peak-marker, .floor-marker'),r=(a=t==null?void 0:t.matches)!=null&&a.call(t,".generic-value-label")?this._getGenericMarkerForLabel(t):t;r&&this._setMarkerHover(r)}_handleMarkerPointerOut(e){var n,s;if(e.pointerType==="touch")return;let t=(s=(n=e.target)==null?void 0:n.closest)==null?void 0:s.call(n,'.generic-value-label[data-show-marker="false"], .generic-marker, .target-marker, .peak-marker, .floor-marker');if(!t||t.contains(e.relatedTarget))return;let r=t.matches(".generic-value-label")?this._getGenericMarkerForLabel(t):t;r&&this._clearMarkerHover(r)}_positionMarkerValueLabel(e,t,r){let n=e.querySelector(".bar-track"),s=e.querySelector(t),a=e.querySelector(r);if(!s)return;if(!n||!a){this._setStyleIfChanged(s,"visibility","hidden");return}if(a.style.display==="none"||!s.textContent.trim()){this._setStyleIfChanged(s,"visibility","hidden");return}let o=n.getBoundingClientRect(),c=Math.max(0,Math.floor(o.width-4));this._setStyleIfChanged(s,"maxWidth",`${c}px`);let l=s.getBoundingClientRect(),d=parseFloat(a.style.left);if(!Number.isFinite(d)||o.width<=0||l.width<=0||c<=10){this._setStyleIfChanged(s,"visibility","hidden");return}let u=d/100*o.width,h=l.width/2,p=Math.max(h,Math.min(o.width-h,u));this._setStyleIfChanged(s,"left",`${p}px`),this._setStyleIfChanged(s,"transform","translateX(-50%)"),this._setStyleIfChanged(s,"visibility","visible")}_getEntityNumericValue(e){return Ht(this._hass,e)}_getNumericValue(e,t=null){return Vt(this._hass,e,t)}_resolvePercentValue(e,t,r){return Jn(e,t,r)}_getNormalizedResolvableNumericValue(e,t=null,r=null){return ot(this._hass,e,t,r)}_hexToRgb(e){return bt(e)}_getSeverityInterpolationStops(e,t=0,r=100){return Yo(e,t,r)}_getSeverityBandGradientCss(e,t=0,r=100){return Xo(e,t,r)}_getSoftBandBlendWidthPct(){return jr()}_pushGradientColorStop(e,t,r){return lt(e,t,r)}_getSoftBandGradientStops(e,t=0,r=100){return Jo(e,t,r)}_getSoftBandGradientCss(e,t=0,r=100){return Qo(e,t,r)}_resolveSegmentBoundaryPct(e,t,r){return Ai(e,t,r)}_getEffectiveFillStyle(e){return el(e)}_segmentsNeedBoundaryResolution(e){return Kr(e)}_getSegmentsForRendering(e,t=0,r=100){return tl(e,t,r)}_getColor(e,t,r=0,n=100){return ds(e,t,r,n)}_buildFullScaleGradientStyle(e){return Zr(e)}_getGradientInterpolationStops(e,t=0,r=100){return il(e,t,r)}_rgbToCss(e){return Yr(e)}_buildSolidGradientStyle(e){return $i(e)}_getBasePaintGradient(e,t,r=0,n=100){return us(e,t,r,n)}_getOverlayGradient(e,t,r){return Xr(e,t,r)}_toScalePct(e,t,r){return pt(e,t,r)}_getRevealTransitionDuration(e,t){return Jr(e,t)}_resolveBaselinePct(e,t,r){var s,a;if(((s=e.baseline)==null?void 0:s.enabled)===!1)return null;let n=this._getNormalizedResolvableNumericValue((a=e.baseline)==null?void 0:a.at,t,r);return Number.isFinite(n)?this._toScalePct(n,t,r):null}_formatNumericDisplay(e,t=null){var r;return ft(e,t,(r=this._hass)==null?void 0:r.locale)}_getNormalizedPercent(e,t=null){return hs(e,t)}_getEndpointSemantics(e){return ps(e)}_getRevealCornerRadii(e){return fs(e)}_getAboveTargetOverlayInterval(e=null){return bs(e)}_getAboveTargetLayerGeometry(e=null){return ms(e)}_getFullScalePaintStyle(e,t,r=null,n=null,s=0,a=100){return nl(e,t,r,n,s,a)}_getRevealShapeStyle(e,t){return ys(e,t)}_getStaticLayerRevealStyle(e){return At(e)}_getFillPaintLayers(e,t,r,n,s=null,a=null,o=0,c=100){return gs(e,t,r,n,s,a,o,c)}_getFillRenderState(e,t,r,n,s=null,a=null,o=0,c=100,l=!1){return vs(e,t,r,n,s,a,o,c,l)}_getNeedleRenderState(e,t,r=0,n=100,s=null){return sl(e,t,r,n,s)}_ensureBaseDom(){if(!this._baseDomReady){if(this.shadowRoot.querySelector("ha-card")){this._baseDomReady=!0;return}this.shadowRoot.innerHTML=`
      <style>
        :host {
          display: block;
          font-family: 'Segoe UI', system-ui, sans-serif;
          position: relative;
          z-index: 0;
          isolation: isolate;
        }

        ha-card {
          display: block;
          background: var(--card-background-color, #fff);
          border-radius: 12px;
          box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,0.08));
          overflow: hidden;
          padding: 16px;
          box-sizing: border-box;
        }
        .card {
          --sbcp-main-gap: 8px;
          --sbcp-icon-width: 28px;
          --sbcp-above-gap: 10px;
          --sbcp-left-label-share: 25%;
          --sbcp-value-width: 60px;
          --sbcp-bar-min-width: 56px;
          --sbcp-target-label-font-size: 12px;
          --sbcp-marker-label-lane-size: 15px;
          --sbcp-inline-label-padding-x: 8px;
          --sbcp-inline-label-padding-y: 2px;
          --sbcp-inline-label-font-size: 12px;
          min-width: 0;
        }
        .card[data-compact="compact"] {
          --sbcp-main-gap: 6px;
          --sbcp-icon-width: 26px;
          --sbcp-above-gap: 8px;
          --sbcp-left-label-share: 22%;
          --sbcp-value-width: 54px;
          --sbcp-bar-min-width: 52px;
          --sbcp-target-label-font-size: 11px;
          --sbcp-inline-label-padding-x: 7px;
          --sbcp-inline-label-font-size: 11px;
        }
        .card[data-compact="tight"] {
          --sbcp-main-gap: 5px;
          --sbcp-icon-width: 24px;
          --sbcp-above-gap: 6px;
          --sbcp-left-label-share: 19%;
          --sbcp-value-width: 50px;
          --sbcp-bar-min-width: 48px;
          --sbcp-target-label-font-size: 11px;
          --sbcp-inline-label-padding-x: 6px;
          --sbcp-inline-label-font-size: 11px;
        }
        .card[data-compact="dense"] {
          --sbcp-main-gap: 4px;
          --sbcp-icon-width: 23px;
          --sbcp-above-gap: 5px;
          --sbcp-left-label-share: 16%;
          --sbcp-value-width: 46px;
          --sbcp-bar-min-width: 44px;
          --sbcp-target-label-font-size: 10px;
          --sbcp-inline-label-padding-x: 5px;
          --sbcp-inline-label-font-size: 10px;
        }
        .card[data-compact="compressed"] {
          --sbcp-main-gap: 4px;
          --sbcp-icon-width: 22px;
          --sbcp-above-gap: 4px;
          --sbcp-left-label-share: 14%;
          --sbcp-value-width: 42px;
          --sbcp-bar-min-width: 40px;
          --sbcp-target-label-font-size: 10px;
          --sbcp-inline-label-padding-x: 5px;
          --sbcp-inline-label-font-size: 10px;
        }
        .card-title {
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--secondary-text-color, #888);
          margin-bottom: 14px;
        }
        .row {
          position: relative;
          margin-bottom: 10px;
          cursor: pointer;
          border-radius: 8px;
          padding: 2px 4px;
        }
        .row:last-child { margin-bottom: 0; }
        .row[data-marker-label-lane-below="true"]:not(:last-child) {
          margin-bottom: calc(10px + max(0px, var(--sbcp-marker-label-lane-size) - 12px));
        }
        /* Facing configured lanes overlap by 9px at the approved offsets; 10px leaves a 1px gap. */
        .row[data-marker-label-lane-below="true"]:has(+ .row[data-marker-label-lane-above="true"]) {
          margin-bottom: calc(10px + max(0px, var(--sbcp-marker-label-lane-size) - 12px) + 10px);
        }
        .row-stack {
          --sbcp-row-height: 38px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .row-stack[data-top-value="true"] .main-line.left-mode .value-right {
          display: none;
        }
        .top-right-value {
          display: none;
          align-self: flex-end;
          align-items: center;
          justify-content: flex-end;
          max-width: 100%;
          min-width: 0;
          font-size: 13px;
          font-weight: 600;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
          text-align: right;
          line-height: 1.1;
          margin-bottom: 1px;
        }
        .top-right-value[data-active="true"] {
          display: flex;
        }
        .above-line,
        .hero-line,
        .top-right-value {
          position: relative;
          z-index: 10;
        }
        .row:hover .bar-track { filter: brightness(0.95); transition: filter 0.15s; }
        .main-line {
          display: flex;
          align-items: center;
          gap: var(--sbcp-main-gap);
          min-width: 0;
        }
        .row[data-marker-label-lane-above="true"] .main-line:not(.hero-mode) {
          margin-top: var(--sbcp-target-label-font-size);
        }
        .main-line[data-row-density="tight"] {
          gap: calc(var(--sbcp-main-gap) - 1px);
        }
        .main-line[data-row-density="dense"] {
          gap: calc(var(--sbcp-main-gap) - 2px);
        }
        .main-line[data-row-density="compressed"] {
          gap: calc(var(--sbcp-main-gap) - 2px);
        }
        .main-line:not(.left-mode)[data-row-density="compact"] {
          --sbcp-value-width: 52px;
        }
        .main-line:not(.left-mode)[data-row-density="tight"] {
          --sbcp-value-width: 48px;
        }
        .main-line:not(.left-mode)[data-row-density="dense"] {
          --sbcp-value-width: 44px;
        }
        .main-line:not(.left-mode)[data-row-density="compressed"] {
          --sbcp-value-width: 40px;
        }
        .main-line.off-mode[data-row-density="compressed"] .icon-wrap,
        .main-line.above-mode[data-row-density="compressed"] .icon-wrap {
          display: none;
        }
        .main-line.left-mode[data-hide-left-icon="true"] .icon-wrap,
        .main-line.above-mode[data-hide-above-icon="true"] .icon-wrap,
        .main-line.inside-mode[data-hide-inside-icon="true"] .icon-wrap,
        .main-line.inside-mode[data-priority-hide-inside-icon="true"] .icon-wrap,
        .main-line.off-mode[data-hide-off-icon="true"] .icon-wrap {
          display: none;
        }
        .main-line.left-mode[data-left-density="normal"] {
          --sbcp-left-label-share: 25%;
          --sbcp-value-width: 58px;
        }
        .main-line.left-mode[data-left-density="compact"] {
          --sbcp-left-label-share: 22%;
          --sbcp-value-width: 53px;
        }
        .main-line.left-mode[data-left-density="tight"] {
          --sbcp-left-label-share: 19%;
          --sbcp-value-width: 49px;
        }
        .main-line.left-mode[data-left-density="dense"] {
          --sbcp-left-label-share: 16%;
          --sbcp-value-width: 46px;
        }
        .main-line.left-mode[data-left-density="compressed"] {
          --sbcp-left-label-share: 14%;
          --sbcp-value-width: 42px;
        }
        .icon-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: var(--sbcp-icon-width);
          height: var(--sbcp-row-height);
          min-height: var(--sbcp-row-height);
          color: var(--primary-text-color, #333);
          line-height: 1;
        }
        ha-icon {
          --mdc-icon-size: 20px;
          display: block;
        }
        .label-left {
          position: relative;
          z-index: 10;
          flex: 1 1 auto;
          height: var(--sbcp-row-height);
          min-width: 0;
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text-color, #333);
          display: flex;
          align-items: center;
        }
        .label-left[data-hidden="true"],
        .label-left[data-priority-hidden="true"] {
          display: none;
        }
        .label-left-text {
          display: block;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .bar-wrap {
          flex: 1 1 var(--sbcp-bar-min-width);
          min-width: var(--sbcp-bar-min-width);
          position: relative;
        }
${cr}
${ur('.row[data-bar-animated="false"]')}

        .bar-inner-label {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 0 6px;
          pointer-events: none;
          z-index: 10;
        }
        .bar-inner-label[data-inside-density="compact"] {
          gap: 5px;
          padding: 0 5px;
        }
        .bar-inner-label[data-inside-density="tight"] {
          gap: 4px;
          padding: 0 4px;
        }
        .bar-inner-label[data-inside-density="dense"] {
          gap: 0;
          padding: 0 4px;
          justify-content: flex-end;
        }
        .bar-inner-label[data-inside-density="compressed"] {
          gap: 0;
          padding: 0 4px;
          justify-content: flex-end;
        }
        .bar-inner-label > span {
          background: rgba(0,0,0,0.35);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          color: #fff;
          font-size: var(--sbcp-inline-label-font-size);
          font-weight: 600;
          white-space: nowrap;
          padding: var(--sbcp-inline-label-padding-y) var(--sbcp-inline-label-padding-x);
          border-radius: 20px;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bar-inner-label .inside-name {
          flex: 0 1 auto;
          width: fit-content;
          max-width: 60%;
          display: inline-block;
        }
        .bar-inner-label[data-inside-density="compact"] .inside-name {
          max-width: 56%;
        }
        .bar-inner-label[data-inside-density="tight"] .inside-name {
          max-width: 48%;
        }
        .bar-inner-label[data-hide-name="true"] .inside-name,
        .bar-inner-label[data-priority-hide-name="true"] .inside-name {
          display: none;
        }
        .bar-inner-label .inside-value {
          flex: 0 0 auto;
          min-width: 0;
          max-width: 100%;
          display: inline-flex;
          align-items: baseline;
        }
        .bar-inner-label .inside-value[data-hide-value="true"] {
          display: none;
        }
        .bar-inner-label[data-value-fit="compact"] {
          padding: 0 2px;
        }
        .bar-inner-label .inside-value[data-value-fit="compact"] {
          padding-left: 2px;
          padding-right: 2px;
        }
        .main-line.inside-mode[data-hide-inside-icon="true"] .bar-inner-label .inside-value,
        .main-line.inside-mode[data-priority-hide-inside-icon="true"] .bar-inner-label .inside-value,
        .bar-inner-label[data-hide-name="true"] .inside-value,
        .bar-inner-label[data-priority-hide-name="true"] .inside-value {
          max-width: 100%;
        }
        .bar-inner-label[data-inside-density="dense"] .inside-value,
        .bar-inner-label[data-inside-density="compressed"] .inside-value {
          max-width: 100%;
        }
        .bar-inner-label .inside-value-text {
          display: inline-flex;
          align-items: baseline;
          gap: 0;
          max-width: 100%;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          background: transparent;
          padding: 0;
          border-radius: 0;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
        .bar-inner-label .inside-value-text.has-unit {
          gap: 2px;
        }
        .bar-inner-label .inside-value-text.tight-unit {
          gap: 0;
        }
        .bar-inner-label .inside-number {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          background: transparent;
          padding: 0;
          border-radius: 0;
        }
        .bar-inner-label .inside-unit {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
          font-size: 11px;
          font-weight: 400;
          color: rgba(255, 255, 255, 0.72);
          background: transparent;
          padding: 0;
          border-radius: 0;
        }
        .target-value-label {
          position: absolute;
          top: 100%;
          margin-top: 2px;
          font-size: var(--sbcp-target-label-font-size);
          line-height: 1;
          color: var(--marker-color, var(--secondary-text-color, #888));
          text-shadow:
            0 0 0.6px var(--marker-contrast-color),
            0 0 1.2px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent);
          background-color: var(--card-background-color, #fff);
          padding: 0 2px;
          border: 0;
          border-radius: 2px;
          box-shadow: none;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          box-sizing: border-box;
          pointer-events: none;
          z-index: 8;
          visibility: hidden;
        }
        .peak-value-label,
        .floor-value-label,
        .generic-value-label {
          position: absolute;
          font-size: var(--sbcp-target-label-font-size);
          line-height: 1;
          color: var(--marker-color, var(--secondary-text-color, #888));
          text-shadow:
            0 0 0.6px var(--marker-contrast-color),
            0 0 1.2px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent);
          background-color: var(--card-background-color, #fff);
          padding: 0 2px;
          border: 0;
          border-radius: 2px;
          box-shadow: none;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          box-sizing: border-box;
          pointer-events: none;
          z-index: 8;
          visibility: hidden;
        }
        .generic-value-label[data-show-marker="false"] {
          pointer-events: auto;
          cursor: pointer;
        }
        .peak-value-label {
          bottom: 100%;
          margin-bottom: 1px;
        }
        .floor-value-label {
          top: 100%;
          margin-top: 2px;
        }
        .generic-value-label[data-lane="above"] {
          bottom: 100%;
          margin-bottom: 1px;
        }
        .generic-value-label[data-lane="below"] {
          top: 100%;
          margin-top: 2px;
        }
        .target-value-label[data-marker-hovered="true"],
        .peak-value-label[data-marker-hovered="true"],
        .floor-value-label[data-marker-hovered="true"],
        .generic-value-label[data-marker-hovered="true"] {
          z-index: 11;
        }
        .above-line {
          display: grid;
          grid-template-columns: var(--sbcp-icon-width) minmax(0, 1fr);
          column-gap: var(--sbcp-main-gap);
          min-width: 0;
          align-items: flex-end;
        }
        .above-line[data-hide-above-icon="true"],
        .above-line[data-above-density="compressed"] {
          grid-template-columns: minmax(0, 1fr);
        }
        .above-bar-label[data-hide-name="true"] .above-bar-label-name,
        .above-bar-label[data-priority-hide-name="true"] .above-bar-label-name,
        .above-line[data-above-density="compressed"] .above-icon-spacer {
          display: none;
        }
        .above-line[data-hide-above-icon="true"] .above-icon-spacer {
          display: none;
        }
        .above-icon-spacer {
          width: var(--sbcp-icon-width);
          min-width: 0;
        }
        .above-bar-label {
          flex: 1;
          min-width: 0;
          display: flex;
          justify-content: flex-start;
          align-items: center;
          gap: var(--sbcp-main-gap);
          margin-bottom: 2px;
          min-height: 16px;
        }
        .above-bar-label[data-hide-name="true"],
        .above-bar-label[data-priority-hide-name="true"] {
          gap: 0;
        }
        .above-bar-label-name {
          flex: 1 1 auto;
          min-width: 0;
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text-color, #333);
          line-height: 1.15;
        }
        .above-bar-label-value {
          flex: 0 0 auto;
          margin-left: auto;
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          text-align: right;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          font-size: 13px;
          font-weight: 600;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
        }
        .hero-line {
          --sbcp-hero-min-value-size: 10px;
          --sbcp-hero-base-size: 84px;
          --sbcp-hero-compact-size: clamp(50px, calc(var(--sbcp-hero-base-size) * 0.89), 100px);
          --sbcp-hero-tight-size: clamp(42px, calc(var(--sbcp-hero-base-size) * 0.75), 84px);
          --sbcp-hero-dense-size: clamp(29px, calc(var(--sbcp-hero-base-size) * 0.52), 58px);
          --sbcp-hero-compressed-size: clamp(21px, calc(var(--sbcp-hero-base-size) * 0.38), 43px);
          --sbcp-hero-xs-size: clamp(15px, calc(var(--sbcp-hero-base-size) * 0.26), 29px);
          --sbcp-hero-fit-tight-size: clamp(15px, calc(var(--sbcp-hero-base-size) * 0.26), 29px);
          --sbcp-hero-fit-minimum-size: 12px;
          min-width: 0;
          margin-bottom: 0;
        }

        .hero-line[data-hero-size="small"] {
          --sbcp-hero-base-size: 56px;
        }

        .hero-line[data-hero-size="large"] {
          --sbcp-hero-base-size: 112px;
        }
        .hero-header {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, auto);
          align-items: baseline;
          column-gap: var(--sbcp-main-gap);
          min-width: 0;
          overflow: hidden;
          margin-bottom: clamp(2px, calc(var(--sbcp-row-height) * 0.08), 4px);
        }
        .row[data-marker-label-lane-above="true"] .hero-header {
          margin-bottom: calc(clamp(2px, calc(var(--sbcp-row-height) * 0.08), 4px) + 4px);
        }
        .row[data-marker-label-lane-above="false"] .hero-header {
          margin-bottom: 0;
        }
        .hero-header[data-hide-name="true"] .hero-label,
        .hero-header[data-priority-hide-name="true"] .hero-label {
          display: none;
        }
        .hero-header[data-hide-name="true"],
        .hero-header[data-priority-hide-name="true"] {
          grid-template-columns: minmax(0, 1fr);
        }
        .hero-header[data-hide-name="true"] .hero-value,
        .hero-header[data-priority-hide-name="true"] .hero-value {
          grid-column: 1 / -1;
          justify-self: stretch;
          width: 100%;
        }
        .hero-label {
          min-width: 0;
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text-color, #333);
          line-height: 1.15;
        }
        .hero-value {
          min-width: 0;
          max-width: 100%;
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          justify-self: end;
          overflow: hidden;
          font-size: var(--sbcp-hero-base-size);
          font-weight: 700;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
          line-height: 0.95;
          text-align: right;
        }

        .hero-line[data-hero-density="compact"] .hero-value {
          font-size: var(--sbcp-hero-compact-size);
        }
        .hero-line[data-hero-density="tight"] .hero-value {
          font-size: var(--sbcp-hero-tight-size);
        }
        .hero-line[data-hero-density="dense"] .hero-value {
          font-size: var(--sbcp-hero-dense-size);
        }
        .hero-line[data-hero-density="compressed"] .hero-value {
          font-size: var(--sbcp-hero-compressed-size);
        }
        .hero-line[data-hero-density="xs"] .hero-value {
          font-size: var(--sbcp-hero-xs-size);
        }
        .hero-line[data-hero-value-fit="tight"] .hero-value {
          font-size: var(--sbcp-hero-fit-tight-size);
        }
        .hero-line[data-hero-value-fit="minimum"] .hero-value {
          font-size: var(--sbcp-hero-fit-minimum-size);
        }
        .hero-line[data-hero-value-fit="hidden"] .hero-value {
          display: none;
        }
        .hero-line[data-hide-hero-unit="true"] .hero-value .unit-group {
          display: none;
        }
        .hero-value .value-right-text {
          display: inline-flex;
          flex: 1 1 auto;
          justify-content: flex-end;
          gap: 4px;
          align-items: baseline;
          width: 100%;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
        }
        .hero-value .value-right-text.tight-unit {
          gap: 2px;
        }
        .hero-value .value-right-number {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
          line-height: 0.95;
        }
        .hero-value .unit-group {
          flex: 0 0 auto;
          align-self: baseline;
          line-height: 1;
          overflow: visible;
          text-overflow: clip;
        }
        .hero-value .unit {
          font-size: clamp(10px, 0.42em, 16px);
          font-weight: 500;
          color: var(--secondary-text-color, #888);
          line-height: 1;
          overflow: visible;
          text-overflow: clip;
        }
${dr}
        .value-right {
          position: relative;
          z-index: 10;
          --sbcp-value-extra-width: 0px;
          flex: 0 0 calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          width: calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          min-width: calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          max-width: calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          height: var(--sbcp-row-height);
          text-align: right;
          font-size: 13px;
          font-weight: 600;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
          display: flex;
          align-items: center;
          justify-content: flex-end;
          overflow: hidden;
          box-sizing: border-box;
          padding-right: 1px;
          min-width: 0;
        }
        .value-right-text {
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          gap: 0;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
        }
        .main-line.off-mode .value-right {
          flex-shrink: 1;
        }
        .value-right-text.has-unit {
          gap: 2px;
        }
        .value-right-text.tight-unit {
          gap: 0;
        }
        .value-right-number {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          line-height: 1.1;
        }
        .value-right .unit-group,
        .top-right-value .unit-group,
        .above-bar-label-value .unit-group {
          flex: 0 1 auto;
          display: inline-flex;
          align-items: baseline;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          line-height: 1.1;
        }
        .value-right .unit,
        .top-right-value .unit,
        .above-bar-label-value .unit {
          flex: 0 1 auto;
          min-width: 0;
          display: inline-block;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
          font-size: 11px;
          font-weight: 400;
          color: var(--secondary-text-color, #888);
          line-height: 1.1;
        }
        .measure-layer {
          position: fixed;
          left: -9999px;
          top: -9999px;
          visibility: hidden;
          pointer-events: none;
          white-space: nowrap;
        }
        ${pr}
        ${Nl}
      </style>

      <ha-card>
        <div class="card">
          <div class="card-title" style="display:none;"></div>
          <div class="rows"></div>
          ${fr()}
          <div class="measure-layer"></div>
        </div>
      </ha-card>
    `,this.shadowRoot.addEventListener("pointerover",this._boundMarkerPointerOver),this.shadowRoot.addEventListener("pointerout",this._boundMarkerPointerOut),pi(this.shadowRoot.querySelector(".sbcp-messages")),this._baseDomReady=!0}}_render(){let e=this._config;this._ensureBaseDom();let t=this.shadowRoot.querySelector(".card-title");t&&(e.title?(t.textContent=e.title,t.style.display=""):(t.textContent="",t.style.display="none")),this._setupResizeObserver(),this._update(),this._syncUniversalMessages(),this._schedulePostLayoutDensityPass()}_syncUniversalMessages(){var t,r;let e={...this._diagnostics,warnings:[...(r=(t=this._diagnostics)==null?void 0:t.warnings)!=null?r:[],...[...this._historyDiagnostics.values()].flat(),...this._seasonalDiagnostics()]};br(this.shadowRoot.querySelector(".sbcp-messages"),e)}_setupResizeObserver(){if(!this.isConnected||this._resizeObserver)return;let e=this.shadowRoot.querySelector("ha-card"),t=this.shadowRoot.querySelector(".card");if(!e||!t)return;let r=new ResizeObserver(()=>{!this.isConnected||this._resizeObserver!==r||(this._repositionAllTargetLabels(),this._applyCompactTier(),this._schedulePostLayoutDensityPass())});this._resizeObserver=r,this._applyCompactTier(),r.observe(e),r.observe(this)}_disconnectResizeObserver(){this._resizeObserver&&(this._resizeObserver.disconnect(),this._resizeObserver=null)}_isReliableWidth(e,t=16){return Number.isFinite(e)&&e>=t}_getHeroLabelReservedWidth(e,t,r){var a,o,c;if(r||!e||!t)return 0;let n=Math.floor((o=(a=e.getBoundingClientRect)==null?void 0:a.call(e).width)!=null?o:0),s=Math.ceil(t.scrollWidth||((c=t.getBoundingClientRect)==null?void 0:c.call(t).width)||0);return!this._isReliableWidth(n,8)||!Number.isFinite(s)||s<=0?0:Math.min(s,n*.45)}_classifyCompactTier(e,t="normal"){return this._isReliableWidth(e)?e<180?"compressed":e<220?"dense":e<280?"tight":e<360?"compact":"normal":t||"normal"}_classifyLeftDensity(e,t="normal",r=Number.POSITIVE_INFINITY){if(!this._isReliableWidth(e))return t||"normal";let n=["normal","compact","tight","dense","compressed"],s="normal";e<170?s="compressed":e<210?s="dense":e<255?s="tight":e<320&&(s="compact");let a=n.indexOf(s),o=Number.isFinite(r)?r<=44&&e>=205?2:r<=72&&e>=185?1:0:0;return n[Math.max(0,a-o)]}_classifyRowDensity(e,t="normal"){return this._isReliableWidth(e)?e<150?"compressed":e<190?"dense":e<245?"tight":e<300?"compact":"normal":t||"normal"}_schedulePostLayoutDensityPass(){if(this.isConnected){if(this._densityPassScheduled){this._densityPassDirty=!0;return}this._densityPassScheduled=!0,this._densityPassFrame=requestAnimationFrame(()=>{var n,s;this._densityPassScheduled=!1,this._densityPassFrame=null;let e=this._densityPassDirty;if(this._densityPassDirty=!1,!this.isConnected)return;let t=(n=this.shadowRoot)==null?void 0:n.querySelector("ha-card"),r=(s=t==null?void 0:t.getBoundingClientRect().width)!=null?s:0;if(!this._isReliableWidth(r)){this._densityPassRetries<4&&(this._densityPassRetries+=1,this._schedulePostLayoutDensityPass());return}this._densityPassRetries=0,this._applyCompactTier(),this._runPostLayoutPasses(),e&&this._schedulePostLayoutDensityPass()})}}_applyCompactTier(){if(!this.shadowRoot)return;let e=this.shadowRoot.querySelector("ha-card"),t=this.shadowRoot.querySelector(".card");if(!e||!t)return;let r=e.getBoundingClientRect().width;if(!this._isReliableWidth(r)){this._schedulePostLayoutDensityPass(),t.dataset.compact||(t.dataset.compact="normal");return}t.dataset.compact=this._classifyCompactTier(r,t.dataset.compact)}_applyLeftModeDensity(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".main-line.left-mode").forEach(e=>{let t=e.getBoundingClientRect().width;if(!this._isReliableWidth(t)){this._schedulePostLayoutDensityPass(),e.dataset.leftDensity||(e.dataset.leftDensity="normal");return}let r=e.querySelector(".label-left-text"),n=((r==null?void 0:r.textContent)||"").trim(),s=r?this._measureTextWidthWithStyles(r,n)||r.scrollWidth:Number.POSITIVE_INFINITY,a=this._classifyLeftDensity(t,e.dataset.leftDensity,s);e.dataset.leftDensity=a})}_applyInsideLabelDensity(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".bar-inner-label").forEach(e=>{var k,x,C,S,T,M;let t=e.closest(".bar-track"),r=e.closest(".main-line"),n=e.querySelector(".inside-name"),s=e.querySelector(".inside-value");if(!t||!n||!s)return;let a=this._decodeDataAttr(s.dataset.display||s.textContent||""),o=this._decodeDataAttr(s.dataset.unit||"");s.dataset.valueFit="normal",e.dataset.valueFit="normal";let c=this._measureInsideValueMarkupWidth(s,a,o,!1),l=this._measureInsideValueMarkupWidth(s,a,o,!0),d=(x=(k=r==null?void 0:r.getBoundingClientRect)==null?void 0:k.call(r).width)!=null?x:0,u=this._isReliableWidth(d)?this._classifyRowDensity(d,(C=r==null?void 0:r.dataset)==null?void 0:C.rowDensity):((S=r==null?void 0:r.dataset)==null?void 0:S.rowDensity)||"normal",h=(M=(T=r==null?void 0:r.querySelector)==null?void 0:T.call(r,".icon-wrap"))!=null?M:null,p=h?this._getLeftModeIconWidth(h,r)+this._getLeftModeGap(r):0,f=this._getLeftModeBarMinWidth(r),b=this._isReliableWidth(d)?Math.max(f,d-p):t.getBoundingClientRect().width,m=this._isReliableWidth(d)?Math.max(f,d):b+p,y=(n.textContent||"").trim(),v=this._measureTextWidthWithStyles(n,y)||n.scrollWidth,g=P=>{let A=u==="compressed"?"compressed":this._classifyInsideDensity(P,c);e.dataset.insideDensity=A,e.dataset.valueFit="normal",s.dataset.valueFit="normal";let D=this._getNumericStyleValue(e,"padding-left",0)+this._getNumericStyleValue(e,"padding-right",0),F=Math.max(0,P-D),$=!!o&&c>F,R=$?l:c,I="normal";R>F&&(I="compact",e.dataset.valueFit=I,s.dataset.valueFit=I,F=Math.max(0,P-this._getNumericStyleValue(e,"padding-left",0)-this._getNumericStyleValue(e,"padding-right",0)),R=this._measureInsideValueMarkupWidth(s,a,o,!0));let N=R>F,E=N?0:this._getNumericStyleValue(e,"gap",0),j=Math.max(0,Math.min(F*(A==="compact"?.56:A==="tight"?.48:.6),F-(N?0:Math.ceil(R))-E)),U=A==="dense"||A==="compressed";if(y&&v>0){let q=this._getInsideUsefulNameWidth(n,y,v),H=this._measureVisibleLabelCharacters(n,y,j);U=j<q||v>j+1&&H<Math.min(4,y.length)}return{density:A,valueFit:I,hideUnit:$,hideValue:N,hideName:U,rank:N?3:I==="compact"?2:$?1:0}},_=u==="dense"||u==="compressed",w=g(_?m:b);if(h&&!_){let P=g(m);(P.rank<w.rank||P.rank===w.rank&&w.hideName&&!P.hideName)&&(_=!0,w=P)}e.dataset.insideDensity=w.density,e.dataset.valueFit=w.valueFit,e.dataset.hideName=w.hideName?"true":"false",s.dataset.valueFit=w.valueFit,s.dataset.hideUnit=w.hideUnit?"true":"false",s.dataset.hideValue=w.hideValue?"true":"false",r&&(r.dataset.hideInsideIcon=_?"true":"false")})}_classifyInsideDensity(e,t){return e<Math.max(72,t+12)?"compressed":e<t+56?"dense":e<t+92?"tight":e<t+128?"compact":"normal"}_applyRowDensity(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".main-line").forEach(e=>{let t=e.getBoundingClientRect().width;if(!this._isReliableWidth(t)){this._schedulePostLayoutDensityPass(),e.dataset.rowDensity||(e.dataset.rowDensity="normal");return}e.dataset.rowDensity=this._classifyRowDensity(t,e.dataset.rowDensity)})}_applyAboveLabelDensity(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".above-line, .hero-line").forEach(e=>{var g,_,w,k,x,C,S,T,M,P,A,D,F,$,R;let t=e.querySelector(".above-bar-label, .hero-header");if(!t)return;let r=e.classList.contains("hero-line"),n=r?this._getHeroDensityWidth(e):t.getBoundingClientRect().width,s="normal";if(n<90?s="xs":n<110?s="compressed":n<150?s="dense":n<210?s="tight":n<280&&(s="compact"),r){e.dataset.heroDensity=s,t.dataset.hideName=s==="dense"||s==="compressed"||s==="xs"?"true":"false",e.dataset.hideHeroIcon=s==="compressed"||s==="xs"?"true":"false";return}e.dataset.aboveDensity=s;let a=typeof t.querySelector=="function"?t.querySelector(".above-bar-label-name"):null,o=typeof t.querySelector=="function"?t.querySelector(".above-bar-label-value"):null,c=this._decodeDataAttr(((g=o==null?void 0:o.dataset)==null?void 0:g.display)||""),l=this._decodeDataAttr(((_=o==null?void 0:o.dataset)==null?void 0:_.unit)||""),d=(w=e.closest)==null?void 0:w.call(e,".row"),u=(k=d==null?void 0:d.querySelector)==null?void 0:k.call(d,".main-line.above-mode"),h=((x=u==null?void 0:u.dataset)==null?void 0:x.rowDensity)||"normal",p=(S=(C=u==null?void 0:u.querySelector)==null?void 0:C.call(u,".icon-wrap"))!=null?S:null,f=(T=p==null?void 0:p.getBoundingClientRect)==null?void 0:T.call(p),b=p&&typeof getComputedStyle=="function"?getComputedStyle(p):null,m=!!p&&h!=="compressed"&&(b==null?void 0:b.display)!=="none"&&((M=f==null?void 0:f.width)!=null?M:0)>0&&((P=f==null?void 0:f.height)!=null?P:0)>0,y=s==="dense"||s==="compressed",v=!m;if(a&&o&&c){let I=(A=e.closest)==null?void 0:A.call(e,".row-stack"),N=(R=($=(D=I==null?void 0:I.getBoundingClientRect)==null?void 0:D.call(I).width)!=null?$:(F=e.getBoundingClientRect)==null?void 0:F.call(e).width)!=null?R:n,E=typeof e.querySelector=="function"?e.querySelector(".above-icon-spacer"):null,B=m?f.width:0,j=E?this._getNumericStyleValue(e,"gap",0):0,U=this._getNumericStyleValue(e,"--sbcp-main-gap",this._getLeftModeGap(e)),q=Math.ceil(this._measureValueMarkupWidth(o,c,l,!1)+2),H=Math.ceil(this._measureValueMarkupWidth(o,c,l,!0)+2),Q=(a.textContent||"").trim(),he=m&&B>0?B+j:0,me=this._measureTextWidthWithStyles(a,Q)||a.scrollWidth||0,ye=Math.max(0,N-he-U),oe=(Re,Te=ye)=>{let Se=Math.max(0,Te-Re),O=this._measureVisibleLabelCharacters(a,Q,Se);return!this._shouldHideLeftLabel(Q,me,Se,O)},fe=Math.max(0,N),we=!1;q<=ye&&oe(q)?(y=!1,v=!m):q<=fe?(y=!oe(q,N-U),v=!0):H<=ye&&oe(H)?(y=!1,we=!!l,v=!m):oe(H,N-U)?(y=!1,v=!0,we=!!l):(y=!0,v=!0,we=!!l&&q>fe),o.dataset.hideUnit=we?"true":"false"}else o&&(o.dataset.hideUnit="false");t.dataset.hideName=y?"true":"false",e.dataset.hideAboveIcon=v?"true":"false"})}_getHeroDensityWidth(e){var o,c,l,d,u,h,p,f,b;let t=(o=e==null?void 0:e.closest)==null?void 0:o.call(e,".row"),r=(c=e==null?void 0:e.closest)==null?void 0:c.call(e,".row-stack"),n=(l=r==null?void 0:r.querySelector)==null?void 0:l.call(r,".main-line.hero-mode"),s=(d=n==null?void 0:n.querySelector)==null?void 0:d.call(n,".bar-wrap"),a=[(u=t==null?void 0:t.getBoundingClientRect)==null?void 0:u.call(t).width,(h=r==null?void 0:r.getBoundingClientRect)==null?void 0:h.call(r).width,(p=n==null?void 0:n.getBoundingClientRect)==null?void 0:p.call(n).width,(f=s==null?void 0:s.getBoundingClientRect)==null?void 0:f.call(s).width,(b=e==null?void 0:e.getBoundingClientRect)==null?void 0:b.call(e).width];for(let m of a)if(this._isReliableWidth(m,8))return m;return 0}_measureHeroValueWidth(e,t,r="normal",n=!1){var p,f,b,m,y,v,g,_,w,k,x,C,S,T;let s=(p=this.shadowRoot)==null?void 0:p.querySelector(".measure-layer");if(!s||!e||!t)return 0;let a=this._decodeDataAttr(t.dataset.display||t.textContent||""),o=this._decodeDataAttr(t.dataset.unit||"");if(!a)return 0;let c=document.createElement("div");c.className="hero-line",c.dataset.heroSize=e.dataset.heroSize||"medium",c.dataset.heroDensity=e.dataset.heroDensity||"normal",c.dataset.heroValueFit=r,c.dataset.hideHeroUnit=n?"true":"false",c.style.display="inline-block",this._setStyleIfChanged(c,"--sbcp-hero-base-size",((b=(f=e.style)==null?void 0:f.getPropertyValue)==null?void 0:b.call(f,"--sbcp-hero-base-size"))||null);let l=document.createElement("span");l.className="hero-value",l.dataset.display=t.dataset.display||"",l.dataset.unit=t.dataset.unit||"",l.innerHTML=this._formatRightValueMarkup(a,o,n),l.style.display="inline-flex",l.style.flex="0 0 auto",l.style.width="auto",l.style.minWidth="0",l.style.maxWidth="none",l.style.justifyContent="flex-start",l.style.justifySelf="start",l.style.overflow="visible";let d=l.querySelector(".value-right-text");d&&(d.style.display="inline-flex",d.style.flex="0 0 auto",d.style.width="auto",d.style.minWidth="0",d.style.maxWidth="none",d.style.justifyContent="flex-start",d.style.overflow="visible");let u=l.querySelector(".value-right-number");u&&(u.style.flex="0 0 auto",u.style.minWidth="0",u.style.overflow="visible",u.style.textOverflow="clip");let h=l.querySelector(".unit-group");return h&&(h.style.flex="0 0 auto",h.style.minWidth="0",h.style.overflow="visible"),c.appendChild(l),s.replaceChildren(c),Math.max(Math.ceil((y=(m=l.getBoundingClientRect)==null?void 0:m.call(l).width)!=null?y:0),Math.ceil(l.scrollWidth||0),Math.ceil((_=(g=(v=d==null?void 0:d.getBoundingClientRect)==null?void 0:v.call(d).width)!=null?g:d==null?void 0:d.scrollWidth)!=null?_:0),Math.ceil((x=(k=(w=u==null?void 0:u.getBoundingClientRect)==null?void 0:w.call(u).width)!=null?k:u==null?void 0:u.scrollWidth)!=null?x:0),Math.ceil((T=(S=(C=h==null?void 0:h.getBoundingClientRect)==null?void 0:C.call(h).width)!=null?S:h==null?void 0:h.scrollWidth)!=null?T:0))}_applyHeroValueFit(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".hero-line").forEach(e=>{var p,f;let t=e.querySelector(".hero-header"),r=e.querySelector(".hero-label"),n=e.querySelector(".hero-value"),s=e.querySelector(".unit-group");if(!t||!n)return;e.dataset.hideHeroUnit="false",e.dataset.heroValueFit="normal",delete t.dataset.priorityHideName;let a=Math.floor((f=(p=t.getBoundingClientRect)==null?void 0:p.call(t).width)!=null?f:0);if(!this._isReliableWidth(a,8)){this._schedulePostLayoutDensityPass();return}let o=!!s&&s.textContent.trim().length>0,c=t.dataset.hideName==="true",l=!c&&r?this._getNumericStyleValue(t,"column-gap",0):0,d=(b="normal",m=!1)=>this._measureHeroValueWidth(e,n,b,m),u=Math.max(0,a-l-4),h=Math.max(0,a-4);if(!this._isReliableWidth(h,8)){e.dataset.hideHeroUnit=o?"true":"false",e.dataset.heroValueFit="minimum",this._schedulePostLayoutDensityPass();return}if(!(d("normal",!1)<=u)&&!(!c&&r&&(t.dataset.priorityHideName="true",d("normal",!1)<=h))){if(o){for(let b of["tight","minimum"]){let m=d(b,!1);if(m<=h){if(e.dataset.heroValueFit=b,!c&&r){let y=(r.textContent||"").trim(),v=this._measureTextWidthWithStyles(r,y),g=Math.max(0,u-m);this._shouldHideLeftLabel(y,v,g,this._measureVisibleLabelCharacters(r,y,g))||delete t.dataset.priorityHideName}return}}if(e.dataset.hideHeroUnit="true",d("normal",!0)<=h)return}e.dataset.heroValueFit="tight",!(d("tight",o)<=h)&&(e.dataset.heroValueFit="minimum",!(d("minimum",o)<=h)&&(e.dataset.heroValueFit="hidden"))}})}_measureValueMarkupWidth(e,t,r,n){var o;let s=(o=this.shadowRoot)==null?void 0:o.querySelector(".measure-layer");if(!s||!e)return 0;let a=e.cloneNode(!1);return a.removeAttribute("data-hide-unit"),a.style.removeProperty("--sbcp-value-extra-width"),a.style.width="auto",a.style.minWidth="0",a.style.maxWidth="none",a.style.flex="0 0 auto",a.innerHTML=this._formatRightValueMarkup(t,r,n),s.replaceChildren(a),a.scrollWidth}_measureInsideValueMarkupWidth(e,t,r,n=!1){var c;let s=(c=this.shadowRoot)==null?void 0:c.querySelector(".measure-layer");if(!s||!e)return(e==null?void 0:e.scrollWidth)||0;let a=e.cloneNode(!1);a.style.width="auto",a.style.minWidth="0",a.style.maxWidth="none",a.style.flex="0 0 auto",a.style.overflow="visible",a.style.textOverflow="clip",a.style.whiteSpace="nowrap",a.innerHTML=this._formatInsideValueMarkup(t,r,n),a.removeAttribute("data-hide-value");let o=document.createElement("div");return o.className="bar-inner-label",o.style.cssText="position:static;display:block;padding:0",o.appendChild(a),s.replaceChildren(o),a.getBoundingClientRect().width}_measureTextWidthWithStyles(e,t){var s;let r=(s=this.shadowRoot)==null?void 0:s.querySelector(".measure-layer");if(!r||!e)return 0;let n=e.cloneNode(!1);return n.textContent=t,n.style.width="auto",n.style.minWidth="0",n.style.maxWidth="none",n.style.flex="0 0 auto",n.style.overflow="visible",n.style.textOverflow="clip",n.style.whiteSpace="nowrap",r.replaceChildren(n),n.scrollWidth}_measureVisibleLabelCharacters(e,t,r){if(!e||!t||!Number.isFinite(r)||r<=0)return 0;let n=this._measureTextWidthWithStyles(e,"..."),s=Math.max(0,r-n);if(s<=0)return 0;let a=0,o=t.length;for(;a<o;){let c=Math.ceil((a+o)/2);this._measureTextWidthWithStyles(e,t.slice(0,c))<=s?a=c:o=c-1}return a}_shouldHideLeftLabel(e,t,r,n){return!e||!Number.isFinite(t)||!Number.isFinite(r)?!1:t>r+1&&n<5}_getInsideUsefulNameWidth(e,t,r=NaN){if(!t)return 0;let n=Number.isFinite(r)&&r>0?r:this._measureTextWidthWithStyles(e,t),s=t.slice(0,Math.min(5,t.length)),a=this._measureTextWidthWithStyles(e,s)+this._measureTextWidthWithStyles(e,"..."),o=Math.max(36,Math.min(44,a||0));return Math.min(n||o,o)}_applyValueWidthReservation(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".value-right").forEach(e=>{var u,h,p,f,b;let t=this._decodeDataAttr(e.dataset.display||""),r=this._decodeDataAttr(e.dataset.unit||"");if(!t){e.style.setProperty("--sbcp-value-extra-width","0px");return}let n=typeof globalThis.getComputedStyle=="function"&&globalThis.getComputedStyle.bind(globalThis)||typeof window!="undefined"&&typeof window.getComputedStyle=="function"&&window.getComputedStyle.bind(window)||((p=(h=(u=e==null?void 0:e.ownerDocument)==null?void 0:u.defaultView)==null?void 0:h.getComputedStyle)==null?void 0:p.bind(e.ownerDocument.defaultView));if(!n)return;let s=n(e),a=parseFloat(s.getPropertyValue("--sbcp-value-width"))||e.clientWidth||0,o=Math.ceil(this._measureValueMarkupWidth(e,t,r,!1)+2),c=e.closest(".main-line"),l=o;if(c!=null&&c.classList.contains("off-mode")){let m=c.querySelector(".bar-wrap"),y=c.querySelector(".icon-wrap");c.dataset.hideOffIcon="false";let v=parseFloat(n(c).gap)||0,g=(b=(f=c.getBoundingClientRect)==null?void 0:f.call(c).width)!=null?b:0,_=parseFloat(n(m).minWidth)||0,w=y&&n(y).display!=="none",k=w?this._getLeftModeIconWidth(y,c):0,x=Math.max(0,g-_-v),C=x-(w?k+v:0),S=Math.ceil(this._measureValueMarkupWidth(e,t,r,!0)+2),T=w&&(o>C&&o<=x||S>C&&S<=x);c.dataset.hideOffIcon=T?"true":"false";let M=T?x:C;if(M>0){let P=o<=M?o:S;l=Math.min(P,M)}}let d=Math.max(0,l-a);e.style.setProperty("--sbcp-value-extra-width",`${d}px`)})}_applyValueVisibility(){this.shadowRoot&&(this.shadowRoot.querySelectorAll(".value-right, .top-right-value, .above-bar-label-value").forEach(e=>{var a,o,c,l;let t=this._decodeDataAttr(e.dataset.display||""),r=this._decodeDataAttr(e.dataset.unit||""),n=e.dataset.hideUnit==="true";if(!((a=e.classList)==null?void 0:a.contains("above-bar-label-value"))&&t){let d=(l=(c=(o=e.getBoundingClientRect)==null?void 0:o.call(e).width)!=null?c:e.clientWidth)!=null?l:0,u=Math.ceil(this._measureValueMarkupWidth(e,t,r,!1)+2);n=r&&d>0?u>d:!1,e.dataset.hideUnit=n?"true":"false"}e.innerHTML!==this._formatRightValueMarkup(t,r,n)&&(e.innerHTML=this._formatRightValueMarkup(t,r,n))}),this.shadowRoot.querySelectorAll(".inside-value").forEach(e=>{let t=this._decodeDataAttr(e.dataset.display||""),r=this._decodeDataAttr(e.dataset.unit||""),n=e.dataset.hideUnit==="true";if(!(e.dataset.hideValue==="true")&&!t)return;e.dataset.hideUnit||(e.dataset.hideUnit="false"),e.dataset.hideValue||(e.dataset.hideValue="false");let a=this._formatInsideValueMarkup(t,r,n);e.innerHTML!==a&&(e.innerHTML=a)}))}_getMinimumBarShare(){return .5}_getMinimumBarShareHysteresis(){return .02}_getTopValueEnableShare(){return this._getMinimumBarShare()-this._getMinimumBarShareHysteresis()}_getTopValueDisableShare(){return this._getMinimumBarShare()+this._getMinimumBarShareHysteresis()}_getNumericStyleValue(e,t,r=0){if(!e)return r;try{let n=parseFloat(getComputedStyle(e).getPropertyValue(t));return Number.isFinite(n)?n:r}catch(n){return r}}_getLeftModeGap(e){var n;let t=this._getNumericStyleValue(e,"gap",NaN);if(Number.isFinite(t))return t;let r=((n=e==null?void 0:e.dataset)==null?void 0:n.rowDensity)||"normal";return r==="tight"?7:r==="dense"||r==="compressed"?6:8}_getLeftModeBarMinWidth(e){var n;let t=this._getNumericStyleValue(e,"--sbcp-bar-min-width",NaN);if(Number.isFinite(t))return t;let r=((n=e==null?void 0:e.dataset)==null?void 0:n.leftDensity)||"normal";return r==="compact"?52:r==="tight"?48:r==="dense"?44:r==="compressed"?40:56}_getLeftModeIconWidth(e,t){var a,o;let r=(a=e==null?void 0:e.getBoundingClientRect)==null?void 0:a.call(e).width;if(this._isReliableWidth(r,1))return r;let n=this._getNumericStyleValue(e||t,"--sbcp-icon-width",NaN);if(Number.isFinite(n))return n;let s=((o=t==null?void 0:t.dataset)==null?void 0:o.leftDensity)||"normal";return s==="compact"?26:s==="tight"?24:s==="dense"?23:s==="compressed"?22:28}_getReservedInlineValueWidth(e){var l,d,u;if(!e)return 0;let t=this._decodeDataAttr(e.dataset.display||""),r=this._decodeDataAttr(e.dataset.unit||""),n=this._getNumericStyleValue(e,"--sbcp-value-width",e.clientWidth||0),s=parseFloat(((d=(l=e.style)==null?void 0:l.getPropertyValue)==null?void 0:d.call(l,"--sbcp-value-extra-width"))||((u=e.style)==null?void 0:u["--sbcp-value-extra-width"])||"0"),a=Number.isFinite(s)?s:this._getNumericStyleValue(e,"--sbcp-value-extra-width",0),o=Math.max(0,n+a);if(!t)return o;let c=Math.ceil(this._measureValueMarkupWidth(e,t,r,!1)+2);return Math.max(o,c)}_getStableLeftLabelMetrics(e,t=null){var f,b,m,y,v,g,_,w,k,x;let r=e==null?void 0:e.querySelector(".main-line"),n=e==null?void 0:e.querySelector(".label-left"),s=e==null?void 0:e.querySelector(".label-left-text");if(!r||!n||!s)return null;let a=(b=t!=null?t:(f=r.getBoundingClientRect)==null?void 0:f.call(r).width)!=null?b:0,o=(s.textContent||"").trim(),c=this._measureTextWidthWithStyles(s,o)||s.scrollWidth||0,l=((m=r.dataset)==null?void 0:m.leftDensity)||"normal",d={normal:.25,compact:.22,tight:.19,dense:.16,compressed:.14},u=(v=(y=this._config)==null?void 0:y.entities)==null?void 0:v.find(C=>{var S;return C.entity===((S=e.dataset)==null?void 0:S.entity)}),h=u&&(k=(w=(_=(g=this._resolve(u))==null?void 0:g.layout)==null?void 0:_.label)==null?void 0:w.width)!=null?k:100,p=a>0?Math.min(h,a*((x=d[l])!=null?x:d.normal)):Math.min(c,h);return{text:o,naturalWidth:c,maximumWidth:p,labelWidth:p,labelText:s}}_estimateLeftModeWidthBudget(e){var w,k,x;let t=e==null?void 0:e.querySelector(".main-line");if(!t)return null;let r=(k=(w=t.getBoundingClientRect)==null?void 0:w.call(t).width)!=null?k:0;if(!this._isReliableWidth(r))return null;let n=e.querySelector(".label-left"),s=e.querySelector(".icon-wrap"),a=e.querySelector(".value-right"),o=this._getStableLeftLabelMetrics(e,r),c=(x=o==null?void 0:o.labelWidth)!=null?x:0,l=s?this._getLeftModeIconWidth(s,t):0,d=this._getReservedInlineValueWidth(a),u=this._getLeftModeGap(t),h=this._getLeftModeBarMinWidth(t),p=!!n,f=!!s,b=f?2:1,m=Math.max(0,r-(f?l:0)-h-b*u),y=Math.min(c,m),v=!o||this._shouldHideLeftLabel(o.text,o.naturalWidth,y,this._measureVisibleLabelCharacters(o.labelText,o.text,y)),g=Math.min(c,Math.max(0,r-h-u)),_=!o||this._shouldHideLeftLabel(o.text,o.naturalWidth,g,this._measureVisibleLabelCharacters(o.labelText,o.text,g));return{rowWidth:r,gap:u,barMinWidth:h,labelSacrificialWithoutIcon:_,labelWidth:this._isReliableWidth(c,0)?c:0,iconWidth:this._isReliableWidth(l,0)?l:0,valueWidth:this._isReliableWidth(d,0)?d:0,baseLabelVisible:p,labelSacrificial:v,hasIcon:f,mainLine:t,iconWrap:s,valueEl:a,rowStack:e.querySelector(".row-stack")}}_predictLeftModeBarShareForState(e,t,r=null){let n=r||this._estimateLeftModeWidthBudget(e);if(!n)return null;let s=n.baseLabelVisible&&!t.hideLabel,a=n.hasIcon&&!t.hideIcon,o=!t.topValue,c=1+(a?1:0)+(s?1:0)+(o?1:0),l=Math.max(0,c-1),d=(a?n.iconWidth:0)+(s?n.labelWidth:0)+(o?n.valueWidth:0)+l*n.gap,u=Math.max(0,n.rowWidth-d),h=u>=n.barMinWidth,p=h?u:n.barMinWidth;return{rowWidth:n.rowWidth,barWidth:p,share:p/n.rowWidth,showLabel:s,showIcon:a,showInlineValue:o,reservedWidth:d,gapCount:l,fits:h}}_getLeftModeCandidateStates(e){let t=[];return e&&!e.labelSacrificial&&t.push({hideLabel:!1,topValue:!1,hideIcon:!1},{hideLabel:!1,topValue:!0,hideIcon:!1}),e&&!e.labelSacrificialWithoutIcon&&t.push({hideLabel:!1,topValue:!1,hideIcon:!0},{hideLabel:!1,topValue:!0,hideIcon:!0}),t.push({hideLabel:!0,topValue:!1,hideIcon:!1},{hideLabel:!0,topValue:!1,hideIcon:!0},{hideLabel:!0,topValue:!0,hideIcon:!0}),t}_chooseFallbackPredictedLeftModeState(e,t,r){let n=null;for(let s of t){let a=this._predictLeftModeBarShareForState(e,s,r);a&&(n={...s,predicted:a})}return n}_chooseLeftModeResponsiveState(e,t=!0){var u,h,p,f;let r=this._estimateLeftModeWidthBudget(e);if(!r)return null;let n=this._getMinimumBarShare(),s=this._getLeftModeCandidateStates(r),a=(h=this._config.entities)==null?void 0:h[Number((u=e==null?void 0:e.dataset)==null?void 0:u.rowIndex)],o=a&&this._leftModeResponsiveHistory.has(a)?this._leftModeResponsiveHistory.get(a):((f=(p=r.rowStack)==null?void 0:p.dataset)==null?void 0:f.forceTopValue)==="true",c=s.filter(b=>b.topValue),l=this._getTopValueEnableShare(),d=this._getTopValueDisableShare();for(let b of s){let m=b.topValue||t?n:o?d:l,y=this._predictLeftModeBarShareForState(e,b,r);if(y!=null&&y.fits&&y.share>=m)return{...b,predicted:y}}return this._chooseFallbackPredictedLeftModeState(e,c,r)}_applyLeftModeResponsiveState(e,t){var o,c;let r=e==null?void 0:e.querySelector(".main-line"),n=e==null?void 0:e.querySelector(".row-stack"),s=e==null?void 0:e.querySelector(".label-left");if(!r||!n)return;let a=(c=this._config.entities)==null?void 0:c[Number((o=e==null?void 0:e.dataset)==null?void 0:o.rowIndex)];a&&this._leftModeResponsiveHistory.set(a,(t==null?void 0:t.topValue)===!0),delete n.dataset.forceTopValue,delete r.dataset.hideLeftIcon,s&&delete s.dataset.priorityHidden,t!=null&&t.hideLabel&&s&&(s.dataset.priorityHidden="true"),t!=null&&t.topValue&&(n.dataset.forceTopValue="true"),t!=null&&t.hideIcon&&(r.dataset.hideLeftIcon="true")}_getMeasuredBarShare(e){let t=e==null?void 0:e.querySelector(".main-line"),r=e==null?void 0:e.querySelector(".bar-track");if(!t||!r)return null;let n=t.getBoundingClientRect().width,s=r.getBoundingClientRect().width;return!this._isReliableWidth(n)||!this._isReliableWidth(s,1)?null:{rowWidth:n,barWidth:s,share:s/n,mainLine:t,track:r}}_clearMinimumBarShareOverrides(e){let t=e==null?void 0:e.querySelector(".main-line"),r=e==null?void 0:e.querySelector(".row-stack"),n=e==null?void 0:e.querySelector(".label-left"),s=e==null?void 0:e.querySelector(".above-bar-label"),a=e==null?void 0:e.querySelector(".bar-inner-label"),o=e==null?void 0:e.querySelector(".above-line");r&&delete r.dataset.forceTopValue,n&&delete n.dataset.priorityHidden,s&&delete s.dataset.priorityHideName,a&&delete a.dataset.priorityHideName,t&&(delete t.dataset.hideLeftIcon,delete t.dataset.hideAboveIcon,delete t.dataset.priorityHideInsideIcon)}_hideMinimumBarShareLabel(e,t){if(t==="left"){let r=e.querySelector(".label-left");r&&(r.dataset.priorityHidden="true");return}if(t==="above"){let r=e.querySelector(".above-bar-label");r&&(r.dataset.priorityHideName="true");return}if(t==="inside"){let r=e.querySelector(".bar-inner-label");r&&(r.dataset.priorityHideName="true")}}_forceMinimumBarShareTopValue(e,t){if(t!=="left")return;let r=e.querySelector(".row-stack");r&&(r.dataset.forceTopValue="true")}_hideMinimumBarShareIcon(e,t){let r=e.querySelector(".main-line");if(r){if(t==="left"){r.dataset.hideLeftIcon="true";return}if(t==="above"){r.dataset.hideAboveIcon="true";let n=e.querySelector(".above-line");n&&(n.dataset.hideAboveIcon="true");return}t==="inside"&&(r.dataset.priorityHideInsideIcon="true")}}_getLabelSacrificeMetrics(e,t,r){var s,a,o,c,l,d,u,h,p,f;let n=(c=(o=r==null?void 0:r.rowWidth)!=null?o:(a=(s=e==null?void 0:e.querySelector(".main-line"))==null?void 0:s.getBoundingClientRect)==null?void 0:a.call(s).width)!=null?c:0;if(!this._isReliableWidth(n))return null;if(t==="left"){let b=e.querySelector(".label-left"),m=e.querySelector(".label-left-text");if(!b||!m)return null;let y=(m.textContent||"").trim(),v=m.clientWidth,g=m.scrollWidth,_=this._measureVisibleLabelCharacters(m,y,v),w=(d=(l=b.getBoundingClientRect)==null?void 0:l.call(b).width)!=null?d:v;return{text:y,visibleWidth:v,fullWidth:g,visibleChars:_,labelWidth:w,rowWidth:n}}if(t==="above"){let b=e.querySelector(".above-bar-label-name");if(!b)return null;let m=(b.textContent||"").trim(),y=b.clientWidth,v=b.scrollWidth,g=this._measureVisibleLabelCharacters(b,m,y),_=(h=(u=b.getBoundingClientRect)==null?void 0:u.call(b).width)!=null?h:y;return{text:m,visibleWidth:y,fullWidth:v,visibleChars:g,labelWidth:_,rowWidth:n}}if(t==="inside"){let b=e.querySelector(".inside-name");if(!b)return null;let m=(b.textContent||"").trim(),y=b.clientWidth,v=b.scrollWidth,g=this._measureVisibleLabelCharacters(b,m,y),_=(f=(p=b.getBoundingClientRect)==null?void 0:p.call(b).width)!=null?f:y;return{text:m,visibleWidth:y,fullWidth:v,visibleChars:g,labelWidth:_,rowWidth:n}}return null}_isLabelWorthSacrificing(e,t,r){let n=this._getLabelSacrificeMetrics(e,t,r);return!n||!n.text?!1:this._shouldHideLeftLabel(n.text,n.fullWidth,n.visibleWidth,n.visibleChars)}_ensureMinimumBarShare(e=null,t=null){if(!this.shadowRoot)return;let r=e||this.shadowRoot.querySelectorAll(".row[data-entity]"),n=this._getMinimumBarShare();r.forEach(s=>{let a=s.querySelector(".main-line");if(!a)return;let o=a.classList.contains("left-mode")?"left":a.classList.contains("above-mode")?"above":a.classList.contains("inside-mode")?"inside":"other";if(o==="other")return;if(o==="left"){let l=!t||t.get(a)===a.getBoundingClientRect().width,d=this._chooseLeftModeResponsiveState(s,l);d&&this._applyLeftModeResponsiveState(s,d),l||this._schedulePostLayoutDensityPass();return}this._clearMinimumBarShareOverrides(s);let c=this._getMeasuredBarShare(s);!c||c.share>=n||this._isLabelWorthSacrificing(s,o,c)&&(this._hideMinimumBarShareLabel(s,o),c=this._getMeasuredBarShare(s),!c||c.share>=n)||(this._forceMinimumBarShareTopValue(s,o),this._applyTopRightValueLayout(),c=this._getMeasuredBarShare(s),!(!c||c.share>=n)&&this._hideMinimumBarShareIcon(s,o))})}_shouldUseTopValueRow(e){var t,r,n;return(t=e==null?void 0:e.classList)!=null&&t.contains("left-mode")?((n=(r=e.closest)==null?void 0:r.call(e,".row-stack"))==null?void 0:n.dataset.forceTopValue)==="true":!1}_getAdaptiveDensityForMainLine(e){var t;return e?(t=e.classList)!=null&&t.contains("left-mode")?e.dataset.leftDensity||"normal":e.dataset.rowDensity||"normal":"normal"}_getAdaptiveDefaultHeightForDensity(e){return e==="compressed"?24:e==="dense"?28:38}_getEffectiveRowHeight(e,t,r){return t?this._clampSupportedRowHeight(e):this._clampSupportedRowHeight(this._getAdaptiveDefaultHeightForDensity(this._getAdaptiveDensityForMainLine(r)))}_applyAdaptiveRowHeight(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".row[data-entity]").forEach(e=>{let t=e.querySelector(".main-line"),r=e.querySelector(".row-stack");if(!t)return;let n=parseFloat(e.dataset.baseHeight||"38")||38,s=e.dataset.heightExplicit==="true",a=this._getEffectiveRowHeight(n,s,t);e.style.setProperty("--sbcp-row-height",`${a}px`),r&&r.style.setProperty("--sbcp-row-height",`${a}px`),t.style.height=`${a}px`;let o=t.querySelector(".label-left");o&&(o.style.height=`${a}px`);let c=t.querySelector(".icon-wrap");c&&(c.style.height=`${a}px`,c.style.minHeight=`${a}px`);let l=t.querySelector(".bar-track");l&&(l.style.height=`${a}px`);let d=t.querySelector(".value-right");d&&(d.style.height=`${a}px`)})}_applyTopRightValueLayout(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".main-line.left-mode").forEach(e=>{var u,h,p,f,b;let t=e.closest(".row-stack"),r=e.querySelector(".value-right"),n=t==null?void 0:t.querySelector(".top-right-value");if(!t||!r||!n)return;let s=this._shouldUseTopValueRow(e);t.dataset.topValue=s?"true":"false",n.dataset.active=s?"true":"false";let a=this._decodeDataAttr(r.dataset.display||""),o=this._decodeDataAttr(r.dataset.unit||"");n.dataset.display=r.dataset.display||"",n.dataset.unit=r.dataset.unit||"",n.dataset.hideUnit="false";let c=(b=(f=(p=(u=t.getBoundingClientRect)==null?void 0:u.call(t).width)!=null?p:(h=n.getBoundingClientRect)==null?void 0:h.call(n).width)!=null?f:n.clientWidth)!=null?b:0,l=a?Math.ceil(this._measureValueMarkupWidth(n,a,o,!1)+2):0,d=!!o&&c>0&&l>c;n.dataset.hideUnit=d?"true":"false",n.innerHTML=this._formatRightValueMarkup(a,o,d)})}_applyLeftLabelUsefulness(){this.shadowRoot&&this.shadowRoot.querySelectorAll(".main-line.left-mode").forEach(e=>{var o;let t=e.querySelector(".label-left"),r=e.querySelector(".label-left-text");if(!t||!r)return;let n=((o=e.closest)==null?void 0:o.call(e,".row"))||{dataset:{},querySelector:c=>c===".main-line"?e:c===".label-left"?t:c===".label-left-text"?r:null},s=this._getStableLeftLabelMetrics(n);if(!s)return;let a=this._measureVisibleLabelCharacters(s.labelText,s.text,s.labelWidth);t.dataset.hidden=this._shouldHideLeftLabel(s.text,s.naturalWidth,s.labelWidth,a)?"true":"false"})}_runPostLayoutPasses(e=null){let t=this._rowGeneration;requestAnimationFrame(()=>{var n;if(!this.isConnected||t!==this._rowGeneration)return;this._applyRowDensity(),this._applyLeftModeDensity(),this._applyAboveLabelDensity(),this._applyHeroValueFit(),this._applyInsideLabelDensity(),this._applyValueWidthReservation();let r=new Map([...((n=this.shadowRoot)==null?void 0:n.querySelectorAll(".main-line.left-mode"))||[]].map(s=>[s,s.getBoundingClientRect().width]));requestAnimationFrame(()=>{var a;if(!this.isConnected||t!==this._rowGeneration)return;this._applyAdaptiveRowHeight(),this._applyValueVisibility(),this._applyLeftLabelUsefulness(),this._applyTopRightValueLayout(),this._ensureMinimumBarShare(e,r),this._applyTopRightValueLayout(),this._applyLeftLabelUsefulness(),(e||((a=this.shadowRoot)==null?void 0:a.querySelectorAll(".row[data-entity]"))||[]).forEach(o=>{this._positionTargetLabel(o),this._positionMarkerValueLabel(o,".peak-value-label",".peak-marker"),this._positionMarkerValueLabel(o,".floor-value-label",".floor-marker"),this._positionGenericMarkerLabels(o)})})})}_isTightUnit(e){return ts(e)}_encodeDataAttr(e){return encodeURIComponent(String(e!=null?e:""))}_decodeDataAttr(e){let t=String(e!=null?e:"");try{return decodeURIComponent(t)}catch(r){return t}}_parseColorToRgb(e){return _s(e)}_rgbToHsl({r:e,g:t,b:r}){return ws({r:e,g:t,b:r})}_getMarkerContrastColor(e){return Kt(e)}_getEffectiveMarkerColor(e){return $t(e)}_getMarkerLabelColorStyle(e){let t=ae(this._getEffectiveMarkerColor(e),"#888888");return`--marker-color:${t};--marker-contrast-color:${this._getMarkerContrastColor(t)};`}_getNeedleBorderColor(e){return ct(e)}_formatDisplayWithUnit(e,t){return is(e,t)}_formatRightValueMarkup(e,t,r=!1){let n=ue(e);if(!t||r)return`<span class="value-right-text"><span class="value-right-number">${n}</span></span>`;let s=String(t),a=ue(s);return`<span class="${this._isTightUnit(s)?"value-right-text tight-unit":"value-right-text has-unit"}"><span class="value-right-number">${n}</span><span class="unit-group"><span class="unit">${a}</span></span></span>`}_formatAboveValueMarkup(e,t,r=!1){return`<span class="above-bar-label-value" data-display="${this._encodeDataAttr(e)}" data-unit="${this._encodeDataAttr(t)}" data-hide-unit="${r?"true":"false"}">${this._formatRightValueMarkup(e,t,r)}</span>`}_formatInsideValueMarkup(e,t,r=!1){let n=ue(e);if(!t||r)return`<span class="inside-value-text"><span class="inside-number">${n}</span></span>`;let s=String(t),a=ue(s);return`<span class="inside-value-text ${this._isTightUnit(s)?"tight-unit":"has-unit"}"><span class="inside-number">${n}</span><span class="inside-unit">${a}</span></span>`}_getRowMarkerModels(e,t,r,n,s,a,o,c){if(e!=null&&e.markers)return e.markers.map(h=>{var p;return h.type==="target"||h.type==="floor"||h.type!=="peak"?h:{...h,position:h.position,visible:r!=null&&t.peak_marker.show===!0,color:o||h.color,label:(p=h.label)!=null?p:n===null?null:{text:n}}});let l=Hr({entityConfig:t,targetPosition:s,targetPresentation:a===null?null:{text:a},targetVisible:Number.isFinite(s),peakPosition:r,peakPresentation:n===null?null:{number:n},peakVisible:Number.isFinite(r)}),d=this._getMarkerModel(l,"target"),u=this._getMarkerModel(l,"peak");return d&&c&&(d.color=c),u&&o&&(u.color=o),l}_getMarkerModel(e,t){var r;return(r=e.find(n=>n.id===t||n.type===t))!=null?r:null}_renderMarker(e){return Ot(e)}_patchMarker(e,t){return e&&t&&!t.visible&&this._clearMarkerHover(e),si(e,t)}_renderTargetLabel(e){var t,r;return`<div class="target-value-label" data-marker-id="${ue(e.id)}" style="left:${(t=e.position)!=null?t:0}%;visibility:hidden;${this._getMarkerLabelColorStyle(e)}">${e.visible&&((r=e.label)!=null&&r.text)?ue(e.label.text):""}</div>`}_reconcileTargetLabels(e,t){var s,a,o,c;let r=t.filter(l=>l.type==="target"&&l.labelVisible),n=new Map([...e.querySelectorAll(".target-value-label")].map(l=>{var d;return[(d=l.dataset.markerId)!=null?d:"target",l]}));for(let[l,d]of n)r.some(u=>u.id===l)||d.remove();for(let l of r){let d=n.get(l.id);d||((s=e.querySelector(".bar-wrap"))==null||s.insertAdjacentHTML("beforeend",this._renderTargetLabel(l)),d=e.querySelector(`.target-value-label[data-marker-id="${l.id}"]`)),this._patchMarkerLabelAppearance(d,l),this._setTextIfChanged(d,l.visible&&(o=(a=l.label)==null?void 0:a.text)!=null?o:""),this._setStyleIfChanged(d,"left",`${(c=l.position)!=null?c:0}%`),l.visible||this._setStyleIfChanged(d,"visibility","hidden")}}_patchMarkerLabelAppearance(e,t){if(!e||!t)return;let r=ae(this._getEffectiveMarkerColor(t),"#888888");this._setStyleIfChanged(e,"--marker-color",r),this._setStyleIfChanged(e,"--marker-contrast-color",this._getMarkerContrastColor(r))}_buildRowViewModel(e,t,r){var s,a,o;let n=Bi({hass:this._hass,cardConfig:this._config,entityConfig:t,entityState:r,historicalExtrema:Hi(this._historicalRuntime,t,this._hass),previousScale:this._rowScales.get(e)});return this._rowScales.set(e,{min:n.min,max:n.max}),(s=this._targetDiagnostics)!=null||(this._targetDiagnostics=new Map),this._targetDiagnostics.set(e,n.targetDiagnostics.map(c=>({...c,path:`entities[${this._config.entities.indexOf(e)}].target`}))),this._historyDiagnostics.set(e,n.historyDiagnostics),this._diagnostics={...this._diagnostics,warnings:[...((o=(a=this._diagnostics)==null?void 0:a.warnings)!=null?o:[]).filter(c=>c.code!=="target.invalid_ordering"),...[...this._targetDiagnostics.values()].flat()]},this._logDiagnostics(),n}_buildRow(e,t,r,n,s,a,o,c,l,d,u,h,p,f=(m=>(m=(b=>(b=this._config.entities)==null?void 0:b.indexOf(e))())!=null?m:-1)()){var le,pe,re,Ne,Xe,ge,Le,te,Z,ne,ve,De,Fe,Ae,xe,Je,Ee,qe,We,kt;let y=this._resolve(e),v=wt((le=this._hass)==null?void 0:le.states,e.entity),g=v?this._buildRowViewModel(e,y,v):null,_=y.layout,w=y.bar,k=Number.isFinite(h)?h:0,x=Number.isFinite(p)?p:100,C=(pe=g==null?void 0:g.baselinePercent)!=null?pe:this._resolveBaselinePct(y,k,x),S=_.label.position,T=(Ne=(re=g==null?void 0:g.attributes)==null?void 0:re.baseHeight)!=null?Ne:_.height,M=J(_.label.width),P=M===null?100:Math.max(0,M),A=(te=(Le=(Xe=g==null?void 0:g.name)!=null?Xe:y.name)!=null?Le:(ge=v==null?void 0:v.attributes)==null?void 0:ge.friendly_name)!=null?te:e.entity,D=ue((Z=g==null?void 0:g.entityId)!=null?Z:e.entity),F=ue(A),$=this._getRowMarkerModels(g,y,a,o,c,l,d,u),R=this._getMarkerModel($,"peak"),I=this._getMarkerModel($,"floor"),N=$.filter(ie=>ie.type==="generic"),E=(ne=g==null?void 0:g.markerLaneOccupancy)!=null?ne:qr(y),B=(ve=g==null?void 0:g.markerLabelLaneOccupancy)!=null?ve:Gr(y),j=(De=g==null?void 0:g.numericValue)!=null?De:this._getFiniteNumber(t),U=(Fe=g==null?void 0:g.needle)!=null?Fe:this._getNeedleRenderState(j,y,k,x,C),q=Wi({percent:n,min:k,max:x,targetPercent:c,baselinePercent:C,targetPaintPercent:g==null?void 0:g.targetPaintPercent,targetBelowPaintPercent:g==null?void 0:g.targetBelowPaintPercent,needle:U,markers:$},y,{height:"var(--sbcp-row-height)",color:s}),H=$.filter(ie=>ie.type==="target"&&ie.labelVisible).map(ie=>this._renderTargetLabel(ie)).join(""),Q=R!=null&&R.labelVisible?`
      <div class="peak-value-label" style="left:${Number.isFinite(R.position)?R.position:0}%;visibility:hidden;${this._getMarkerLabelColorStyle(R)}">
        ${R.visible&&((Ae=R.label)!=null&&Ae.text)?ue(R.label.text):""}
      </div>`:"",he=I!=null&&I.labelVisible?`
      <div class="floor-value-label" style="left:${Number.isFinite(I.position)?I.position:0}%;visibility:hidden;${this._getMarkerLabelColorStyle(I)}">
        ${I.visible&&((xe=I.label)!=null&&xe.text)?ue(I.label.text):""}
      </div>`:"",me=N.filter(ie=>ie.labelVisible).map(ie=>{var V;return`
      <div class="generic-value-label" data-marker-id="${ue(ie.id)}" data-lane="${ie.lane}" data-show-marker="${ie.showMarker===!1?"false":"true"}" style="left:${Number.isFinite(ie.position)?ie.position:0}%;visibility:hidden;${this._getMarkerLabelColorStyle(ie)}">
        ${ie.visible&&((V=ie.label)!=null&&V.text)?ue(ie.label.text):""}
      </div>`}).join(""),ye=S==="above"?`
      <div class="above-line">
        ${y.icon&&y.icon!==!1?'<div class="above-icon-spacer"></div>':""}
        <div class="above-bar-label">
          <span class="above-bar-label-name label-left-text">${F}</span>
          ${this._formatAboveValueMarkup(t,r,!1)}
        </div>
      </div>`:"",oe=(Je=_.hero.size)!=null?Je:"small",fe=_.hero.value_size,we=S==="hero"?`
      <div class="hero-line" data-hero-size="${oe}"${Number.isFinite(fe)?` style="--sbcp-hero-base-size:${fe}px"`:""}>
        <div class="hero-header">
          <span class="hero-label label-left-text">${F}</span>
          <span class="hero-value" data-display="${this._encodeDataAttr(t)}" data-unit="${this._encodeDataAttr(r)}">${this._formatRightValueMarkup(t,r,!1)}</span>
        </div>
      </div>`:"",Re=S==="inside"?`
      <div class="bar-inner-label">
        <span class="inside-name">${F}</span>
        <span class="inside-value" data-display="${this._encodeDataAttr(t)}" data-unit="${this._encodeDataAttr(r)}" data-hide-unit="false" data-hide-value="false">${this._formatInsideValueMarkup(t,r,!1)}</span>
      </div>`:"",Te=S==="left"?`<div class="label-left" style="flex:0 1 min(${P}px, var(--sbcp-left-label-share));max-width:min(${P}px, var(--sbcp-left-label-share));"><span class="label-left-text">${F}</span></div>`:"",Se=S!=="inside"&&S!=="above"&&S!=="hero"?`<div class="value-right" data-display="${this._encodeDataAttr(t)}" data-unit="${this._encodeDataAttr(r)}" data-hide-unit="false">${this._formatRightValueMarkup(t,r,!1)}</div>`:"",O=S==="left"?`<div class="top-right-value" data-display="${this._encodeDataAttr(t)}" data-unit="${this._encodeDataAttr(r)}" data-hide-unit="false" data-active="false">${this._formatRightValueMarkup(t,r,!1)}</div>`:"",Ie=y.icon&&y.icon!==!1?ue(y.icon):"",ke=Ie&&S!=="hero"?`<div class="icon-wrap"><ha-icon icon="${Ie}"></ha-icon></div>`:"";return`
      <div class="row" data-row-index="${f}" data-entity="${D}" data-base-height="${T}" data-height-explicit="${((qe=(Ee=g==null?void 0:g.attributes)==null?void 0:Ee.heightExplicit)!=null?qe:_.height_explicit)?"true":"false"}" data-bar-animated="${((kt=(We=g==null?void 0:g.attributes)==null?void 0:We.barAnimated)!=null?kt:w.animated)?"true":"false"}" data-marker-label-lane-above="${B.above?"true":"false"}" data-marker-label-lane-below="${B.below?"true":"false"}">
        <div class="row-stack" style="--sbcp-row-height:${T}px;">
          ${ye}
          ${we}
          ${O}
          <div class="main-line ${S}-mode" data-marker-lane-above="${E.above?"true":"false"}" data-marker-lane-below="${E.below?"true":"false"}" style="height:${T}px;">
            ${ke}
            ${Te}
            <div class="bar-wrap">
              ${hn(q,{insideContent:Re})}
              ${Q}
              ${H}
              ${he}
              ${me}
            </div>
            ${Se}
          </div>
        </div>
      </div>`}_patchRow(e,t,r,n=null){var A,D,F,$,R,I;if(!e||!r)return;let s=this._resolve(t),a=this._rowScales.get(t),o=this._buildRowViewModel(t,s,r),c=o.min,l=o.max,d=o.percent,u=this._getColor(d,s,c,l),h=o.primaryPresentation.number,p=o.primaryPresentation.unit,f=o.baselinePercent,b=Wi(o,s,{height:"var(--sbcp-row-height)",color:u}),m=(D=(A=n==null?void 0:n.states)==null?void 0:A[t.entity])!=null?D:null,y=m?Bi({hass:n,cardConfig:this._config,entityConfig:s,entityState:m,historicalExtrema:Hi(this._historicalRuntime,s,this._hass),previousScale:a}):null,v=this._getRevealTransitionDuration(y&&Number.isFinite(y.numericValue)?{valuePercent:y.percent,baselinePercent:y.baselinePercent}:null,Number.isFinite(o.numericValue)?{valuePercent:d,baselinePercent:f}:null),g=(F=this._markerHover)==null?void 0:F.marker;if(g&&e.contains(g)){let N=b.markers.find(E=>["generic","target"].includes(E.type)?g.dataset.markerId===E.id:g.matches(`.${E.type}-marker`));(!N||!N.visible)&&this._clearMarkerHover(g)}un(e,b,{revealDuration:v}),this._setDatasetIfChanged(e,"baseHeight",o.attributes.baseHeight),this._setDatasetIfChanged(e,"heightExplicit",o.attributes.heightExplicit?"true":"false"),this._setDatasetIfChanged(e,"barAnimated",o.attributes.barAnimated?"true":"false");let _=e.querySelector(".value-right");_&&(_.dataset.display=this._encodeDataAttr(h),_.dataset.unit=this._encodeDataAttr(p),_.dataset.hideUnit="false",_.innerHTML=this._formatRightValueMarkup(h,p,!1));let w=e.querySelector(".top-right-value");w&&(w.dataset.display=this._encodeDataAttr(h),w.dataset.unit=this._encodeDataAttr(p),w.dataset.hideUnit="false",w.innerHTML=this._formatRightValueMarkup(h,p,!1));let k=e.querySelector(".bar-inner-label");if(k){let N=k.querySelector(".inside-value");N&&(N.dataset.display=this._encodeDataAttr(h),N.dataset.unit=this._encodeDataAttr(p),N.dataset.hideUnit="false",N.dataset.hideValue="false",N.innerHTML=this._formatInsideValueMarkup(h,p,!1))}let x=e.querySelector(".hero-header");if(x){let N=e.querySelector(".hero-line");this._setStyleIfChanged(N,"--sbcp-hero-base-size",Number.isFinite(s.layout.hero.value_size)?`${s.layout.hero.value_size}px`:null),x.innerHTML=`<span class="hero-label label-left-text">${ue(o.name)}</span><span class="hero-value" data-display="${this._encodeDataAttr(h)}" data-unit="${this._encodeDataAttr(p)}">${this._formatRightValueMarkup(h,p,!1)}</span>`}let C=x?null:e.querySelector(".above-bar-label");C&&(C.innerHTML=`<span class="above-bar-label-name label-left-text">${ue(o.name)}</span>${this._formatAboveValueMarkup(h,p,!1)}`);let S=e.querySelector(".peak-value-label"),T=e.querySelector(".floor-value-label"),M=($=o.markers)!=null?$:[];((I=(R=e.querySelectorAll)==null?void 0:R.call(e,".generic-marker[data-marker-id]"))!=null?I:[]).forEach(N=>{var U,q,H,Q,he;let E=N.dataset.markerId,B=this._getMarkerModel(M,E),j=[...(q=(U=e.querySelectorAll)==null?void 0:U.call(e,".generic-value-label[data-marker-id]"))!=null?q:[]].find(me=>me.dataset.markerId===E);j&&(this._setDatasetIfChanged(j,"showMarker",(B==null?void 0:B.showMarker)===!1?"false":"true"),this._patchMarkerLabelAppearance(j,B),B!=null&&B.labelVisible&&B.visible&&((H=B.label)!=null&&H.text)?(this._setTextIfChanged(j,(he=(Q=B.label)==null?void 0:Q.text)!=null?he:null),this._setStyleIfChanged(j,"left",`${Number.isFinite(B.position)?B.position:0}%`)):this._setStyleIfChanged(j,"visibility","hidden"))}),this._reconcileTargetLabels(e,M);let P=(N,E)=>{var j,U,q;if(!N)return;let B=this._getMarkerModel(M,E);this._patchMarkerLabelAppearance(N,B),B!=null&&B.labelVisible&&B.visible&&((j=B.label)!=null&&j.text)?(this._setTextIfChanged(N,(q=(U=B.label)==null?void 0:U.text)!=null?q:null),this._setStyleIfChanged(N,"left",`${Number.isFinite(B.position)?B.position:0}%`)):this._setStyleIfChanged(N,"visibility","hidden")};P(S,"peak"),P(T,"floor"),e.querySelector(".bar-track")&&(this._positionTargetLabel(e),this._positionMarkerValueLabel(e,".peak-value-label",".peak-marker"),this._positionMarkerValueLabel(e,".floor-value-label",".floor-marker"),this._positionGenericMarkerLabels(e))}_update(e=null){var o,c,l,d;if(!this._hass||!this._config)return;this._historyDiagnostics.clear();let t=this.shadowRoot.querySelector(".rows");if(!t)return;let r=this._config.entities,n=r.map(u=>!!wt(this._hass.states,u.entity)),s=n.some((u,h)=>u!==this._rowPresence[h]);if(!this._rendered||s){this._rowGeneration+=1,this._rowPresence=n;let u="";for(let p=0;p<r.length;p++){let f=r[p],b=wt(this._hass.states,f.entity);if(!b){u+=`<div class="row" data-row-index="${p}"><span style="color:var(--error-color,red);font-size:12px;">Entity not found: ${ue(f.entity)}</span></div>`;continue}let m=this._resolve(f),y=this._buildRowViewModel(f,m,b),v=y.min,g=y.max,_=y.percent,w=this._getColor(_,m,v,g),k=y.primaryPresentation.number,x=y.primaryPresentation.unit,C=y.targetPercent,S=(c=(o=y.targetPresentation)==null?void 0:o.text)!=null?c:null,T=y.peakPercent,M=(d=(l=y.peakPresentation)==null?void 0:l.number)!=null?d:null;u+=this._buildRow(f,k,x,_,w,T,M,C,S,m.peak_marker.color,m.target_marker.color,v,g,p)}this._clearMarkerHover(),this._clearRowActionHandlers(),t.innerHTML=u,this._rendered=!0;let h=t.querySelectorAll(".row[data-entity]");h.forEach(p=>{let f=r[Number(p.dataset.rowIndex)],b=f?wt(this._hass.states,f.entity):null;f&&b&&this._patchRow(p,f,b)}),this._runPostLayoutPasses(h),this._attachRowActionHandlers(h),this._syncUniversalMessages();return}let a=t.querySelectorAll(".row[data-entity]");for(let u of a){let h=r[Number(u.dataset.rowIndex)];if(!h)continue;let p=wt(this._hass.states,h.entity);p&&this._patchRow(u,h,p,e)}this._runPostLayoutPasses(a),this._syncUniversalMessages()}}});function ia(i,e={}){let t=e.above?10:0,r=e.below?10:0,n=Math.max(0,i-t-r);return{above:t,below:r,railHeight:n,aboveY:0,belowY:i-9,compactGlyphs:t>0||r>0}}function ac(i,e,t){let r=[];for(let n of["above","below"]){let s=i.filter(a=>{var o,c;return a.lane===n&&a.visible&&a.labelVisible&&Number.isFinite(a.position)&&((c=(o=a.label)==null?void 0:o.text)==null?void 0:c.trim())}).map(a=>({marker:a,anchor:Math.max(0,Math.min(100,a.position))*e/100})).sort((a,o)=>a.anchor-o.anchor);s.forEach(({marker:a,anchor:o},c)=>{var m;let l=c?(s[c-1].anchor+o)/2+2:0,d=c+1<s.length?(o+s[c+1].anchor)/2-2:e,u=Math.max(0,d-l),h=a.label,p=h.text,f="full",b=t(p)+4;if(b>u&&(p=[h.showValue!==!1?h.number:"",h.showUnit!==!1?h.unit:""].filter(Boolean).join(" "),f="value",b=p?t(p)+4:1/0,!p&&!h.number&&!h.unit)){let y=Array.from((m=h.semanticText)!=null?m:"");for(;y.length>=3;){if(p=`${y.join("").trimEnd()}\u2026`,b=t(p)+4,b<=u){f="text";break}y.pop()}}!p||b>u||e<=0?r.push({id:a.id,lane:n,mode:"hidden",text:"",left:0,width:0}):r.push({id:a.id,lane:n,mode:f,text:p,left:Math.max(l,Math.min(o-b/2,d-b)),width:b})})}return r}var oc=L(()=>{});function lc(i,e){return be(e==null?void 0:e.entity_id)||typeof(e==null?void 0:e.area_id)=="string"&&e.area_id.trim().length>0}var rr,cc=L(()=>{lr();Ue();Si();es();ks();Ei();Js();Rn();Mn();Cn();zs();Ls();js();dn();Ys();Xs();Yi();zr();tn();St();oc();rr=class extends HTMLElement{constructor(){super(),this.attachShadow({mode:"open"}),this._historicalRuntime=new Xt,this._paintPresetHandle=null,this._paintPresetRegistry={status:"loading",presets:{}},this._paintPresetDiagnostics=[],this._baseDiagnostics={warnings:[],errors:[]},this._scaleHistory=null,this._previousRow=null,this._labelNodes=new Map,this._onLabelResize=()=>{for(let e of this._labelNodes.values())e.hidden=!0;this._scheduleLabelLayout()},this._updateComplete=Promise.resolve()}static getStubConfig(){return{type:"custom:sensor-bar-card-plus-feature"}}static async getConfigElement(){return or("sensor-bar-card-plus-feature-editor")}setConfig(e){if(!e||typeof e!="object"||Array.isArray(e))throw new Error("Invalid Sensor Bar Card Plus feature configuration");if(e.entities!==void 0)throw new Error("The feature displays one entity; use entity instead of entities");if(e.entity!=null&&e.entity!==""&&!be(e.entity))throw new Error("Feature entity must be a valid entity id");let t=JSON.stringify(e);t!==this._configKey&&(this._configKey=t,this._config={...e,...typeof e.entity=="string"?{entity:e.entity.trim()}:{}},this._configChanged=!0,this._syncPaintPresetRegistry(),this._requestUpdate())}set hass(e){var n,s;this._hass=e,this._syncPaintPresetRegistry();let t=(s=(n=this._normalized)==null?void 0:n.entities)!=null?s:[],r=t.some(a=>{var o,c;return((o=a.peak_marker)==null?void 0:o.window_entity)||((c=a.floor_marker)==null?void 0:c.window_entity)});this._historicalRuntime.setHass(e,r?Jt(t,e):null,()=>this._requestUpdate()),this._requestUpdate()}get hass(){return this._hass}set context(e){var t,r;!((t=this._config)!=null&&t.entity)&&((r=this._context)==null?void 0:r.entity_id)!==(e==null?void 0:e.entity_id)&&this._historicalRuntime.setConsumers([]),this._context=e,this._syncPaintPresetRegistry(),this._requestUpdate()}get context(){return this._context}set color(e){this._color=e,this._requestUpdate()}get color(){return this._color}set position(e){this._position=e,this._requestUpdate()}get position(){return this._position}get updateComplete(){return this._updateComplete}connectedCallback(){this._historicalRuntime.attach(),this._syncPaintPresetRegistry(),this._requestUpdate()}disconnectedCallback(){var e;this._historicalRuntime.detach(),ei(this),this._paintPresetDiagnostics=[],(e=this._tooltipController)==null||e.destroy(),this._tooltipController=null,this._stopLabelLayout()}_syncPaintPresetRegistry(){var t;let e=Zi(this._config);if(!this.isConnected||!((t=this._hass)!=null&&t.connection)||!e){this._paintPresetHandle&&(ei(this),this._requestUpdate());return}cn(this,()=>this._requestUpdate())}_requestUpdate(){this._updateScheduled||(this._updateScheduled=!0,this._updateComplete=Promise.resolve().then(()=>{this._updateScheduled=!1,this._reconcile()}))}_reconcile(){var u,h,p,f,b,m,y,v,g,_,w,k,x,C,S,T,M,P,A,D;let e=((u=this._config)==null?void 0:u.entity)||((h=this._context)==null?void 0:h.entity_id)||null;(this._configChanged||e!==this._entity)&&(this._entity=e,this._configChanged=!1,this._scaleHistory=null,this._previousRow=null,this._structureKey=null,this._normalized=this._config?Dr({...this._config,type:"custom:sensor-bar-card-plus",entity:void 0,entities:e?[{entity:e,...this._config.attribute!==void 0?{attribute:this._config.attribute}:{}}]:[]}):null,this._baseDiagnostics=Br(this._normalized),this._diagnostics=this._baseDiagnostics,this._historicalRuntime.setConsumers(Jt((f=(p=this._normalized)==null?void 0:p.entities)!=null?f:[],this._hass),()=>this._requestUpdate()));let t=(y=(m=(b=this._normalized)==null?void 0:b.entities)==null?void 0:m[0])!=null?y:null;this._resolvedAppearance=t,this._paintPresetDiagnostics=[],this._diagnostics=this._baseDiagnostics;let r=t?Xi(t.baseline,this._normalized.baseline,this._paintPresetRegistry):{paints:{},diagnostics:[]},n=ri(t==null?void 0:t.target_above,(v=this._normalized)==null?void 0:v.target_above,this._paintPresetRegistry),s=ni(t==null?void 0:t.target_below,(g=this._normalized)==null?void 0:g.target_below,this._paintPresetRegistry);if(t&&(Object.prototype.hasOwnProperty.call(ut(this._normalized.bar.paint),"preset")||Object.prototype.hasOwnProperty.call(ut(t.bar.paint),"preset")||Object.keys(r.paints).length||n.paint!==void 0||s.paint!==void 0||r.diagnostics.length)){let F=ii({inheritedPaint:this._normalized.bar.paint,paint:t.bar.paint,registry:this._paintPresetRegistry}),$={...t.baseline};for(let R of["above","below"])Object.prototype.hasOwnProperty.call(r.paints,R)&&($[R]={...(_=t.baseline)==null?void 0:_[R],paint:r.paints[R]});this._resolvedAppearance={...t,bar:{...t.bar,paint:F.paint},...Object.keys(r.paints).length?{baseline:$}:{},target_above:n,target_below:s},this._paintPresetDiagnostics=F.diagnostics.map(R=>({...R,path:`bar.${R.path}`,entity:e})).concat(r.diagnostics.map(R=>({...R,path:`baseline.${R.path}`,entity:e}))).concat(n.diagnostics.map(R=>({...R,path:`target.when_above.${R.path}`,entity:e}))).concat(s.diagnostics.map(R=>({...R,path:`target.when_below.${R.path}`,entity:e}))),this._diagnostics={...this._baseDiagnostics,warnings:[...(w=this._baseDiagnostics.warnings)!=null?w:[],...this._paintPresetDiagnostics.map(R=>{var I;return{...R,message:`${R.code}: ${(I=R.reference)!=null?I:"paint"}`}})]}}let o=xi(this._hass,e,(C=(x=(k=this._normalized)==null?void 0:k.entities)==null?void 0:x[0])==null?void 0:C.attribute).stateObj,c=null,l=this._config?e?this._hass?o?null:"Entity not found":"Waiting for Home Assistant":"Configure an entity":"Not configured",d=null;if(o&&((S=this._normalized)!=null&&S.entities[0])){let F=this._resolvedAppearance;if(c=Bi({hass:this._hass,entityConfig:F,entityState:o,historicalExtrema:Hi(this._historicalRuntime,F,this._hass),previousScale:this._scaleHistory}),this._scaleHistory={min:c.min,max:c.max},c.numericValue===null){let $=String((T=c.state)!=null?T:"").trim(),R=/^[+-]?(?:nan|infinity)$/i.test($);o.state==="unknown"?l="Unknown":o.state==="unavailable"?l="Unavailable":$&&!R?d=c.primaryPresentation.text:l="Not numeric"}}this._diagnostics={...this._diagnostics,warnings:[...((P=(M=this._diagnostics)==null?void 0:M.warnings)!=null?P:[]).filter(F=>F.code!=="target.invalid_ordering"),...(A=c==null?void 0:c.targetDiagnostics)!=null?A:[],...(D=c==null?void 0:c.historyDiagnostics)!=null?D:[]]},this._row=c,this._status=l,this._textValue=d,this._render(c,l),this._previousRow=l||d!==null?null:c}_ensureDom(){this._surface||(this.shadowRoot.innerHTML=`
      <style>
        ${cr}
        ${dr}
        ${ur('.surface[data-bar-animated="false"]')}
        :host {
          display: block;
          width: 100%;
          min-width: 0;
          min-height: var(--feature-height, 42px);
          height: auto;
        }
        .surface {
          position: relative; height: var(--feature-height, 42px); min-width: 0;
          --label-above: 0px; --label-below: 0px;
          --sbcp-row-height: calc(var(--feature-height, 42px) - var(--label-above) - var(--label-below));
        }
        #bar { position: absolute; top: var(--label-above); width: 100%; }
        .compact-labels { font: inherit; font-size: 9px; line-height: 9px; letter-spacing: normal; pointer-events: none; }
        .compact-marker-label {
          position: absolute; top: 0; height: 9px; padding: 0 2px; box-sizing: border-box;
          color: var(--marker-color); white-space: nowrap; overflow: hidden;
          pointer-events: none;
        }
        .compact-marker-label[data-lane="below"] { top: auto; bottom: 0; }
        /* Any reserved label lane caps all glyphs. Uniform scaling preserves shape and edge anchoring. */
        .surface[data-compact-glyphs="true"] .marker-shape-svg { transform: translateX(-50%) scale(0.5); }
        .surface[data-compact-glyphs="true"] :is(.peak-inset, .target-inset, .floor-inset) {
          transform: translateX(-50%) scale(calc(8 / 14)); transform-origin: 50% 100%;
        }
        .surface[data-compact-glyphs="true"] .peak-inset { transform-origin: 50% 0; }
        .surface[data-compact-glyphs="true"] :is(.peak-outset, .target-outset, .floor-outset) {
          transform: translateX(-50%) scale(0.8); transform-origin: 50% 0;
        }
        .surface[data-compact-glyphs="true"] .peak-outset { transform-origin: 50% 100%; }
        .bar-track {
          border-radius: var(--feature-border-radius, 12px);
          background: var(--secondary-background-color, #e8e8e8);
          background: color-mix(in srgb, var(--feature-color, var(--primary-color, #4a9eff)) 12%, var(--secondary-background-color, #e8e8e8));
        }
        .surface .bar-track *, .surface .marker-shape-svg path[data-shape] { pointer-events: none; }
        [hidden] { display: none !important; }
        .status {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          overflow: hidden;
          padding: 0 4px;
          box-sizing: border-box;
          border-radius: var(--feature-border-radius, 12px);
          background: var(--secondary-background-color, #e8e8e8);
          color: var(--secondary-text-color, #888);
          font: inherit;
          font-size: 12px;
        }
        ${pr}
        @media (prefers-reduced-motion: reduce) {
          .surface *, .surface *::before, .surface *::after { transition: none !important; animation: none !important; }
        }
      </style>
      <div id="surface" class="surface" role="group">
        <div id="bar" hidden></div>
        <div id="labels" class="compact-labels" aria-hidden="true"></div>
        <div id="status" class="status" aria-hidden="true"></div>
      </div>
      ${fr()}`,this._surface=this.shadowRoot.querySelector("#surface"),this._bar=this.shadowRoot.querySelector("#bar"),this._labels=this.shadowRoot.querySelector("#labels"),this._statusEl=this.shadowRoot.querySelector("#status"),pi(this.shadowRoot.querySelector(".sbcp-messages")))}_render(e,t){var u,h,p,f,b,m;this._ensureDom(),this.isConnected&&((u=this._tooltipController)!=null||(this._tooltipController=yr(this.shadowRoot))),br(this.shadowRoot.querySelector(".sbcp-messages"),this._diagnostics);let r=t?null:this._textValue;typeof this._color=="string"&&this._color?this.style.setProperty("--feature-color",this._color):this.style.removeProperty("--feature-color"),this._bar.hidden=!!(t||r!==null),this._statusEl.hidden=!t&&r===null,this._statusEl.textContent=(h=t!=null?t:r)!=null?h:"",this._surface.dataset.state=t?"unavailable":r!==null?"text":"numeric";let n=(p=e==null?void 0:e.markerLabelLaneOccupancy)!=null?p:{},s=ia(0,n);_e(this._surface,"--label-above",`${s.above}px`),_e(this._surface,"--label-below",`${s.below}px`),this._syncLabels(e,t||r!==null);let a=(e==null?void 0:e.name)||this._entity||"Sensor Bar Card Plus",o=((f=e==null?void 0:e.markers)!=null?f:[]).filter(y=>y.visible&&(y.showMarker||y.labelVisible)).map(y=>{var _,w;let v=y.type==="generic"?"Reference marker":`${y.type[0].toUpperCase()}${y.type.slice(1)}`,g=`${ft(y.value,null,(_=this._hass)==null?void 0:_.locale)}${e.displayUnit?` ${e.displayUnit}`:""}`;return`${v} at ${g}${y.labelVisible&&((w=y.label)!=null&&w.text)?`; label ${y.label.text}`:""}.`}).join(" ");if(this._surface.setAttribute("aria-label",t?`${a}${this._entity&&a!==this._entity?` (${this._entity})`:""}: ${t}${e?` (${e.state})`:""}`:r!==null?`${a}${this._entity&&a!==this._entity?` (${this._entity})`:""}: ${r}`:`${a} (${this._entity}): ${e.primaryPresentation.text}. Range ${ft(e.min,null,(b=this._hass)==null?void 0:b.locale)} to ${ft(e.max,null,(m=this._hass)==null?void 0:m.locale)}${e.displayUnit?` ${e.displayUnit}`:""}.${o?` ${o}`:""}`),t||r!==null)return;let c=Wi(e,this._resolvedAppearance,{height:"var(--sbcp-row-height)"});c.animated=c.animated&&!!this._previousRow,this._surface.dataset.barAnimated=c.animated?"true":"false";let l=JSON.stringify(c),d=JSON.stringify([c.baseline.configured,c.markers.filter(y=>y.type!=="target").map(y=>[y.type,y.id])]);d!==this._structureKey?(this._bar.innerHTML=hn(c),this._structureKey=d):l!==this._barRenderKey&&un(this._bar,c,{revealDuration:Jr(this._previousRow?{valuePercent:this._previousRow.percent,baselinePercent:this._previousRow.baselinePercent}:null,{valuePercent:e.percent,baselinePercent:e.baselinePercent})}),this._barRenderKey=l,this._scheduleLabelLayout()}_syncLabels(e,t){var a,o,c;let r=((a=e==null?void 0:e.markers)!=null?a:[]).filter(l=>l.labelVisible),n=new Set(r.map(l=>l.id));for(let[l,d]of this._labelNodes)n.has(l)||(d.remove(),this._labelNodes.delete(l));for(let l of r){if(!this._labelNodes.has(l.id)){let u=document.createElement("span");u.className="compact-marker-label",u.dataset.markerId=l.id,u.hidden=!0,this._labels.append(u),this._labelNodes.set(l.id,u)}let d=this._labelNodes.get(l.id);d.hidden=!0,d.dataset.lane=l.lane,_e(d,"--marker-color",ae($t(l),"#888888"))}if(this._labels.hidden=!!t,!(((o=e==null?void 0:e.markerLabelLaneOccupancy)==null?void 0:o.above)||((c=e==null?void 0:e.markerLabelLaneOccupancy)==null?void 0:c.below)))this._stopLabelLayout(),this._surface.dataset.compactGlyphs="false";else if(this.isConnected&&!this._labelObserver){this._labelObserver=new ResizeObserver(this._onLabelResize),this._labelObserver.observe(this._surface),this._labelFonts=document.fonts,this._labelFonts.addEventListener("loadingdone",this._onLabelResize);let l=this._labelFonts;l.ready.then(()=>{this._labelFonts===l&&this._scheduleLabelLayout()})}}_stopLabelLayout(){var e,t;(e=this._labelObserver)==null||e.disconnect(),this._labelObserver=null,(t=this._labelFonts)==null||t.removeEventListener("loadingdone",this._onLabelResize),this._labelFonts=null,this._labelFrame&&cancelAnimationFrame(this._labelFrame),this._labelFrame=null}_scheduleLabelLayout(){this._labelObserver&&(this._labelFrame||(this._labelFrame=requestAnimationFrame(()=>{this._labelFrame=null,this._layoutLabels()})))}_layoutLabels(){var s,a,o,c;let{width:e,height:t}=this._surface.getBoundingClientRect(),r=ia(t,(s=this._row)==null?void 0:s.markerLabelLaneOccupancy);this._surface.dataset.compactGlyphs=String(r.compactGlyphs),(a=this._labelMeasure)!=null||(this._labelMeasure=document.createElement("canvas").getContext("2d")),this._labelMeasure.font=getComputedStyle(this._labels).font;let n=ac((c=(o=this._row)==null?void 0:o.markers)!=null?c:[],e,l=>this._labelMeasure.measureText(l).width);for(let l of this._labelNodes.values())l.hidden=!0;for(let l of n){let d=this._labelNodes.get(l.id);d.dataset.mode=l.mode,d.textContent!==l.text&&(d.textContent=l.text),_e(d,"left",`${l.left}px`),_e(d,"width",`${l.width}px`),d.hidden=l.mode==="hidden"}}}});var _u=pc(()=>{sc();cc();lr();eo(ir,rr);for(let[i,e]of[["sensor-bar-card-plus",ir],["sensor-bar-card-plus-feature",rr]])customElements.get(i)||customElements.define(i,e);window.customCards=window.customCards||[];window.customCards.some(i=>i.type==="sensor-bar-card-plus")||window.customCards.push({type:"sensor-bar-card-plus",name:"Sensor Bar Card Plus",description:"Animated, colour-coded horizontal bar card for Home Assistant with extended target and layout features."});window.customCardFeatures=window.customCardFeatures||[];window.customCardFeatures.some(i=>i.type==="sensor-bar-card-plus-feature")||window.customCardFeatures.push({type:"sensor-bar-card-plus-feature",name:"Sensor Bar Card Plus",isSupported:lc,configurable:!0})});export default _u();
