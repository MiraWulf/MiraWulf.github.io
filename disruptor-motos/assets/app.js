"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(v,d=0)=>v==null||v===""?"—":Number(v).toLocaleString("en-GB",{maximumFractionDigits:d,minimumFractionDigits:d});
const money=v=>v==null?"Price TBC":"£"+fmt(v);
const CAT={naked:"Naked",sports:"Sports",adventure:"Adventure",retro:"Retro & café racer",ujm:"UJM-style",enduro:"Enduro",motocross:"Motocross",rally:"Rally",supermoto:"Supermoto",electric:"Electric"};
const STATUS={"on-sale":"On sale in UK",preorder:"UK pre-order",announced:"UK announced","prototype-announced":"Prototype announced"};
const PRICE_BASIS={"+OTR":"+ OTR","on-road":"on the road","rrp-unspecified":"RRP (OTR not stated)"};
const WEIGHT_BASIS={kerb:"kerb",wet:"wet",dry:"dry","claimed-unspecified":"claimed, basis not stated"};
const WEIGHT_SHORT={kerb:"kerb",wet:"wet",dry:"dry","claimed-unspecified":"claimed"};
const REGIME={road:"Road","adventure-road":"Adventure / road","electric-low-maintenance":"Electric, low maintenance","competition-enduro":"Competition enduro","competition-motocross":"Competition motocross","dual-sport-trail":"Dual-sport / trail","rally-competition":"Rally competition",unknown:"Not stated"};
const LICENCE={"off-road-only":"Off-road only"};
const priceBasis=b=>PRICE_BASIS[b.price_basis]||b.price_basis||"";
const weightBasis=b=>WEIGHT_BASIS[b.weight_basis]||b.weight_basis||"";
const regimeLabel=v=>REGIME[v]||String(v||"").replaceAll("-"," ");
const licenceLabel=v=>LICENCE[v]||v||"";
let BIKES=[],byId=new Map(),compare=new Set(),view="cards",scale={power:1,weight:1,price:1,ptw:1};
const state={q:"",powertrain:new Set(),category:new Set(),brand:"",origin:"",status:"",licence:"",regime:"",adjustable:false,rivals:false,sort:"name",
 ranges:{price:[null,null],power:[null,null],torque:[null,null],weight:[null,null],seat:[null,null],travel:[null,null]}};
const ptw=b=>(b.power_bhp&&b.weight_kg)?b.power_bhp/b.weight_kg*1000:null;
const perBhp=b=>(b.price_gbp&&b.power_bhp)?b.price_gbp/b.power_bhp:null;
const travel=b=>Math.max(b.front_travel_mm||0,b.rear_travel_mm||0)||null;
const name=b=>`${b.brand} ${b.model}${b.variant?" "+b.variant:""}`;
const imgSrc=b=>b.image&&b.image.file?b.image.file:null;

async function init(){
  try{
    const r=await fetch("data/bikes.json?v=20261219d"); if(!r.ok)throw new Error(r.status);
    const data=await r.json(); BIKES=data.bikes||data; byId=new Map(BIKES.map(b=>[b.id,b]));
    $("#dataStamp").textContent=`Data checked ${data.checked||"2026-12-19"}. ${BIKES.filter(b=>b.role==="disruptor").length} disruptors and ${BIKES.filter(b=>b.role==="rival").length} established rivals.`;
  }catch(e){ $("#grid").innerHTML=`<p class="empty">Catalogue data could not be loaded (${esc(e.message)}). Serve this folder over HTTP rather than opening the file directly.</p>`; return; }
  buildControls(); readURL(); renderHero(); renderRoutes(); apply(false);
  $("#electricBtn").addEventListener("click",()=>{state.powertrain=new Set(["electric"]);syncChips();apply();$("#catalogue").scrollIntoView({behavior:"smooth"});});
  $$("[data-close]").forEach(b=>b.addEventListener("click",()=>b.closest("dialog").close()));
  $$("dialog").forEach(d=>d.addEventListener("close",()=>{if(d.dataset.scrollY!=null)window.scrollTo(0,+d.dataset.scrollY);}));
  $("#compareOpen").addEventListener("click",openCompare);
  $("#compareClear").addEventListener("click",()=>{compare.clear();renderTray();apply(false);writeURL();});
}
function uniq(k,role){return [...new Set(BIKES.filter(b=>!role||b.role===role).map(b=>b[k]).filter(Boolean))].sort();}
function buildControls(){
  chipGroup("#fPowertrain",[["ice","Petrol (ICE)"],["electric","Electric"]],state.powertrain);
  chipGroup("#fCategory",Object.entries(CAT).filter(([k])=>BIKES.some(b=>b.category===k)),state.category);
  fillSelect("#fBrand",uniq("brand"));
  fillSelect("#fStatus",Object.entries(STATUS).filter(([k])=>BIKES.some(b=>b.uk_status===k)));
    const ranges=[["price","Price £"],["power","Power bhp"],["weight","Weight kg"]];
  $("#fRanges").innerHTML=ranges.map(([k,label])=>`<div class="range"><span>${label}</span>
    <input type="number" inputmode="numeric" placeholder="Min" aria-label="${label} minimum" data-range="${k}" data-end="0">
    <input type="number" inputmode="numeric" placeholder="Max" aria-label="${label} maximum" data-range="${k}" data-end="1"></div>`).join("");
  $$("[data-range]").forEach(i=>i.addEventListener("input",()=>{state.ranges[i.dataset.range][+i.dataset.end]=i.value===""?null:+i.value;apply();}));
  $("#fSearch").addEventListener("input",e=>{state.q=e.target.value.trim().toLowerCase();apply();});
  [["#fBrand","brand"],["#fStatus","status"],["#fSort","sort"]].forEach(([sel,k])=>
    $(sel).addEventListener("change",e=>{state[k]=e.target.value;apply();}));
  $("#fAdjustable").addEventListener("change",e=>{state.adjustable=e.target.checked;apply();});
  $("#fRivals").addEventListener("change",e=>{state.rivals=e.target.checked;apply();});
  $("#resetFilters").addEventListener("click",reset); $("#emptyReset").addEventListener("click",reset);
  $("#viewCards").addEventListener("click",()=>setView("cards"));
  $("#viewTable").addEventListener("click",()=>setView("table"));
}
function chipGroup(sel,items,set){
  $(sel).innerHTML=items.map(([v,l])=>`<button type="button" class="chip" data-v="${esc(v)}" aria-pressed="false">${esc(l)}</button>`).join("");
  $$(sel+" .chip").forEach(c=>c.addEventListener("click",()=>{
    set.has(c.dataset.v)?set.delete(c.dataset.v):set.add(c.dataset.v);
    c.setAttribute("aria-pressed",set.has(c.dataset.v)); apply();
  }));
}
function syncChips(){
  $$("#fPowertrain .chip").forEach(c=>c.setAttribute("aria-pressed",state.powertrain.has(c.dataset.v)));
  $$("#fCategory .chip").forEach(c=>c.setAttribute("aria-pressed",state.category.has(c.dataset.v)));
}
function fillSelect(sel,items){
  const el=$(sel); items.forEach(it=>{const [v,l]=Array.isArray(it)?it:[it,it];
    const o=document.createElement("option");o.value=v;o.textContent=l;el.appendChild(o);});
}
function reset(){
  Object.assign(state,{q:"",brand:"",origin:"",status:"",licence:"",regime:"",adjustable:false,rivals:false,sort:"name"});
  state.powertrain.clear();state.category.clear();
  Object.keys(state.ranges).forEach(k=>state.ranges[k]=[null,null]);
  $("#fSearch").value="";["#fBrand","#fStatus"].forEach(s=>$(s).value="");
  $("#fSort").value="name";$("#fAdjustable").checked=false;$("#fRivals").checked=false;
  $$("[data-range]").forEach(i=>i.value="");$$("[data-route]").forEach(x=>x.setAttribute("aria-pressed",!x.dataset.route));syncChips();apply();
}
function setView(v){view=v;$("#viewCards").setAttribute("aria-pressed",v==="cards");$("#viewTable").setAttribute("aria-pressed",v==="table");apply(false);}
function inRange(v,[lo,hi]){if(lo==null&&hi==null)return true;if(v==null)return false;return (lo==null||v>=lo)&&(hi==null||v<=hi);}
function filtered(){
  let list=BIKES.filter(b=>{
    if(b.role==="rival"&&!state.rivals&&!(state.brand&&b.brand===state.brand))return false;
    if(state.powertrain.size&&!state.powertrain.has(b.powertrain))return false;
    if(state.category.size&&!state.category.has(b.category))return false;
    if(state.brand&&b.brand!==state.brand)return false;
    if(state.origin&&b.origin!==state.origin)return false;
    if(state.status&&b.uk_status!==state.status)return false;
    if(state.licence&&b.licence!==state.licence)return false;
    if(state.regime&&b.service_regime!==state.regime)return false;
    if(state.adjustable&&!/adjust/i.test(b.suspension_adjustability||""))return false;
    if(!inRange(b.price_gbp,state.ranges.price))return false;
    if(!inRange(b.power_bhp,state.ranges.power))return false;
    if(!inRange(b.torque_nm,state.ranges.torque))return false;
    if(!inRange(b.weight_kg,state.ranges.weight))return false;
    if(!inRange(b.seat_mm,state.ranges.seat))return false;
    if(!inRange(travel(b),state.ranges.travel))return false;
    if(state.q){const rival=byId.get(b.rival_id);
      const hay=`${name(b)} ${b.brand} ${CAT[b.category]||""} ${rival?name(rival):""}`.toLowerCase();
      if(!hay.includes(state.q))return false;}
    return true;
  });
  const key={name:b=>name(b),"price-asc":b=>b.price_gbp??1e12,"price-desc":b=>-(b.price_gbp??-1),
    "power-desc":b=>-(b.power_bhp??-1),"torque-desc":b=>-(b.torque_nm??-1),"weight-asc":b=>b.weight_kg??1e12,
    "ptw-desc":b=>-(ptw(b)??-1),"value-asc":b=>perBhp(b)??1e12,"travel-desc":b=>-(travel(b)??-1)}[state.sort];
  return list.sort((a,b)=>{const x=key(a),y=key(b);return typeof x==="string"?x.localeCompare(y):x-y;});
}
function apply(push=true){const list=filtered();render(list);if(push)writeURL();}
function render(list){
  scale={power:Math.max(1,...list.map(b=>b.power_bhp||0)),weight:Math.max(1,...list.map(b=>b.weight_kg||0)),price:Math.max(1,...list.map(b=>b.price_gbp||0)),ptw:Math.max(1,...list.map(b=>ptw(b)||0))};
  const sn=$("#scaleNote"); if(sn)sn.textContent=list.length?`Bars are scaled to the highest value in the current filtered set (power ${fmt(scale.power)} bhp · weight ${fmt(scale.weight)} kg · price £${fmt(scale.price)}). Longer weight/price bars = heavier/pricier, not better.`:"";
  $("#resultsCount").textContent=`${list.length} bike${list.length===1?"":"s"} shown`;
  $("#empty").hidden=list.length>0;
  $("#grid").hidden=view!=="cards"; $("#tableWrap").hidden=view!=="table";
  if(view==="cards")$("#grid").innerHTML=list.map(card).join("");
  else $("#tableWrap").innerHTML=table(list);
  $$("[data-detail]").forEach(el=>el.addEventListener("click",()=>openDetail(el.dataset.detail)));
  $$("[data-compare]").forEach(el=>el.addEventListener("click",()=>toggleCompare(el.dataset.compare)));
}
function bars(b,sc=scale,showPtw=false){
  const row=(label,val,max,unit,cls)=>val==null?"":`<div class="bar-row"><span>${label}</span>
    <div class="bar-track" role="img" aria-label="${label} ${fmt(val,val%1?1:0)} ${unit}, scaled against ${fmt(max)} ${unit}"><div class="bar-fill ${cls}" style="width:${Math.max(2,Math.min(100,val/max*100))}%"></div></div>
    <span class="bar-val">${fmt(val,val%1?1:0)} ${unit}</span></div>`;
  return `<div class="bars">${row("Power",b.power_bhp,sc.power,"bhp","power")}${row("Weight",b.weight_kg,sc.weight,"kg","weight")}${b.price_gbp==null?"":`<div class="bar-row"><span>Price</span><div class="bar-track" role="img" aria-label="Price £${fmt(b.price_gbp)}, scaled against £${fmt(sc.price)}"><div class="bar-fill price" style="width:${Math.max(2,Math.min(100,b.price_gbp/sc.price*100))}%"></div></div><span class="bar-val">£${fmt(b.price_gbp)}</span></div>`}${showPtw?row("Bhp/t",ptw(b),sc.ptw,"","ptw"):""}</div>`;
}
function card(b){
  const rival=byId.get(b.rival_id),src=imgSrc(b);
  return `<article class="card ${b.role}">
    <div class="card-img">${src?`<img src="${esc(src)}" alt="${esc(b.image.alt||name(b))}" loading="lazy">`:""}
      <span class="badge ${b.powertrain==="electric"?"electric":""}">${b.role==="rival"?"Established rival":esc(CAT[b.category]||b.category)}</span></div>
    <div class="card-body">
      <h3><small>${esc(b.brand)} · ${esc(STATUS[b.uk_status]||"")}</small>${esc(b.model)}${b.variant?" "+esc(b.variant):""}</h3>
      <div class="price">${money(b.price_gbp)} <small>${esc(priceBasis(b))}</small></div>
      <div class="specrow">
        <div><b>${fmt(b.power_bhp,b.power_bhp%1?1:0)}</b><span>bhp</span></div>
        <div><b>${fmt(b.torque_nm,b.torque_nm%1?1:0)}</b><span>Nm${b.torque_basis&&/rear/.test(b.torque_basis)?" rear":""}</span></div>
        <div><b>${fmt(b.weight_kg)}</b><span>kg ${esc(WEIGHT_SHORT[b.weight_basis]||b.weight_basis||"")}</span></div>
        <div><b>${fmt(ptw(b))}</b><span>bhp/tonne</span></div>
      </div>
      ${bars(b)}
      ${b.service_regime&&b.service_regime!=="unknown"?`<p class="regime-badge">Service regime: <b>${esc(regimeLabel(b.service_regime))}</b>${b.service_minor?" · "+esc(b.service_minor):""}</p>`:""}
      ${rival?`<p class="rival-line">Closest rival: <b>${esc(name(rival))}</b> · ${money(rival.price_gbp)} · ${fmt(rival.power_bhp)} bhp · ${fmt(rival.weight_kg)} kg</p>`:""}
      <div class="card-actions">
        <button class="btn" type="button" data-detail="${esc(b.id)}">Details</button>
        <button class="btn compare-btn" type="button" data-compare="${esc(b.id)}" aria-pressed="${compare.has(b.id)}">${compare.has(b.id)?"In compare ✓":"Compare +"}</button>
      </div>
    </div></article>`;
}
function table(list){
  return `<table><thead><tr><th>Bike</th><th>Category</th><th class="num">Price</th><th class="num">bhp</th><th class="num">Nm</th><th class="num">kg</th><th class="num">bhp/t</th><th class="num">£/bhp</th><th>Closest rival</th><th></th></tr></thead>
  <tbody>${list.map(b=>{const r=byId.get(b.rival_id);return `<tr>
    <td><button type="button" class="btn" data-detail="${esc(b.id)}">${esc(name(b))}</button></td>
    <td>${esc(CAT[b.category]||b.category)}</td><td class="num">${money(b.price_gbp)}</td>
    <td class="num">${fmt(b.power_bhp)}</td><td class="num">${fmt(b.torque_nm)}</td>
    <td class="num">${fmt(b.weight_kg)} ${esc(WEIGHT_SHORT[b.weight_basis]||"")}</td><td class="num">${fmt(ptw(b))}</td>
    <td class="num">${perBhp(b)?"£"+fmt(perBhp(b)):"—"}</td><td>${r?esc(name(r)):"—"}</td>
    <td><button type="button" class="btn compare-btn" data-compare="${esc(b.id)}" aria-pressed="${compare.has(b.id)}">+</button></td></tr>`;}).join("")}</tbody></table>`;
}
function toggleCompare(id){
  if(compare.has(id))compare.delete(id);
  else if(compare.size>=4){alert("Compare holds up to four bikes. Remove one first.");return;}
  else compare.add(id);
  renderTray();apply(false);writeURL();
}
function renderTray(){
  $("#compareTray").hidden=compare.size===0;
  $("#trayItems").innerHTML=[...compare].map(id=>`<span>${esc(name(byId.get(id)))}</span>`).join("");
  $("#compareOpen").disabled=compare.size<2;
}
function specRows(b){
  const rows=[["UK status",STATUS[b.uk_status]],["Price",b.price_gbp?`${money(b.price_gbp)} ${priceBasis(b)} (checked ${b.price_checked||"—"})`:null],
   ["Licence",licenceLabel(b.licence)],["Engine / motor",b.engine],["Capacity",b.cc?b.cc+" cc":null],["Gears",b.gears],
   ["Power",b.power_bhp?`${fmt(b.power_bhp,1)} bhp${b.power_rpm?" @ "+fmt(b.power_rpm)+" rpm":""} (${b.power_basis||"claimed"})`:null],
   ["Torque",b.torque_nm?`${fmt(b.torque_nm,1)} Nm${b.torque_rpm?" @ "+fmt(b.torque_rpm)+" rpm":""} (${b.torque_basis||"claimed"})`:null],
   ["Weight",b.weight_kg?`${fmt(b.weight_kg)} kg (${weightBasis(b)||"basis not published"})`:null],
   ["Power-to-weight",ptw(b)?fmt(ptw(b))+" bhp/tonne":null],["£ per bhp",perBhp(b)?"£"+fmt(perBhp(b)):null],
   ["Frame",b.frame],["Front suspension",b.front_suspension],["Rear suspension",b.rear_suspension],
   ["Travel F/R",b.front_travel_mm||b.rear_travel_mm?`${fmt(b.front_travel_mm)} / ${fmt(b.rear_travel_mm)} mm`:null],
   ["Adjustability",b.suspension_adjustability],["Brakes",b.brakes],["Wheels / tyres",b.wheels_tyres],
   ["Seat height",b.seat_mm?fmt(b.seat_mm)+" mm":null],["Ground clearance",b.ground_clearance_mm?fmt(b.ground_clearance_mm)+" mm":null],
   ["Wheelbase",b.wheelbase_mm?fmt(b.wheelbase_mm)+" mm":null],["Fuel",b.fuel_litres?b.fuel_litres+" litres":null],
   ["Battery",b.battery_kwh?b.battery_kwh+" kWh":null],["Range / riding time",b.range_text],["Charging",b.charging_text],
   ["Electronics",(b.electronics||[]).join(", ")||null],["Equipment",(b.equipment||[]).join(", ")||null],
   ["Warranty",b.warranty],["Importer",b.importer],["Intended use",b.intended_use],
   ["Service regime",b.service_regime?regimeLabel(b.service_regime):null],
   ["Minor service",b.service_minor||"Not published"],["Major service",b.service_major],
   ["Valve check",b.valve_check],["Piston / top-end",b.piston_top_end],
   ["First service",b.first_service],["Service schedule basis",b.service_basis]];
  return rows.filter(([,v])=>v!=null&&v!=="").map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
}
function openDetail(id){
  const b=byId.get(id);if(!b)return;const rival=byId.get(b.rival_id),src=imgSrc(b);
  const pairScale=rival?{power:Math.max(b.power_bhp||0,rival.power_bhp||0,1),weight:Math.max(b.weight_kg||0,rival.weight_kg||0,1),price:Math.max(b.price_gbp||0,rival.price_gbp||0,1),ptw:Math.max(ptw(b)||0,ptw(rival)||0,1)}:scale;
  const delta=(x,y,unit,lower)=>x==null||y==null?"":`<span class="delta">${x-y>0?"+":""}${fmt(x-y,Math.abs(x-y)%1?1:0)} ${unit}</span>`;
  $("#detailBody").innerHTML=`
   ${src?`<figure class="detail-hero" style="margin:0"><img src="${esc(src)}" alt="${esc(b.image.alt||name(b))}">
     <figcaption>Photo: ${esc(b.image.credit||"Manufacturer press photo")}</figcaption></figure>`:""}
   <div class="detail">
    <p class="eyebrow">${esc(b.brand)} · ${esc(CAT[b.category]||b.category)} · ${esc(b.origin||"")}</p>
    <h2 id="detailTitle">${esc(b.model)}${b.variant?" "+esc(b.variant):""}</h2>
    <p class="sub">${esc(b.uk_status_evidence||"")}</p>
    <p>${esc(b.analysis||"")}</p>
    <div class="detail-grid">
      <section><h3>Specifications</h3><dl class="spec-list">${specRows(b)}</dl></section>
      <section><h3>Pros</h3><ul class="pros">${(b.pros||[]).map(p=>`<li>${esc(p)}</li>`).join("")}</ul>
        <h3>Cons</h3><ul class="cons">${(b.cons||[]).map(p=>`<li>${esc(p)}</li>`).join("")}</ul>
        <h3>Ownership</h3><p>${esc(b.ownership||"Not yet evidenced.")}</p></section>
    </div>
    ${rival?`<section><h3>Closest established rival</h3><p>${esc(b.rival_rationale||"")}</p>
      <div class="vs"><article><b>${esc(name(b))}</b><br>${money(b.price_gbp)} · ${fmt(b.power_bhp)} bhp · ${fmt(b.torque_nm)} Nm · ${fmt(b.weight_kg)} kg${bars(b,pairScale)}</article>
      <div class="mid">VS</div>
      <article><b>${esc(name(rival))}</b><br>${money(rival.price_gbp)} · ${fmt(rival.power_bhp)} bhp · ${fmt(rival.torque_nm)} Nm · ${fmt(rival.weight_kg)} kg${bars(rival,pairScale)}
      <br><button class="btn" type="button" data-detail="${esc(rival.id)}">View rival</button></article></div>
      <p class="fineprint">Bars above are scaled to the higher of these two bikes for each measure; longer weight/price bars mean heavier/pricier.</p><p>Difference (disruptor − rival): price ${delta(b.price_gbp,rival.price_gbp,"£")} · power ${delta(b.power_bhp,rival.power_bhp,"bhp")} · weight ${delta(b.weight_kg,rival.weight_kg,"kg")}</p></section>`:""}
    <section><h3>Reviews &amp; impressions</h3>
      ${(b.reviews||[]).length?b.reviews.map(r=>`<div class="review"><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.source)} — ${esc(r.title||"review")}</a> <small>(${esc(r.type||"")})</small><p>${esc(r.summary||"")}</p></div>`).join(""):"<p>No trusted review found yet; assessment above is based on published specifications only.</p>"}
    </section>
    <section><h3>Sources</h3><ul>${(b.sources||[]).map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a> <small>(${esc(s.kind||"")})</small></li>`).join("")}</ul>
    ${b.notes?`<p class="fineprint">${esc(b.notes)}</p>`:""}</section>
   </div>`;
  $$("#detailBody [data-detail]").forEach(el=>el.addEventListener("click",()=>openDetail(el.dataset.detail)));
  const d=$("#detailDialog"); if(!d.open){d.dataset.scrollY=window.scrollY;d.showModal();} d.scrollTop=0;
}
function openCompare(){
  const list=[...compare].map(id=>byId.get(id)).filter(Boolean);
  const cScale={power:Math.max(1,...list.map(b=>b.power_bhp||0)),weight:Math.max(1,...list.map(b=>b.weight_kg||0)),price:Math.max(1,...list.map(b=>b.price_gbp||0)),ptw:Math.max(1,...list.map(b=>ptw(b)||0))};
  const rows=[["Power / weight / price bars",b=>bars(b,cScale)],["Price",b=>money(b.price_gbp)+(priceBasis(b)?" "+priceBasis(b):"")],["Category",b=>CAT[b.category]||b.category],
   ["UK status",b=>STATUS[b.uk_status]||"—"],["Power",b=>fmt(b.power_bhp,1)+" bhp"],
   ["Torque",b=>fmt(b.torque_nm,1)+" Nm"+(b.torque_basis?" ("+b.torque_basis+")":"")],
   ["Weight",b=>fmt(b.weight_kg)+" kg "+(weightBasis(b)?"("+weightBasis(b)+")":"")],["bhp/tonne",b=>fmt(ptw(b))],
   ["£/bhp",b=>perBhp(b)?"£"+fmt(perBhp(b)):"—"],["Seat",b=>fmt(b.seat_mm)+" mm"],
   ["Travel F/R",b=>`${fmt(b.front_travel_mm)} / ${fmt(b.rear_travel_mm)} mm`],
   ["Suspension",b=>`${b.front_suspension||"—"}; ${b.rear_suspension||"—"}`],
   ["Adjustability",b=>b.suspension_adjustability||"—"],["Fuel/battery",b=>b.fuel_litres?b.fuel_litres+" L":b.battery_kwh?b.battery_kwh+" kWh":"—"],
   ["Service regime",b=>regimeLabel(b.service_regime||"unknown")],
   ["Minor service",b=>b.service_minor||"Not published"],["Major / valve / piston",b=>[b.service_major,b.valve_check,b.piston_top_end].filter(Boolean).join(" · ")||"Not published"],
   ["Warranty",b=>b.warranty||"—"]];
  $("#compareBody").innerHTML=`<div class="table-wrap"><table class="compare-table"><thead><tr><th></th>${list.map(b=>`<th>${esc(name(b))}</th>`).join("")}</tr></thead>
   <tbody>${rows.map(([label,fn])=>`<tr><th>${esc(label)}</th>${list.map(b=>`<td>${label.includes("bars")?fn(b):esc(fn(b))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
   <p class="fineprint">Weight bases and electric torque bases differ between manufacturers; check each bike's detail page before treating small differences as decisive.</p>`;
  const cd=$("#compareDialog"); cd.dataset.scrollY=window.scrollY; cd.showModal();
}
function renderHero(){
  const dis=BIKES.filter(b=>b.role==="disruptor");
  const stats=[[dis.length,"disruptors"],[BIKES.filter(b=>b.role==="rival").length,"established rivals"]];
  $("#heroStats").innerHTML=stats.map(([n,l])=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`).join("");
  const hero=dis.find(b=>/zxmoto/i.test(b.brand)&&imgSrc(b))||dis.find(b=>imgSrc(b));
  if(hero)$("#heroFig").innerHTML=`<img src="${esc(imgSrc(hero))}" alt="${esc(hero.image.alt||name(hero))}">
    <figcaption>${esc(name(hero))}<small>${money(hero.price_gbp)} · ${fmt(hero.power_bhp)} bhp · ${fmt(hero.weight_kg)} kg — photo: ${esc(hero.image.credit||"manufacturer press photo")}</small></figcaption>`;
}
function renderRoutes(){
  const routes=[["All bikes",null],["Adventure","adventure"],["Sports & naked","sports-naked"],["Off-road","offroad"],["Retro & café racer","retro"],["Electric","electric"]];
  $("#routes").innerHTML=routes.map(([l,v])=>`<button type="button" class="route" data-route="${v||""}" aria-pressed="${!v}"><b>${l}</b><span>${routeCount(v)} bikes</span></button>`).join("");
  $$("[data-route]").forEach(el=>el.addEventListener("click",()=>{
    $$("[data-route]").forEach(x=>x.setAttribute("aria-pressed",x===el));
    state.category.clear();state.powertrain.clear();
    const v=el.dataset.route;
    if(v==="electric")state.powertrain.add("electric");
    else if(v==="sports-naked")["sports","naked"].forEach(c=>state.category.add(c));
    else if(v==="offroad")["enduro","motocross","rally"].forEach(c=>state.category.add(c));
    else if(v==="retro")["retro","ujm"].forEach(c=>state.category.add(c));
    else if(v)state.category.add(v);
    syncChips();apply();$("#catalogue").scrollIntoView({behavior:"smooth"});
  }));
}
function routeCount(v){
  const dis=BIKES.filter(b=>b.role==="disruptor");
  if(!v)return dis.length; if(v==="electric")return dis.filter(b=>b.powertrain==="electric").length;
  const map={"sports-naked":["sports","naked"],offroad:["enduro","motocross","rally"],retro:["retro","ujm"]};
  return dis.filter(b=>(map[v]||[v]).includes(b.category)).length;
}
function writeURL(){
  const p=new URLSearchParams();
  if(state.q)p.set("q",state.q);
  if(state.powertrain.size)p.set("power",[...state.powertrain].join(","));
  if(state.category.size)p.set("cat",[...state.category].join(","));
  if(state.brand)p.set("brand",state.brand); if(state.sort!=="name")p.set("sort",state.sort);
  if(compare.size)p.set("compare",[...compare].join(","));
  history.replaceState(null,"",p.toString()?"?"+p:location.pathname);
}
function readURL(){
  const p=new URLSearchParams(location.search);
  state.q=p.get("q")||"";$("#fSearch").value=state.q;
  (p.get("power")||"").split(",").filter(Boolean).forEach(v=>state.powertrain.add(v));
  (p.get("cat")||"").split(",").filter(Boolean).forEach(v=>state.category.add(v));
  state.brand=p.get("brand")||"";$("#fBrand").value=state.brand;
  state.sort=p.get("sort")||"name";$("#fSort").value=state.sort;
  (p.get("compare")||"").split(",").filter(id=>byId.has(id)).slice(0,4).forEach(id=>compare.add(id));
  syncChips();renderTray();
}
document.addEventListener("DOMContentLoaded",init);
