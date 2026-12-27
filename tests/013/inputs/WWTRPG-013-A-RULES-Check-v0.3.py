"""013-A bounded rules projections. No runtime imports or campaign writes."""
from pathlib import Path
from copy import deepcopy
import json, re

def read(label):
    return json.loads(Path(__file__).with_name(Path(__file__).name.replace("Check",label)).with_suffix(".json").read_text(encoding="utf8"))

S,V = read("Sources"),read("Vectors")
def require(ok, field):
    if not ok:
        raise ValueError(field)

def natural(x):
    return type(x) is int and x>=0

def pool(pair):
    if pair not in ("unknown","na"):
        require(len(pair)==2 and all(map(natural,pair)) and pair[0]<=pair[1],"pool")

def tier(points):
    return max([0]+[bonus for _,bonus,threshold in S["tiers"] if points>=threshold])

def actions(agi):
    return 3+max(0,(agi-10)//5)

def starting(species,end,intelligence,conductesis):
    rule=S["ownerRulings"]
    race=rule["racialSP"].get(species,1)
    trait=rule["traitSP"]["Magic Conductesis"] if conductesis else 1
    return (S["species"][species]["hpEntry"]+(end-10)//2,
            ((intelligence-10)//2)*race*trait)

def adjust(source,score,delta):
    require(source in ("race","background"),"adjustment source")
    updated=score+delta
    return updated,(updated-10)//2

def same(actual,expected,why):
    require(json.dumps(actual,sort_keys=True)==json.dumps(expected,sort_keys=True),why)

def block_facts(r,line,block):
    bot=line==5062
    def at(i):
        return block[str(i)]
    require(r["source"]==("npc 5062–5077" if bot else "npc 9–35"),"citation")
    same(r["size"],at(line+2).split("Size: ")[1].split(" |")[0],"size")
    label=at(line+1).split("Resists: ")[1]
    same(r["resistances"],[] if label=="-" else [dict(type=label,magnitude="unknown")],"resistance")
    require(r["abilityExecution"]==r["lootResolution"]=="deferred","deferred")
    first,last=(5071,5074) if bot else (26,28)
    require(len(r["abilities"])==last-first+1,"ability")
    for i,a in enumerate(r["abilities"],first):
        text=at(i)
        head,body=text.split(" — ",1)
        cost="reaction" if "(Reaction" in head else head.count(">") or "unstated"
        freq=re.search(r'1/(day|round)',head)
        distances=list(map(int,re.findall(r'(\d+)ft',body)))
        targets={28:["enemy"],5073:["enemy","ally"],5074:["ally"]}.get(i,[])
        require(len(distances)==len(targets),"distances")
        ranges=dict(zip(targets,distances))
        if i==5071:
            ranges["radio"]=int(re.search(r'(\d+) mile',body)[1])*5280
        same(a,dict(paragraph=i,name=re.split(r' >| \(',head)[0],text=text,
                    actionCost=cost,limit=freq[0] if freq else "unstated",rangeFt=ranges,
                    includedInAttackStatistics="Included in attack statistics." in body),"ability")
    end=5077 if bot else 35
    same(r["lootEvidence"],[dict(paragraph=i,printed=at(i)) for i in range(last+2,end+1)],"evidence")
    if bot:
        require("attacks" not in r,"attack")
        return
    cap,maximum=map(int,re.findall(r'\d+',at(23)))
    require(cap==int(re.search(r'(\d+) rounds',at(33))[1]),"magazine citation")
    def printed(i):
        name,hit=at(i).rsplit(" +",1)
        return dict(name=name,hit=int(hit),damage=at(i+1).split(" - ")[0][5:],hands=int(at(i+1)[-2]))
    same(r["attacks"],[
        dict(**printed(18),paragraphs=[18,19,20],melee="MELEE" in at(19),thrownFt=int(at(20)[7:-2])),
        dict(**printed(21),paragraphs=[21,22,23,24],rangeFt=int(re.search(r'(\d+)ft',at(22))[1]),
             reliability=int(re.search(r'Rel: (\d+)',at(22))[1]),reloadActions=at(23).count(">"),
             traits=at(24).split(", "),feedEvidence=dict(magazineLine=33,loaded=cap,
             capacity=maximum,caliber=at(34).split()[0]))],"attack")

def controls(c):
    for kind,owner,holder,mag,internal,shots,loose,total,valid in c["feedRows"]:
        ok=False
        if kind=="magazine" and holder==owner and internal is shots is None:
            ok=natural(mag) and mag<=10 and mag+loose==total
        if kind=="internal" and holder is mag is shots is None:
            ok=natural(internal) and internal<=10 and internal+loose==total
        if kind=="energy" and holder is mag is internal is None:
            ok=natural(shots) and shots<=10 and loose==total
        require(ok==valid,"feed")
    for op,x,y,expected in c["integerRows"]:
        result={"scoreModifier":(x-10)//2,"multiply":x*y,"clock":x+y,"caps":x+y}[op]
        if abs(result)>2147483647:
            result="overflow"
        elif result<0 and op!="scoreModifier":
            result="unsupported" if op=="multiply" else "negative"
        require(result==expected,"numeric")
    print("PASS 7 authored abilities, two blocks, attacks and loot evidence, 7 feed and 10 integer controls")

def validate(r):
    require(natural(r["level"]) and r["level"]>=1 and (r["xp"]=="unknown" or natural(r["xp"])),"progress")
    pool(r["hp"])
    pool(r["sp"])
    if r["origin"]=="authored":
        # Verify literal block, including zeroes. Never invert printed modifiers.
        require(r["raw"]==["unknown"]*7,"inversion")
        require(r["caps"]=="unknown" and r["items"]=="unknown","loot")
        line = 9 if r["id"]=="demo:scout" else 5062
        block=S["documents"]["npc"]["selected"]
        block_facts(r,line,block)
        def at(i):
            return block[str(line+i)]
        require(r["name"] in at(0) and at(0).endswith("Level "+str(r["level"])),"block")
        require([*r["hp"],r["dc"],r["dt"]]==list(map(int,re.findall(r'\d+',at(1)))),"block")
        require((r["ground"],r["flight"])==(("unknown",20) if "Flight" in at(2) else (30,"unknown")),"speed")
        require(at(2).endswith("Actions: "+str(r["actions"])),"block")
        require(r["printedMods"]==list(map(int,re.findall(r'[+-]\d+',at(4)+at(5)))),"block")
        require(r["printedSkills"]=={k:int(v) for k,v in re.findall(r'([^,]+?) ([+]\d+)',at(7).replace(", ",","))},"block")
        require(r["expect"]["capacity"]=="unknown" and r["points"]=="unknown","leadership")
        return
    raw=r["raw"]
    require(len(raw)==7 and all(natural(x) and 1<=x<=25 for x in raw),"raw")
    require(r["actions"]==actions(raw[5]),"actions")
    mods=[(x-10)//2 for x in raw]
    require(mods==r["expect"]["mods"],"modifier")
    require(r["ground"]==S["species"][r["species"]]["speedsFt"][0],"speed")
    allowed={332:"Pegasus",425:"Zebra"}
    require(allowed.get(r["background"],r["species"])==r["species"],"ancestry")
    require(len(r["traits"])<=4,"traits")
    hp,sp=starting(r["species"],raw[2],raw[4],"Magic Conductesis" in r["traits"])
    require(type(r["hp"]) is list and r["hp"][1]==hp,"starting HP")
    require(type(r["sp"]) is list and r["sp"][1]==sp,"SP capacity")
    pts=r["points"]
    require(all(k in S["skills"] and natural(v) for k,v in pts.items()),"points")
    require(r["background"]==484 and pts.get("Repair",0)>=3 and pts.get("Hacking",0)>=1,"grant")
    skills={k:mods[V["order"].index(S["skills"][k])]+tier(p)+(mods[6] if p else 0) for k,p in pts.items()}
    require(skills==r["expect"]["skills"],"check")
    require(r["expect"]["capacity"]==skills["Leadership"],"leadership")
    require(natural(r["caps"]),"wallet")
    for item in r["items"]:
        require(item["owner"]==r["id"],"ownership")
        pool(item["durability"])
    require(r["items"][0]["entry"]==2695 and r["items"][0]["equipped"] and
            r["dc"]==10+skills["Light Armor"] and r["dt"]==2,"defense")

def main():
    import hashlib
    source=Path(__file__).with_name("WWTRPG-013-A-RULES-Sources-v0.3.json")
    require(hashlib.sha256(source.read_bytes()).hexdigest()=="d5cb19d95e5bc0f75eff2f245246a63e3c72e022671659c455b8a8c405b14170","source pin")
    require("012-C v0.1 fb76b105" in S["documents"]["reg"]["selected"]["233"],"version label")
    require(len(V["reject"])==57 and len(V["records"])==3,"inventory")
    require(S["version"]==V["version"]=="013-A-RULES/0.3","pin")
    require(len(S["species"])==8 and len(S["backgrounds"])==24 and len(S["skills"])==27,"registry")
    for r in V["records"]:
        validate(r)
    for index,path,value,error in V["reject"]:
        r=deepcopy(V["records"][index])
        keys=[int(k) if k.isdigit() else k for k in path.split(".")]
        parent=r
        for k in keys[:-1]:
            parent=parent[k]
        parent[keys[-1]]=value
        try:
            validate(r)
        except ValueError as exc:
            require(str(exc)==error, "wrong reason "+path+" "+str(exc))
        else:
            raise ValueError("accepted "+path)
    for i,t in enumerate([1,3,6,10,16,25,38,55,80,110]):
        require(tier(t-1)==2*i and tier(t)==2*i+2,"threshold")
    c=V["controls"]
    controls(c)
    for species,end,intelligence,trait,hp,sp in c["startingPools"]:
        require(starting(species,end,intelligence,trait)==(hp,sp),"owner pools")
    for source,base,delta,score,mod in c["rawAdjustments"]:
        require(adjust(source,base,delta)==(score,mod),"raw adjustment")
    # A spent SP stays spent. Lucidity changes check modifiers only.
    spent=deepcopy(V["records"][0])
    spent["sp"][0]-=1
    validate(spent)
    require(spent["sp"]==c["lucidity"]["unchangedSp"],"spent SP")
    print("PASS 8 pool calculations, 5 raw adjustments and spent SP snapshot")
    for x,y in c["rawActions"]:
        require(actions(x)==y,"action threshold")
    for cost,dc in c["spellCostDC"]:
        require(14+cost==dc,"spell")
    for level,cha,p,ok in c["fieldCommander"]:
        require((level>=10 and cha>=16 and tier(p)>=8)==ok,"prerequisite")
    m=c["magazine"]
    def compatible(cap,loaded,loose,total):
        return cap in (10,15) and 0<=loaded<=cap and loose>=0 and loaded+loose==total
    require(compatible(m["magCapacity"],m["loaded"],m["loose"],m["total"]) and
            not any(compatible(*bad) for bad in [(20,8,16,24),(10,11,13,24),(10,8,24,24)]),"ammo")
    luc=c["lucidity"]
    require([a+b for a,b in zip(V["records"][0]["expect"]["mods"],luc["delta"])]==luc["effective"],"Lucidity")
    print("PASS",len(V["records"]),"snapshots,",len(V["reject"]),"rejected mutations, 20 tier boundaries, action, spell, prerequisite, ammo and modifier controls")
if __name__=="__main__":
    main()
