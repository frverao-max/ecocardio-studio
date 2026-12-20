import json,math,pathlib,hashlib,itertools
P=pathlib.Path(__file__).parent.parent
data=[json.loads(f.read_text(encoding='utf-8-sig')) for f in (P/'data').glob('*.json')]
S={s['id']:s for d in data for s in d.get('structures',[])}
cuts=next(d['cuts'] for d in data if 'cuts' in d)
def trunk(s,p):
    return [p[0]-13,p[1]-21,p[2]] if s['frame']=='arm' else p[:3]
def dist(a,b):return math.dist(a,b)
def segmentdist(a,b,c,d):
    # Conservative discrete clearance screening (sampling spacing <=0.1 cm).
    n=max(1,math.ceil(dist(a,b)/.1));m=max(1,math.ceil(dist(c,d)/.1))
    return min(dist([a[k]+i/n*(b[k]-a[k]) for k in range(3)],[c[k]+j/m*(d[k]-c[k]) for k in range(3)]) for i in range(n+1) for j in range(m+1))
errors=[]; gaps=[]; collisions=[]
for s in S.values():
    points=s['centerlineCm']
    if len(points)<2 or any(len(p)!=5 or not all(math.isfinite(v) for v in p) or min(p[3:])<=0 or max(map(abs,p[:3]))>100 for p in points):errors.append(s['id']+' invalid coordinates')
    for key in ['echogenicity','wallEchogenicity','opacity3D']:
        if not 0<=s[key]<=1:errors.append(s['id']+' invalid '+key)
    flow=s['dopplerFlowDir']; mag=math.hypot(*flow['vector'])
    if flow['peakVelocityCmS'] and abs(mag-1)>1e-6:errors.append(s['id']+' invalid Doppler direction')
    if s['parentAnchorId']:
        parent=S[s['parentAnchorId']]; gap=dist(trunk(parent,parent['centerlineCm'][-1]),trunk(s,points[0]))
        if gap>.05:gaps.append((s['id'],gap))
# Screen same-frame bones against vascular centerlines using maximum profile radius.
# This is a conservative proxy, rather than triangle intersection.
for b in S.values():
    if b['materialId']!=1:continue
    for v in S.values():
        if v['materialId']!=4 or v['provenance']=='A' or v['frame']!=b['frame']:continue
        for a,c in zip(b['centerlineCm'],b['centerlineCm'][1:]):
            for d,e in zip(v['centerlineCm'],v['centerlineCm'][1:]):
                if min(a[1],c[1])>max(d[1],e[1])+3 or min(d[1],e[1])>max(a[1],c[1])+3:continue
                if segmentdist(a[:3],c[:3],d[:3],e[:3])<max(a[3:]+c[3:])+max(d[3:]+e[3:]):
                    collisions.append((b['id'],v['id']));break
            else:continue
            break
miss=[]
for cut in cuts:
    for id in cut['targets']:
        s=S[id]; pts=s['centerlineCm']
        if s['frame']!=cut['frame']:
            pts=[trunk(s,p)+p[3:] for p in pts] if cut['frame']=='trunk' else [[p[0]+13,p[1]+21,p[2],*p[3:]] for p in pts]
        y=cut['originCm'][1]
        if not min(p[1]-max(p[3:]) for p in pts)<=y<=max(p[1]+max(p[3:]) for p in pts):miss.append((cut['id'],id))
manifest=json.loads((P/'assets/atlas-manifest.json').read_text()); actual=hashlib.sha256((P.parent/'assets/atlas-nih-v1.3/hra-cardiac-atlas.glb').read_bytes()).hexdigest()
if actual!=manifest['files']['glb']['sha256']:errors.append('GLB hash mismatch')
report=dict(structures=len(S),byRegion={d['structures'][0]['region']:len(d['structures']) for d in data if 'structures' in d},sharedParentLinks=sum(bool(s['parentAnchorId']) for s in S.values()),gapsOverHalfMillimeter=gaps,invalidData=errors,boneVesselScreen=collisions,cuts=len(cuts),planeTargetMisses=miss,assetHash=actual,clinicalValidation=False)
print(json.dumps(report,ensure_ascii=False,indent=2))
(P/'audit/report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
raise SystemExit(1 if gaps or errors or collisions or miss or len(cuts)!=12 else 0)
