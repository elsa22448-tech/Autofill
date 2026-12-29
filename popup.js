const fields=["name","provincias","offices","tramites","docType","docNumber","fullName","nationality"];
const $=id=>document.getElementById(id);
let profiles=[], active=0;
const blank=()=>({name:"Profile 1",provincias:"",offices:"",tramites:"",docType:"NIE",docNumber:"",fullName:"",nationality:""});
function upper(v){return (v||"").toLocaleUpperCase("es-ES");}
function readForm(){return Object.fromEntries(fields.map(k=>[k,upper($(k==="name"?"profileName":k).value.trim())]));}
function writeForm(p){for(const k of fields){const el=$(k==="name"?"profileName":k);el.value=upper(p[k]??"");}}
// Keep every editable profile text field uppercase as the user types.
for(const id of ["profileName","provincias","offices","tramites","docNumber","fullName","nationality"]){
 const el=$(id); el.addEventListener("input",()=>{const a=el.selectionStart,b=el.selectionEnd;const v=upper(el.value);if(el.value!==v){el.value=v;try{el.setSelectionRange(a,b);}catch(_){}}});
}
function render(){ $("profileSelect").innerHTML="";profiles.forEach((p,i)=>{const o=document.createElement("option");o.value=i;o.textContent=p.name||`Profile ${i+1}`;$("profileSelect").append(o);});$("profileSelect").value=String(active);writeForm(profiles[active]||blank());}
function persist(msg){chrome.storage.local.set({profiles,activeProfile:active},()=>{$("status").textContent=msg;});}
chrome.storage.local.get({profiles:[],activeProfile:0,prefs:null},d=>{
 profiles=Array.isArray(d.profiles)?d.profiles:[];
 if(!profiles.length && d.prefs){profiles=[{...blank(),...d.prefs,name:"Profile 1"}];}
 if(!profiles.length) profiles=[blank()];
 active=Math.min(d.activeProfile||0,profiles.length-1);render();
});
$("profileSelect").addEventListener("change",()=>{profiles[active]=readForm();active=Number($("profileSelect").value);render();persist("Profile switched.");});
$("add").addEventListener("click",()=>{profiles[active]=readForm();profiles.push({...blank(),name:`Profile ${profiles.length+1}`});active=profiles.length-1;render();persist("New profile added. Fill it in and save.");});
$("delete").addEventListener("click",()=>{if(profiles.length===1){profiles=[blank()];active=0;}else{profiles.splice(active,1);active=Math.max(0,active-1);}render();persist("Profile deleted.");});
$("save").addEventListener("click",()=>{profiles[active]=readForm();persist("Profile saved on this device.");});
