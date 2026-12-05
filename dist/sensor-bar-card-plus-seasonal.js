function it(i){let t=i>>>0;return function(){t=t+1831565813>>>0;let r=t;return r=Math.imul(r^r>>>15,r|1),r^=r+Math.imul(r^r>>>7,r|61),((r^r>>>14)>>>0)/4294967296}}function nt(){let i=globalThis.crypto;if(i&&typeof i.getRandomValues=="function"){let t=new Uint32Array(1);return i.getRandomValues(t),t[0]}return Math.floor(Math.random()*4294967295)}function A(i=nt()){let t=it(i);return t.seed=i,t}function d(i,t,e){return!Number.isFinite(t)||!Number.isFinite(e)||e<=t?t:t+i()*(e-t)}function C(i,t,e){return Math.floor(d(i,t,e+1))}function W(i,t){let e=[...i];for(let r=e.length-1;r>0;r-=1){let o=Math.floor(t()*(r+1));[e[r],e[o]]=[e[o],e[r]]}return e}var Ct=Object.freeze(["peek","fall","travel","swing","pop","twinkle"]),H=Object.freeze({peek:[5e3,6500],snowfall:[1e4,15e3],travel:[5e3,6700],swing:[4800,6500],pop:[4400,6100],twinkle:[3400,5e3]}),V=Object.freeze(["top-left","top-right","bottom-left","bottom-right"]),N=`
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
`,b=i=>`${Math.round(i*100)/100}px`;function G(i,t,e){return Math.min(e,Math.max(t,i))}function w(i,t,e,r={}){var y,k,m;let o=t.width,a=t.height,n=Math.min((y=r.maxWidth)!=null?y:i.maxWidth,o*.62),l=(k=r.minWidth)!=null?k:i.minWidth,p=(m=r.maxHeight)!=null?m:a*.9,c=Math.min(n,o*.62,p*i.aspect),s=Math.max(l,c),f=r.preferLarge?Math.max(l,s*.78):l,h=d(e,f,s),u=h/i.aspect;return u>p&&(u=p,h=u*i.aspect),h=Math.max(l,h),u=h/i.aspect,{width:h,height:u}}function M(){return{}}function S(i,t){for(let[e,r]of Object.entries(t))i[`--sbcp-${e}`]=r;return i}var at=Object.freeze({"bottom-left":45,"bottom-right":-45,"top-left":135,"top-right":-135});function j(i,t,e,r=null){let o=V.includes(r)?r:V[Math.floor(e()*V.length)],{width:a,height:n}=w(i,t,e,{maxWidth:i.maxWidth,preferLarge:!0}),l=G(Math.min(t.width,t.height)*.025,1,7),p=o.includes("left"),c=o.includes("top"),s=p?-a*.2-l:t.width-a*.8+l,f=c?-n*.2-l:t.height-n*.8+l,h=(p?-1:1)*a*1.02,u=(c?-1:1)*n*1.02,y=at[o],k=M();return Object.assign(k,{left:b(s),top:b(f),width:b(a),height:b(n),transformOrigin:"50% 50%",animationDuration:`${Math.round(d(e,...H.peek))}ms`,animationDelay:`${Math.round(d(e,0,450))}ms`}),{style:S(k,{"from-x":b(h),"from-y":b(u),rotation:`${y}deg`,"rotation-from":`${(y*1.18).toFixed(2)}deg`,"rotation-to":`${y}deg`,"scale-from":"0.68"}),corner:o}}function $(i,t,e,r={}){var f,h;let o=r.width&&r.height?{width:r.width,height:r.height}:w(i,t,e,{maxWidth:r.maxWidth,preferLarge:!0}),a=Number.isFinite(i.baseY)?i.baseY:1,n=(f=r.left)!=null?f:G((t.width-o.width)/2,0,Math.max(0,t.width-o.width)),l=t.height-o.height*a+1,p=i.id==="tree"||i.id==="tree-micro",c=i.id==="snowman",s=M();return Object.assign(s,{left:b(n),top:b(l),width:b(o.width),height:b(o.height),transformOrigin:"50% 100%",animationDuration:`${Math.round(d(e,p?5400:4800,p?7e3:6400))}ms`,animationDelay:`${Math.round((h=r.delay)!=null?h:d(e,0,1100))}ms`}),S(s,{rotation:`${d(e,-3,3).toFixed(2)}deg`,"rotation-to":`${d(e,-2,2).toFixed(2)}deg`}),{style:s,width:o.width,height:o.height,animation:p?"grow":c?"bounce":"pop"}}function z(i,t,e,r={}){var s,f;let o=r.width&&r.height?{width:r.width,height:r.height}:w(i,t,e,{maxWidth:r.maxWidth,preferLarge:!0}),a=Number.isFinite(i.anchorY)?i.anchorY:.05,n=Number.isFinite(i.anchorX)?i.anchorX:.5,l=(s=r.left)!=null?s:G(d(e,0,Math.max(0,t.width-o.width)),0,Math.max(0,t.width-o.width)),p=Number.isFinite(i.topOffset)?i.topOffset:-o.height*a-2,c=M();return Object.assign(c,{left:b(l),top:b(p),width:b(o.width),height:b(o.height),transformOrigin:`${(n*100).toFixed(2)}% ${(a*100).toFixed(2)}%`,animationDuration:`${Math.round(d(e,...H.swing))}ms`,animationDelay:`${Math.round((f=r.delay)!=null?f:d(e,0,1e3))}ms`}),S(c,{amplitude:`${(d(e,6,13)*(e()<.5?-1:1)).toFixed(2)}deg`,drop:b(o.height*.7)}),{style:c,width:o.width,height:o.height}}function Y(i,t,e,r={}){var s,f,h,u;let o=(s=r.width)!=null?s:d(e,i.minWidth,Math.min(i.maxWidth,t.width*.09)),a=o/i.aspect,n=(f=r.duration)!=null?f:d(e,...H.snowfall),l=(h=r.delay)!=null?h:d(e,-n,1e4),p=M();Object.assign(p,{left:b((u=r.left)!=null?u:d(e,0,Math.max(0,t.width-o))),top:b(-a),width:b(o),height:b(a),animationDuration:`${Math.round(n)}ms`,animationDelay:`${Math.round(l)}ms`,animationIterationCount:"1",animationTimingFunction:"linear",transformOrigin:"50% 50%"});let c=d(e,-30,30);return S(p,{distance:b(t.height+a*2.2),drift:b(d(e,-t.width*.1,t.width*.1)),"rotation-from":`${c.toFixed(2)}deg`,"rotation-to":`${(c+d(e,35,190)*(e()<.5?-1:1)).toFixed(2)}deg`,opacity:d(e,.52,.9).toFixed(2)})}function P(i,t,e,r={}){var l,p,c,s,f,h,u,y,k;let o=(l=r.width)!=null?l:w(i,t,e).width,a=o/i.aspect,n=M();return Object.assign(n,{left:b((p=r.left)!=null?p:0),top:b((c=r.top)!=null?c:0),width:b(o),height:b(a),animationDuration:`${Math.round((s=r.duration)!=null?s:d(e,...H.travel))}ms`,animationDelay:`${Math.round((f=r.delay)!=null?f:0)}ms`}),S(n,{distance:b((h=r.distance)!=null?h:t.width+o*2),bob:b((u=r.bob)!=null?u:d(e,3,8)),rotation:`${((y=r.rotation)!=null?y:d(e,-2.2,2.2)).toFixed(2)}deg`,flip:r.direction===-1?"-1":"1",diagonal:b((k=r.diagonal)!=null?k:0)})}function X(i,t,e,r={}){var p,c,s,f;let o=(p=r.width)!=null?p:d(e,i.minWidth,Math.min(i.maxWidth,t.width*.12)),a=o/i.aspect,n=d(e,-25,25),l=M();return Object.assign(l,{left:b((c=r.left)!=null?c:d(e,0,Math.max(0,t.width-o))),top:b((s=r.top)!=null?s:d(e,0,Math.max(0,t.height-a))),width:b(o),height:b(a),animationDuration:`${Math.round(d(e,...H.twinkle))}ms`,animationDelay:`${Math.round((f=r.delay)!=null?f:d(e,0,900))}ms`,transformOrigin:"50% 50%"}),S(l,{rotation:`${n.toFixed(2)}deg`,opacity:d(e,.65,.95).toFixed(2)})}function Q(i,t,e,r={}){var c,s,f;let o=r.width&&r.height?{width:r.width,height:r.height}:w(i,t,e,{maxWidth:r.maxWidth}),a=G(Math.min(t.width,t.height)*.05,2,14),n=Math.max(a,t.width-o.width-a),l=Math.max(a,t.height-o.height-a),p=M();return Object.assign(p,{left:b((c=r.left)!=null?c:G(d(e,a,n),a,n)),top:b((s=r.top)!=null?s:G(d(e,a,l),a,l)),width:b(o.width),height:b(o.height),animationDuration:`${Math.round(d(e,...H.pop))}ms`,animationDelay:`${Math.round((f=r.delay)!=null?f:d(e,0,700))}ms`}),S(p,{rotation:`${d(e,-6,6).toFixed(2)}deg`,"rotation-to":`${d(e,-3,3).toFixed(2)}deg`}),{style:p,width:o.width,height:o.height}}function q({asset:i,dimensions:t,random:e}){var f,h,u;if(!i)return null;let{width:r,height:o}=w(i,t,e,{maxWidth:Math.min(i.maxWidth,44)}),a=i.role==="top"||i.role==="corner",n=G(Math.min(t.width,t.height)*.05,3,12),p=e()<.5?n:Math.max(n,t.width-r-n),c=a?-o*((f=i.anchorY)!=null?f:.03)+1:t.height-o*((h=i.baseY)!=null?h:1)+1,s=M();return Object.assign(s,{left:b(p),top:b(c),width:b(r),height:b(o),opacity:"0.96",transformOrigin:a?`50% ${(((u=i.anchorY)!=null?u:.03)*100).toFixed(2)}%`:"50% 100%",animationDuration:`${Math.round(d(e,12e3,2e4))}ms`}),S(s,{amplitude:`${d(e,2,4.5).toFixed(2)}deg`}),{asset:i,family:"always",style:s}}function K(i,t){var o;let e=Number(t==null?void 0:t.width)||0,r=Number(t==null?void 0:t.height)||0;return((o=i==null?void 0:i.assets)!=null?o:[]).filter(a=>e>=a.minCardWidth&&r>=a.minCardHeight)}var st=Object.freeze([["bottom",18],["top",17],["travel",16],["snowy-bottom",20],["peek",12],["single",7]]),lt=Object.freeze(["corner","bottom","top","pop","reindeer","sleigh"]);function _(i,t,e){return Math.min(e,Math.max(t,i))}function U(i){return i.width<230||i.height<74?3:i.width<420||i.height<120?4:6}function ct(i,t){let e=t.reduce((o,[,a])=>o+a,0),r=i()*e;for(let[o,a]of t)if(r-=a,r<=0)return o;return t.at(-1)[0]}var L=class{constructor(t,e){this.collection=t,this.random=e,this.decks=new Map}eligible(t){return K(this.collection,t)}_pool(t,e,r=null){let o=this.eligible(e).filter(a=>a.role===t);return r&&r.role===t?[r]:o}_drawPool(t,e,r=!1){if(!t.length||e<=0)return[];let o=t.map(c=>c.id).sort().join("|"),a=this.decks.get(o);a||(a=W(t,this.random),this.decks.set(o,a));let n=[],l=new Set,p=0;for(;n.length<e&&p<e*t.length+12;){p+=1;let c=null;for(;a.length;){let s=a.pop();if(r||!l.has(s.id)){c=s;break}}if(c||(a=W(t,this.random),this.decks.set(o,a),l.clear(),c=a.pop()),!c)break;n.push(c),l.add(c.id),l.size>=t.length&&n.length<e&&l.clear()}return n}_drawRole(t,e,r,o=null){return this._drawPool(this._pool(t,e,o),r)}_snowTypes(t,e=null){let r=this._pool("snow",t,e);return r.length?this._drawPool(r,Math.min(2,r.length)):[]}_sparkles(t,e){return this._drawRole("sparkle",t,e)}drawPersistent(t){let e=this.eligible(t).filter(r=>r.role!=="snow"&&r.role!=="sparkle"&&r.maxWidth<=56&&r.aspect<=1.6);return e.length?e[Math.floor(this.random()*e.length)]:null}_travel(t,e=null){let r=(e==null?void 0:e.role)==="sleigh"?e:this._drawRole("sleigh",t,1)[0];if(!r)return null;let o=this.random()<.55?1:2,a=this._drawRole("reindeer",t,o,(e==null?void 0:e.role)==="reindeer"?e:null);return a.length?{sleigh:r,reindeer:a,direction:this.random()<.5?1:-1}:null}_bottomAssets(t,e,r=!1){let o=this.eligible(t).filter(s=>s.id==="tree"||s.id==="tree-micro"),a=this.eligible(t).filter(s=>s.role==="bottom"&&s.id!=="tree"&&s.id!=="tree-micro"),n=Math.min(e,e>=3&&this.random()<.5?2:1),l=this._drawPool(o,n),p=this._drawPool(a,e-l.length),c=[...l,...p];if(r&&c.length>=2&&!c.some(s=>s.id==="snowman")){let s=this.eligible(t).filter(h=>h.id==="snowman"),f=this._drawPool(s,1)[0];f&&(c[c.length-1]=f)}return c.slice(0,e)}_single(t,e=null,r=null){if(e)return e.role==="snow"?this._sceneSnowfall(t,e):e.role==="sparkle"?this._sceneSparkles(t,e):e.role==="sleigh"||e.role==="reindeer"?{type:"single-travel",asset:e,snow:!1,sparkles:[]}:e.role==="bottom"?{type:"bottom",bottom:[e],top:[],corner:null,snow:!1,sparkles:[]}:e.role==="top"?{type:"top",bottom:[],top:[e],corner:null,snow:!1,sparkles:[]}:e.role==="corner"?{type:"peek",bottom:[],top:[],corner:e,snow:!1,sparkles:[]}:{type:"single",pop:e,bottom:[],top:[],corner:null,snow:!1,sparkles:[]};let o=this.eligible(t).filter(n=>lt.includes(n.role)&&(!r||n.family===r));if(!o.length)return null;let a=this._drawPool(o,1)[0];return a?a.role==="sleigh"||a.role==="reindeer"?{type:"single-travel",asset:a,snow:!1,sparkles:[]}:this._single(t,a):null}_sceneBottom(t,e=null){let r=t.width<190||t.height<76,o=_(C(this.random,r?1:2,r?2:4),1,U(t));return{type:"bottom",bottom:e?this._drawRole("bottom",t,o).filter(n=>n.family===e):this._bottomAssets(t,o),top:[],corner:null,snow:!1,sparkles:[]}}_sceneTop(t,e=null){let r=t.width<190||t.height<76,o=_(C(this.random,2,r?3:5),1,U(t)),a=this._drawRole("top",t,o).filter(n=>!e||n.family===e);return{type:"top",bottom:[],top:a,corner:null,snow:!1,sparkles:[]}}_sceneSnowyBottom(t){let e=U(t),r=t.width<190||t.height<76,o=_(C(this.random,1,Math.min(r?2:3,e)),1,e),a=this._bottomAssets(t,o,!0),n=this._snowTypes(t);return{type:"snowy-bottom",bottom:a,top:[],corner:null,snow:n.length>0,snowTypes:n,sparkles:[]}}_scenePeek(t){var n;let e=(n=this._drawRole("corner",t,1)[0])!=null?n:null;if(!e)return null;let r=Math.max(0,Math.min(U(t)-1,C(this.random,1,2))),o=this.random()<.5,a=o?this._drawRole("top",t,r):this._drawRole("bottom",t,r);return{type:"peek",corner:e,bottom:o?[]:a,top:o?a:[],snow:!1,sparkles:[]}}_sceneTravel(t){let e=this._travel(t);if(!e)return null;let r=this.random()<.55?this._snowTypes(t):[];return{type:"travel",travel:e,snow:r.length>0,snowTypes:r,sparkles:[]}}_sceneSnowfall(t,e=null){let r=this._snowTypes(t,e);return r.length?{type:"snowfall",snowTypes:r,snow:!0,sparkles:[]}:null}_sceneSparkles(t,e=null){let r=e?[e]:this._sparkles(t,C(this.random,2,5));return r.length?{type:"sparkles",sparkles:r}:null}create(t,e=null,r={}){var s;let{forcedAsset:o=null,family:a=null}=r,n=null,l=e==="random"?null:e;if(o&&!l)n=this._single(t,o,a);else if(l==="snowfall")n=this._sceneSnowfall(t,o);else if(l==="sparkles")n=this._sceneSparkles(t,o);else if(l==="bottom")n=o?this._single(t,o):this._sceneBottom(t,a);else if(l==="top")n=o?this._single(t,o):this._sceneTop(t,a);else if(l==="travel"){let f=this._travel(t,o),h=this.random()<.4?this._snowTypes(t):[];n=f?{type:"travel",travel:f,snow:h.length>0,snowTypes:h,sparkles:[]}:null}else l==="peek"?n=this._scenePeek(t):l==="single"?n=this._single(t,o,a):l==="snowy-bottom"?n=this._sceneSnowyBottom(t):l==="mixed"&&(n=null);if(!n){let f=this.eligible(t).some(y=>y.role==="sleigh")&&this.eligible(t).some(y=>y.role==="reindeer")&&t.width>=280,h=st.filter(([y])=>y!=="travel"||f).filter(([y])=>y!=="snowfall"||this.eligible(t).some(k=>k.role==="snow")).filter(([y])=>y!=="sparkles"||this.eligible(t).some(k=>k.role==="sparkle")),u=ct(this.random,h);u==="bottom"?n=this._sceneBottom(t):u==="top"?n=this._sceneTop(t):u==="travel"?n=this._sceneTravel(t):u==="snowy-bottom"?n=this._sceneSnowyBottom(t):u==="peek"?n=this._scenePeek(t):u==="single"?n=this._single(t,o,a):u==="snowfall"?n=this._sceneSnowfall(t):u==="sparkles"&&(n=this._sceneSparkles(t))}if(!n)return null;let p=J(n),c=!!o||l==="snowfall"||l==="sparkles";if(!c&&!n.snow&&this.random()<(n.type==="peek"?.45:.3)){let f=this._snowTypes(t);f.length&&(n.snow=!0,n.snowTypes=f)}return!c&&n.type!=="sparkles"&&!((s=n.sparkles)!=null&&s.length)&&this.random()<.35&&(n.sparkles=this._sparkles(t,C(this.random,2,5))),n.principalCount=p,n.maxPrincipals=U(t),n}};function J(i){var t,e,r,o;return(i!=null&&i.corner?1:0)+((e=(t=i==null?void 0:i.bottom)==null?void 0:t.length)!=null?e:0)+((o=(r=i==null?void 0:i.top)==null?void 0:r.length)!=null?o:0)+(i!=null&&i.travel?i.travel.reindeer.length+1:0)+(i!=null&&i.pop?1:0)+(i!=null&&i.asset?1:0)}function ft(i,t,e,r={}){var v,R;if(!i.length)return[];let o=_(Math.min(t.width,t.height)*.045,4,18),a=Math.max(o,(v=r.minLeft)!=null?v:o),n=Math.min(t.width-o,(R=r.maxRight)!=null?R:t.width-o),l=Math.max(40,n-a),p=d(e,5,11),c=l/i.length,s=i.map(g=>w(g,t,e,{maxWidth:Math.min(g.maxWidth,Math.max(g.minWidth,c-p)),maxHeight:t.height*.9,preferLarge:!0})),f=s.reduce((g,x)=>g+x.width,0)+p*(i.length-1),h=f>l?Math.max(.55,(l-p*(i.length-1))/(f-p*(i.length-1))):1,u=s.map(g=>g.width*h),y=s.map(g=>g.height*h),k=u.reduce((g,x)=>g+x,0)+p*(i.length-1),m=a+Math.max(0,(l-k)/2);return i.map((g,x)=>{let B=$(g,t,e,{left:m,width:u[x],height:y[x],delay:d(e,120,1100)});return m+=u[x]+p,{asset:g,family:"pop",animation:B.animation,style:B.style}})}function dt(i,t,e,r={}){var f,h;if(!i.length)return[];let o=_(Math.min(t.width,t.height)*.04,4,16),a=Math.max(o,(f=r.minLeft)!=null?f:o),n=Math.min(t.width-o,(h=r.maxRight)!=null?h:t.width-o),l=Math.max(40,n-a),p=d(e,5,10),c=l/i.length,s=i.map(u=>w(u,t,e,{maxWidth:Math.min(u.maxWidth,Math.max(u.minWidth,c-p)),maxHeight:t.height*.42,preferLarge:!0}));return i.map((u,y)=>{let k=s[y],m=a+y*c+Math.max(0,(c-k.width)/2)+d(e,-2,2),v=z(u,t,e,{left:m,width:k.width,height:k.height,delay:d(e,100,1200)});return{asset:u,family:"swing",style:v.style}})}function pt(i,t,e){let r=i.travel;if(!r)return[];let o=Math.min(118,t.width*.34),a=w(r.sleigh,t,e,{maxWidth:o}),n=w(r.reindeer[0],t,e,{maxWidth:Math.min(96,t.width*.3)}),l=_(t.width*.014,5,12),p=r.reindeer.length,c=a.width+l+p*n.width+(p-1)*3,s=Math.max(a.height,n.height),f=d(t.height*.1,Math.max(t.height*.1,t.height-s-t.height*.1)),h=r.direction,u=d(e,7200,8700),y=d(e,200,850),k=d(e,3,7),m=d(e,-2.2,2.2),v=e()<.5?d(e,-t.height*.06,t.height*.06):0,R=h===1?-c-24:t.width+24,g=h*(t.width+c+48),x=(T,F)=>h===1?R+T:R+(c-T-F),B=[];B.push({asset:r.sleigh,family:"travel",style:P(r.sleigh,t,e,{left:x(0,a.width),top:f+s-a.height,width:a.width,height:a.height,distance:g,direction:h,duration:u,delay:y,bob:k,diagonal:v,rotation:m})});let E=a.width+l;return r.reindeer.forEach((T,F)=>{let ot=f+s-n.height+(F%2===0?0:1);B.push({asset:T,family:"travel",style:P(T,t,e,{left:x(E,n.width),top:ot,width:n.width,height:n.height,distance:g,direction:h,duration:u,delay:y,bob:k,diagonal:v,rotation:m})}),E+=n.width+3}),B}function ht(i,t,e){var c;let r=(c=i.snowTypes)!=null?c:[];if(!r.length)return[];let o=t.width<260||t.height<90,a=Math.round(t.width*t.height/(o?9e3:7500)),n=_(a,o?5:8,o?9:16),l=[],p=Math.min(n,Math.max(o?Math.min(n,5):8,Math.round(n*12e3/22e3)));for(let s=0;s<n;s+=1){let f=r[s%r.length],h=Math.min(f.maxWidth,Math.max(f.minWidth,t.width*.055)),u=d(e,f.minWidth,Math.max(f.minWidth,h)),y=d(e,1e4,15e3),k=s<p?-((s+1)/(p+1))*y:d(e,250,1e4);l.push({asset:f,family:"fall",removeOnEnd:!0,style:Y(f,t,e,{width:u,duration:y,delay:k})})}return l}function ut(i,t,e){var r;return((r=i.sparkles)!=null?r:[]).map((o,a)=>{let n=d(e,o.minWidth,Math.min(o.maxWidth,t.width*.12));return{asset:o,family:"twinkle",style:X(o,t,e,{width:n,left:d(e,0,Math.max(0,t.width-n)),top:d(e,0,Math.max(0,t.height-n)),delay:150+a*220+d(e,0,260)})}})}function tt({scene:i,dimensions:t,random:e}){var c,s;if(!i)return{items:[],duration:0,principalCount:0};let r=[],o=i.corner?j(i.corner,t,e):null;o&&r.push({asset:i.corner,family:"peek",style:o.style});let a=o&&["top-right","bottom-right"].includes(o.corner),n=o&&["top-left","bottom-left"].includes(o.corner),l=a?{maxRight:t.width*.62}:n?{minLeft:t.width*.38}:{};if(r.push(...ft((c=i.bottom)!=null?c:[],t,e,l)),r.push(...dt((s=i.top)!=null?s:[],t,e,l)),r.push(...pt(i,t,e)),i.pop){let f=Q(i.pop,t,e);r.push({asset:i.pop,family:"pop",style:f.style})}if(i.asset){let f=w(i.asset,t,e).width,h=f/i.asset.aspect,u=e()<.5?1:-1,y=d(e,t.height*.12,Math.max(t.height*.12,t.height-h-t.height*.12)),k=u===1?-f:t.width;r.push({asset:i.asset,family:"travel",style:P(i.asset,t,e,{left:k,top:y,width:f,height:h,direction:u,distance:u*(t.width+f*2),diagonal:e()<.5?d(e,-t.height*.06,t.height*.06):0})})}r.push(...ht(i,t,e)),r.push(...ut(i,t,e));let p=r.reduce((f,h)=>Math.max(f,parseFloat(h.style.animationDuration||"0")+parseFloat(h.style.animationDelay||"0")),0);return{items:r,duration:Math.max(p,3500),principalCount:J(i)}}var et=Object.freeze({"bauble-emerald":`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Emerald Christmas bauble">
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
</svg>`});var bt=[{id:"santa-hat",label:"Santa hat",family:"peek",role:"corner",aspect:1,minWidth:20,maxWidth:56,minCardWidth:84,minCardHeight:64},{id:"santa-face",label:"Santa Claus",family:"peek",role:"corner",aspect:1,minWidth:22,maxWidth:58,minCardWidth:92,minCardHeight:68},{id:"snowflake",label:"Detailed snowflake",family:"fall",role:"snow",aspect:1,minWidth:14,maxWidth:38,minCardWidth:64,minCardHeight:52},{id:"snowflake-micro",label:"Micro snowflake",family:"fall",role:"snow",aspect:1,minWidth:10,maxWidth:22,minCardWidth:44,minCardHeight:36},{id:"reindeer",label:"Reindeer",family:"travel",role:"reindeer",aspect:1.5,minWidth:36,maxWidth:92,minCardWidth:120,minCardHeight:64},{id:"sleigh",label:"Sleigh with presents",family:"travel",role:"sleigh",aspect:1.5,minWidth:48,maxWidth:112,minCardWidth:150,minCardHeight:64},{id:"sleigh-santa",label:"Sleigh with Santa",family:"travel",role:"sleigh",aspect:1.5,minWidth:48,maxWidth:112,minCardWidth:150,minCardHeight:64},{id:"bauble-ruby",label:"Ruby bauble",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"bauble-emerald",label:"Emerald bauble",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"bauble-violet",label:"Violet bauble",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"bell",label:"Christmas bell",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:3/64},{id:"candy-cane",label:"Candy cane",family:"swing",role:"top",aspect:1,minWidth:16,maxWidth:48,minCardWidth:64,minCardHeight:52,anchorY:28/64,anchorX:36/64,topOffset:0},{id:"tree",label:"Detailed Christmas tree",family:"pop",role:"bottom",aspect:1,minWidth:32,maxWidth:104,minCardWidth:72,minCardHeight:64,baseY:58/64},{id:"tree-micro",label:"Micro Christmas tree",family:"pop",role:"bottom",aspect:1,minWidth:26,maxWidth:58,minCardWidth:48,minCardHeight:40,baseY:57/64},{id:"present-red",label:"Red/gold present",family:"pop",role:"bottom",aspect:1,minWidth:18,maxWidth:56,minCardWidth:60,minCardHeight:48,baseY:55/64},{id:"present-green",label:"Green/champagne present",family:"pop",role:"bottom",aspect:1,minWidth:18,maxWidth:56,minCardWidth:60,minCardHeight:48,baseY:55/64},{id:"snowman",label:"Snowman",family:"pop",role:"bottom",aspect:1,minWidth:20,maxWidth:58,minCardWidth:64,minCardHeight:54,baseY:60/64},{id:"ho-ho-ho",label:"Ho ho ho! lettering",family:"pop",role:"pop",aspect:2.5,minWidth:88,maxWidth:160,minCardWidth:190,minCardHeight:64},{id:"sparkle-cluster",label:"Sparkle cluster",family:"twinkle",role:"sparkle",aspect:1,minWidth:14,maxWidth:52,minCardWidth:40,minCardHeight:32},{id:"sparkle-gold",label:"Single golden sparkle",family:"twinkle",role:"sparkle",aspect:1,minWidth:12,maxWidth:34,minCardWidth:36,minCardHeight:28},{id:"sparkle-ice",label:"Single icy sparkle",family:"twinkle",role:"sparkle",aspect:1,minWidth:12,maxWidth:34,minCardWidth:36,minCardHeight:28}],yt=Object.freeze(bt.map(i=>Object.freeze({...i,svg:et[i.id]}))),rt=Object.freeze({id:"christmas",name:"Christmas",occasion:"christmas",assets:yt,familyCounts:Object.freeze({fall:Object.freeze({min:1,max:3}),twinkle:Object.freeze({min:2,max:4})})});var D=new WeakMap;function kt(i){var e;if(!i||typeof i!="object")return"data:image/svg+xml,";if(D.has(i))return D.get(i);let t=`data:image/svg+xml,${encodeURIComponent((e=i==null?void 0:i.svg)!=null?e:"")}`;return D.set(i,t),t}var Z=class{constructor(t,e={}){var r,o,a,n,l,p;this.host=t,this.document=(o=(r=e.document)!=null?r:t==null?void 0:t.ownerDocument)!=null?o:globalThis.document,this.window=(l=(n=e.window)!=null?n:(a=this.document)==null?void 0:a.defaultView)!=null?l:globalThis.window,this.collectionId=(p=e.collectionId)!=null?p:"seasonal",this.root=null,this.reducedMotionOverride=typeof e.reducedMotion=="boolean"?e.reducedMotion:null,this.reducedMotion=!!this.reducedMotionOverride,this.mediaQuery=null,this._boundMediaChange=c=>{this.reducedMotionOverride===null&&this.setReducedMotion(!!(c!=null&&c.matches))},this._boundAnimationEnd=c=>{var f;let s=c==null?void 0:c.target;((f=s==null?void 0:s.dataset)==null?void 0:f.seasonalRemoveOnEnd)==="true"&&s.remove()}}mount(){if(this.root)return this.root;if(!this.host||!this.document||typeof this.host.append!="function")return null;let t=this.document.createElement("div");if(!t||typeof t.setAttribute!="function"||typeof t.append!="function")return null;t.className="sbcp-seasonal",t.setAttribute("aria-hidden","true"),t.setAttribute("role","presentation"),t.setAttribute("inert",""),t.dataset.seasonalCollection=this.collectionId;let e=this.document.createElement("style");return e.textContent=N,e.dataset.sbcpSeasonalStyles="",t.append(e),this.root=t,t.addEventListener("animationend",this._boundAnimationEnd),this.host.append(t),this._watchReducedMotion(),this.setReducedMotion(this._readReducedMotion()),t}_readReducedMotion(){var t,e,r;if(this.reducedMotionOverride!==null)return this.reducedMotionOverride;try{return!!((r=(e=(t=this.window)==null?void 0:t.matchMedia)==null?void 0:e.call(t,"(prefers-reduced-motion: reduce)"))!=null&&r.matches)}catch(o){return!1}}_watchReducedMotion(){var t,e,r;if(!(this.mediaQuery||typeof((t=this.window)==null?void 0:t.matchMedia)!="function"))try{this.mediaQuery=this.window.matchMedia("(prefers-reduced-motion: reduce)"),typeof this.mediaQuery.addEventListener=="function"?this.mediaQuery.addEventListener("change",this._boundMediaChange):(r=(e=this.mediaQuery).addListener)==null||r.call(e,this._boundMediaChange)}catch(o){this.mediaQuery=null}}setReducedMotion(t){this.reducedMotion=!!t,this.root&&(this.root.dataset.reducedMotion=String(this.reducedMotion))}_createItem(t,e){var l,p,c,s,f;let r=this.document;if(!r)return null;let o=r.createElement("img");o.className="sbcp-seasonal-item",o.alt="",o.setAttribute("aria-hidden","true"),o.setAttribute("draggable","false"),o.decoding="async",o.loading="eager",o.src=kt(t.asset),o.dataset.seasonalAsset=t.asset.id,o.dataset.seasonalFamily=e?"always":t.family,e?o.dataset.seasonalPersistent="true":o.dataset.seasonalKind="effect",t.animation&&(o.dataset.seasonalAnimation=t.animation),t.removeOnEnd&&(o.dataset.seasonalRemoveOnEnd="true");for(let[h,u]of Object.entries((l=t.style)!=null?l:{}))h.startsWith("--")?o.style.setProperty(h,String(u)):o.style[h]=String(u);let a=Number.parseFloat(String((c=(p=t.style)==null?void 0:p.width)!=null?c:"")),n=Number.parseFloat(String((f=(s=t.style)==null?void 0:s.height)!=null?f:""));return Number.isFinite(a)&&(o.width=Math.max(1,Math.round(a))),Number.isFinite(n)&&(o.height=Math.max(1,Math.round(n))),o}_updateSurfaceTone(){var e,r,o,a,n,l,p,c;if(!this.root||!this.host)return;let t="dark";try{let s=(c=(o=(r=(e=this.window)==null?void 0:e.getComputedStyle)==null?void 0:r.call(e,this.host))==null?void 0:o.backgroundColor)!=null?c:(p=(l=(n=(a=this.document)==null?void 0:a.defaultView)==null?void 0:n.getComputedStyle)==null?void 0:l.call(n,this.host))==null?void 0:p.backgroundColor,f=String(s!=null?s:"").match(/rgba?\(([^)]+)\)/);if(f){let[h,u,y,k=1]=f[1].split(",").map(Number);Number.isFinite(k)&&k>.05&&(t=(.2126*h+.7152*u+.0722*y)/255>.6?"light":"dark")}}catch(s){}this.root.dataset.surface=t}showEffect(t){let e=this.mount();if(e){this._updateSurfaceTone(),this.clearEffect();for(let r of t!=null?t:[]){let o=this._createItem(r,!1);o&&e.append(o)}}}clearEffect(){if(this.root)for(let t of[...this.root.querySelectorAll('[data-seasonal-kind="effect"]')])t.remove()}showPersistent(t){let e=this.mount();if(!e)return;this._updateSurfaceTone(),this.clearPersistent();let r=this._createItem(t,!0);r&&e.append(r)}clearPersistent(){if(this.root)for(let t of[...this.root.querySelectorAll('[data-seasonal-persistent="true"]')])t.remove()}clear(){this.clearEffect(),this.clearPersistent()}destroy(){var t,e;this.mediaQuery&&(typeof this.mediaQuery.removeEventListener=="function"?this.mediaQuery.removeEventListener("change",this._boundMediaChange):(e=(t=this.mediaQuery).removeListener)==null||e.call(t,this._boundMediaChange)),this.mediaQuery=null,this.root&&(this.root.removeEventListener("animationend",this._boundAnimationEnd),this.root.remove()),this.root=null}};var O=Object.freeze({initialDelay:Object.freeze([1e3,5e3]),randomInterval:Object.freeze([300*1e3,1200*1e3]),forcedInitialDelay:Object.freeze([600,1400]),forcedInterval:Object.freeze([8e3,14e3]),layoutRetryDelay:180,layoutRetryLimit:6});function gt(i={}){return new I(i)}var I=class{constructor({getHost:t=()=>null,getDimensions:e=()=>null,mode:r="random",shown:o=!1,onShown:a=()=>{},collection:n=rt,random:l=A(),document:p=null,window:c=null,reducedMotion:s}={}){this.getHost=t,this.getDimensions=e,this.mode=r,this.onShown=a,this.collection=n,this.random=l,this.document=p,this.window=c,this.reducedMotion=s,this.selector=new L(n,l),this.overlay=null,this._shown=!!o,this._started=!1,this._destroyed=!1,this._active=!1,this._effectActive=!1,this._persistentActive=!1,this._timer=null,this._effectTimer=null,this._visibilityAttached=!1,this._layoutRetries=0,this._boundVisibility=()=>this._handleVisibilityChange()}_doc(){var t,e,r,o;return(o=(r=(e=this.document)!=null?e:(t=this.getHost())==null?void 0:t.ownerDocument)!=null?r:globalThis.document)!=null?o:null}_win(){var t,e,r,o;return(o=(r=(e=this.window)!=null?e:(t=this._doc())==null?void 0:t.defaultView)!=null?r:globalThis.window)!=null?o:null}_dimensions(){var o;let t=(o=this.getDimensions)==null?void 0:o.call(this),e=Number(t==null?void 0:t.width),r=Number(t==null?void 0:t.height);return!Number.isFinite(e)||!Number.isFinite(r)||e<24||r<24?null:{width:e,height:r}}_ensureOverlay(){var e,r,o;if(this.overlay)return this.overlay;let t=(e=this.getHost)==null?void 0:e.call(this);return t?(this.overlay=new Z(t,{document:this._doc(),window:this._win(),collectionId:(o=(r=this.collection)==null?void 0:r.id)!=null?o:"seasonal",reducedMotion:this.reducedMotion}),this.overlay.mount()?this.overlay:(this.overlay=null,null)):null}start(){this._destroyed||this._started||(this._started=!0,this._active=!0,this.resume())}resume(){if(!(this._destroyed||!this._active)){if(this.mode==="always"){this._ensurePersistent();return}if(!this._ensureOverlay()){this._scheduleLayoutRetry();return}if(this._ensureVisibilityListener(),!(this._effectActive||this._timer)){if(this.mode==="random"){this._shown?this._scheduleNext():this._scheduleInitial();return}this.mode==="forced"&&this._scheduleInitial(!0)}}}setMode(t){this._destroyed||t===this.mode||(this._cancelTimer(),this._endEffect({schedule:!1}),this._stopPersistent(),this.mode=t,this._active&&this.resume())}stop(){this._active=!1,this._cancelTimer(),this._endEffect({schedule:!1}),this._stopPersistent(),this._detachVisibilityListener(),this.overlay&&(this.overlay.destroy(),this.overlay=null)}_ensureVisibilityListener(){if(this._visibilityAttached)return;let t=this._doc();t!=null&&t.addEventListener&&(t.addEventListener("visibilitychange",this._boundVisibility),this._visibilityAttached=!0)}_detachVisibilityListener(){var t,e;this._visibilityAttached&&((e=(t=this._doc())==null?void 0:t.removeEventListener)==null||e.call(t,"visibilitychange",this._boundVisibility),this._visibilityAttached=!1)}_handleVisibilityChange(){var e;if(this._destroyed||!this._active)return;if(((e=this._doc())==null?void 0:e.visibilityState)==="hidden"){this._cancelTimer(),this._effectActive&&this._endEffect({schedule:!1});return}this._effectActive||this._timer||(this.mode==="random"?this._shown?this._scheduleNext():this._scheduleInitial():this.mode==="forced"&&this._scheduleInitial(!0))}_cancelTimer(){this._timer!==null&&(clearTimeout(this._timer),this._timer=null)}_schedule(t,e){this._cancelTimer(),this._timer=setTimeout(()=>{this._timer=null,!(this._destroyed||!this._active)&&t()},Math.max(0,e))}_scheduleInitial(t=!1){var r;if(((r=this._doc())==null?void 0:r.visibilityState)==="hidden")return;let e=t?O.forcedInitialDelay:O.initialDelay;this._schedule(()=>this._playEffect(),d(this.random,...e))}_scheduleNext(){var e;if(((e=this._doc())==null?void 0:e.visibilityState)==="hidden")return;let t=this.mode==="forced"?O.forcedInterval:O.randomInterval;this._schedule(()=>this._playEffect(),d(this.random,...t))}_scheduleLayoutRetry(){this._layoutRetries>=O.layoutRetryLimit||(this._layoutRetries+=1,this._schedule(()=>{this.mode==="always"?this._ensurePersistent():this._playEffect()},O.layoutRetryDelay))}_playEffect(){if(this._destroyed||!this._active||this._effectActive)return;let t=this._dimensions();if(!t){this._scheduleLayoutRetry();return}let e=this.selector.create(t);if(!e){this._scheduleLayoutRetry();return}let r=tt({scene:e,dimensions:t,random:this.random});if(!r.items.length||!this._ensureOverlay()){this._scheduleLayoutRetry();return}this._layoutRetries=0,this.overlay.showEffect(r.items),this._effectActive=!0,this._shown=!0,this.onShown(),this._effectTimer=setTimeout(()=>{this._effectTimer=null,this._endEffect()},Math.max(500,r.duration+220))}_endEffect({schedule:t=!0}={}){var e;this._effectTimer!==null&&(clearTimeout(this._effectTimer),this._effectTimer=null),(e=this.overlay)==null||e.clearEffect(),this._effectActive=!1,!(!t||this._destroyed||!this._active)&&(this.mode==="random"||this.mode==="forced")&&this._scheduleNext()}_ensurePersistent(){if(this._persistentActive)return;let t=this._dimensions();if(!t){this._scheduleLayoutRetry();return}let e=this.selector.drawPersistent(t),r=e?q({asset:e,dimensions:t,random:this.random}):null;if(!r||!this._ensureOverlay()){this._scheduleLayoutRetry();return}this._layoutRetries=0,this.overlay.showPersistent(r),this._persistentActive=!0}_stopPersistent(){var t;(t=this.overlay)==null||t.clearPersistent(),this._persistentActive=!1}destroy(){this._destroyed||(this._destroyed=!0,this._layoutRetries=0,this.stop())}};var wt=1;var Et="2b418ef48bd3de2687a46cd249e3733e69456cbe92c0b45b2f9df178c8efbf93";export{wt as SEASONAL_COMPANION_API,Et as buildIdentity,gt as createSeasonalSession};
