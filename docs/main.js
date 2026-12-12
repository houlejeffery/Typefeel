import library from './models.js';
import {mountDemo,playHero} from './demo/index.js?v=2';
const $=(s,r=document)=>r.querySelector(s);
const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
const click=(s,fn)=>all(s).forEach(el=>el.addEventListener('click',fn))
const media=matchMedia('(prefers-reduced-motion: reduce)')
const motion=()=>media.matches?'instant':'smooth'
const demo=$('#demo-root')
mountDemo(demo)
const nav=$('.head'),menu=$('.mobile-menu')
function openMenu(open){
 nav.classList.toggle('expanded',open)
 menu.setAttribute('aria-expanded',String(open))
 menu.setAttribute('aria-label',open?'Close menu':'Open menu')
}
click('.mobile-menu',()=>openMenu(!nav.classList.contains('expanded')))
document.addEventListener('click',ev=>{if(!ev.target.closest('.mobile-menu') && nav.classList.contains('expanded'))openMenu(false)})
document.addEventListener('keydown',ev=>{if(ev.key==='Escape' && nav.classList.contains('expanded')){openMenu(false);menu.focus()}})
click('[data-open]',e=>{
 const d=document.getElementById(e.currentTarget.dataset.open)
 d.showModal()
})
click('[data-close]',e=>e.currentTarget.closest('dialog').close())
all('dialog').forEach(d=>d.addEventListener('click',e=>{
 if(e.target!==d)return
 const b=d.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()
}))
let lastHero=-1000
function fire(){
 const t=performance.now();if(t-lastHero<55)return
 lastHero=t
 playHero()
 if(media.matches)return
 $('.big-key img').animate([{transform:'rotate(-8deg)'},{transform:'rotate(-8deg) translateY(6%) scale(.967)',offset:.16},{transform:'rotate(-8deg) translateY(-1.5%)',offset:.53},{transform:'rotate(-8deg)'}],{duration:345,easing:'ease-out'})
 all('.waves i').forEach((node,i)=>node.animate([{transform:'scale(.8)',opacity:.75},{transform:'scale(1.21)',opacity:.01}],{duration:560,delay:i*45,easing:'ease-out'}))
}
$('.big-key').addEventListener('pointerdown',e=>{if(e.button===0)fire()})
click('.big-key',e=>{if(!e.detail)fire()})
click('[data-pane]',e=>{
 let btn=e.currentTarget
 all('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
 all('[data-shot]').forEach(s=>s.hidden=s.dataset.shot!==btn.dataset.pane)
})
const rail=$('#models'), cards=all('.model',rail), expand=$('#gallery-expand'), filters=$('.filters')
const prev=$('.browse .prev'), next=$('.browse .next'), status=$('#gallery-status')
function updateRail(){
 const end=rail.scrollWidth-rail.clientWidth
 prev.disabled=rail.scrollLeft<2;next.disabled=rail.scrollLeft>=end-2
}
rail.addEventListener('scroll',updateRail,{passive:true})
new ResizeObserver(updateRail).observe(rail)
function move(dir){
 const stride=cards[1].offsetLeft-cards[0].offsetLeft
 const count=Math.max(1,Math.round(rail.clientWidth/stride))
 const pos=Math.round(rail.scrollLeft/stride)+count*dir
 rail.scrollTo({left:stride*pos,behavior:motion()})
}
prev.addEventListener('click',()=>move(-1))
next.addEventListener('click',()=>move(1))
function filter(value){
 for(let el of cards)el.hidden=value!=='All'&&el.dataset.type!==value
 all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===value)))
 status.textContent=cards.filter(c=>!c.hidden).length+' models'
}
expand.addEventListener('click',()=>{
 const open=rail.classList.toggle('all-models')
 $('.browse').hidden=open;filters.hidden=!open
 expand.setAttribute('aria-expanded',String(open))
 $('span',expand).textContent=open?'Show fewer':'View all 24'
 filter('All')
 rail.scrollTo({left:0,behavior:'instant'});updateRail()
})
click('[data-filter]',e=>filter(e.currentTarget.dataset.filter))
const modal=$('#model-dialog')
let current=0
const playable=[9,5,21]
function showModel(id){
 const m=library.find(item=>item.id===id)
 current=id
 const pic=$('#model-image')
 pic.src='./models/'+id+'.webp'
 pic.alt=m.name
 const obj=$('.object-stage')
 obj.dataset.type=m.type;obj.dataset.id=id
 $('#model-title').textContent=m.name
 $('#model-kicker').textContent=m.year+' · '+m.action
 $('#model-detail').textContent=m.detail
 $('#model-story').textContent=m.story
 $('#model-demo').textContent=playable.includes(id)?'Play this model':'Compare sounds'
 if(!modal.open)modal.showModal()
}
click('.model',e=>showModel(Number(e.currentTarget.dataset.id)))
function change(dir){
 const visible=cards.filter(c=>!c.hidden).map(c=>Number(c.dataset.id))
 showModel(visible[(visible.indexOf(current)+dir+visible.length)%visible.length])
}
click('#model-dialog .next',()=>change(1))
click('#model-dialog .prev',()=>change(-1))
modal.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();change(e.key==='ArrowRight'?1:-1)}})
click('#model-demo',()=>{
 modal.close()
 if(playable.includes(current)){
   demo.dispatchEvent(new CustomEvent('typefeel:preset',{detail:library.find(m=>m.id===current).name}))
   $('.tf-play',demo).click()
 }
 $('#demo').scrollIntoView({behavior:motion()})
})
