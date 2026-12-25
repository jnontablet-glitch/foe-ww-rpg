// WWTRPG-013-A review contract. JSON data only except for the private service interface.
// Exact objects at every depth. Refinements and budgets in the companion contract.
export type Key = string
export type Hash = string
export type Int = number
export type Campaign = Key
export type Instance = readonly [Campaign,Key]
export type ItemId = readonly [Campaign,Key,Int]
export type Ref = readonly [Key,Int,Hash]
export type Citation = {artifact:Hash,selector:string}
export type Fact<T> =
 | {state:'known',value:T,source:Citation}
 | {state:'unknown'|'inapplicable',reason:string,source:Citation}
export type List<T> = Fact<{coverage:'complete'|'partial',entries:readonly T[]}>
export type Origin =
 | {kind:'authored',package:Ref,record:string}
 | {kind:'player-created',scope:Key,creation:Key,snapshot:Citation}
 | {kind:'procedural',generator:Ref,inputs:Hash,seedScope:Key,site:Key,ordinal:Int,output:Hash}
export type Inbound = {package:Hash,original:Ref,mapping:Citation}
export type Pins = {rules:Hash,sources:Hash,world:Hash,locale:Hash,profile:Hash,policy:Hash,catalog:Hash}
export type Ability = 'STR'|'PER'|'END'|'CHA'|'INT'|'AGI'|'LCK'
export type Score = {raw:Fact<Int>,printedMod:Fact<Int>}
export type Tier = 'Untrained'|'Trained'|'Practiced'|'Proficient'|'Skilled'|'Expert'|'Specialist'|'Veteran'|'Master'|'Elite'|'Legendary'
export type Skill = {skill:Ref,points:Fact<Int>,grant:Fact<Tier>,printedTotal:Fact<Int>,specialty:Fact<string>}
export type Grant = {kind:'species'|'background'|'trait'|'perk'|'spell'|'program',ref:Ref,
 rank:Fact<Int>,event:Citation,atLevel:Fact<Int>,prerequisites:Fact<boolean>,uses:Fact<Pool>,reset:Fact<string>}
export type Pool = {current:Fact<Int>,capacity:Fact<Int>}
export type Rate = {mode:Key,baseFeet:Fact<Int>,effectiveFeet:Fact<Int>,restriction:Fact<Ref>}
export type Effect = {ref:Ref,channel:'raw'|'modifier'|'check'|'speed'|'pool'|'condition'|'included',
 target:Key,amount:Fact<Int>,unit:Key,source:Citation,start:Fact<Int>,end:Fact<Int>,trigger:Fact<string>,
 stacking:Fact<Ref>,stage:Fact<Int>,dc:Fact<Int>,uses:Fact<Int>}
export type Attack = {ref:Ref,total:Fact<Int>,damage:Fact<string>,damageType:Fact<Ref>,
 rangeFeet:Fact<Int>,actions:Fact<Int>,traits:List<Ref>,ammo:Fact<Ref>}
export type Attributes = {
 species:Fact<Ref>,body:Fact<Ref>,size:Fact<string>,background:Fact<Ref>,culture:Fact<Ref>,
 age:Fact<'Child'|'Adolescent'|'Young adult'|'Adult'|'Middle-aged'|'Elderly'>,
 years:Fact<{years:Int,asOfDay:Int}>,occupation:Fact<Ref>,
 level:Fact<Int>,xp:Fact<{amount:Int,basis:'lifetime'|'progress'}>,
 special:Readonly<Record<Ability,Score>>,adjustments:List<Effect>,skills:List<Skill>,grants:List<Grant>,
 hp:Pool,sp:Pool,tempHP:Fact<Int>,otherPools:List<{unit:Key,pool:Pool,reset:Fact<string>}>,
 movement:List<Rate>,actions:Fact<Int>,dodge:Fact<Int>,dt:Fact<Int>,perception:Fact<Int>,
 defenses:List<{kind:'resist'|'immune'|'weak'|'save',type:Ref,amount:Fact<Int>}>,
 attacks:List<Attack>,effects:List<Effect>,injuries:List<Ref>,addictions:List<Ref>,exposures:List<Ref>,
 caps:Fact<Int>,dead:Fact<boolean>
}
export type Gear<I> = {catalog:Ref,count:Int,unit:Key,equipped:Fact<boolean>,durability:Pool,
 functional:Fact<boolean>,bulk:Fact<Int|'light'|'negligible'>,rarity:Fact<Int>,source:Citation,
 container:Fact<I>,feed:Fact<{kind:'magazine'|'cell',item:I}|{kind:'internal',ammo:Ref}>,
 load:Fact<{unit:'rounds'|'shots',pool:Pool}>}
export type Definition = {schema:'ww13.definition.1',key:Key,version:Int,previous:Ref|null,
 kind:'unique'|'template',origin:Origin,name:string,description?:string,pronouns?:string,aliases?:readonly string[],
 source:Citation,pins:Pins,dependencies:readonly Ref[],seed:Attributes,
 items:List<Gear<Int>&{serial:Int}>}
export type Install = {ref:Ref,definition:Definition,via:readonly Inbound[]}
export type Placement = {locale:Hash,cell:string,footprint:Int}
export type Actor = {id:Instance,definition:Ref,values:Attributes,inventoryCoverage:Fact<'complete'|'partial'>,
 placement:Placement|null}
export type Item = Gear<ItemId>&{id:ItemId,owner:Instance,holder:Fact<Instance>,location:Fact<Placement>}
export type Link = {id:Key,from:Instance,source:Citation,status:Fact<Ref>} & (
 | {kind:'relation'|'obligation',to:Instance,descriptor:Ref}
 | {kind:'faction'|'personality',to:Ref}
 | {kind:'goal',to:Ref,priority:Fact<Int>,target:Fact<Instance>}
 | {kind:'knowledge',to:Ref,acquiredSecond:Int,basis:'observed'|'belief'|'reported'}
 | {kind:'rumor',text:string})
export type Binding = {alias:'visitor'|'weigher'|'printer'|'binder',id:Instance}
export type Domain = {schema:'ww13.domain.1',campaign:Campaign,pins:Pins,main:Instance,
 ledger:readonly {slot:Key,definition:Ref}[],bindings:readonly Binding[],actors:readonly Actor[],
 items:readonly Item[],links:readonly Link[]}
export type Scalar<T> = {state:'known',value:T}|{state:'unknown'|'inapplicable'}
export type Self = {audience:'self',species?:Scalar<string>,background?:Scalar<string>,
 level?:Scalar<Int>,age?:Scalar<Int>,xp?:Scalar<Int>,caps?:Scalar<Int>,
 hp?:PublicPool,sp?:PublicPool,special?:Partial<Record<Ability,{raw?:Scalar<Int>,baseMod?:Scalar<Int>,effectiveMod?:Scalar<Int>}>>}
export type PublicPool = {current?:Scalar<Int>,capacity?:Scalar<Int>}
export type Inspection = Self|{audience:'observed'}
export type Derived = {baseMod:Readonly<Record<Ability,Fact<Int>>>,effectiveMod:Readonly<Record<Ability,Fact<Int>>>,
 startingHP:Fact<Int>,spCapacity:Fact<Int>,groundFeet:Fact<Int>,actions:Fact<Int>,
 skills:List<{skill:Ref,tier:Fact<Tier>,baseline:Fact<Int>}>,leadership:Fact<Int>,dodge:Fact<Int>,dt:Fact<Int>}
export type Failure = 'limit'|'syntax'|'schema'|'pin'|'conflict'|'reference'|'ownership'|'unsupported'|'stale'|'storage'|'unavailable'
export type Result<T> = {ok:true,value:T}|{ok:false,error:Failure}
export type Package = {schema:'ww13.exchange.1',pins:Pins,entries:readonly Install[]} & (
 | {kind:'definitions'}
 | {kind:'campaign',campaign:Campaign,revision:Int,rows:readonly (readonly ['genesis'|'head'|'journal'|'snapshot',Int,string])[]})
export type Write = {expectedRevision:Int,requestId:string}
export type Receipt = {revision:Int,digest:Hash}
export type Spawn = {slot:Key,definition:Ref,placement:Placement|null}
export interface CharacterService {
 resolve(ref:Ref):Result<Readonly<Definition>>
 stage(campaign:Campaign,pins:Pins,slots:readonly Spawn[],bindings:readonly Binding[],main:Instance):Result<Domain>
 bind(domain:Domain,alias:Binding['alias']):Result<Instance>
 derive(domain:Domain,id:Instance):Result<Derived>
 inspect(session:string,revision:Int,handle:string):Result<Inspection>
 exportBundle(selection:{kind:'definitions',roots:readonly Ref[]}|{kind:'campaign',campaign:Campaign}):Promise<Result<Uint8Array>>
 install(bytes:Uint8Array,write:Write):Promise<Result<Receipt>>
}
export type CatalogEntry = {ref:Ref,kind:'species'|'body'|'background'|'skill'|'gear'|'grant'|'rule'|'world'|'package',
 label:string,source:Citation}
export type Catalog = {schema:'ww13.catalog.1',entries:readonly CatalogEntry[]}
