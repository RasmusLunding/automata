// Trace 1: a smooth three-petal curve, interpreted from the supplied drawing.
// Coordinates use the mixer's SVG space; paper grid and pen jitter are omitted.
(function(root){
 const centre={x:400,y:422}, samples=2400;
 function weights(p){const a=(578-p.y)/468,c=(p.x-130-270*a)/540;return[a,1-a-c,c];}
 const unit=Array.from({length:samples+1},(_,i)=>{
  const t=-Math.PI/6+Math.PI*i/samples,r=Math.cos(3*t);
  return{x:r*Math.sin(t),y:-r*Math.cos(t)};
 });
 let radius=Infinity;
 for(const p of unit){
  const w=weights({x:centre.x+p.x,y:centre.y+p.y});
  for(const v of w)if(v<1/3)radius=Math.min(radius,(1/3)/(1/3-v));
 }
 const points=unit.map(p=>({x:centre.x+radius*p.x,y:centre.y+radius*p.y}));
 points[0]={...centre};points[samples]={...centre};
 function makePath(name,points,closed=true){
  const distances=[0];
  for(let i=1;i<points.length;i++)distances[i]=distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
  const length=distances[distances.length-1];
  function pointAt(fraction){
   const target=Math.max(0,Math.min(1,fraction))*length;
   let lo=0,hi=points.length-1;
   while(lo+1<hi){const mid=(lo+hi)>>1;if(distances[mid]<target)lo=mid;else hi=mid;}
   const span=distances[hi]-distances[lo],t=span?(target-distances[lo])/span:0;
   return{x:points[lo].x+(points[hi].x-points[lo].x)*t,y:points[lo].y+(points[hi].y-points[lo].y)*t};
  }
  return{name,centre,points,length,pointAt,weights,closed};
 }
 // Rotate the original r = cos(3θ) lobe onto each sound-corner axis.
 function cornerPetals(origin, tips) {
  const points = [];
  for (const tip of tips) {
   const dx = tip.x - origin.x, dy = tip.y - origin.y;
   for (let i = 0; i < 800; i++) {
    if (i === 0) {
     points.push({...origin});
     continue;
    }
    const theta = (i / 800 - 0.5) * Math.PI / 3;
    const radius = 0.96 * Math.cos(3 * theta);
    const along = radius * Math.cos(theta), across = radius * Math.sin(theta);
    points.push({x: origin.x + along*dx - across*dy, y: origin.y + along*dy + across*dx});
   }
  }
  points.push({...origin});
  return makePath('3Petal', points);
 }
 // Use the same rose construction as 3Petal in the pentagon's own space.
 function fivePetal(corners) {
  const origin = corners.reduce((sum, p) => ({
   x: sum.x + p.x / 5, y: sum.y + p.y / 5
  }), {x: 0, y: 0});
  const rose = Array.from({length: 4001}, (_, i) => {
   const angle = -Math.PI / 10 + Math.PI * i / 4000;
   const r = Math.cos(5 * angle);
   return {x: r * Math.sin(angle), y: -r * Math.cos(angle)};
  });
  // Largest uniform scale that keeps every segment inside the convex outline.
  let scale = Infinity;
  for (let i = 0; i < corners.length; i++) {
   const a = corners[i], b = corners[(i + 1) % corners.length];
   const dx = b.x - a.x, dy = b.y - a.y;
   const inside = dy * (origin.x - a.x) - dx * (origin.y - a.y);
   for (const p of rose) {
    const outward = dx * p.y - dy * p.x;
    if (outward > 0) scale = Math.min(scale, inside / outward);
   }
  }
  const points = rose.map(p => ({x: origin.x + scale*p.x, y: origin.y + scale*p.y}));
  for (let i = 0; i < points.length; i += 800) points[i] = {...origin};
  return makePath('5Petal', points);
 }
 const path=makePath('3Petal',points);
 // Seven evenly spaced outward turns, centred in the triangle's incircle.
 const singleSpiral=Array.from({length:4201},(_,i)=>{
  const f=i/4200,angle=Math.PI/2+14*Math.PI*f,r=156*f;
  return{x:centre.x+r*Math.cos(angle),y:centre.y+r*Math.sin(angle)};
 });
 singleSpiral[0]={...centre};
 // The supplied 3Spiral motif is a continuous line winding into and out of
 // three spiral centres. Smooth connectors pass through the mixer centre.
 const triple=[];
 const spiralCentre={x:400,y:308},R=97.5,entryAngle=2*Math.PI/3;
 const coil=Array.from({length:2401},(_,i)=>{
  const t=i/2400,r=R*(1-2*t);
  const angle=t<=.5?entryAngle+10*Math.PI*t:
   entryAngle+5*Math.PI+(2*Math.PI/3-5*Math.PI)*(2*t-1);
  return{x:spiralCentre.x+r*Math.cos(angle),y:spiralCentre.y+r*Math.sin(angle)};
 });
 const norm=(a,b)=>{const d=Math.hypot(b.x-a.x,b.y-a.y);return{x:(b.x-a.x)/d,y:(b.y-a.y)/d};};
 const first=coil[0],last=coil[coil.length-1],incoming=norm(coil[0],coil[1]),outgoing=norm(coil[coil.length-2],last);
 function bezier(a,b,c,d){return Array.from({length:81},(_,i)=>{
  const t=i/80,v=1-t;return{x:v*v*v*a.x+3*v*v*t*b.x+3*v*t*t*c.x+t*t*t*d.x,y:v*v*v*a.y+3*v*v*t*b.y+3*v*t*t*c.y+t*t*t*d.y};
 });}
 const into=bezier(centre,{x:390,y:422-10*Math.sqrt(3)},{x:first.x-incoming.x*12,y:first.y-incoming.y*12},first);
 const out=bezier(last,{x:last.x+outgoing.x*12,y:last.y+outgoing.y*12},{x:410,y:422-10*Math.sqrt(3)},centre);
 const lobe=[...into,...coil.slice(1),...out.slice(1)];
 for(let k=0;k<3;k++){
  const angle=-k*2*Math.PI/3,c=Math.cos(angle),s=Math.sin(angle);
  for(const p of (k?lobe.slice(1):lobe)){const x=p.x-centre.x,y=p.y-centre.y;triple.push({x:centre.x+c*x-s*y,y:centre.y+s*x+c*y});}
 }
 triple[0]={...centre};triple[triple.length-1]={...centre};
 const triangle=makePath('Triangle',[{x:400,y:578},{x:670,y:578},{x:400,y:110},{x:130,y:578},{x:400,y:578}]);
 triangle.start=triangle.points[0];
 const paths={trace1:path,spiral1:makePath('1Spiral',singleSpiral,false),spiral3:makePath('3Spiral',triple),triangle};
 function pentagonPaths(corners, origin) {
  // Maximum multiplier for a vector from the centre before it hits an edge.
  function edgeScale(dx, dy) {
   let scale = Infinity;
   for (let i = 0; i < corners.length; i++) {
    const a = corners[i], b = corners[(i+1) % corners.length];
    const ex = b.x-a.x, ey = b.y-a.y, outward = ex*dy - ey*dx;
    if (outward > 0) scale = Math.min(scale, (ey*(origin.x-a.x) - ex*(origin.y-a.y))/outward);
   }
   return scale;
  }
  // One scale for all angles preserves the original spiral's pitch and curvature.
  const spiralScale = 0.97 * singleSpiral.reduce((limit, p) =>
   Math.min(limit, edgeScale(p.x - centre.x, p.y - centre.y)), Infinity);
  const spiral = singleSpiral.map(p => ({
   x: origin.x + (p.x - centre.x) * spiralScale,
   y: origin.y + (p.y - centre.y) * spiralScale
  }));
  // A single affine fit keeps all three coils and their connectors smooth.
  const offsets = triple.map(p => ({x: (p.x-centre.x)*1.25, y: p.y-centre.y}));
  const scale = 0.97 * offsets.reduce((limit,p) => Math.min(limit, edgeScale(p.x,p.y)), Infinity);
  const coils = offsets.map(p => ({x: origin.x+p.x*scale, y: origin.y+p.y*scale}));
  return {
   trace1: cornerPetals(origin, [corners[0], corners[2], corners[3]]),
   petal5: fivePetal(corners),
   spiral1: makePath('1Spiral', spiral, false),
   spiral3: makePath('3Spiral', coils),
   pentagon: makePath('Pentagon', [...corners, corners[0]])
  };
 }
 path.pentagonPaths = pentagonPaths;
 path.cornerPetals = cornerPetals;
 path.fivePetal = fivePetal;
 path.paths=paths;
 if(typeof module==='object'&&module.exports)module.exports=path;else {root.automataPath=path;root.automataPaths=paths;}
})(typeof window==='object'?window:this);
