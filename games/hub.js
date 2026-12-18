(() => {
 const $ = selector => document.querySelector(selector);
 const cards = [...document.querySelectorAll('.grid article')];
 const dots = [...document.querySelectorAll('#dots button')];
 function read(key) {try{return localStorage.getItem('cody.games.'+key)}catch{return null}}
 function write(key,value) {try{localStorage.setItem('cody.games.'+key,value)}catch{}}
 const favorites = new Set(cards.filter(c=>read('fav.'+c.id)==='1'));
 let current=0;
 function spotlight(index) {
   current=(index+cards.length)%cards.length;
   const c=cards[current];
   $('#cover').src=c.querySelector('img').src;
   $('h1').textContent=c.querySelector('h3').textContent;
   $('#summary').textContent=c.dataset.description;
   $('#launch').href=c.querySelector('a').href;
   const recent=read('last')===c.id;
   $('#label').textContent=recent?'Last opened':'Featured game';
   $('#launch span').textContent=recent?'Play again':'Play now';
   $('#details').hidden=c.id==='kingshammer';
   $('#details').href=c.id+'/';
   dots.forEach((d,i)=>d.setAttribute('aria-pressed',i===current));
 }
 function view(){
   const key=location.hash.slice(1);
   const tools=['tools','duoplanner','cozyzonecompendium','cozyzonecollector'].includes(key);
   const fav=key==='favorites';
   $('#extras').hidden=!tools;
   $('#library').hidden=tools;
   $('.hero').hidden=tools||fav;
   $('#empty').hidden=!fav||favorites.size>0;
   $('#library h2').textContent=fav?'Favorites':'All games';
   $('#count').textContent=fav?favorites.size:cards.length;
   document.querySelectorAll('nav a').forEach(a=>{
     if(a.hash==='#'+(tools?'tools':fav?'favorites':'games'))a.setAttribute('aria-current','page');
     else a.removeAttribute('aria-current');
   });
   cards.forEach(c=>{
     c.hidden=fav&&!favorites.has(c);
     c.querySelector('button').setAttribute('aria-pressed',favorites.has(c));
   });
   const index=cards.findIndex(c=>c.id===key);
   if(index>=0)spotlight(index);
 }
 cards.forEach((c,i)=>{
   c.querySelector('button').onclick=()=>{
     favorites.has(c)?favorites.delete(c):favorites.add(c);
     write('fav.'+c.id,favorites.has(c)?'1':'0');
     view();
   };
   c.querySelector('a').onclick=()=>write('last',c.id);
   dots[i].onclick=()=>spotlight(i);
 });
 $('#launch').onclick=()=>write('last',cards[current].id);
 $('.arrows button').onclick=()=>spotlight(current-1);
 $('.arrows button:last-child').onclick=()=>spotlight(current+1);
 function restore(){spotlight(Math.max(0,cards.findIndex(c=>c.id===read('last'))));view()}
 window.addEventListener('pageshow',restore);
 window.addEventListener('hashchange',()=>{view();window.scrollTo(0,0)});
 restore();
})();