(() => {
 const key='200wpm-typing-style-v1';
 const presets={
  'Forest Night':['#111c17','#e5f2e9','#a3d8a9'],
  'Midnight Ink':['#111725','#edf1ff','#9cbcff'],
  'Nordic Blue':['#202936','#ecf5ff','#92cee6'],
  'Carbon':['#141517','#f4f1eb','#ffc463'],
  'Terminal':['#101914','#dcf7df','#87eaa2'],
  'Solar Dusk':['#10272f','#e7f0e8','#efc570'],
  'Plum Velvet':['#21172a','#f5eafa','#e0b4fb'],
  'Berry Ink':['#261721','#f9eaf4','#ffb6d4'],
  'Copper Night':['#231a17','#f7eadc','#ffc296'],
  'Blue Hour':['#19203d','#ebeeff','#a9baff'],
  'Deep Teal':['#102525','#e2f6f3','#82d9cb'],
  'Slate':['#24272e','#edf0f7','#bed2ff'],
  'Pine Shadow':['#172720','#e9f6e9','#abd5af'],
  'Cocoa':['#251e1a','#f4e9df','#eabb97'],
  'Aubergine':['#241c31','#efe9fa','#d4b9f7'],
  'Espresso':['#201c18','#f7eee2','#ead18c'],
  'Amber Paper':['#fff4d7','#3a2c19','#8c500b'],
  'Matcha':['#eef4df','#253c27','#396341'],
  'Sea Glass':['#e5f4f0','#183b35','#216957'],
  'Ice Blue':['#eaf5ff','#203653','#355bb2'],
  'Lilac Milk':['#f4edff','#38294f','#76529c'],
  'Peach Soda':['#fff0e6','#502e2e','#a13e38'],
  'Rose Quartz':['#fff0f5','#533044','#96385b'],
  'Ink on Paper':['#f8f6ef','#262928','#49665a'],
  'Solar Paper':['#f7efd7','#173d47','#1c6677'],
  'Ocean Mist':['#edf5f7','#153e4d','#20687c']
 };
 const fonts={
  'Default':'',
  'IBM Plex Mono':'"200WPM Plex",ui-monospace,monospace',
  'System Mono':'ui-monospace,"SFMono-Regular",Consolas,monospace',
  'Courier':'"Courier New",monospace',
  'System Sans':'system-ui,sans-serif',
  'Georgia':'Georgia,serif'
 };
 const heights={Default:'',Compact:'1.35',Comfortable:'1.7',Relaxed:'1.95'};
 const widths={Default:'',Narrow:'760px',Wide:'1250px'};
 const initial={theme:'Default',font:'Default',height:'Default',width:'Default',colors:['#182620','#edf6ee','#a8d3b3']};
 const root=document.documentElement;
 const hex=value=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value);
 const luma=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((total,v,i)=>total+v*[.2126,.7152,.0722][i],0);
 const contrast=(a,b)=>(Math.max(luma(a),luma(b))+.05)/(Math.min(luma(a),luma(b))+.05);
 const valid=colors=>Array.isArray(colors)&&colors.length===3&&colors.every(hex)&&contrast(colors[0],colors[1])>=4.5&&contrast(colors[0],colors[2])>=3;
 function clean(options){
  const next={...initial};
  if(!options||typeof options!=='object')return next;
  next.colors=valid(options.colors)?options.colors:initial.colors;
  if(Object.hasOwn(presets,options.theme)||options.theme==='Custom'&&valid(options.colors))next.theme=options.theme;
  for(const [field,values] of [['font',fonts],['height',heights],['width',widths]])if(Object.hasOwn(values,options[field]))next[field]=options[field];
  return next;
 }
 function read(){
  try{return clean(JSON.parse(localStorage.getItem(key)));}catch{return {...initial};}
 }
 let style=read();
 const shared=new URLSearchParams(location.search).get('appearance');
 if(shared&&shared.length<250){
  try{style=clean({...style,...JSON.parse(shared)});}catch{/* a malformed shared appearance link is ignored */}
 }
 function set(prop,value){
  if(value)root.style.setProperty(prop,value);
  else root.style.removeProperty(prop);
 }
 function apply(){
  const colors=style.theme==='Custom'?style.colors:presets[style.theme];
  root.toggleAttribute('data-typing-palette',Boolean(colors));
  if(colors){
   set('--typing-ground',colors[0]);set('--typing-ink',colors[1]);set('--typing-accent',colors[2]);
   root.dataset.typingTone=luma(colors[0])<.22?'dark':'light';
  }else delete root.dataset.typingTone;
  set('--typing-font',fonts[style.font]);
  set('--typing-leading',heights[style.height]);
  set('--typing-width',widths[style.width]);
  root.toggleAttribute('data-typing-leading',Boolean(heights[style.height]));
 }
 function save(){
  try{localStorage.setItem(key,JSON.stringify(style));}catch{/* storage unavailable: the appearance still applies for this page */}
  apply();
 }
 apply();
 function create(name,text){
  const node=document.createElement(name);
  if(text!==undefined)node.textContent=text;
  return node;
 }
 function mount(){
  const host=document.querySelector('.top-actions,.topbar .top-right');
  if(!host)return;
  const toggle=create('button','Style');
  toggle.type='button';toggle.className='typing-style-open';
  const prefs=host.querySelector('#race-preferences,#site-preferences');
  const themeBtn=host.querySelector('.site-theme-toggle');
  if(prefs)prefs.after(toggle);
  else if(themeBtn)themeBtn.before(toggle);
  else host.append(toggle);
  const dialog=create('dialog');
  dialog.className='typing-style-dialog';
  dialog.setAttribute('aria-labelledby','typing-style-title');
  const title=create('h2','Typing style');
  title.id='typing-style-title';
  const close=create('button','Close');
  close.type='button';close.addEventListener('click',()=>dialog.close());
  const header=create('div');header.className='typing-style-header';header.append(title,close);
  const grid=create('div');grid.className='typing-style-fields';
  const fields={};
  for(const [name,caption,choices] of [
   ['theme','Theme',['Default',...Object.keys(presets),'Custom']],['font','Font',Object.keys(fonts)],
   ['height','Line spacing',Object.keys(heights)],['width','Test width',Object.keys(widths)]
  ]){
   const label=create('label',caption),select=create('select');
   for(const entry of choices){const option=create('option',entry);option.value=entry;select.append(option);}
   label.append(select);grid.append(label);fields[name]=select;
   select.addEventListener('change',()=>{style[name]=select.value;save();sync();});
  }
  const swatches=create('fieldset');
  swatches.className='typing-style-swatches';
  swatches.append(create('legend','Custom colors'));
  const colors=['Background','Text','Accent'].map(caption=>{
   const input=create('input');input.type='color';const label=create('label',caption);label.append(input);swatches.append(label);
   return input;
  });
  const actions=create('div');actions.className='typing-style-actions';
  const applyColors=create('button','Apply colors'),share=create('button','Copy style link');
  for(const button of [applyColors,share])button.type='button';
  const status=create('p');status.setAttribute('role','status');
  const link=create('input');link.readOnly=true;link.hidden=true;link.setAttribute('aria-label','Style link');
  applyColors.addEventListener('click',()=>{
   const next=colors.map(input=>input.value);
   if(!valid(next)){status.textContent='Choose text and accent colors with more contrast against the background.';return;}
   style.theme='Custom';style.colors=next;save();sync();status.textContent='Custom colors applied.';
  });
  share.addEventListener('click',async()=>{
   const url=new URL(location.href);
   url.searchParams.delete('test');
   url.searchParams.delete('daily');
   if(/^#(?:duel|ghost)=/i.test(url.hash))url.hash='';
   url.searchParams.set('appearance',JSON.stringify(style));
   link.hidden=true;
   try{await navigator.clipboard.writeText(url.href);status.textContent='Style link copied.';}
   catch{link.value=url.href;link.hidden=false;link.select();status.textContent='Select and copy this link.';}
  });
  actions.append(applyColors,share);
  dialog.append(header,grid,swatches,actions,status,link);
  document.body.append(dialog);
  function sync(){
   for(const [key,field] of Object.entries(fields))field.value=style[key];
   colors.forEach((input,index)=>input.value=style.colors[index]);
  }
  toggle.addEventListener('click',()=>{status.textContent='';link.hidden=true;sync();dialog.showModal();});
  window.addEventListener('site:theme-toggle',event=>{
   const wanted=event.detail?.theme==='night'?'dark':'light';
   if(style.theme!=='Default'&&root.dataset.typingTone&&root.dataset.typingTone!==wanted){
    style.theme='Default';save();sync();
   }
  });
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
 else mount();
})();
