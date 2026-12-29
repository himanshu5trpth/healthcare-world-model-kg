// SVG marks use the same row identifiers as the chart inspector.
export function drawGroups(series,cfg,onPick){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','ava-exportable-chart');svg.setAttribute('viewBox','0 0 760 390');svg.setAttribute('aria-label',cfg.mode+' by '+cfg.xField);
 const ink=document.documentElement.dataset.theme==='dark'?'#d7e4f6':'#263750';
 const mark=(tag,attrs,txt,parent=svg)=>{
 const e=document.createElementNS(svg.namespaceURI,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(txt!=null)e.textContent=txt;parent.append(e);return e};
 const label=(x,y,t,anchor='middle')=>mark('text',{x,y,fill:ink,'font-size':13,'text-anchor':anchor},t);
 const bars=series.bars;
 if(!bars.length||bars.length>32){label(380,170,'Choose a grouping with 1–32 values for this chart.');return svg}
 const box=cfg.mode==='box',donut=cfg.mode==='donut',values=bars.flatMap(b=>box?b.stats:[b.value]);
 const min=Math.min(0,...values),max=Math.max(0,...values)||1,total=values.reduce((a,b)=>a+b,0);
 if(donut&&(min<0||!total||bars.length>14)){label(380,170,'Choose up to 14 groups with nonnegative values and a positive total.');return svg}
 const step=665/bars.length,X=i=>62+step*(i+.5),Y=v=>295-245*(v-min)/(max-min);
 label(380,22,cfg.xField+'  /  '+(box?cfg.yField+' · min, quartiles and max':cfg.agg==='count'?'Count':cfg.agg+' '+cfg.yField));
 if(!donut)for(let i=0;i<=4;i++){
 const v=min+(max-min)*i/4;mark('path',{d:'M60 '+Y(v)+'H730',stroke:ink,opacity:.15});label(53,Y(v)+4,+v.toFixed(2),'end')}
 if(cfg.mode==='area')mark('polygon',{points:[[X(0),Y(0)],...bars.map((b,i)=>[X(i),Y(b.value)]),[X(bars.length-1),Y(0)]].join(' '),fill:'#398eee','fill-opacity':.3,stroke:'#398eee'});
 let offset=0;
 bars.forEach((b,i)=>{
 const x=X(i),y=Y(b.value),color='hsl('+((205+i*137)%360)+',65%,53%)',g=mark('g',{tabindex:0,role:'button',style:'cursor:pointer'});
 const value=box?b.stats.map(v=>+v.toFixed(3)).join(' / '):+b.value.toFixed(3);
 mark('title',{},b.label+' · '+value,g);g.onclick=()=>onPick(b,value);g.setAttribute('aria-label',b.label+' · '+value);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}};
 if(cfg.mode==='area')mark('rect',{x:x-step/2,y:43,width:step,height:260,fill:'transparent'},null,g);
 if(donut){
 const percent=b.value*100/total;
 mark('circle',{cx:192,cy:197,r:117,fill:'none',stroke:color,'stroke-width':55,pathLength:100,'stroke-dasharray':percent+' '+(100-percent),'stroke-dashoffset':-offset,transform:'rotate(-90 192 197)'},null,g);offset+=percent;
 mark('rect',{x:372,y:50+22*i,width:12,height:12,fill:color},null,g);label(395,61+22*i,b.label.slice(0,31)+' · '+percent.toFixed(1)+'%','start');return}
 if(box){
 const [lo,q1,m,q3,hi]=b.stats.map(Y);const w=Math.min(48,step*.7);
 mark('path',{d:'M'+x+' '+lo+'V'+hi,stroke:ink},null,g);
 mark('rect',{x:x-w/2,y:q3,width:w,height:Math.max(1,q1-q3),fill:'#4c96d9'},null,g);
 mark('path',{d:'M'+(x-w/2)+' '+m+'h'+w,stroke:ink,'stroke-width':3},null,g)
 }else{
 if(cfg.mode==='lollipop')mark('path',{d:'M'+x+' '+Y(0)+'V'+y,stroke:'#4c96d9','stroke-width':3},null,g);
 mark('circle',{cx:x,cy:y,r:6,fill:'#4c96d9'},null,g)}
 label(x,317,b.label.slice(0,13),'end').setAttribute('transform','rotate(-42 '+x+' 317)')
 });return svg
}
