(() => {
 if (window.__EXAS_V5_LOADED__) return;
 window.__EXAS_V5_LOADED__ = true;
 const norm=s=>(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 const lines=v=>(v||"").split(/\r?\n|,/).map(x=>x.trim()).filter(Boolean);
 const stop=new Set(["policia","policia nacional","tramite","tramites","oficina","extranjeria","para","de","del","la","el","y","en","por","con","una","un","expedicion","tarjeta"]);
 const tokens=s=>norm(s).split(/\s+/).filter(t=>t.length>=4&&!stop.has(t));
 const visible=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
 const fire=e=>{e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));};
 const $=id=>document.getElementById(id);
 let profiles=[],active=0,profile=null,last={},busy=false;
 function context(e){
   let a=[e.name,e.id,e.getAttribute("aria-label"),e.getAttribute("placeholder"),e.getAttribute("title")];
   if(e.id){let l=document.querySelector(`label[for="${CSS.escape(e.id)}"]`);if(l)a.push(l.innerText);}
   let p=e.closest("label");if(p)a.push(p.innerText);
   if(e.parentElement)a.push(e.parentElement.innerText);
   if(e.parentElement?.parentElement)a.push(e.parentElement.parentElement.innerText);
   return norm(a.join(" "));
 }
 function matchOption(s,prefs){
   const opts=[...s.options].filter(o=>o.value&&!o.disabled);
   for(const pref of prefs){
     const pn=norm(pref), pt=tokens(pref);
     let found=opts.find(o=>norm(o.textContent)===pn) ||
       opts.find(o=>{const on=norm(o.textContent);return on.length>3&&(on.includes(pn)||pn.includes(on));});
     if(!found && pt.length){
       let best=null,bestScore=0;
       for(const o of opts){
         const ot=new Set(tokens(o.textContent));
         const score=pt.reduce((n,t)=>n+(ot.has(t)?1:0),0);
         // One distinctive word is enough (e.g. "huellas"); prefer the strongest match.
         if(score>bestScore){best=o;bestScore=score;}
       }
       if(best && bestScore>=1)found=best;
     }
     if(found){if(s.value!==found.value){s.value=found.value;fire(s);}return found.textContent.trim();}
   }
   return "";
 }
 function selectByContext(prefs,patterns){
   if(!prefs.length)return "";
   for(const s of [...document.querySelectorAll("select")].filter(visible)){
     const c=context(s);
     if(patterns.some(p=>c.includes(p))){const v=matchOption(s,prefs);if(v)return v;}
   }
   return "";
 }
 function setField(e,value){if(!e||!value)return "";value=String(value).toLocaleUpperCase("es-ES");if(e.value!==value){e.focus();e.value=value;fire(e);}return e.value;}
 function validDocument(type,value){
   const v=String(value||"").trim().toLocaleUpperCase("es-ES").replace(/\s+/g,"");
   const t=norm(type);
   if(t==="nie")return /^[XYZ]\d{7}[A-Z]$/.test(v);
   if(t==="dni")return /^\d{8}[A-Z]$/.test(v);
   if(t==="pasaporte")return !!v && !/^[XYZ]\d{7}[A-Z]$/.test(v) && !/^\d{8}[A-Z]$/.test(v);
   return false;
 }
 const adminWords=new Set(["provincia","alicante","barcelona","madrid","valencia","malaga","cadiz","policia","policia nacional","extranjeria","huellas","tarjeta","recogida","asignacion","certificados","oficina","tramite","tramites","nie","dni","pasaporte"]);
 function validHumanName(value,p){
   const v=String(value||"").trim().toLocaleUpperCase("es-ES");
   if(!v || /\d/.test(v) || !/^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*)+$/u.test(v))return false;
   const n=norm(v);
   const known=[...lines(p?.provincias),...lines(p?.offices),...lines(p?.tramites)].map(norm);
   if(known.includes(n))return false;
   const words=n.split(/\s+/);
   if(words.some(w=>adminWords.has(w)))return false;
   return words.length>=2;
 }
 function fillByContext(value,patterns){
   if(!value)return "";
   const es=[...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]),textarea')].filter(e=>visible(e)&&!e.disabled&&!e.readOnly);
   const e=es.find(x=>patterns.some(p=>context(x).includes(p)));
   if(e)return setField(e,value);
   return "";
 }
 function fillNieNumber(value){
   if(!value)return "";
   // On the ICP mobile form the NIE input often has no useful name/id/label association.
   // It is the first editable text field immediately after the selected document-type radio.
   const radios=[...document.querySelectorAll('input[type="radio"]')].filter(visible);
   const chosen=radios.find(r=>r.checked);
   const textInputs=[...document.querySelectorAll('input:not([type]),input[type="text"],input[type="tel"]')]
     .filter(e=>visible(e)&&!e.disabled&&!e.readOnly);
   if(chosen){
     const following=textInputs.filter(e=>!!(chosen.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING));
     if(following.length)return setField(following[0],value);
   }
   // Fallback: first editable text input in the applicant section, excluding the name field.
   const candidate=textInputs.find(e=>!context(e).includes("nombre y apellidos"));
   return candidate?setField(candidate,value):"";
 }
 function pageKind(){
   const b=norm(document.body?.innerText||"");
   // Check the portal's actual step labels first. The procedure page may contain generic NIE words elsewhere.
   if(/selecciona oficina|selecciona tramite|tramites oficinas de extranjeria|tramites policia nacional/.test(b))return "procedure";
   if(/provincias disponibles|selecciona provincia/.test(b))return "province";
   if(/por favor introduce los siguientes datos del solicitante|pais de nacionalidad|nombre y apellidos|tipo de documento/.test(b))return "applicant";
   const selects=[...document.querySelectorAll("select")].filter(visible);
   if(selects.some(e=>/provincia|province/.test(context(e))))return "province";
   if(selects.some(e=>/oficina|office|tramite|procedimiento/.test(context(e))))return "procedure";
   const inputs=[...document.querySelectorAll("input,textarea")].filter(visible);
   if(inputs.some(e=>/nombre y apellidos|pais de nacionalidad/.test(context(e))))return "applicant";
   if(/cita previa extranjeria/.test(b))return "portal";
   return "other";
 }
 function row(k,v){const safe=(v||"Not detected / not set").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));return `<div class="exas-row"><small>${k}</small><b>${safe}</b></div>`;}
 function current(patterns){const s=[...document.querySelectorAll("select")].find(e=>visible(e)&&patterns.some(p=>context(e).includes(p)));return s?.selectedOptions?.[0]?.textContent?.trim()||"";}
 function selectedDoc(){const r=[...document.querySelectorAll('input[type="radio"]:checked')].find(visible);return r?(r.closest("label")?.innerText||r.parentElement?.innerText||"").trim():"";}
 function panelHTML(){
   const k=pageKind(),p=profile||{};
   let h=`<div class="exas-profile-head">Active profile: <b>${(p.name||"Profile").replace(/[&<>"]/g,"")}</b></div>`;
   h+=`<div class="exas-profiles"><div class="exas-section">Select a profile to auto-fill</div>`;
   profiles.forEach((x,i)=>{const nm=(x.name||`Profile ${i+1}`).replace(/[&<>"]/g,"");h+=`<button type="button" class="exas-profile ${i===active?"active":""}" data-profile="${i}">${i===active?"✓ ":""}${nm}</button>`;});
   h+=`</div><div class="exas-section">Detected page details</div>`;
   h+=row("Page",k)+row("Provincia",current(["provincia","province"])||last.province||"");
   h+=row("Office",current(["oficina","office","comisaria"])||last.office||"");
   h+=row("Extranjería trámite",current(["tramite oficinas","tramite","procedimiento"])||last.tramite||"");
   h+=row("Policía trámite",current(["tramites policia","policia"]));
   h+=row("Document type",p.docType||selectedDoc());
   const docInput=[...document.querySelectorAll('input:not([type]),input[type="text"],input[type="tel"]')].find(e=>visible(e)&&!e.readOnly&&!context(e).includes("nombre y apellidos"));
   h+=row("Document number",docInput?.value|| (validDocument(p.docType,p.docNumber)?p.docNumber:"Invalid format for selected type"))+row("Full name",p.fullName||"");
   h+=row("Nationality",current(["nacionalidad","pais de nacionalidad"])||last.nationality||"");
   $("exas-info").innerHTML=h;
   $("exas-info").querySelectorAll("[data-profile]").forEach(btn=>btn.addEventListener("click",async()=>{
     active=Number(btn.dataset.profile);profile=profiles[active];
     await chrome.storage.local.set({activeProfile:active});
     applyProfile();panelHTML();
   }));
 }
 function updateButtonVisibility(){
   const btn=$("exas-v5-btn"), panel=$("exas-v5-panel");
   const show=["province","applicant"].includes(pageKind());
   if(btn)btn.style.display=show?"block":"none";
   if(panel&&!show)panel.hidden=true;
 }
 function addUI(){
   if(!$("exas-v5-btn")&&document.body){
     const st=document.createElement("style");
     st.textContent=`#exas-v5-btn{position:fixed!important;right:12px!important;bottom:90px!important;z-index:2147483647!important;border:0!important;border-radius:24px!important;padding:12px 15px!important;background:#123b67!important;color:white!important;font:700 13px system-ui!important;box-shadow:0 3px 14px #0006!important}#exas-v5-panel{position:fixed!important;right:8px!important;bottom:145px!important;width:min(360px,calc(100vw - 16px))!important;max-height:72vh!important;overflow:auto!important;background:#fff!important;color:#172033!important;border:1px solid #b8c6d8!important;border-radius:14px!important;box-shadow:0 8px 30px #0006!important;z-index:2147483647!important;padding:13px!important;font:13px system-ui!important}#exas-v5-panel[hidden]{display:none!important}#exas-v5-panel h3{margin:0 0 9px!important;color:#123b67!important;font-size:16px!important}#exas-v5-panel .exas-row{padding:7px 0!important;border-bottom:1px solid #e6ebf1!important}#exas-v5-panel small{display:block!important;color:#64748b!important;font-size:11px!important}#exas-v5-panel b{display:block!important;overflow-wrap:anywhere!important}#exas-v5-panel .exas-profile-head{padding:8px;background:#edf4fc;border-radius:8px;margin-bottom:8px}#exas-v5-panel .exas-section{font-weight:750;color:#123b67;margin:10px 0 5px}#exas-v5-panel .exas-profile{display:block!important;width:100%!important;text-align:left!important;margin:5px 0!important;padding:9px 11px!important;border:1px solid #cbd5e1!important;border-radius:8px!important;background:#f1f5f9!important;color:#172033!important;font-weight:650!important}#exas-v5-panel .exas-profile.active{background:#dbeafe!important;border-color:#2563eb!important;color:#123b67!important}#exas-v5-panel .exas-action{margin:10px 6px 0 0!important;padding:8px 12px!important;border:0!important;border-radius:7px!important;background:#145aa0!important;color:white!important}`;
     document.documentElement.append(st);
     const btn=document.createElement("button");btn.id="exas-v5-btn";btn.type="button";btn.textContent="Profiles / Details";
     const panel=document.createElement("section");panel.id="exas-v5-panel";panel.hidden=true;
     panel.innerHTML='<h3>Cita Previa · Profiles</h3><div id="exas-info"></div><button class="exas-action" id="exas-refresh" type="button">Detect / Refresh</button><button class="exas-action" id="exas-close" type="button">Close</button>';
     document.body.append(btn,panel);
     btn.addEventListener("click",()=>{panel.hidden=!panel.hidden;panelHTML();});
     $("exas-close").addEventListener("click",()=>panel.hidden=true);
     $("exas-refresh").addEventListener("click",()=>{applyProfile();panelHTML();});
   }
   updateButtonVisibility();
 }
 function applyProfile(){
   if(!profile)return;
   const k=pageKind();
   if(k==="province"){const v=selectByContext(lines(profile.provincias),["provincia","province"]);if(v)last.province=v;}
   if(k==="procedure"){
     const o=selectByContext(lines(profile.offices),["oficina","office","comisaria"]);if(o)last.office=o;
     // Try both portal trámite dropdowns independently; matching a distinctive word is enough.
     const t1=selectByContext(lines(profile.tramites),["tramites oficinas","tramite oficinas","procedimiento"]);
     const t2=selectByContext(lines(profile.tramites),["tramites policia","tramite policia"]);
     if(t1)last.tramite=t1;else if(t2)last.tramite=t2;
   }
   if(k==="applicant"){
     const dt=norm(profile.docType||"");
     const radios=[...document.querySelectorAll('input[type="radio"]')].filter(visible);
     const r=radios.find(e=>{const t=norm(e.closest("label")?.innerText||e.parentElement?.innerText||"");return t===dt||(dt==="nie"&&t.includes("n i e"))||(dt==="dni"&&t.includes("dni"))||(dt==="pasaporte"&&t.includes("pasaporte"));});
     if(r&&!r.checked){r.checked=true;fire(r);}
     // Only paste a document number that matches the selected document type.
     if(validDocument(profile.docType,profile.docNumber)) fillNieNumber(profile.docNumber);
     // Only fill a plausible human name; reject province / office / trámite labels.
     if(validHumanName(profile.fullName,profile)) fillByContext(profile.fullName,["nombre y apellidos"]);
     const n=selectByContext(lines(profile.nationality),["nacionalidad","pais de nacionalidad"]);if(n)last.nationality=n;
   }
 }
 async function load(){
   if(busy)return;busy=true;
   try{const d=await chrome.storage.local.get({profiles:[],activeProfile:0,prefs:null});profiles=d.profiles||[];active=Math.min(d.activeProfile||0,Math.max(0,profiles.length-1));profile=profiles[active]||d.prefs||null;addUI();applyProfile();if($("exas-v5-panel")&&!$("exas-v5-panel").hidden)panelHTML();}
   finally{busy=false;}
 }
 // Uppercase manually typed applicant text (document number and full name) as well as auto-filled values.
 document.addEventListener("input",ev=>{
   const e=ev.target;
   if(!(e instanceof HTMLInputElement||e instanceof HTMLTextAreaElement))return;
   if(e.disabled||e.readOnly||e.type==="hidden"||e.type==="radio"||e.type==="checkbox"||e.type==="button"||e.type==="submit")return;
   if(pageKind()!=="applicant")return;
   const c=context(e);
   if(!/nie|dni|pasaporte|documento|nombre y apellidos/.test(c))return;
   const a=e.selectionStart,b=e.selectionEnd,v=e.value.toLocaleUpperCase("es-ES");
   if(e.value!==v){e.value=v;try{e.setSelectionRange(a,b);}catch(_){};}
 },true);
 let timer;
 function start(){addUI();load();}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
 const mo=new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{addUI();applyProfile();if($("exas-v5-panel")&&!$("exas-v5-panel").hidden)panelHTML();},350);});
 mo.observe(document.documentElement,{childList:true,subtree:true});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&(changes.profiles||changes.activeProfile||changes.prefs))load();});
})();