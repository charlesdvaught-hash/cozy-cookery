import Phaser from 'phaser';
import './style.css';

const $ = (s) => document.querySelector(s);
const state = {
  stage: 'chop', chopCuts: new Set(), chopScores: [], stroke: [], pointerDown: false,
  stirTurns: 0, stirPoints: [], stirLastAngle: null, stirLastTime: 0, stirDirection: 0, stirRadialTotal: 0, stirRadialCount: 0, stirSpeedTotal: 0, stirSpeedCount: 0, stirScore: 0,
  stoveOn: false, heat: 0, cooking: false, cooked: false, cookScore: 0, served: false, sound: true,
};
const guides = [205, 239, 273, 307];
const STAGE_COPY = {
  chop: { kicker:'PREP · CARROT', title:'Make even little coins', instruction:'Swipe across each guide. Aim for the sample size.', hint:'Drag through the dotted guides to slice the carrot.', tip:'The sample on the board is your guide. A bit of variation is perfectly delicious.', quality:'CUT EVENNESS' },
  stir: { kicker:'MIX · HERB BUTTER', title:'Bring it together gently', instruction:'Trace the ring in a smooth, steady circle.', hint:'Drag around the bowl. A relaxed, even pace is just right.', tip:'A slow, steady stir brings the butter and thyme together. No need to rush.', quality:'STIR RHYTHM' },
  cook: { kicker:'STOVE · SKILLET TOAST', title:'Watch for golden edges', instruction:'Turn on the burner, then lift the pan when the toast looks ready.', hint:'Watch the toast change from pale to golden, then lift the pan.', tip:'Listen for the gentle sizzle and watch the color. The pan can wait for you.', quality:'TOAST COLOR' },
  serve: { kicker:'THE PASS · READY', title:'A little something lovely', instruction:'Set your skillet toast in the window when it feels just right.', hint:'The pass is ready for your first discovery.', tip:'The best part of the kitchen is sharing what you made.', quality:'KITCHEN CARE' },
};

class KitchenScene extends Phaser.Scene {
  constructor(){super('Kitchen');}
  create(){
    this.g = this.add.graphics();
    this.strokeG = this.add.graphics();
    this.texts = {};
    this.createText();
    this.input.on('pointerdown', p=>this.down(p));
    this.input.on('pointermove', p=>this.move(p));
    this.input.on('pointerup', p=>this.up(p));
    this.input.on('pointerupoutside', p=>this.up(p));
    this.events.on('update', (t,dt)=>this.tick(dt));
    this.drawAll();
  }
  createText(){
    const style={fontFamily:'Arial, sans-serif',fontSize:'13px',color:'#59634e',fontStyle:'bold'};
    this.texts.chopNote=this.add.text(595,202,'SAMPLE SIZE',{...style,fontSize:'10px',color:'#81785e'});
    this.texts.stoveNote=this.add.text(270,320,'TURN KNOB',{...style,fontSize:'10px',color:'#f0e7d5'});
    this.texts.cookNote=this.add.text(645,170,'LOOK + LISTEN',{...style,fontSize:'8px',color:'#857558'}).setOrigin(.5);
    this.texts.stirPct=this.add.text(450,366,'0% stirred',{...style,fontSize:'10px',color:'#657455'}).setOrigin(.5);
    this.texts.cookStatus=this.add.text(455,315,'STOVE OFF',{...style,fontSize:'10px',color:'#fff8e9'}).setOrigin(.5);
  }
  down(p){
    const x=p.x,y=p.y; state.pointerDown=true;
    if(state.stage==='chop') state.stroke=[{x,y}];
    if(state.stage==='stir'){
      const dx=x-450,dy=y-245, r=Math.hypot(dx,dy);
      if(r>42&&r<155){state.stirLastAngle=Math.atan2(dy,dx);state.stirLastTime=this.time.now;state.stirDirection=0;state.stirPoints.push({x,y});}
      else state.pointerDown=false;
    }
    if(state.stage==='cook'){
      if(!state.stoveOn && x>245&&x<370&&y>300&&y<390){state.stoveOn=true;state.cooking=true;this.notify('The burner is warming up.');}
      else if(state.stoveOn && x>310&&x<610&&y>145&&y<350){this.liftPan();}
    }
    this.drawAll();
  }
  move(p){
    if(!state.pointerDown) return;
    if(state.stage==='chop') state.stroke.push({x:p.x,y:p.y});
    if(state.stage==='stir'){
      const x=p.x,y=p.y, dx=x-450,dy=y-245,r=Math.hypot(dx,dy), a=Math.atan2(dy,dx), now=this.time.now;
      if(state.stirLastAngle!==null){
        let da=a-state.stirLastAngle;
        if(da>Math.PI)da-=Math.PI*2;if(da< -Math.PI)da+=Math.PI*2;
        if(Math.abs(da)<1.6){
          if(!state.stirDirection&&Math.abs(da)>.025)state.stirDirection=Math.sign(da);
          if(state.stirDirection && Math.sign(da)===state.stirDirection){const prev=state.stirTurns;state.stirTurns+=Math.abs(da)/(Math.PI*2);if(Math.round(prev*50)!==Math.round(state.stirTurns*50))updateUI();}
          else if(state.stirDirection && Math.abs(da)>.04) state.stirDirection=Math.sign(da);
          const dt=Math.max(12,now-state.stirLastTime); const speed=Math.abs(da)/(dt/1000);
          if(Math.abs(da)>.02){state.stirRadialTotal+=Math.abs(r-78);state.stirRadialCount++;state.stirSpeedTotal+=speed;state.stirSpeedCount++;}
        }
      }
      state.stirLastAngle=a;state.stirLastTime=now;state.stirPoints.push({x,y}); if(state.stirPoints.length>360)state.stirPoints.shift();
    }
    this.drawAll();
  }
  up(p){
    if(!state.pointerDown)return;
    if(state.stage==='chop'&&state.stroke.length>1)this.evaluateChop();
    state.pointerDown=false;state.stirLastAngle=null;updateUI();this.drawAll();
  }
  evaluateChop(){
    const pts=state.stroke, a=pts[0], b=pts[pts.length-1];
    const dx=b.x-a.x,dy=b.y-a.y, mid=(a.y+b.y)/2;
    const crossed=Math.abs(dx)>65 && Math.abs(dy)<Math.abs(dx)*.48 && Math.min(a.x,b.x)<440 && Math.max(a.x,b.x)>390;
    const candidates=guides.map((y,i)=>({i,d:Math.abs(mid-y)})).filter(c=>!state.chopCuts.has(c.i)).sort((m,n)=>m.d-n.d);
    if(crossed&&candidates.length&&candidates[0].d<22){
      const i=candidates[0].i;state.chopCuts.add(i);
      const angle=Math.atan2(Math.abs(dy),Math.abs(dx)); const alignment=Math.max(0,1-angle/.5);
      const centered=Math.max(0,1-candidates[0].d/25);const score=Math.round(65+35*(alignment*.55+centered*.45));
      state.chopScores.push(score);this.notify(score>92?'Lovely, even slice.':'Nice cut — just the right size.');
      if(state.chopCuts.size===4){this.notify('Carrot prep is all set!');}
    } else if(pts.length>2){this.notify('Try a steady swipe across one of the dotted guides.');}
    state.stroke=[];updateUI();
  }
  tick(dt){
    // Only the cook stage animates continuously (flame flicker, heat ramp);
    // every other stage redraws on input events instead of every frame.
    if(state.stage==='cook'&&state.cooking&&!state.cooked){state.heat+=dt/1000; if(state.heat>12)state.heat=12; updateUI();this.drawAll();}
  }
  liftPan(){
    if(!state.stoveOn)return;
    state.cooking=false;state.cooked=true;
    const h=state.heat;state.cookScore=Math.round(h<3.5?68+(h/3.5)*27:h<8.5?98-(h-3.5)*3.2:82-Math.min(22,(h-8.5)*4));state.cookScore=Math.max(55,Math.min(100,state.cookScore));
    state.stage='serve';this.notify(h<2.2?'A little lightly toasted — still delicious.':h<7?'Perfect golden edges.': 'Extra toasty, full of character.');updateUI();
  }
  notify(msg){showToast(msg);}
  drawAll(){
    const g=this.g;g.clear();this.drawKitchen(g);this.drawStage(g);this.drawStrokes();
  }
  drawKitchen(g){
    // warm, softly dimensional kitchen backdrop
    g.fillGradientStyle(0xe9e2d0,0xe9e2d0,0xd6cbb4,0xd6cbb4,1);g.fillRect(0,0,900,440);
    g.fillStyle(0xe3dcc9,1);g.fillRect(0,0,900,126);
    g.lineStyle(1,0xcfc4ae,.8);for(let x=0;x<900;x+=74){g.lineBetween(x,0,x,127);g.lineBetween(0,64,900,64)}
    // shelf and jars
    g.fillStyle(0x8b795d,1);g.fillRoundedRect(80,52,742,10,4);g.fillStyle(0x998568,1);g.fillRoundedRect(76,60,750,5,2);
    [[172,30,0xe1d3b5],[255,34,0xd5c5a5],[662,25,0xe5d7bd],[733,33,0xc8d4b3]].forEach(([x,h,c])=>{g.fillStyle(0x756c56,.18);g.fillEllipse(x+14,56,40,7);g.fillStyle(c,1);g.fillRoundedRect(x,56-h,28,h,6);g.fillStyle(0xb9a988,1);g.fillRoundedRect(x+4,56-h-5,20,7,2);g.fillStyle(0x80906b,.7);g.fillRect(x+3,52-h,22,2)});
    // counter top and edge
    g.fillStyle(0xb79e78,1);g.fillRect(0,126,900,314);g.fillStyle(0xc6b18d,1);g.fillRect(0,126,900,15);
    g.fillStyle(0xb29a75,.35);for(let x=20;x<900;x+=88){g.fillEllipse(x,154,2,2);g.fillEllipse(x+33,330,2,2)}
    g.lineStyle(2,0xa78d68,.42);g.lineBetween(0,142,900,142);g.lineBetween(0,424,900,424);
    // warm side window glow
    g.fillStyle(0xffedc9,.28);g.fillRoundedRect(45,146,115,92,12);g.lineStyle(3,0xe7d5ae,.65);g.strokeRoundedRect(45,146,115,92,12);g.lineBetween(102,147,102,237);g.lineBetween(46,194,159,194);
    // folded towel
    g.fillStyle(0x667a5d,.24);g.fillRoundedRect(705,319,120,58,12);g.fillStyle(0xece3ce,1);g.fillRoundedRect(696,309,120,58,12);g.lineStyle(2,0xc7baa0,1);g.lineBetween(711,323,799,323);g.lineBetween(711,334,780,334);
    // little herb pot
    g.fillStyle(0x95785d,1);g.fillRoundedRect(792,165,48,43,7);g.fillStyle(0xb18c6a,1);g.fillRoundedRect(788,160,56,10,4);g.fillStyle(0x758f68,1);[[803,152],[816,144],[827,151],[810,139],[832,140]].forEach(([x,y],i)=>{g.fillEllipse(x,y,16,25);});g.lineStyle(2,0x526d4d,1);g.lineBetween(816,169,816,135);
  }
  drawStage(g){
    const s=state.stage;
    if(s==='chop')this.drawChop(g); if(s==='stir')this.drawStir(g);if(s==='cook'||s==='serve')this.drawCook(g);
  }
  drawChop(g){
    // board shadow + board
    this.round(g,218,148,470,245,23,0x6d5638,.18);this.round(g,210,139,470,245,23,0xd7c29a,1);this.round(g,219,148,452,226,19,0xe6d3aa,1);g.lineStyle(2,0xc9ae7e,.8);g.strokeRoundedRect(219,148,452,226,19);
    g.fillStyle(0xc6a77a,.18);g.fillRoundedRect(237,164,416,7,4);
    // carrot body and leafy top
    g.fillStyle(0xb36c43,.18);g.fillEllipse(418,254,60,190);g.fillStyle(0xd8824e,1);g.fillEllipse(410,247,56,186);g.fillStyle(0xebaa70,.7);g.fillEllipse(401,239,15,143);g.fillStyle(0xc46e47,1);g.fillTriangle(382,322,438,322,410,344);
    g.lineStyle(2,0x779060,1);g.lineBetween(410,163,402,145);g.lineBetween(410,163,419,143);g.lineBetween(410,162,426,151);g.fillStyle(0x7d9667,1);g.fillEllipse(400,146,11,18);g.fillEllipse(418,144,11,18);g.fillEllipse(428,151,11,15);
    // slice guide dashes, drawn across carrot
    guides.forEach((y,i)=>{const done=state.chopCuts.has(i);g.lineStyle(done?4:2,done?0x708a5e:0xede2c7,done?1:.95);if(!done){for(let x=354;x<467;x+=13)g.lineBetween(x,y,Math.min(x+7,467),y)}else{g.lineBetween(350,y,470,y)} });
    // completed coins appear on right
    [...state.chopCuts].forEach((idx,n)=>{const x=526+(n%2)*57,y=230+Math.floor(n/2)*57;g.fillStyle(0x8f5a38,.2);g.fillEllipse(x+2,y+4,47,47);g.fillStyle(0xd9824f,1);g.fillEllipse(x,y,45,45);g.fillStyle(0xf0b17a,1);g.fillEllipse(x,y,32,32);g.fillStyle(0xd98150,1);g.fillCircle(x,y,7);for(let k=0;k<5;k++){const a=k*1.26;g.fillStyle(0xf5d5a7,.9);g.fillCircle(x+Math.cos(a)*10,y+Math.sin(a)*10,2.4)}});
    g.fillStyle(0x6c6049,1);g.fillRoundedRect(570,184,82,31,10);g.fillStyle(0xfff9e9,1);g.fillRoundedRect(572,185,78,28,9);g.fillStyle(0x7d765e,1);this.texts.chopNote.setText('SAMPLE SIZE');
    // sample coin
    g.fillStyle(0xd9824f,1);g.fillEllipse(611,240,36,36);g.fillStyle(0xf0b17a,1);g.fillEllipse(611,240,26,26);g.fillStyle(0xd98150,1);g.fillCircle(611,240,5);g.lineStyle(1,0x9f8a66,.75);g.lineBetween(611,259,611,276);
    const count=state.chopCuts.size;g.fillStyle(0x6d8060,1);g.fillRoundedRect(328,354,164,7,4);g.fillStyle(0xe3d9c5,1);g.fillRoundedRect(328,354,164,7,4);g.fillStyle(0x77906b,1);g.fillRoundedRect(328,354,164*count/4,7,4);
    // A small paring knife rests beside the board; a soft dot follows the finger.
    g.fillStyle(0x826e53,1);g.fillRoundedRect(610,293,12,49,5);g.fillStyle(0xd9ddd7,1);g.fillTriangle(606,295,626,295,616,266);
    if(state.stroke.length>0){const p=state.stroke[state.stroke.length-1];g.fillStyle(0xf4ead5,.85);g.fillCircle(p.x,p.y,9)}
  }
  drawStir(g){
    // wooden surface and bowl shadow
    this.round(g,269,143,362,260,28,0x6d5638,.18);this.round(g,260,135,380,260,28,0xe0d0ad,1);this.round(g,270,145,360,240,23,0xe8d9bc,1);
    // bowl silhouette
    g.fillStyle(0x7c6748,.24);g.fillEllipse(452,285,254,198);g.fillStyle(0x8f7250,1);g.fillEllipse(450,272,250,200);g.fillStyle(0xc9a77b,1);g.fillEllipse(450,260,230,180);g.fillStyle(0xefe3ca,1);g.fillEllipse(450,251,205,156);
    // herb butter mixture
    g.fillStyle(0xc9b77b,1);g.fillEllipse(450,251,175,128);g.fillStyle(0xd5c48a,.65);g.fillEllipse(425,240,52,30);g.fillEllipse(475,260,45,22);
    for(let i=0;i<18;i++){let a=i*2.4,r=18+(i%4)*16;g.fillStyle(i%2?0x73845b:0x8d9861,.88);g.fillEllipse(450+Math.cos(a)*r,251+Math.sin(a)*r*.68,5,3)}
    // guide ring
    g.lineStyle(2,0x83936d,.8);g.setAlpha(.75);g.strokeCircle(450,250,80);g.setAlpha(1);
    for(let i=0;i<28;i++){const a=i*Math.PI*2/28;g.fillStyle(0x82916b,.55);g.fillCircle(450+Math.cos(a)*80,250+Math.sin(a)*80,1.8)}
    // progress arc by pointer points
    if(state.stirPoints.length>1){g.lineStyle(4,0x71865f,.8);for(let i=1;i<state.stirPoints.length;i++)g.lineBetween(state.stirPoints[i-1].x,state.stirPoints[i-1].y,state.stirPoints[i].x,state.stirPoints[i].y)}
    // spoon
    let pos=state.stirPoints[state.stirPoints.length-1]||{x:450,y:170};g.lineStyle(7,0x98744d,1);g.lineBetween(pos.x,pos.y,pos.x+38,pos.y+43);g.fillStyle(0x98744d,1);g.fillEllipse(pos.x,pos.y,17,27);
    g.fillStyle(0xfff9eb,1);g.fillRoundedRect(363,352,174,28,12);this.texts.stirPct.setText(`${Math.min(100,Math.round(state.stirTurns/2*100))}% stirred`);
  }
  drawCook(g){
    // stove body
    this.round(g,270,140,365,252,25,0x6d5638,.2);this.round(g,260,132,380,250,24,0x6b6b5d,1);this.round(g,273,143,354,228,18,0x7c7967,1);
    // burner rings
    g.lineStyle(5,0x484c43,.85);g.strokeCircle(455,250,105);g.lineStyle(2,0xa9a28c,.9);g.strokeCircle(455,250,88);g.lineStyle(2,0x4e5047,.75);g.strokeCircle(455,250,68);
    // pan shadow + cast
    g.fillStyle(0x33382f,.25);g.fillEllipse(470,255,235,150);g.fillStyle(0x474c43,1);g.fillEllipse(450,237,223,151);g.fillStyle(0x72786b,1);g.fillEllipse(450,229,205,139);g.fillStyle(0x949582,1);g.fillEllipse(450,215,187,117);
    // handle
    g.fillStyle(0x52574e,1);g.fillRoundedRect(540,205,119,22,10);g.fillStyle(0x757a6e,1);g.fillRoundedRect(546,208,112,14,7);g.fillStyle(0xb9b39b,1);g.fillCircle(560,215,4);
    // toast ingredients evolve
    const h=state.heat, cooked=state.cooked;
    const toastColor=(!state.stoveOn&&!cooked)?0xe5cf9f:h<2?0xe7d3a5:h<3.5?0xd7b47a:h<7?0xc99050:0x9c653d;
    g.fillStyle(cooked?toastColor:toastColor,1);g.fillRoundedRect(393,177,105,71,20);g.fillStyle(h>2.5||cooked?0xe4c185:0xf0dfb4,.9);g.fillRoundedRect(400,183,91,58,16);
    // mushroom + carrot coins in pan
    [[418,207,12],[448,197,10],[473,216,11],[430,229,9],[466,232,8]].forEach(([x,y,r],i)=>{g.fillStyle(i%2?0x8a9770:0x74815e,1);g.fillEllipse(x,y,r*1.4,r);g.fillStyle(0xb8a478,.85);g.fillEllipse(x,y-2,r,5)});
    [[407,215],[460,205],[444,227]].forEach(([x,y])=>{g.fillStyle(h>2.5?0xd99454:0xdd935a,1);g.fillEllipse(x,y,14,13);g.fillStyle(h>2.5?0xf0b66f:0xf2bd82,1);g.fillCircle(x,y,4)});
    // steam curls
    if(h>1.6||cooked){g.lineStyle(3,0xfff7e3,.55);for(let k=0;k<3;k++){let x=415+k*28;g.beginPath();g.moveTo(x,174);g.lineTo(x-4,162);g.lineTo(x+3,151);g.strokePath()}}
    // flames animate in a gentle pulse; shown below pan only once burner on
    if(state.stoveOn&&!state.cooked){let wobble=Math.sin(this.time.now/150)*3;for(let i=0;i<7;i++){let x=382+i*22;let ht=19+Math.sin(this.time.now/180+i)*6;g.fillStyle(i%2?0xf4a34f:0xf4c56a,.88);g.fillTriangle(x-8,290,x+8,290,x+wobble,267-ht);g.fillStyle(0xffe4a0,.78);g.fillTriangle(x-4,287,x+4,287,x+wobble,274-ht*.55)}}
    // knob
    g.fillStyle(0x4f5148,1);g.fillCircle(315,345,30);g.fillStyle(0xddd5bd,1);g.fillCircle(315,345,21);g.fillStyle(state.stoveOn?0xe4a55f:0x869081,1);g.fillCircle(315,345,13);g.lineStyle(3,0x4f5148,1);g.lineBetween(315,345,315,state.stoveOn?331:335);
    // status chips
    const status=state.cooked?'PAN LIFTED':state.stoveOn?(h<2?'WARMING':h<3.5?'SIZZLING':h<7?'GOLDEN':'EXTRA TOASTY'):'STOVE OFF';
    g.fillStyle(state.cooked?0x6e8562:state.stoveOn?0x8a704c:0x666a5e,1);g.fillRoundedRect(372,302,166,27,13);this.texts.cookStatus.setText(status);
    g.fillStyle(0xfff5e2,1);g.fillRoundedRect(600,154,91,31,10);
  }
  round(g,x,y,w,h,r,c,a=1){g.fillStyle(c,a);g.fillRoundedRect(x,y,w,h,r)}
  drawStrokes(){
    this.strokeG.clear();
    if(state.stroke.length>1){this.strokeG.lineStyle(5,0xfff6df,.9);for(let i=1;i<state.stroke.length;i++)this.strokeG.lineBetween(state.stroke[i-1].x,state.stroke[i-1].y,state.stroke[i].x,state.stroke[i].y);}
  }
}

const game=new Phaser.Game({type:Phaser.CANVAS,parent:'game',width:900,height:440,backgroundColor:'#d8d0bb',transparent:false,antialias:true,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:[KitchenScene],render:{roundPixels:false},input:{activePointers:1}});

function updateUI(){
  const c=STAGE_COPY[state.stage];$('#taskKicker').textContent=c.kicker;$('#taskTitle').textContent=c.title;$('#taskInstruction').textContent=c.instruction;$('#canvasHint').textContent=c.hint;$('#qualityLabel').textContent=c.quality;$('#tipText').textContent=c.tip;
  document.querySelectorAll('.step').forEach(el=>{const n=el.dataset.step;el.classList.toggle('active',n===state.stage);el.classList.toggle('done',isDone(n));});
  const q=state.stage==='chop'?(state.chopScores.length?Math.round(state.chopScores.reduce((a,b)=>a+b,0)/state.chopScores.length):0):state.stage==='stir'?Math.min(100,Math.round(state.stirTurns/2*100)):state.stage==='cook'?Math.round(Math.min(1,state.heat/7)*100):state.cookScore||Math.round(state.chopScores.reduce((a,b)=>a+b,0)/Math.max(1,state.chopScores.length));
  $('#qualityFill').style.width=`${q}%`;
  const btn=$('#actionBtn');btn.disabled=!canAdvance();
  btn.innerHTML=state.stage==='chop'?`Ready to stir <span>→</span>`:state.stage==='stir'?`To the stove <span>→</span>`:state.stage==='cook'?(state.stoveOn?(state.heat>=3.1?'Lift the pan <span>→</span>':'Cooking gently…'):'Turn on stove <span>→</span>'):`Set in the window <span>→</span>`;
  $('#tipTitle').textContent=state.stage==='cook'?'Watch the color, not a clock.':state.stage==='chop'?'A little kitchen note':state.stage==='stir'?'A little kitchen note':'A little kitchen note';
}
function isDone(n){return n==='chop'?state.chopCuts.size===4:n==='stir'?state.stirTurns>=1.85:n==='cook'?state.cooked:n==='serve'?state.served:false}
function canAdvance(){return state.stage==='chop'?state.chopCuts.size>=4:state.stage==='stir'?state.stirTurns>=1.85:state.stage==='cook'?(!state.stoveOn||state.heat>=3.1):state.stage==='serve'}
function advance(){
  if(!canAdvance()){if(state.stage==='cook'&&!state.stoveOn){state.stoveOn=true;state.cooking=true;showToast('The burner is on. Watch for golden edges.');}return}
  if(state.stage==='chop'){state.stage='stir';state.stirTurns=0;state.stirPoints=[];state.stirRadialTotal=0;state.stirRadialCount=0;state.stirSpeedTotal=0;state.stirSpeedCount=0;}
  else if(state.stage==='stir'){const avgSpeed=state.stirSpeedCount?state.stirSpeedTotal/state.stirSpeedCount:2.2;const avgRadius=state.stirRadialCount?state.stirRadialTotal/state.stirRadialCount:0;const pace=Math.max(45,100-Math.abs(avgSpeed-2.2)*20);const path=Math.max(50,100-avgRadius*.65);state.stirScore=Math.round(pace*.55+path*.45);showToast(state.stirScore>=76?'A lovely, steady stir.':'A little uneven, but beautifully mixed.');state.stage='cook';}
  else if(state.stage==='cook'){window.liftPan?.();return}
  else if(state.stage==='serve'){$('#bellOverlay').classList.add('open');$('#bellOverlay').setAttribute('aria-hidden','false');return}
  updateUI();game.scene.getScene('Kitchen').drawAll();
}
$('#actionBtn').addEventListener('click',advance);
document.querySelectorAll('.step').forEach(el=>el.addEventListener('click',()=>{const n=el.dataset.step;if(isDone(n)){state.stage=n;updateUI();game.scene.getScene('Kitchen').drawAll()}}));
// Expose pan pickup called by the Phaser scene and the button.
window.liftPan=()=>{game.scene.getScene('Kitchen').liftPan()};
function showToast(text){const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove('show'),1850)}
$('#soundToggle').addEventListener('click',()=>{state.sound=!state.sound;$('#soundToggle span').textContent=state.sound?'Sound on':'Sound off';$('#soundToggle').classList.toggle('muted',!state.sound)});
$('#bellButton').addEventListener('click',()=>{
  $('#bellButton').style.display='none';$('#servedNote').classList.add('visible');$('#againButton').hidden=false;state.served=true;$('#stepper .step[data-step="serve"]').classList.add('done');
  $('#bellPulse').classList.remove('ring');void $('#bellPulse').offsetWidth;$('#bellPulse').classList.add('ring');
  if(state.sound){try{const ctx=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();const o=ctx.createOscillator(),gain=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(880,ctx.currentTime);o.frequency.exponentialRampToValueAtTime(1320,ctx.currentTime+.12);gain.gain.setValueAtTime(.13,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.55);o.connect(gain);gain.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.56)}catch{}}
});
function resetGame(){
  Object.assign(state,{stage:'chop',pointerDown:false,stirTurns:0,stirPoints:[],stirLastAngle:null,stirLastTime:0,stirDirection:0,stirRadialTotal:0,stirRadialCount:0,stirSpeedTotal:0,stirSpeedCount:0,stirScore:0,stoveOn:false,heat:0,cooking:false,cooked:false,cookScore:0,served:false});
  state.chopCuts.clear();state.chopScores=[];state.stroke=[];
  $('#bellOverlay').classList.remove('open');$('#bellOverlay').setAttribute('aria-hidden','true');
  $('#servedNote').classList.remove('visible');$('#bellButton').style.display='';$('#againButton').hidden=true;
  updateUI();game.scene.getScene('Kitchen').drawAll();
}
$('#againButton').addEventListener('click',resetGame);
updateUI();
