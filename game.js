(() => {
"use strict";
const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
const hud=document.getElementById("race-hud"),bar=document.getElementById("progress-bar");
const stage=document.getElementById("stage-label"),status=document.getElementById("race-status");
const start=document.getElementById("start-screen"),result=document.getElementById("result-screen");
const W=720,H=1600;let dpr=1,scale=1,ox=0,oy=0,last=0,time=0,running=true,boost=1,purpleProgress=0;
const blocks=[{x:44,hp:29,flash:0},{x:155,hp:29,flash:0},{x:268,hp:29,flash:0},{x:380,hp:29,flash:0}];
const racers=[
 {c:"#1466ed",x:90,y:910,vx:118,vy:-145,hit:0,lane:0,phase:0,dir:-Math.PI/2},
 {c:"#ffe500",x:245,y:965,vx:-106,vy:-152,hit:0,lane:1,phase:1,dir:-Math.PI/2},
 {c:"#159b28",x:390,y:875,vx:125,vy:-138,hit:0,lane:2,phase:2,dir:-Math.PI/2},
 {c:"#ed1717",x:540,y:1000,vx:-112,vy:-148,hit:0,lane:3,phase:3,dir:-Math.PI/2}
];
const route=[
 [78,850],[78,760],[250,760],[250,850],[320,850],[320,760],[430,760],[430,850],[500,850],[500,760],[600,760],[600,1010],[495,1010],[495,860],[430,860],[430,1075],[335,1075],[335,860],[270,860],[270,1075],[175,1075],[175,860],[110,860],[110,1010],[78,1010],[78,850]
];
function resize(){let r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));scale=Math.min(canvas.width/W,canvas.height/H);ox=(canvas.width-W*scale)/2;oy=(canvas.height-H*scale)/2}
function rect(x,y,w,h,fill,stroke="#171717",lw=2){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h)}}
function tileWall(x,y,w,h){rect(x,y,w,h,"#e9e85a","#171717",2);ctx.save();ctx.beginPath();ctx.rect(x+1,y+1,w-2,h-2);ctx.clip();for(let xx=x+4;xx<x+w;xx+=12){ctx.strokeStyle="#c6c34a";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(xx,y);ctx.lineTo(xx,y+h);ctx.stroke()}for(let yy=y+4;yy<y+h;yy+=12){ctx.strokeStyle="#c6c34a";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,yy);ctx.lineTo(x+w,yy);ctx.stroke()}ctx.restore()}
function checker(x,y,w,h,cell=21){for(let yy=0;yy<h;yy+=cell)for(let xx=0;xx<w;xx+=cell){ctx.fillStyle=((Math.floor(xx/cell)+Math.floor(yy/cell))%2)?"#eeeae5":"#fff";ctx.fillRect(x+xx,y+yy,Math.min(cell,w-xx),Math.min(cell,h-yy))}}
function board(){
 ctx.fillStyle="#fff3c0";ctx.fillRect(0,0,W,H);
 // olive outer frame and checkerboard field
 rect(20,286,680,815,"#696b2d","#171717",3);
 ctx.fillStyle="#77783a";for(let x=24;x<696;x+=42){ctx.fillRect(x,290,38,17);ctx.fillRect(x,1080,38,17)}
 checker(45,311,630,765,21);
 // upper winding yellow maze walls
 tileWall(88,354,48,274);tileWall(177,310,49,228);tileWall(268,354,48,226);tileWall(358,310,48,115);tileWall(358,468,48,112);
 tileWall(88,580,588,49);
 // vertical counter column and finish chute
 rect(492,310,94,272,"#a4a448","#171717",3);
 ctx.fillStyle="#f7f36d";ctx.beginPath();ctx.moveTo(495,312);ctx.lineTo(583,312);ctx.lineTo(568,365);ctx.lineTo(510,365);ctx.closePath();ctx.fill();
 ctx.fillStyle="#555322";ctx.font="34px Georgia";ctx.textAlign="center";ctx.fillText("999",539,458);
 tileWall(586,354,90,48);tileWall(586,445,90,48);tileWall(586,535,90,47);
 // small checker gate in upper right
 for(let y=406;y<444;y+=9)for(let x=664;x<676;x+=9){ctx.fillStyle=((y/9+x/9|0)%2)?"#111":"#fff";ctx.fillRect(x,y,9,9)}
 // mid horizontal passage and long right turn
 tileWall(43,670,588,48);tileWall(583,670,48,362);
 // bottom checker chamber with purple race lanes
 checker(44,719,630,357,21);
 ctx.save();ctx.beginPath();ctx.rect(44,719,630,357);ctx.clip();const spread=38+purpleProgress*590;ctx.fillStyle="#b66af0";ctx.fillRect(44,805,spread,271);ctx.restore();
 // lane dividers
 tileWall(110,805,49,271);tileWall(222,805,49,271);tileWall(335,805,49,271);tileWall(448,805,49,271);
 // counter boxes over lanes
 blocks.forEach(b=>{if(b.hp<=0)return;rect(b.x,738,69,68,b.flash>0?"#d7ce59":"#a7a64b","#171717",3);ctx.fillStyle="#f5ed83";ctx.beginPath();ctx.moveTo(b.x+4,741);ctx.lineTo(b.x+65,741);ctx.lineTo(b.x+56,755);ctx.lineTo(b.x+13,755);ctx.closePath();ctx.fill();ctx.fillStyle="#2b2812";ctx.font="36px Georgia";ctx.textAlign="center";ctx.fillText(String(b.hp),b.x+34,789)});
 // finish checker at right edge and red arrows
 for(let y=405;y<444;y+=9)for(let x=664;x<676;x+=9){ctx.fillStyle=((Math.floor(y/9)+Math.floor(x/9))%2)?"#fff":"#111";ctx.fillRect(x,y,9,9)}
 [[656,333],[656,512]].forEach(([x,y])=>{ctx.fillStyle="#8c222d";ctx.beginPath();ctx.moveTo(x-15,y);ctx.lineTo(x+13,y-15);ctx.lineTo(x+13,y+15);ctx.closePath();ctx.fill()});
}
function arrow(r){ctx.save();ctx.translate(r.x,r.y);ctx.rotate(r.dir);ctx.shadowColor="#0005";ctx.shadowBlur=3;ctx.shadowOffsetY=2;ctx.fillStyle=r.c;ctx.strokeStyle="#111";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-19,-16);ctx.lineTo(8,-16);ctx.lineTo(8,-23);ctx.lineTo(34,0);ctx.lineTo(8,23);ctx.lineTo(8,15);ctx.lineTo(-19,15);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowColor="transparent";ctx.fillStyle="#fff";ctx.fillRect(-10,-8,9,9);ctx.fillRect(4,-8,9,9);ctx.fillStyle="#111";ctx.fillRect(-7,-6,4,5);ctx.fillRect(7,-6,4,5);ctx.restore()}
function update(dt){time+=dt;const speed=boost;racers.forEach(r=>{r.hit=Math.max(0,r.hit-dt);const radius=22,left=66,right=654,top=735,bottom=1050;r.x+=r.vx*dt*speed;r.y+=r.vy*dt*speed;if(r.x<left+radius){r.x=left+radius;r.vx=Math.abs(r.vx)}if(r.x>right-radius){r.x=right-radius;r.vx=-Math.abs(r.vx)}if(r.y>bottom-radius){r.y=bottom-radius;r.vy=-Math.abs(r.vy)}if(r.y<top+radius){r.y=top+radius;r.vy=Math.abs(r.vy);const idx=Math.max(0,Math.min(3,Math.floor((r.x-44)/112)));const b=blocks[idx];if(b&&b.hp>0&&r.hit<=0){b.hp--;b.flash=.18;r.hit=.2;r.vy=Math.abs(r.vy)*1.04}}r.dir=Math.atan2(r.vy,r.vx)});for(let i=0;i<racers.length;i++)for(let j=i+1;j<racers.length;j++){const a=racers[i],b=racers[j],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy),min=42;if(dist>0&&dist<min){const nx=dx/dist,ny=dy/dist,overlap=(min-dist)/2;a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel>0){a.vx-=rel*nx;a.vy-=rel*ny;b.vx+=rel*nx;b.vy+=rel*ny}a.vx*=1.035;a.vy*=1.035;b.vx*=1.035;b.vy*=1.035}}blocks.forEach(b=>b.flash=Math.max(0,b.flash-dt));const hp=blocks.reduce((n,b)=>n+b.hp,0);purpleProgress=1-hp/116;bar.style.width=(purpleProgress*100)+"%";status.textContent=hp===0?"BLOCOS DESTRUÍDOS":"CORRIDA";stage.textContent="ETAPA 1";boost=Math.max(1,boost-dt*.08)}
function frame(ts){let now=ts/1000,dt=Math.min(.05,last?now-last:0);last=now;if(running)update(dt);ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#fff3c0";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.setTransform(scale,0,0,scale,ox,oy);board();racers.forEach(arrow);ctx.setTransform(1,0,0,1,0,0);requestAnimationFrame(frame)}
function startGame(){time=0;boost=1;purpleProgress=0;blocks.forEach(b=>{b.hp=29;b.flash=0});racers.forEach((r,i)=>{r.x=[90,245,390,540][i];r.y=[910,965,875,1000][i];r.vx=[118,-106,125,-112][i];r.vy=[-145,-152,-138,-148][i];r.hit=0});running=true;start.classList.add("hidden");hud.classList.remove("hidden");result.classList.add("hidden");stage.textContent="ETAPA 1";status.textContent="CORRIDA"}
document.getElementById("start-button").addEventListener("click",startGame);
function tapBoost(){if(!running)return;boost=Math.min(2.8,boost+.38);racers.forEach(r=>{r.vx*=1.12;r.vy*=1.12})}
canvas.addEventListener("pointerdown",tapBoost);
window.addEventListener("resize",resize,{passive:true});resize();startGame();requestAnimationFrame(frame);
})();