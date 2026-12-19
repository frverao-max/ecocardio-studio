import json, math, pathlib, shutil, hashlib
P=pathlib.Path(__file__).parent.parent; D=P/'data'
def dump(name,obj): (D/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')
A={}; sets={}
colors={1:[.85,.78,.63],2:[.6,.75,.8],3:[.65,.26,.23],4:[.72,.12,.15],5:[.83,.79,.65],6:[.82,.63,.51],7:[.48,.22,.17],8:[.72,.48,.48],9:[.58,.34,.3],10:[.92,.74,.22]}
def add(file,id,name,mat,pts,group='',parent=None,seg=None,frame='trunk',kind='solid',source='B',**extra):
    vein=kind in ('vein','portal','hepatic'); art=kind=='artery'; hollow=vein or art or kind in ('duct','air')
    vec=[pts[-1][i]-pts[0][i] for i in range(3)]; norm=math.sqrt(sum(x*x for x in vec)); direction=[x/norm*(-1 if vein and kind!='portal' else 1) for x in vec] if norm else [0,0,0]
    s=dict(id=id,name=name,shortLabel=name,region=file,layer='surface' if group=='skin' else 'structures',group=group or kind,materialId=mat,color3D=[.12,.35,.7] if vein else colors[mat],opacity3D=.35 if group=='skin' else 1,
    echogenicity={1:.95,2:.25,3:.4,4:.05,5:.8,6:.62,7:.55,8:.85,9:.5,10:.58}[mat],wallEchogenicity=.88 if kind=='portal' else .35 if kind=='hepatic' else .65,acousticImpedance={1:7.8,2:2.1,3:1.7,4:1.61,5:1.8,6:1.6,7:1.65,8:.0004,9:1.7,10:1.65}[mat],acousticShadow=mat==1 or kind=='air',isAirArtifact=kind=='air',hollowLumen=hollow,pulsatileArtery=art,compressibleVein=vein and kind=='vein',isNerve=mat==10,isTendon=mat==5 and group=='tendon',dopplerFlowDir=dict(vector=direction if art or vein else [0,0,0],peakVelocityCmS=65 if art else 22 if vein else 0,pattern='pulsatile' if art else 'triphasic' if kind=='hepatic' else 'monophasic' if vein else 'none'),centerlineCm=pts,parentAnchorId=parent,couinaudSegment=seg,frame=frame,provenance=source,**extra)
    sets.setdefault(file,[]).append(s); A[id]=s; return s
def p(x,y,z,r,rz=None):return [x,y,z,r,r if rz is None else rz]
def tube(file,id,name,m,coords,r,**kw):return add(file,id,name,m,[p(*c,r) for c in coords],**kw)
arm='right-arm-shoulder'; neck='neck-brachial-plexus'; vas='systemic-arteries-veins'; heart='heart-great-vessels-anchors'; liv='liver-complete-vasculature'
# Arm local frame: axial profiles and compartment trajectories.
def armline(id,name,m,x,z,y0,y1,r,group=''):return tube(arm,id,name,m,[(x,y0,z),(x,(y0+y1)/2,z),(x,y1,z)],r,frame='arm',group=group)
for id,name,m,x,z,y0,y1,r,g in [
('skin','Piel',6,0,0,-24,32,5.6,'skin'),('subcutis','Subcutáneo',6,0,0,-13,32,4.8,'fascia'),('brachial_fascia','Fascia braquial',6,0,0,7,28,4.4,'fascia'),('antebrachial_fascia','Fascia antebraquial',6,0,0,-11,7,3.8,'fascia'),('cephalic_sheath','Fascia cefálica',6,-3,3,-10,27,.45,'fascia'),('basilic_sheath','Fascia basílica',6,3,3,-10,18,.45,'fascia'),('bicipital_aponeurosis','Aponeurosis bicipital',5,1,2,5,8,.4,'tendon'),('cubital_tunnel','Túnel cubital',6,3,-.5,5,9,.4,'fascia'),('flexor_retinaculum','Retináculo flexor',5,0,2,-13,-11,.7,'tendon'),('guyon','Canal de Guyon',6,2,2,-14,-11,.5,'fascia'),('clavipectoral','Fascia clavipectoral',6,1,3,27,32,1,'fascia'),('humerus','Húmero',1,0,-1,7,31,1.25,'bone'),('radius','Radio',1,-1.6,-1,-12,6,.65,'bone'),('ulna','Cúbito',1,1.6,-1,-12,7,.65,'bone'),('carpus','Carpo',1,0,-1,-14,-12,1.3,'bone'),('clavicle','Clavícula',1,1,2.5,31,35,.6,'bone'),('scapula','Escápula',1,1,-3,23,32,1.2,'bone'),('labrum','Labrum glenoideo',2,0,-1,30,32,.4,'cartilage'),('joint_cartilage','Cartílago articular',2,0,-1,6,7,.4,'cartilage'),('tfcc','Fibrocartílago triangular',2,1.5,-1,-13,-12,.35,'cartilage'),('interosseous','Membrana interósea',6,0,-1,-11,5,.25,'fascia')]:armline(id,name,m,x,z,y0,y1,r,g)
for id,name,x,z,a,b,r in [
('deltoid','Deltoides',-2.5,0,23,32,1.5),('pec_major','Pectoral mayor',2,3,25,34,1.3),('pec_minor','Pectoral menor',2,1.6,27,33,.7),('subscapularis','Subescapular',2,-2,24,32,.9),('supraspinatus','Supraespinoso',0,-2,29,33,.8),('infraspinatus','Infraespinoso',0,-3,24,30,.8),('teres_minor','Redondo menor',-1,-3,23,29,.6),('teres_major','Redondo mayor',1,-3,22,28,.8),('latissimus','Dorsal ancho',2,-3,20,29,1),('coracobrachialis','Coracobraquial',2,1,16,29,.65),('biceps_long','Bíceps cabeza larga',-1,1.7,8,30,1),('biceps_short','Bíceps cabeza corta',1,1.7,8,29,1),('brachialis','Braquial',0,.3,7,22,.9),('triceps_long','Tríceps cabeza larga',1,-2.5,8,29,1),('triceps_lateral','Tríceps cabeza lateral',-1.4,-2.5,8,27,1),('triceps_medial','Tríceps cabeza medial',0,-2.1,7,20,.8),('brachioradialis','Braquiorradial',-2.6,0,-9,11,.7),('pronator_teres','Pronador redondo',1,1.8,-1,7,.7),('pronator_quadratus','Pronador cuadrado',0,.6,-11,-8,.6),('fds','Flexor superficial dedos',.8,2,-10,6,.85),('fdp','Flexor profundo dedos',.8,.8,-11,5,.7),('fpl','Flexor largo pulgar',-1.3,.9,-11,4,.5),('fcr','Flexor radial carpo',-1.5,2,-11,5,.5),('fcu','Flexor cubital carpo',2.4,1,-11,5,.6),('palmaris','Palmar largo',0,2.7,-11,5,.35),('edc','Extensor común dedos',0,-2.6,-11,6,.7),('ecrl','Extensor radial largo',-2,-2,-11,7,.5),('ecrb','Extensor radial corto',-1.6,-2.2,-11,5,.45),('ecu','Extensor cubital carpo',2,-2,-11,6,.5),('supinator','Supinador',-1.5,-.4,0,6,.85),('thenar','Tenar',-1.8,1,-21,-14,.8),('hypothenar','Hipotenar',1.8,1,-21,-14,.8)]:armline(id,name,3,x,z,a,b,r,'muscle')
armline('biceps_tendon','Tendón distal bíceps',5,0,2,5,9,.25,'tendon')
# Transform is a proposed translation mapping right axilla at local y 30 to trunk y 9.
T=[1,0,0,0,0,1,0,0,0,0,1,0,-13,-21,0,1]
def local(c):return [c[0]+13,c[1]+21,c[2]]
def branch(file,id,name,kind,parent,coords,r,seg=None,frame='trunk'):
    start=A[parent]['centerlineCm'][-1][:3] if parent else coords[0]
    if parent and A[parent]['frame']!=frame: start=local(start) if frame=='arm' else [start[0]-13,start[1]-21,start[2]]
    return tube(file,id,name,4,[start]+coords if parent else coords,r,kind=kind,parent=parent,seg=seg,frame=frame)
# Native assets preserved with original manifest and identification.
base=P.parent/'plataforma/laboratorios/15-registro-motores'
manifest=json.loads((base/'atlas-manifest.json').read_text())
(P/'assets').mkdir(exist_ok=True)
for f in ['hra-cardiac-atlas.glb','atlas-manifest.json','atlas-attribution.md','uniones.json']:shutil.copy2(base/f,P/'assets'/f)
for mesh in manifest['meshes']:
    b=mesh['bounds_cm']; c=b['center']; id=mesh['id']; m=5 if 'valve' in id or id in ('mitral','tricuspid') else 4 if id in ('desc_aorta','pulmonary_veins','svc','ivc','pulmonary','aorta','coronaries','cardiac_veins') else 3
    add(heart,'hra_'+id,id,m,[p(*c,.1),p(c[0],c[1]+.01,c[2],.1)],source='A',kind='asset',assetMeshId=id,assetBoundsCm=b,geometryMode='asset-reference')
for id,name,m,coords,r in [('pericardium','Pericardio',6,[(0,-5,0),(0,0,0),(0,5,0)],6),('diaphragm','Diafragma',9,[(-8,-5,-2),(0,-6,-1),(8,-5,-2)],2),('central_tendon','Centro tendinoso',5,[(-3,-5,0),(2,-5,0)],1)]:tube(heart,id,name,m,coords,r)
branch(vas,'arch_out','Salida arco','artery',None,[(-1,9,-3),(-2,10,-2)],.9)
branch(vas,'bct','Tronco braquiocefálico','artery','arch_out',[(-3.6,13,-1)],.65)
branch(vas,'cca','Carótida común derecha','artery','bct',[(-3.6,17,-1),(-3.5,22,-1)],.36)
branch(vas,'ica','Carótida interna','artery','cca',[(-4,25,-1.5)],.32)
branch(vas,'eca','Carótida externa','artery','cca',[(-3,25,0)],.28)
branch(vas,'subclavian_a','Subclavia derecha','artery','bct',[(-7,12,-.7),(-11,10,-.2)],.48)
branch(vas,'vertebral','Vertebral','artery','bct',[(-4.8,16,-2),(-4.8,22,-2)],.15)
branch(vas,'thyrocervical','Tirocervical','artery','bct',[(-5,15,.3)],.15)
branch(vas,'axillary_a','Axilar','artery','subclavian_a',[(2,28,1),(2,25,1.3)],.43,frame='arm')
branch(vas,'brachial','Braquial','artery','axillary_a',[(2,17,1.6),(1.4,7,2)],.3,frame='arm')
branch(vas,'profunda','Braquial profunda','artery','axillary_a',[(2.5,22,-.1),(2.5,14,-.2)],.19,frame='arm')
branch(vas,'radial_a','Radial','artery','brachial',[(-1.9,1,2),(-2,-11,2),(-1.8,-15,1.7)],.16,frame='arm')
branch(vas,'ulnar_a','Cubital','artery','brachial',[(2.5,1,2),(2.5,-11,2),(1.7,-15,1.7)],.17,frame='arm')
branch(vas,'palmar_superficial','Arco palmar superficial','artery','ulnar_a',[(0,-18,2),(-1.8,-15,1.7)],.13,frame='arm')
branch(vas,'palmar_deep','Arco palmar profundo','artery','radial_a',[(0,-16,1),(1.7,-15,1.7)],.11,frame='arm')
branch(vas,'descending','Aorta abdominal proximal','artery',None,[(-.2,-7.4,-6.2),(-.2,-11,-6),(-.2,-14,-6)],1)
branch(vas,'celiac','Tronco celíaco','artery','descending',[(-.3,-13,-4)],.38)
branch(vas,'hepatic_common','Hepática común','artery','celiac',[(-3,-12,-2)],.24)
branch(vas,'hepatic_proper','Hepática propia','artery','hepatic_common',[(-4,-10,-.5)],.2)
branch(vas,'sma','Mesentérica superior','artery','descending',[(0,-17,-4)],.35)
branch(vas,'svc_out','VCS proximal','vein',None,[(-4,8.9,-1.6),(-4,10,-1.2)],.9)
branch(vas,'bcv','Braquiocefálica derecha','vein','svc_out',[(-5,12,.4)],.65)
branch(vas,'ijv','Yugular interna','vein','bcv',[(-5,16,.3),(-5,22,.2)],.6)
branch(vas,'subclavian_v','Subclavia','vein','bcv',[(-8,12,1),(-11,10,1.1)],.55)
branch(vas,'ejv','Yugular externa','vein','subclavian_v',[(-8,15,2),(-6,22,2)],.22)
branch(vas,'axillary_v','Axilar venosa','vein','subclavian_v',[(2.8,27,1.8),(2.8,24,2)],.48,frame='arm')
for side,x in [('a',2.3),('b',3.1)]:
    branch(vas,'brachial_v_'+side,'Vena braquial '+side,'vein','axillary_v',[(x,17,2),(x,7,2.5)],.22,frame='arm')
    for key,xx in [('radial',-2.5),('ulnar',2.8)]:branch(vas,key+'_v_'+side,'Vena '+key+' '+side,'vein','brachial_v_'+side,[(xx,0,2.7 if side=='a' else 1.5),(xx,-12,2.7 if side=='a' else 1.5)],.13,frame='arm')
branch(vas,'basilic','Basílica','vein','axillary_v',[(3.6,18,2.5),(3.7,7,3.5),(3,-11,3.2)],.25,frame='arm')
branch(vas,'cephalic','Cefálica','vein','axillary_v',[(-2.8,27,3.5),(-3.7,17,3.5),(-3.7,7,3.5),(-3,-11,3.2)],.24,frame='arm')
branch(vas,'median_cubital','Mediana cubital','vein',None,[(-3.7,7,3.5),(0,7,4),(3.7,7,3.5)],.21,frame='arm')
# Neck soft tissues.
for id,name,m,x,z,y0,y1,r in [('platysma','Platisma',3,-4,3,12,24,.6),('cervical_fascia','Fascia cervical',6,-3,1,12,24,3),('carotid_sheath','Vaina carotídea',6,-4.4,-.1,14,22,1),('scm_sternal','ECM esternal',3,-3,2.4,12,24,.85),('scm_clavicular','ECM clavicular',3,-5,2.6,12,24,.9),('scalene_ant','Escaleno anterior',3,-5.8,-.4,12,22,.55),('scalene_mid','Escaleno medio',3,-7,-1.5,12,22,.6),('scalene_post','Escaleno posterior',3,-7.6,-2.6,12,22,.45),('omohyoid','Omohioideo',3,-5,2,12,18,.25),('infrahyoid','Infrahioideos',3,-1.7,2,13,22,.55),('thyroid','Tiroides derecha',3,-2,1,16,20,.95),('trachea','Tráquea',2,0,0,10,24,1),('esophagus','Esófago',3,0,-2,10,24,.6),('pleural_dome','Cúpula pleural derecha',8,-7,-2,9,12,1.2),('vagus','Vago',10,-4.4,-1.1,12,24,.12),('phrenic','Frénico',10,-5.8,.3,10,22,.09)]:tube(neck,id,name,m,[(x,y0,z),(x,y1,z)],r,kind='air' if id=='trachea' else 'solid')
for i in range(4,8):tube(neck,'c'+str(i),'Vértebra C'+str(i),1,[(0,24-(i-4)*2.1,-4),(0,23.1-(i-4)*2.1,-4)],1.1)
tube(neck,'first_rib','Primera costilla derecha',1,[(-3,10,-3),(-7.5,10,-3.5),(-11,10,-2)],.4)
def nerve(id,name,parent,coords,r=.15,frame='trunk'):
    if parent:
        start=A[parent]['centerlineCm'][-1][:3]
        if frame=='arm' and A[parent]['frame']=='trunk':start=local(start)
        coords=[start]+coords
    return tube(neck,id,name,10,coords,r,parent=parent,frame=frame)
for i,n in enumerate(['C5','C6','C7','C8','T1']):nerve('root_'+n,n,None,[(-5.4,22-i*1.9,-2.1),(-6.5,15-i*.55,-.9)],.16)
for id,name,root,xyz in [('upper','Tronco superior','C5',(-7.6,13,-.6)),('middle','Tronco medio','C7',(-8,12.8,-.8)),('lower','Tronco inferior','C8',(-8.3,12.4,-1))]:nerve(id,name,'root_'+root,[xyz],.2)
for id in ('upper','middle','lower'):
    for suffix,z in [('ant',.4),('post',-.8)]:nerve(id+'_'+suffix,id+' división '+suffix,id,[(-10,11,z)],.13)
for id,name,par,xyz in [('lat_cord','Fascículo lateral','upper_ant',(-11.5,9,1.3)),('med_cord','Fascículo medial','lower_ant',(-10.6,9,1.2)),('post_cord','Fascículo posterior','middle_post',(-10.9,9,-.4))]:nerve(id,name,par,[xyz],.2)
for id,name,par,coords in [('median','Mediano','lat_cord',[(1.7,20,1.5),(0,7,2),(0,-12,2)]),('ulnar','Cubital','med_cord',[(3,19,.4),(3,7,-.5),(2,-12,1)]),('radial','Radial','post_cord',[(-2,22,-1.8),(-2.5,7,0),(-2,-11,1)]),('axillary_n','Axilar','post_cord',[(-2,27,-1)]),('musculocut','Musculocutáneo','lat_cord',[(2,27,1),(1,17,1.2),(-1,7,2)])]:nerve(id,name,par,coords,frame='arm')
# liver with Couinaud territories and portal/venous branches.
for id,name,coords,r,rz in [('right_lobe','Lóbulo derecho',[(-6,-10.8,.2),(-6,-8,.4),(-6,-5.2,.1)],4,4),('left_lobe','Lóbulo izquierdo',[(-1,-10,1),(-.6,-7,1),(-.1,-5.5,1)],2,2.8),('caudate','Lóbulo caudado',[(-3,-9,-2),(-3,-6,-2)],1,1),('quadrate','Lóbulo cuadrado',[(-3,-10,2),(-3,-8,2)],1,1)]:
    add(liv,id,name,7,[p(*c,r,rz) for c in coords],group='parenchyma')
centers={'I':(-3,-7,-2),'II':(.1,-6.7,1),'III':(.1,-9,1),'IVa':(-2,-6.8,1.5),'IVb':(-2,-9,1.5),'V':(-6,-9,2),'VI':(-7,-9,-2),'VII':(-7,-6.7,-2),'VIII':(-6,-6.7,2)}
for s,(x,y,z) in centers.items():add(liv,'seg_'+s,'Couinaud '+s,7,[p(x,y-.9,z,1.2),p(x,y+.9,z,1.2)],seg=s,group='segment')
branch(liv,'retro_ivc','VCI retrohepática','hepatic',None,[(-5,-12,-2),(-5,-8,-2),(-4,-5,-2)],.9)
for id,name,xyz in [('rhv','Hepática derecha',(-8,-7,-.5)),('mhv','Hepática media',(-4,-7,1)),('lhv','Hepática izquierda',(-.2,-7,0)),('accessory_hv','Hepática accesoria',(-8,-10,-1)),('caudate_hv','Caudada',(-3,-8,-2))]:branch(liv,id,name,'hepatic','retro_ivc',[xyz],.35 if id in ('rhv','mhv','lhv') else .16)
branch(liv,'portal','Porta principal','portal',None,[(-2,-13,-2),(-4,-10,0)],.58)
branch(liv,'splenic','Esplénica','vein',None,[(3,-13,-3),(-2,-13,-2)],.4)
branch(liv,'smv','Mesentérica superior venosa','vein',None,[(-2,-17,-2),(-2,-13,-2)],.45)
branch(liv,'rpv','Porta derecha','portal','portal',[(-6,-8,0)],.4)
branch(liv,'lpv','Porta izquierda','portal','portal',[(-2,-8,1),(-1,-8,1.5)],.34)
branch(liv,'rpv_ant','Portal anterior','portal','rpv',[(-6,-8,2)],.27)
branch(liv,'rpv_post','Portal posterior','portal','rpv',[(-7,-8,-2)],.27)
for s,xyz in centers.items():
    parent='rpv_ant' if s in ('V','VIII') else 'rpv_post' if s in ('VI','VII') else 'portal' if s=='I' else 'lpv'
    branch(liv,'pv_'+s,'Portal '+s,'portal',parent,[xyz],.15,s)
for id,name,xyz in [('ha_r','Hepática derecha',(-6,-8,.4)),('ha_l','Hepática izquierda',(-1,-8,1))]:branch(liv,id,name,'artery','hepatic_proper',[xyz],.15)
for id,name,m,coords,r,kind in [('common_hepatic_duct','Hepático común',6,[(-4,-9,.8),(-4,-11,.8)],.18,'duct'),('cbd','Colédoco',6,[(-4,-11,.8),(-3,-14,.6)],.24,'duct'),('gallbladder','Vesícula biliar',6,[(-5,-11,2.5),(-4.8,-10,2),(-4.3,-9,1.5)],.7,'duct'),('cystic','Conducto cístico',6,[(-4.3,-9,1.5),(-4,-11,.8)],.13,'duct'),('falciform','Ligamento falciforme',6,[(-2,-10,3),(-2,-5,3)],.15,'solid'),('teres','Ligamento redondo',6,[(-2,-12,2),(-2,-8,2)],.15,'solid'),('venosum','Ligamento venoso',6,[(-2,-8,-1),(-3,-6,-2)],.12,'solid'),('right_kidney','Riñón derecho',3,[(-8,-15,-3),(-8,-11,-3)],2,'solid'),('morison','Espacio de Morison',6,[(-8,-11,-1.2),(-8,-10,-1.4)],.2,'solid')]:tube(liv,id,name,m,coords,r,kind=kind)
# Further anatomical detail in the prioritized cardiothoracic and hepatobiliary regions.
for id,name,coords,r,kind in [
('ascending_aorta','Aorta ascendente',[(-.8,2.3,-.7),(-1.3,6,-1.2),(-1,9,-3)],1.05,'artery'),
('aortic_arch','Arco aórtico',[(-1,9,-3),(-1.5,10,-4),(-.2,6.9,-6.2)],1.1,'artery'),
('pulmonary_trunk','Tronco pulmonar',[(.2,3.3,.6),(0,5,-.5),(0,5.7,-2.2)],1.05,'artery'),
('rpa','Pulmonar derecha',[(0,5.7,-2.2),(-4,5.2,-3.5)],.65,'artery'),
('lpa','Pulmonar izquierda',[(0,5.7,-2.2),(4,5.2,-3.5)],.65,'artery'),
('right_sup_pv','Pulmonar superior derecha',[(-2.8,3,-3.5),(-5.1,5,-4)],.5,'vein'),
('right_inf_pv','Pulmonar inferior derecha',[(-2.8,1.2,-3.8),(-5.1,1,-5)],.48,'vein'),
('left_sup_pv','Pulmonar superior izquierda',[(1.8,3,-3.8),(3.1,5,-4)],.5,'vein'),
('left_inf_pv','Pulmonar inferior izquierda',[(1.8,1,-3.8),(3.1,1,-5)],.48,'vein'),
('coronary_sinus','Seno coronario',[(-3,0,-1.7),(0,-.2,-3),(3,.2,-3)],.28,'vein'),
('left_main','Tronco coronario izquierdo',[(-.3,3,-1),(1.1,2.5,0)],.23,'artery'),
('lad','Descendente anterior',[(1.1,2.5,0),(1.4,0,3.4),(2,-4,3.4)],.17,'artery'),
('circumflex','Circunfleja',[(1.1,2.5,0),(4,1,0),(4,-1,-2)],.15,'artery'),
('rca','Coronaria derecha',[(-1.1,2.7,-.4),(-3,1.5,1),(-4,-1,0),(-3,-2,-2)],.18,'artery'),
('ivc_intrathoracic','VCI intratorácica',[(-4,-5,-2),(-3.4,-3.5,-2),(-3,-2,-1.5)],.9,'vein'),
('svc_intrathoracic','VCS intratorácica',[(-4,8.9,-1.6),(-4,6,-1.6),(-3.6,3.4,-1.1)],.9,'vein')]:
    tube(heart,id,name,4,coords,r,kind=kind)
for id,name,m,coords,r in [
('rv_inf','Infundíbulo VD',3,[(0,0,2),(.25,3,.7)],.9),
('moderator','Banda moderadora',3,[(1,-3,2.3),(-1,-2,2)],.22),
('papillary_al','Papilar anterolateral VI',3,[(3,-3,1),(2.5,-1.5,0)],.35),
('papillary_pm','Papilar posteromedial VI',3,[(3,-3,-1),(1.8,-1.5,-2)],.35),
('chordae_mitral_a','Cuerdas mitrales anteriores',5,[(2.5,-1.5,0),(.7,0,-2.4)],.05),
('chordae_mitral_p','Cuerdas mitrales posteriores',5,[(1.8,-1.5,-2),(.8,0,-2.4)],.05),
('chordae_tricuspid','Cuerdas tricuspídeas',5,[(-1,-3,1),(-2,-1.5,1)],.06),
('serous_pericardium','Pericardio seroso',6,[(0,-5,0),(0,0,0),(0,5,0)],5.8)]:
    tube(heart,id,name,m,coords,r)
for s,xyz in centers.items():
    x,y,z=xyz
    parent='ha_r' if s in ('V','VI','VII','VIII') else 'ha_l'
    branch(liv,'ha_'+s,'Arteria segmentaria '+s,'artery',parent,[(x,y,z+.25)],.10,s)
    tube(liv,'bd_'+s,'Conducto biliar '+s,6,[(x,y,z-.25),(-4,-9,.8)],.09,kind='duct',seg=s)
for id,name,coords,r in [
('right_hepatic_duct','Conducto hepático derecho',[(-6,-8,.7),(-4,-9,.8)],.15),
('left_hepatic_duct','Conducto hepático izquierdo',[(-1,-8,1),(-4,-9,.8)],.15),
('gallbladder_fundus','Fondo vesicular',[(-5.2,-11.7,2.8),(-5,-11,2.5)],.55),
('gallbladder_neck','Cuello vesicular',[(-4.8,-10,2),(-4.3,-9,1.5)],.32)]:
    tube(liv,id,name,6,coords,r,kind='duct')
# Additional trunk branches preserve the parametric aortic network.
branch(vas,'lcca','Carótida común izquierda','artery','arch_out',[(1,13,-2),(2,22,-1)],.36)
branch(vas,'lsubclavian','Subclavia izquierda','artery','arch_out',[(4,11,-2),(10,10,-.3)],.48)
branch(vas,'splenic_a','Esplénica arterial','artery','celiac',[(2,-13,-3),(5,-12,-3)],.24)
branch(vas,'left_gastric','Gástrica izquierda','artery','celiac',[(1,-11,-3)],.17)
branch(vas,'gastroduodenal','Gastroduodenal','artery','hepatic_common',[(-3,-15,-1)],.16)
branch(vas,'renal_right_a','Renal derecha','artery','descending',[(-6,-14,-4)],.32)
branch(vas,'renal_left_a','Renal izquierda','artery','descending',[(5,-14,-4)],.32)
# Candidate planes: horizontal axial, sampled along anterior-to-posterior direction.
cuts=[]
for id,frame,y,x,z,depth,targets in [
('wrist','arm',-11,0,5.5,8,['radial_a','ulnar_a','median']),('forearm','arm',-2,0,5.5,8,['radius','ulna','radial_a']),('elbow','arm',7,0,5.7,8,['brachial','median','biceps_tendon']),('arm','arm',18.5,0,5.7,9,['brachial','humerus','biceps_long']),('axilla','arm',27,0,5.7,10,['axillary_a','axillary_v','pec_major']),('interscalene','trunk',17,-6,4,9,['scalene_ant','scalene_mid','root_C5']),('supraclavicular','trunk',12.8,-8,4,10,['subclavian_a','upper','pleural_dome']),('infraclavicular','trunk',10,-11,4,9,['axillary_a','lat_cord','post_cord']),('jugular','trunk',17,-4,4,9,['cca','ijv','vagus']),('hepatic','trunk',-7,-5,6,13,['retro_ivc','rhv','mhv','lhv']),('portal','trunk',-9.8,-4,6,13,['rpv','lpv','portal']),('ruq','trunk',-10.5,-8,6,13,['right_lobe','right_kidney','morison'])]:
    cuts.append(dict(id=id,frame=frame,originCm=[x,y,z],normal=[0,1,0],lateral=[1,0,0],depthDirection=[0,0,-1],depthCm=depth,widthCm=12,targets=targets,provenance='B',compression={'enabled':frame=='arm' or id=='jugular','model':'qualitative'},doppler={'enabled':True,'convention':'BART'}))
for file,items in sets.items():dump(file,dict(units='cm',provenance={'A':'audited local asset reference','B':'educational parametric reconstruction; dimensions not registered'},shoulderToTrunkTransform=T,structures=items))
dump('ultrasound-cross-sections',dict(units='cm',provenance='B',cuts=cuts))
print({k:len(v) for k,v in sets.items()})


