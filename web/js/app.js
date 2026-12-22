"use strict";
const $=id=>document.getElementById(id);
const colors=["#3867d5","#088d9a","#8150c2","#d18815","#4d8d54","#657389"];
const types=["Date","Alphanumeric","Numeric","Text","Constant"];
const sample=()=>({name:"WMS Receiving Label",barcodeType:"QR_CODE",fields:[
{name:"Date",type:"Date",length:8,alignment:"left",padding:" ",value:"20261222"},
{name:"Item Code",type:"Alphanumeric",length:30,alignment:"left",padding:" ",value:"ITEM-000145"},
{name:"Lot No.",type:"Alphanumeric",length:20,alignment:"left",padding:" ",value:"LOT-0012"},
{name:"Qty",type:"Numeric",length:10,alignment:"right",padding:"0",value:"150"}
]});
const lengthOf=s=>Array.from(String(s)).length;
let format=sample(),saved=[],output="",valid=false,toastTimer;
const storageKey="anybarcode.formats.ui.v1";
try{saved=JSON.parse(localStorage.getItem(storageKey)||"[]");if(!Array.isArray(saved))saved=[];}catch{saved=[];}
function toast(msg){$("toast").textContent=msg;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,3500);}
function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function select(options,value,cls,onchange){const s=element("select",cls);for(const [v,t] of options){const opt=element("option","",t);opt.value=v;s.append(opt);}s.value=value;s.addEventListener("change",()=>onchange(s.value));return s;}
function input(value,cls,onchange,type="text"){const i=element("input",cls);i.type=type;i.value=value;i.addEventListener("change",()=>onchange(i.value));return i;}
function go(page){document.querySelectorAll(".page").forEach(p=>p.hidden=p.id!==page);document.querySelectorAll(".nav").forEach(b=>{b.classList.toggle("active",b.dataset.page===page);b.setAttribute("aria-current",b.dataset.page===page?"page":"false");});$("crumb").textContent=({designer:"Format Designer",generator:"Generator",reader:"Reader",history:"History"})[page];if(page==="history")renderHistory();}
document.querySelectorAll("[data-page],[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page||b.dataset.go)));
$("collapse").addEventListener("click",()=>document.body.classList.toggle("collapsed"));
function cell(row,child){const td=element("td");if(child instanceof Node)td.append(child);else td.textContent=child;row.append(td);}
function fieldButton(label,title,fn,disabled=false,cls=""){const b=element("button","mini "+cls,label);b.title=title;b.setAttribute("aria-label",title);b.disabled=disabled;b.addEventListener("click",fn);return b;}
function render(){
$("formatName").value=format.name;$("barcodeType").value=format.barcodeType;
const rows=$("fields");rows.replaceChildren();let pos=1;
format.fields.forEach((f,i)=>{
 const r=element("tr");
 const name=input(f.name,"field-name",v=>{f.name=v;render();});name.setAttribute("aria-label","Field "+(i+1)+" name");cell(r,name);
 cell(r,select(types.map(t=>[t,t]),f.type,"field-type",v=>{f.type=v;render();}));
 const len=input(f.length,"field-length",v=>{f.length=Math.max(1,Math.min(999,Math.floor(Number(v)||1)));render();},"number");len.min=1;len.max=999;len.setAttribute("aria-label","Field length");cell(r,len);
 cell(r,select([["left","Left"],["right","Right"]],f.alignment,"field-align",v=>{f.alignment=v;update();}));
 const pad=select([[" ","Space"],["0","Zero"],["custom","Custom"]],f.padding===" "||f.padding==="0"?f.padding:"custom","field-pad",v=>{if(v==="custom"){const c=prompt("Enter one padding character",f.padding===" "||f.padding==="0"?"-":f.padding);if(c===null){render();return;}if(lengthOf(c)!==1){toast("Padding must contain exactly one character.");render();return;}f.padding=c;}else f.padding=v;render();});pad.title=f.padding===" "?"Space":"Padding: "+f.padding;cell(r,pad);
 const position=element("span","position",pos+"–"+(pos+f.length-1));cell(r,position);pos+=f.length;
 const actions=element("div","row-actions");actions.append(fieldButton("↑","Move field up",()=>move(i,-1),i===0),fieldButton("↓","Move field down",()=>move(i,1),i===format.fields.length-1),fieldButton("×","Remove field",()=>{format.fields.splice(i,1);render();},false,"danger"));cell(r,actions);rows.append(r);
 });
 const test=$("testInputs");test.replaceChildren();
 format.fields.forEach((f,i)=>{const label=element("label");const title=element("span");title.append(element("span","",f.name||"Unnamed field"),element("small","",f.length+" chars"));const inp=element("input");inp.value=f.value||"";inp.placeholder=f.type==="Date"?"YYYYMMDD":"Enter value";inp.dataset.index=i;inp.addEventListener("input",()=>{f.value=inp.value;update();});label.append(title,inp);test.append(label);});
 update();renderSaved();
}
function move(i,d){const j=i+d;if(j<0||j>=format.fields.length)return;[format.fields[i],format.fields[j]]=[format.fields[j],format.fields[i]];render();}
function checkField(f){const val=String(f.value||"");
 if(!f.name.trim())return "Field name is required";
 if(lengthOf(val)>f.length)return "exceeds "+f.length+" characters";
 if(f.type==="Numeric"&&val&&!/^\d+$/.test(val))return "must be numeric";
 if(f.type==="Alphanumeric"&&val&&!/^[A-Za-z0-9 ._/-]+$/.test(val))return "contains unsupported characters";
 if(f.type==="Date"&&val){if(!/^\d{8}$/.test(val))return "must be YYYYMMDD";const year=+val.slice(0,4),month=+val.slice(4,6),day=+val.slice(6,8);const dt=new Date(0);dt.setUTCFullYear(year,month-1,day);if(year<1||dt.getUTCFullYear()!==year||dt.getUTCMonth()!==month-1||dt.getUTCDate()!==day)return "invalid date";}
 return "";
}
function update(){
 const total=format.fields.reduce((n,f)=>n+f.length,0);
 $("fieldCount").textContent=format.fields.length;$("totalLength").textContent=total;$("totalFields").textContent=format.fields.length;$("totalTable").textContent="Total: "+total+" characters";
 $("structure").replaceChildren();$("legend").replaceChildren();$("payload").replaceChildren();
 let errors=[],parts=[];if(!format.name.trim())errors.push("Format name is required.");if(!format.fields.length)errors.push("Add at least one field.");
 format.fields.forEach((f,i)=>{
 const col=colors[i%colors.length],seg=element("div","segment",String(f.length));seg.style.flex=String(f.length);seg.style.background=col;seg.title=f.name+": "+f.length+" characters";$("structure").append(seg);
 const legend=element("span"),sw=element("i","swatch");sw.style.background=col;legend.append(sw,document.createTextNode((f.name||"Unnamed")+" ("+f.length+")"));$("legend").append(legend);
 const err=checkField(f);if(err)errors.push((f.name||"Unnamed")+": "+err);const inp=$("testInputs").querySelector('[data-index="'+i+'"]');if(inp){inp.classList.toggle("invalid",!!err);inp.setAttribute("aria-invalid",String(!!err));}
 const value=String(f.value||""),pad=f.padding.repeat(Math.max(0,f.length-lengthOf(value)));
 const order=f.alignment==="right"?[[pad,true],[value,false]]:[[value,false],[pad,true]];
 for(const [x,p] of order){const span=element("span",p?"padchar":"",p?x.replace(/ /g,"·"):x);$("payload").append(span);parts.push(x);}
 });
 output=parts.join("");if(format.barcodeType==="CODE_39"&&!/^[A-Z0-9 .$/+%\-]+$/.test(output))errors.push("Code 39 supports uppercase A–Z, 0–9 and selected symbols.");
 valid=errors.length===0;$("metrics").textContent=lengthOf(output)+" characters · "+new TextEncoder().encode(output).length+" UTF-8 bytes";
 $("validation").classList.toggle("error",!valid);$("validation").textContent=valid?"✓ Format is valid. "+total+" characters ready.":errors.join(" · ");
 $("copyOutput").disabled=!valid;$("useFormat").disabled=!valid;
}
function exportObject(){return {version:1,name:format.name,barcodeType:format.barcodeType,totalLength:format.fields.reduce((n,f)=>n+f.length,0),fields:format.fields.map(({value,...f})=>({...f,defaultValue:f.type==="Constant"?value:""}))};}
function normalize(obj){
 if(!obj||typeof obj.name!=="string"||!obj.name.trim()||!Array.isArray(obj.fields)||obj.fields.length<1||obj.fields.length>100)throw Error("Invalid format");
 if(obj.barcodeType&&!["QR_CODE","CODE_39"].includes(obj.barcodeType))throw Error("Invalid barcode type");
 const fields=obj.fields.map(f=>{if(!f||typeof f.name!=="string"||!f.name.trim()||!Number.isInteger(f.length)||f.length<1||f.length>999)throw Error("Invalid field name or length");const type=types.find(t=>t.toLowerCase()===String(f.type||"Text").toLowerCase());if(!type)throw Error("Unsupported field type");const alignment=f.alignment||"left";if(!["left","right"].includes(alignment))throw Error("Invalid alignment");const padding=f.paddingChar??f.padding??" ";if(typeof padding!=="string"||lengthOf(padding)!==1)throw Error("Invalid padding character");return {name:f.name,type,length:f.length,alignment,padding,value:String(f.defaultValue??f.value??"")};});
 return {name:obj.name,barcodeType:obj.barcodeType||"QR_CODE",fields};
}
function renderSaved(){const sel=$("savedFormats");sel.replaceChildren();const draft=element("option","","Current draft");draft.value="";sel.append(draft);saved.forEach((f,i)=>{const opt=element("option","",f.name);opt.value=String(i);sel.append(opt);});}
function renderHistory(){const node=$("historyList");node.replaceChildren();if(!saved.length){node.append(element("p","","No saved formats. Save a format in Format Designer to see it here."));return;}saved.forEach((f,i)=>{const row=element("div","history-entry");const info=element("div");info.append(element("strong","",f.name),element("p","",f.fields.length+" fields · "+f.totalLength+" characters"));const b=element("button","btn small","Open");b.addEventListener("click",()=>{try{format=normalize(saved[i]);render();go("designer");}catch(e){toast(e.message);}});row.append(info,b);node.append(row);});}
$("formatName").addEventListener("input",e=>{format.name=e.target.value;update();});$("barcodeType").addEventListener("change",e=>{format.barcodeType=e.target.value;update();});
$("addField").addEventListener("click",()=>{format.fields.push({name:"New Field",type:"Text",length:10,alignment:"left",padding:" ",value:""});render();});
$("newFormat").addEventListener("click",()=>{if(confirm("Start a new format? Unsaved changes in the current draft will be discarded.")){format={name:"New format",barcodeType:"QR_CODE",fields:[]};render();}});
$("resetValues").addEventListener("click",()=>{format.fields.forEach(f=>f.value="");render();});
$("savedFormats").addEventListener("change",e=>{if(e.target.value==="")return;try{format=normalize(saved[Number(e.target.value)]);render();toast("Format loaded");}catch(err){toast(err.message);}});
$("save").addEventListener("click",()=>{try{const obj=exportObject();normalize(obj);const idx=saved.findIndex(f=>f.name===obj.name);if(idx>=0&&!confirm("Replace saved format "+obj.name+"?"))return;const next=[...saved];if(idx>=0)next[idx]=obj;else next.push(obj);localStorage.setItem(storageKey,JSON.stringify(next));saved=next;renderSaved();toast("Format saved locally");}catch(err){toast("Cannot save: "+err.message);}});
$("export").addEventListener("click",()=>{try{const data=exportObject();normalize(data);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=element("a");a.href=url;a.download=(format.name.replace(/[^a-zA-Z0-9_-]+/g,"_")||"format")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Format exported");}catch(err){toast("Cannot export: "+err.message);}});
$("import").addEventListener("click",()=>$("importFile").click());$("importFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>1024*1024)throw Error("File exceeds 1 MB");const next=normalize(JSON.parse(await f.text()));if(confirm("Load imported format into the current draft?")){format=next;render();toast("Format imported");}}catch(err){toast("Import failed: "+err.message);}finally{e.target.value="";}});
$("copyOutput").addEventListener("click",async()=>{if(!valid)return;try{await navigator.clipboard.writeText(output);toast("Content copied");}catch{const a=element("textarea");a.value=output;document.body.append(a);a.select();let ok=false;try{ok=document.execCommand("copy");}catch{}a.remove();toast(ok?"Content copied":"Clipboard unavailable. Use Generator to select and copy the content.");}});
$("useFormat").addEventListener("click",()=>{if(!valid)return;$("genType").value=format.barcodeType;$("genContent").value=output;updateGenerator();go("generator");});
function updateGenerator(){const v=$("genContent").value;$("genCount").textContent=lengthOf(v)+" characters";$("genBytes").textContent=new TextEncoder().encode(v).length+" UTF-8 bytes";$("genValidation").textContent=$("genType").value==="CODE_39"&&v&&!/^[A-Z0-9 .$/+%\-]+$/.test(v)?"Invalid Code 39 content. Use uppercase letters, digits and supported symbols.":"";}
$("genContent").addEventListener("input",updateGenerator);$("genType").addEventListener("change",updateGenerator);
let imageURL;
function showImage(f){if(!f||!f.type.startsWith("image/")){toast("Please select an image file.");return;}if(imageURL)URL.revokeObjectURL(imageURL);imageURL=URL.createObjectURL(f);$("imagePreview").src=imageURL;$("imagePreview").hidden=false;$("fileInfo").textContent=f.name+" · "+Math.ceil(f.size/1024)+" KB · Ready for future decoder";}
$("chooseImage").addEventListener("click",()=>$("imageFile").click());$("imageFile").addEventListener("change",e=>{showImage(e.target.files[0]);e.target.value="";});
const drop=$("dropzone");drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("drag");});drop.addEventListener("dragleave",()=>drop.classList.remove("drag"));drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("drag");showImage(e.dataTransfer.files[0]);});
document.addEventListener("paste",e=>{if($("reader").hidden)return;const f=[...e.clipboardData.files].find(f=>f.type.startsWith("image/"));if(f)showImage(f);});
render();updateGenerator();
