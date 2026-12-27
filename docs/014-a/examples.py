"""Assemble documentation from two conditional 03 examples. No creator or approval oracle."""
from copy import deepcopy
def examples(c,v,g,pin):
    pending={'state':'pending'}
    unknown={'state':'unknown'}
    na={'state':'inapplicable'}
    known=lambda x:dict(state='known',value=x)
    meter=lambda p:dict(current=known(p[0]),capacity=known(p[1]))
    missing=dict(current=unknown,capacity=unknown)
    token=lambda n:f'{n:032x}'
    def budget(key,label,unit,total,spent):
        amt=lambda n:known(dict(numerator=n,denominator=1))
        return dict(key=key,label=label,unit=unit,available=amt(total),used=amt(spent),remaining=amt(total-spent))
    def draft(case,n):
        r=v['positive'][case]
        i,e=r['input'],r['expected']
        doc=case=='doctor'
        picks=[];slots=[]
        def pick(field,slot,opt,label,quantity=1,alternatives=()):
            picks.append(dict(field=field,slot=slot,option=opt,quantity=quantity))
            choices=[(opt,label),*alternatives]
            slots.append(dict(field=field,slot=slot,title=field,min=0 if field in ['traits','buy'] else 1,max=1,
                quantityMin=1,quantityMax=quantity,options=[dict(key=k,label=l,help='Conditional example',enabled=True,reason=None) for k,l in choices]))
        pick('species','body','species.unicorn' if doc else 'species.earth',i['species'])
        pick('background','history','background.doctor' if doc else 'background.veteran',c['backgrounds'][str(i['background'])]['name'])
        if doc:
            pick('branch','doctor.training','skill.spellcraft','Spellcraft',alternatives=[('skill.conversation','Conversation')])
            pick('specialty','doctor.perk','perk.field-surgeon','Field Surgeon')
            pick('traits','trait.a','trait.conductesis','Magic Conductesis')
            pick('buy','purchase.water','item.clean-water','Clean water',2)
        else:
            pick('free','veteran.free','score.per','PER')
            pick('weapon','veteran.weapon','gear.gmp9','GMP9')
            for k in ['a','b']:pick('loads','load.'+k,'ammo.nine-mm','9mm',30)
            pick('buy','purchase.food','item.rations','Travel Rations',16)
            pick('buy','purchase.water','item.dirty-water','Dirty water')
        for j,k in enumerate(i['extra']):pick('extra','training.'+chr(97+j),'skill.'+k.lower().replace(' ','-'),k)
        pick('wear','armor','gear.settler' if doc else 'gear.trooper','Settler Clothes' if doc else 'NLR Trooper Armor')
        skills=[]
        for k,b in e['skillBase'].items():
            points=e['points'].get(k,0)
            rank=next((name for name,_,minimum in reversed(c['tiers']) if points>=minimum),'Untrained')
            skills.append(dict(label=k,points=known(points),tier=known(rank),baseline=known(b),effects=[]))
        items=[]
        def lot(label,q=1,origin='grant',worn=False,feed=None,loaded=None):
            items.append(dict(ordinal=len(items)+1,label=label,quantity=q,unit='round' if label=='9mm' else 'lot',
                equipped=known(True) if worn else unknown,condition=meter(e['armorDurability']) if worn else missing,
                feed=known(feed) if feed else na,container=unknown,installed=unknown if feed=='detachable' else na,
                rounds=known(meter([loaded,30])) if loaded!=None else na,shots=na,bulk=unknown,rarity=unknown,origin=origin))
        lot('Bandages',4 if doc else 1);lot('Saddlebags')
        lot('Settler Clothes' if doc else 'NLR Trooper Armor',worn=True)
        if doc:lot('Doctor’s Bag');lot('Healing Potion')
        else:
            lot('GMP9',feed='detachable')
            for count in e['magazineLoads']:lot('GMP9 magazine',origin='kit',feed='magazine',loaded=count)
            lot('9mm',e['looseRounds'],feed='loose')
        lot('Travel Rations',4 if doc else 6)
        if not doc:lot('Travel Rations',16,'purchase')
        lot('Clean water' if doc else 'Dirty water',2 if doc else 1,'purchase')
        row=lambda label,detail:dict(label=label,detail=detail)
        text=lambda p:c['sourceLines'][str(p)].strip()
        sheet=dict(name=i['name'],species=known(i['species']),body=unknown,age=unknown,size=known(e['size']),background=known(slots[1]['options'][0]['label']),
            level=known(e['level']),xp=known(e['xp']),scores=[dict(ability=k,raw=known(x),baseMod=known(y),effectiveMod=known(y)) for k,x,y in zip(c['order'],e['final'],e['mods'])],
            skills=skills,leadership=known(e['skillBase']['Leadership']),hp=meter(e['hp']),sp=meter(e['sp']),naturalCasting=known(e['natural']),
            rates=[dict(mode='ground',feet=known(e['speedsFt'][0]),restriction=unknown)],actions=known(e['actions']),dodge=known(e['dc']),dt=known(e['dt']),
            features=[row('Species grant',text(k)) for k in e['features']],traits=[row('Magic Conductesis','Doubles SP. Recharge restriction applies.')] if doc else [],
            perks=[row('Background',text(e['perk']))]+([row('Chosen specialty',text(419))] if doc else []),
            spells=[row('Telekinesis','Species grant'),row('Mend Flesh','Requires natural casting and Spellcraft')] if doc else [],
            defenses=[],effects=[],obligations=[],items=items,caps=known(e['wallet']),
            incomplete=['Conditional review only. Defense details, effects, obligations and equipment mapping await approval.'])
        decisions=['D1','D2','D3','D4','D5','D6','D7','D8']
        return dict(draft=token(n),rev=3,rules=pin,permitted=['Propose','Preview','Cancel'],rollStatus='verified',
            choices=dict(name=i['name'],picks=picks),roll=dict(faces=i['dice'],base=e['base']),afterRace=known(e['afterRace']),afterBackground=known(e['afterBackground']),
            slots=slots,budgets=[budget('training','Extra training · exact','slots',e['trainingSlots'],len(i['extra'])),budget('traits','Traits · up to','choices',4,len(i['traits'])),
              budget('allowance','Allowance · unused expires','caps',800,min(800,e['spent'])),budget('wallet','Personal funds','caps',25,max(0,e['spent']-800))],
            issues=[dict(node='preview',slot=None,code='decision',decision=k,message='Awaiting Production decision '+k) for k in decisions],
            removed=[],sheet=sheet)
    a,b=draft('doctor',1),draft('veteran',2)
    after=deepcopy(a);after['rev']+=1
    pick=next(t for t in after['choices']['picks'] if t['field']=='branch')
    prior=deepcopy(pick);pick['option']='skill.conversation'
    after['removed']=[prior];after['sheet']['spells'].pop()
    for skill in after['sheet']['skills']:
        if skill['label'] in ['Spellcraft','Conversation']:
            trained=skill['label']=='Conversation'
            skill.update(points=known(int(trained)),tier=known('Trained' if trained else 'Untrained'),baseline=known(5 if trained else 2))
    nodes=[x['id'] for x in g['nodes']]
    req=lambda op,**kw:dict(version='ww14.creator.1',command=dict(op=op,**kw))
    ok=lambda op,result:dict(version='ww14.creator.1',op=op,ok=True,result=result)
    fail=lambda error:dict(version='ww14.creator.1',ok=False,error=error)
    stamp=dict(draft=a['draft'],rev=3)
    pairs={}
    def add(k,x,y):pairs[k]=dict(request=x,response=y)
    add('catalog',req('Catalog'),ok('Catalog',dict(nodes=nodes,pending=[i['decision'] for i in a['issues']],transfer=False,libraryRev=0,drafts=[dict(**stamp,name='Juniper')])))
    add('resume',req('Resume',draft=a['draft']),ok('Resume',a))
    add('change',req('Propose',**stamp,choices=after['choices']),ok('Propose',dict(proposal=token(3),before=a,after=after,changed=['background','training','derived','magic','preview'],unresolved=['preview','definition','campaign'],approval='pending')))
    back=deepcopy(a);back.update(rev=5,removed=[deepcopy(pick)])
    applied=deepcopy(after);applied['removed']=[]
    add('reverse',req('Propose',draft=a['draft'],rev=4,choices=a['choices']),ok('Propose',dict(proposal=token(13),before=applied,after=back,changed=['background','training','derived','magic','preview'],unresolved=['preview','definition','campaign'],approval='pending')))
    roll=deepcopy(a)
    roll.update(rev=1,afterRace=pending,afterBackground=pending,budgets=[],slots=[deepcopy(a['slots'][0])],choices=dict(name='Juniper',picks=[]))
    roll['slots'][0]['options'].append(dict(key='species.earth',label='Earth Pony',enabled=True,help='Conditional example',reason=None))
    sh=roll['sheet']
    for k in ['species','size','background','level','xp','leadership','naturalCasting','actions','dodge','dt','caps']:sh[k]=pending
    for k in ['skills','rates','features','traits','perks','spells','items']:sh[k]=[]
    for k in ['hp','sp']:sh[k]=dict(current=pending,capacity=pending)
    for x in sh['scores']:x.update(raw=pending,baseMod=pending,effectiveMod=pending)
    roll['issues'].insert(0,dict(node='race',slot='body',code='required',decision=None,message='Choose a species.'))
    add('roll',req('Roll',draft=a['draft'],rev=0,requestId=token(14)),ok('Roll',roll))
    add('discard',req('Discard',**stamp,proposal=token(3)),ok('Discard',stamp))
    for name,d in [('doctor',a),('veteran',b)]:add(name,req('Preview',draft=d['draft'],rev=3),ok('Preview',dict(**d,libraryRev=0,ready=False,review=None)))
    for case,slot,node,code,msg in [('duplicate','training.b','training','conflict','Choose a different additional skill.'),('feed','load.b','inventory','budget','Choose at most 30 rounds for this magazine.')]:
        view=deepcopy(a if case=='duplicate' else b)
        view['issues'].insert(0,dict(node=node,slot=slot,code=code,decision=None,message=msg))
        view['removed']=[p for p in view['choices']['picks'] if p['slot']==slot]
        view['choices']['picks'].remove(view['removed'][0])
        view['sheet']['incomplete'].append(msg)
        if case=='duplicate':
            view['budgets'][0]=budget('training','Extra training · exact','slots',2,1)
            view['sheet']['leadership']=pending
            for skill in view['sheet']['skills']:
                if skill['label']=='Leadership':skill.update(points=pending,tier=pending,baseline=pending)
        else:
            view['sheet']['items'][5]['rounds']=pending
            view['sheet']['items'][6]['quantity']=60
        before=a if case=='duplicate' else b
        requested=deepcopy(before['choices'])
        bad=next(x for x in requested['picks'] if x['slot']==slot)
        if case=='duplicate':bad['option']='skill.light-armor'
        else:bad['quantity']=31
        view.update(rev=4,removed=[])
        view['removed']=[next(t for t in before['choices']['picks'] if t['slot']==slot)]
        add(case,req('Propose',draft=view['draft'],rev=3,choices=requested),ok('Propose',dict(proposal=token(21 if case=='duplicate' else 22),before=before,after=view,changed=[node,'preview'],unresolved=[node,'preview','definition','campaign'],approval='pending')))
        if case=='duplicate':view['slots'][-2]['options'].append(dict(key='skill.light-armor',label='Light Armor',enabled=False,help='Training',reason=msg))
    twin=[dict(entry=token(40+j),edition=1,displayCode='#'+str(j+1),name='Juniper',species='Unicorn',background='Wasteland Doctor',archived=False,actions=['ReadStarter','Select','Archive']) for j in range(2)]
    add('sameNameDisplayOnly',req('List',archived=False,cursor=None),ok('List',dict(entries=twin,libraryRev=2,next=None)))
    add('expiredSelection',req('Start',libraryRev=2,selection=token(48),requestId=token(49)),fail('stale'))
    replace=req('Replace',draft=a['draft'],rev=3,proposal=token(3),requestId=token(51))
    for k in ['apply','retryAfterLostReply']:add(k,replace,ok('Replace',after))
    add('stale',req('Replace',**stamp,proposal=token(3),requestId=token(4)),fail('stale'))
    add('blocked',req('Finalize',**stamp,libraryRev=0,review=token(5),requestId=token(6)),fail('pending'))
    add('library',req('List',archived=False,cursor=None),ok('List',dict(entries=[],libraryRev=0,next=None)))
    add('version',req('ReadStarter',entry=token(7),edition=2),fail('version'))
    add('rejectedStart',req('Start',selection=token(8),libraryRev=0,requestId=token(9)),fail('blockedStart'))
    return pairs
