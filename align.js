// Rilevamento del contorno su scansioni a sfondo bianco; nessun ritocco.
export async function prepare(file){
 const bitmap=await createImageBitmap(file); const w=bitmap.width,h=bitmap.height;
 const k=Math.min(1,900/Math.max(w,h)), c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,c.width,c.height);
 const W=c.width,H=c.height,d=ctx.getImageData(0,0,W,H).data, mask=new Uint8Array(W*H), seen=new Uint8Array(W*H), queue=new Int32Array(W*H);let best=[];
 for(let i=0;i<mask.length;i++)mask[i]=Math.min(d[i*4],d[i*4+1],d[i*4+2])<225&&d[i*4+3]>100;
 for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;let a=0,b=1;queue[0]=i;seen[i]=1;while(a<b){let p=queue[a++],x=p%W;for(const n of [x?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(n>=0&&n<mask.length&&mask[n]&&!seen[n]){seen[n]=1;queue[b++]=n;}}if(b>best.length)best=Array.from(queue.subarray(0,b));}
 let angle=0, bounds=null;
 if(best.length>W*H*.08){let sx=0,sy=0;for(const p of best){sx+=p%W;sy+=Math.floor(p/W)}sx/=best.length;sy/=best.length;let xx=0,yy=0,xy=0;for(const p of best){let x=p%W-sx,y=Math.floor(p/W)-sy;xx+=x*x;yy+=y*y;xy+=x*y;}let theta=.5*Math.atan2(2*xy,xx-yy);angle=Math.PI/2-theta;while(angle>Math.PI/2)angle-=Math.PI;while(angle< -Math.PI/2)angle+=Math.PI;
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const p of best){let x=p%W-W/2,y=Math.floor(p/W)-H/2,u=x*Math.cos(angle)-y*Math.sin(angle),v=x*Math.sin(angle)+y*Math.cos(angle);minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);}let bw=maxX-minX,bh=maxY-minY;if(bw/bh>.58&&bw/bh<.83&&best.length/(bw*bh)>.48){let pad=Math.max(8,bh*.035);bounds=[(minX-pad)/k,(minY-pad)/k,(maxX+pad)/k,(maxY+pad)/k];}else angle=0;
 }
 return {bitmap,w,h,angle,bounds};
}
export function draw(p,turn=0,original=false){const {bitmap,w,h}=p;let a=original?0:p.angle,b=original?null:p.bounds;let c=document.createElement('canvas');let x=b?b[0]:-w/2,y=b?b[1]:-h/2;c.width=Math.ceil(b?b[2]-x:w);c.height=Math.ceil(b?b[3]-y:h);let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.translate(-x,-y);ctx.rotate(a);ctx.drawImage(bitmap,-w/2,-h/2);if(turn%4){let out=document.createElement('canvas');out.width=turn%2?c.height:c.width;out.height=turn%2?c.width:c.height;let q=out.getContext('2d');q.translate(out.width/2,out.height/2);q.rotate(turn*Math.PI/2);q.drawImage(c,-c.width/2,-c.height/2);return out;}return c;}
