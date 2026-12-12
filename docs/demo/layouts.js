// All measurements are in key pitches. ANSI layouts use a 15-unit typing block.
const letterKeys = s => [...s].map(k => ['Key' + k, k]);
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const spaced = s => s.replace(/([a-z])([A-Z])/g,'$1 $2');
const names = { Backspace:'Backspace', Tab:'Tab', Enter:'Enter', Space:'Space',
  CapsLock:'Caps Lock', ShiftLeft:'Left Shift', ShiftRight:'Right Shift',
  ControlLeft:'Left Control', ControlRight:'Right Control', MetaLeft:'Windows',
  NumpadEnter:'Keypad Enter', MetaRight:'Right Windows', ContextMenu:'Menu',
  AltLeft:'Left Alt', AltRight:'Right Alt', ArrowLeft:'Arrow left', ArrowRight:'Arrow right',
  ArrowUp:'Arrow up', ArrowDown:'Arrow down', Backquote:'Backtick', PrintScreen:'Print Screen'
};

function key([code, label, width=1, style='', height=1, title], x, y, span) {
  const glyphs = Array.isArray(label) ? label : [label];
  const name = title || names[code] || (code.startsWith('Numpad')
    ? 'Keypad ' + spaced(code.slice(6)) : glyphs.filter(Boolean).join(' ') || spaced(code));
  const pos = Math.min(1, Math.max(0,(x+width/2)/span)).toFixed(3);
  const glyph = glyphs.map(t => '<b>'+esc(t)+'</b>').join('');
  return '<button type="button" tabindex="-1" data-code="'+code+'" aria-label="'+esc(name)+
    '" data-pos="'+pos+'" class="tf-cap '+style+'" style="--x:'+x+';--y:'+y+';--w:'+width+';--h:'+height+
    '"><span class="tf-top">'+glyph+'</span></button>';
}
function row(keys,y,span,start=0) {
  let x=start;
  return keys.map(k => {
    const el=key(k,x,y,span);
    x+=k[2] || 1;
    return el;
  }).join('');
}
const well=(type,html) => '<div class="tf-bank '+type+'">'+html+'</div>';
const control=(code,label,width=1,extra='') => [code,label,width,'tf-control '+extra];
const dual=(code,high,low,width=1) => [code,[high,low],width,'tf-dual'];
const fx = n => ['F'+n,'F'+n,1,'tf-function'+(n>4 && n<=8?' tf-control':'')];
const digits = [...'1234567890'].map((n,i) => dual('Digit'+n,'!@#$%^&*()'[i],n));

function pc(ibm) {
  const span = ibm ? 23 : 18.5;
  const bottom = ibm ? [
    control('ControlLeft','Ctrl',1.5), control('AltLeft','Alt',1.5),
    ['Space','',7,'tf-space'], control('AltRight','Alt',1.5), control('ControlRight','Ctrl',1.5)
  ] : [
    control('ControlLeft','Ctrl',1.25), control('MetaLeft','',1.25,'tf-win'), control('AltLeft','Alt',1.25),
    ['Space','',6.25,'tf-space'], control('AltRight','Alt',1.25), control('Fn','Fn',1.25),
    control('ContextMenu','☰',1.25), control('ControlRight','Ctrl',1.25)
  ];
  const rows = [
    [dual('Backquote','~','`'),...digits,dual('Minus','_','-'),dual('Equal','+','='),
      control('Backspace',ibm?['←','Backspace']:'⟵',2,'tf-back')],
    [control('Tab',ibm?['Tab','↹']:'Tab',1.5),...letterKeys('QWERTYUIOP'),
      dual('BracketLeft','{','['),dual('BracketRight','}',']'),dual('Backslash','|','\\',1.5)],
    [control('CapsLock',ibm?['Caps','Lock']:'Caps Lock',1.75,'tf-caps'),...letterKeys('ASDFGHJKL'),
      dual('Semicolon',':',';'),dual('Quote','"',"'"),control('Enter',ibm?['Enter','↵']:'↵',2.25,'tf-enter')],
    [control('ShiftLeft',ibm?'⇧ Shift':'Shift',2.25),...letterKeys('ZXCVBNM'),
      dual('Comma','<',','),dual('Period','>','.'),dual('Slash','?','/'),control('ShiftRight',ibm?'⇧ Shift':'Shift',2.75)],
  ];
  const typing=rows.map((r,i)=>row(r,i,span)).join('') + (ibm
    ? row(bottom.slice(0,1),4,span) + row(bottom.slice(1,4),4,span,2.5) + row(bottom.slice(4),4,span,13.5)
    : row(bottom,4,span));
  const bank = (klass,items) => well(klass,items.map(([x,y,k])=>key(k,x,y,span)).join(''));
  const func=[well('tf-esc',row([control('Escape','Esc')],0,span))];
  for (let g=0;g<3;g++) {
    const keys=Array.from({length:4},(_,i)=>fx(4*g+i+1));
    func.push(well('tf-f'+g,row(keys,0,span,2+4.5*g)));
  }
  const system = [
    control('PrintScreen',ibm?['Print','Screen','SysRq']:'PrtSc'),
    control('ScrollLock',ibm?['Scroll','Lock']:'ScrLk'),
    control('Pause',ibm?['Pause','Break']:'Pause')
  ];
  const nav=[
    ['Insert',ibm?'Insert':'Ins'],['Home','Home'],['PageUp',ibm?['Page','Up']:'PgUp'],
    ['Delete',ibm?'Delete':'Del'],['End','End'],['PageDown',ibm?['Page','Down']:'PgDn']
  ].map(([code,label])=>control(code,label));
  const arrows=[[16.5,3,'Up','↑'],[15.5,4,'Left','←'],[16.5,4,'Down','↓'],[17.5,4,'Right','→']];
  const pad = [
    [control('NumLock',['Num','Lock']),control('NumpadDivide','/'),control('NumpadMultiply','*'),control('NumpadSubtract','−')],
    [['Numpad7',['7','Home']],['Numpad8',['8','↑']],['Numpad9',['9','PgUp']],['NumpadAdd','+',1,'tf-control',2]],
    [['Numpad4',['4','←']],['Numpad5','5'],['Numpad6',['6','→']]],
    [['Numpad1',['1','End']],['Numpad2',['2','↓']],['Numpad3',['3','PgDn']],['NumpadEnter','Enter',1,'tf-control',2]],
    [['Numpad0',['0','Ins'],2],['NumpadDecimal',['.','Del']]]
  ];
  const badges=ibm?
    '<div class="tf-oval" aria-hidden="true"><i>IBM</i></div>'+
    '<div class="tf-locks" aria-hidden="true">'+['Num','Caps','Scroll'].map(l=>'<span>'+l+' Lock<i></i></span>').join('')+'</div>':
    '<div class="tf-cherry" aria-hidden="true">CHERRY</div>';
  return '<div class="tf-pc">'+ badges+
    '<div class="tf-groups">'+func.join('')+well('tf-system',row(system,0,span,15.5))+'</div>'+
    '<div class="tf-blocks">'+well('tf-typing',typing)+
    well('tf-nav',row(nav.slice(0,3),0,span,15.5)+row(nav.slice(3),1,span,15.5))+
    bank('tf-arrows',arrows.map(([x,y,d,t])=>[x,y,control('Arrow'+d,t,1,'tf-arrow')]))+
    (ibm?well('tf-pad',pad.map((r,i)=>row(r,i,span,19)).join('')):'')+
    '</div></div>';
}

function portable() {
  const shift = side => ['Shift'+side,['Floating','SHIFT'],1,'tf-shift',1,side+' shift'];
  const top = [...'234567890-'].map((ch,i)=>dual(ch==='-'?'Minus':'Digit'+ch,'"#$%_&\'()*'[i],ch));
  const rows = [
    [1.64,top],
    [.13,[control('Tab','TAB'),...letterKeys('QWERTYUIOP'),dual('BracketLeft','¼','½'),control('Backspace',['BACK','SPACE'])]],
    [.38,[['CapsLock',['SHIFT','LOCK'],1,'tf-control tf-caps',1,'Shift lock'],...letterKeys('ASDFGHJKL'),dual('Semicolon',':',';'),
      dual('Quote','@','¢'),['MarginRelease',['MAR','REL'],1,'tf-control',1,'Margin release']]],
    [.87,[shift('Left'),...letterKeys('ZXCVBNM'),dual('Comma','?',','),dual('Period','.','.'),dual('Slash','¾','/'),shift('Right')]],
    [2.27,[['Space','',8.96,'tf-space']]]
  ];
  // A real left-side return lever replaces the modern Enter key.
  return '<div class="tf-portable">'+
    '<div class="tf-carriage"><div class="tf-platen" aria-hidden="true"><i></i><i></i></div>'+
    '<button class="tf-cap tf-lever" type="button" tabindex="-1" data-code="Enter" data-pos=".08" aria-label="Carriage return" title="Carriage return · Enter">'+
    '<svg viewBox="0 0 240 100" aria-hidden="true"><defs><linearGradient id="tf-steel" x2="0" y2="1">'+
    '<stop stop-color="#3a3734"/><stop offset=".16" stop-color="#eddfbe"/><stop offset=".23" stop-color="#fffcf7"/><stop offset=".48" stop-color="#8c8880"/><stop offset=".7" stop-color="#fff8df"/><stop offset=".91" stop-color="#72614a"/></linearGradient></defs>'+
    '<path d="M227 16L194 12Q182 12 167 17L52 55C28 52 7 61 6 81Q7 95 22 90L59 68L170 28Q176 26 191 26L228 32Z" fill="url(#tf-steel)" stroke="#5c5348" stroke-width="2"/>'+
    '<path d="M19 70L55 59L168 20" fill="none" stroke="#ffffff" stroke-width="2"/><path d="M9 81Q12 64 39 59L53 61L22 85Q11 91 9 81Z" fill="#3d3c38" opacity=".65"/></svg></button></div>'+
    '<div class="tf-enamel"><div class="tf-slot" aria-hidden="true"><div class="tf-ribbon"></div><div class="tf-guide"></div></div>'+
    '<div class="tf-name" aria-hidden="true">CORONA</div>'+
    '<div class="tf-basket">'+rows.map(([x,r],i)=>row(r,i,13.5,x)).join('')+'</div>'+
    '<div class="tf-silent" aria-hidden="true">Silent</div></div></div>';
}
export const layouts = {
  ibm: { body:pc(true), name:'IBM Model M', detail:'101 keys · US Enhanced layout' },
  cherry: { body:pc(false), name:'CHERRY G80-3000N RGB TKL', detail:'87 keys · MX Silent Red switches' },
  smith: { body:portable(), name:'Corona Silent', detail:'1934 · Floating Shift' }
};
