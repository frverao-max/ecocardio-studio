const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);if(!l)throw Error('Degenerate centerline');return a.map(x=>x/l)};
export function buildStructure(s, sides=24) {
  if(s.geometryMode==='asset-reference') return {id:s.id,assetMeshId:s.assetMeshId,metadata:s};
  if(!Number.isInteger(sides)||sides<8) throw Error('Invalid ring resolution');
  const rows=s.centerlineCm, positions=[], normals=[], indices=[];
  let u;
  function point(q,n,i){positions.push(...q); normals.push(...n);return i}
  function ring(inner) {
    const start=positions.length/3;
    for(let i=0;i<rows.length;i++){
      const row=rows[i], c=row.slice(0,3);
      const t=unit(sub(rows[Math.min(rows.length-1,i+1)].slice(0,3),rows[Math.max(0,i-1)].slice(0,3)));
      if(i===0)u=unit(cross(Math.abs(t[2])<.9?[0,0,1]:[1,0,0],t));
      else {const projected=u.map((x,j)=>x-dot(u,t)*t[j]);u=Math.hypot(...projected)>1e-6?unit(projected):unit(cross(Math.abs(t[2])<.9?[0,0,1]:[1,0,0],t));}
      const v=cross(t,u), factor=inner?.78:1;
      for(let j=0;j<sides;j++){
        const a=2*Math.PI*j/sides, co=Math.cos(a), si=Math.sin(a);
        const q=c.map((x,k)=>x+factor*(u[k]*row[3]*co+v[k]*row[4]*si));
        const n=unit(u.map((x,k)=>x*co/row[3]+v[k]*si/row[4])).map(x=>inner?-x:x);
        point(q,n,j);
      }
    }
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<sides;j++){
      const a=start+i*sides+j,b=start+i*sides+(j+1)%sides,c=a+sides,d=b+sides;
      indices.push(...(inner?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
    }
    return start;
  }
  const outer=ring(false);
  if(s.hollowLumen){
    const inner=ring(true);
    for(const k of [0,rows.length-1])for(let j=0;j<sides;j++){
      const a=outer+k*sides+j,b=outer+k*sides+(j+1)%sides,c=inner+k*sides+j,d=inner+k*sides+(j+1)%sides;
      indices.push(...(k===0?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
    }
  }else{
    for(const k of [0,rows.length-1]){
      const row=rows[k], next=rows[k===0?1:k-1], n=unit(sub(row.slice(0,3),next.slice(0,3)));
      const center=positions.length/3; point(row.slice(0,3),n,center);
      for(let j=0;j<sides;j++){
        const a=k*sides+j,b=k*sides+(j+1)%sides;
        indices.push(...(k===0?[center,b,a]:[center,a,b]));
      }
    }
  }
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i++){const k=i%3;min[k]=Math.min(min[k],positions[i]);max[k]=Math.max(max[k],positions[i]);}
  return {id:s.id,positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint32Array(indices),bounds:{min,max},metadata:s};
}
export function buildAtlas(data,sides=24){return data.structures.map(s=>buildStructure(s,sides))}
