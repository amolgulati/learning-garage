const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const er=[];const url=require('url').pathToFileURL(__dirname+'/index.html').href;
async function play(name,opt){const p=await (await b.newContext({viewport:{width:1180,height:820},...opt})).newPage();p.on('pageerror',e=>er.push(name+e.message));await p.goto(url);await p.waitForTimeout(400);
 const cap=()=>p.textContent('#say'),shot=n=>p.screenshot({path:`/tmp/prototype_${name}_${n}.png`});const log=async t=>console.log(name,t,'|',await cap());
 const P=async(x,y)=>p.evaluate(([x,y])=>{const r=document.getElementById('stage').getBoundingClientRect();return[r.left+x*r.width/1280,r.top+y*r.height/720]},[x,y]);
 const cdp=opt.hasTouch?await p.context().newCDPSession(p):null;
 const drag=async(a,c,mid)=>{const[A,B]=[await P(...a),await P(...c)];const ev=(t,q)=>cdp?cdp.send('Input.dispatchTouchEvent',{type:{down:'touchStart',move:'touchMove',up:'touchEnd'}[t],touchPoints:t==='up'?[]:[{x:q[0],y:q[1]}]}):t==='down'?p.mouse.move(...q).then(()=>p.mouse.down()):t==='move'?p.mouse.move(...q):p.mouse.up();
  await ev('down',A);for(let i=1;i<=6;i++)await ev('move',[A[0]+(B[0]-A[0])*i/6,A[1]+(B[1]-A[1])*i/6]);if(mid)await shot(mid);await ev('up',B)};
 const tap=async(x,y)=>{const q=await P(x,y);cdp?await p.touchscreen.tap(...q):await p.mouse.click(...q)};const kb=name==='key',K=async k=>{await p.keyboard.press(k);await p.waitForTimeout(60)};const w=ms=>p.waitForTimeout(ms);
 await shot('title');kb?await K(' '):await tap(630,500);await w(300);await log('read');
 const aim=async(i,n=3)=>{if(kb){for(let j=0;j<3;j++)await K('ArrowLeft');for(let j=0;j<i;j++)await K('ArrowRight');await K(' ')}else await drag([640,595],[640+(n===2?(i?-70:70):(1-i)*90),675],i===1?'aim'+n:null);await w(1250)};
 const g=await p.evaluate(()=>[...document.querySelectorAll('.pic img')].findIndex(x=>x.alt==='sun'));await shot('pick');await aim(1-g,2);await log('pick wrong');await aim(g,2);
 await p.waitForFunction(()=>document.querySelector('.num'),null,{timeout:15000});await w(200);
 if(kb){await K('ArrowRight');await K(' ')}else{await drag([430,520],[590,520]);await tap(1150,525)}await p.waitForFunction(()=>/that number/.test(say.textContent),null,{timeout:8000});await log('add wrong');
 if(kb)await K('ArrowRight');else await drag([580,520],[730,520],'drive');await log('at');kb?await K(' '):await tap(1150,525);
 await p.waitForFunction(()=>/Build/.test(document.getElementById('say').textContent),null,{timeout:15000});
 await aim(0);await log('wrong');await aim(2);await log('wrong2');await aim(1);await log('r');if(kb)await aim(0);else{await tap(330,340);await w(1250)}await log('u');await aim(2);await log('n');
 await p.waitForFunction(()=>/Pump/.test(document.getElementById('say').textContent),null,{timeout:15000});await shot('boss');
 for(let i=0;i<5;i++){kb?await K(' '):await tap(520,520);await w(150)}await log('pumped');await w(1200);await log('ready');kb?await K(' '):await drag([520,520],[380,520],'pull');await w(1500);await shot('launch');
 await p.waitForSelector('#star.dark',{timeout:9000});await p.waitForSelector('#star:not(.dark)',{timeout:9000});await w(900);await shot('meet');await log('meet');await p.waitForSelector('.blob',{timeout:9000});await shot('smash');if(kb)for(let i=0;i<8;i++)await K(' ');else{for(const[x,y]of[[255,315],[475,495],[695,305],[905,485],[1115,315],[315,605],[675,605],[1075,625]])await tap(x,y)}await w(700);await log('end');await shot('end');
 await p.reload();await w(400);await shot('back');const cr=await P(1150,80);opt.hasTouch?await p.touchscreen.tap(...cr):await p.mouse.click(...cr);await w(500);await shot('crew');console.log(name,'cards',await p.locator('.card:not(.lock)').count(),'locked',await p.locator('.card.lock').count());
 if(name==='mouse'){await p.click('nav [data-s=meet]');await p.waitForSelector('#star:not(.dark)',{timeout:5000});await w(900);await shot('meet2');await log('meet2');await p.click('nav [data-s=title]');await w(300);await shot('chomp');await p.click('nav [data-s=crew]');await p.click('#peek');await w(300);await shot('all')}
 if(opt.hasTouch){await p.setViewportSize({width:390,height:800});console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth))}await p.close()}
await Promise.all([play('touch',{hasTouch:true}),play('mouse',{}),play('key',{})]);console.log('errors',er);await b.close()})().catch(e=>{console.error(e);process.exit(1)})
