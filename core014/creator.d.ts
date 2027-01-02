// WWTRPG-015-A integration contract v0.1. Imported 013 declarations remain unchanged.
import type {Ability,Fact,Gear,Item,ItemId,Pool,Definition,Domain,Hash,Int,Key,Origin,Pins,Ref,Tier} from '../docs/013-a/character'
export type Token=string // random 128-bit lowercase hex
export type Decision='D1'|'D2'|'D3'|'D4'|'D5'|'D6'|'D7'|'D8'
export type Node='identity'|'species'|'evidence'|'allocation'|'background'|'training'|'traits'|'skills'|'stats'|'spellbook'|'receipts'|'kit'|'cart'|'load'|'review'|'complete'|'save'|'select'|'genesis'
export type Field='species'|'background'|'free'|'branch'|'specialty'|'investment'|'traits'|'gifted'|'spells'|'weapon'|'penalty'|'buy'|'pack'|'parameter'
export type PickValue={field:Field,slot:Key,option:Key,quantity:Int}
export type Identity={name:string,sex:'Male'|'Female',age:Int}
export type Choices=Identity&{picks:readonly PickValue[]}
export type Method='roll'|'buy'
export type Step={ability:Ability,delta:-1|1}
export type Edit={kind:'skill',option:Key,delta:-1|1}|{kind:'choices',choices:Choices}|{kind:'point',step:Step}
export type Triple=readonly [Int,Int,Int]
export type Dice=readonly [Triple,Triple,Triple,Triple,Triple,Triple,Triple]
export type Seven=readonly [Int,Int,Int,Int,Int,Int,Int]
export type Scores=
 | {method:'roll',initial:Dice,replacements:readonly {ability:Ability,faces:Triple}[],remaining:0|1|2|3,base:Seven}
 | {method:'buy',initialPool:10,remaining:Int,canAdd:readonly Ability[],canRefund:readonly Ability[]}
export type Source={kind:'saved',target:Target}|{kind:'session',completion:Token}
export type RandomChoice='species'|'background'
export type StartSite={label:'Mountainhoof Outpost West'|'Mountainhoof · Test area',yearAEW:299,arrival:Public<string>}

export type Stamp={draft:Token,rev:Int}
export type Target={entry:Token,edition:Int}
type Write={requestId:Token}
type LibraryWrite=Write&{libraryRev:Int}
export type Command=
 | {op:'Catalog'}
 | {op:'Begin',identity:Identity,method:Method}&Write
 | {op:'Resume',draft:Token}
 | {op:'Propose',edit:Edit}&Stamp
 | {op:'Discard',proposal:Token}&Stamp
 | {op:'Replace',proposal:Token}&Stamp&Write
 | {op:'Reroll',ability:Ability}&Stamp&Write
 | {op:'Randomize',field:RandomChoice}&Stamp&Write
 | {op:'Restart',identity:Identity,method:Method}&Stamp&Write
 | {op:'Preview'}&Stamp
 | {op:'Cancel'}&Stamp&Write
 | {op:'Complete',review:Token}&Stamp&Write
 | {op:'DecideSave',completion:Token,save:true}&LibraryWrite
 | {op:'DecideSave',completion:Token,save:false}&Write
 | {op:'Release',completion:Token}&Write
 | {op:'List',archived:boolean,cursor:Token|null}
 | {op:'ReadStarter'}&Target
 | {op:'Select',libraryRev:Int,source:Source}
 | {op:'Start',selection:Token}&LibraryWrite
 | {op:'Archive',archived:boolean}&Target&LibraryWrite
export type Request={version:'ww15.creator.1',command:Command}
export type Public<T>={state:'known',value:T}|{state:'unknown'|'inapplicable'|'pending'}
export type ItemDetail={category:string,unit:string,lot:Int,description:string,compatible:readonly string[],rarity?:Int,capacity?:Int}
export type SpellDetail={range:string,requirements:string,effects:string,category:string,skill:string,action:Int|'reaction',frequency:string|null,cost:string,description:string}
export type Option={info?:ItemDetail|SpellDetail|null,detail?:string,category?:string,school?:string,soundCategory?:string|null,unitPrice?:Public<ExactPrice>,maximum?:Int,key:Key,label:string,help:string,enabled:boolean,reason:string|null}
export type Slot={node:Node,field:Field,slot:Key,title:string,min:Int,max:Int,quantityMin:Int,quantityMax:Int,options:readonly Option[]}
export type Problem={node:Node,slot:Key|null,code:'required'|'ineligible'|'budget'|'conflict'|'unsupported'|'decision'|'invalidated',decision:Decision|null,message:string}
export type Amount={numerator:Int,denominator:Int}
export type Settlement={exactHundredths:Int|null,exactCaps:Amount,charged:Int,allowanceUsed:Int,personalUsed:Int,expired:Int}
export type Budget={key:Key,label:string,unit:string,available:Public<Amount>,used:Public<Amount>,remaining:Public<Amount>}
export type Meter={current:Public<Int>,capacity:Public<Int>}
export type Row={info?:SpellDetail,school?:string,label:string,detail:string}
export type SkillRow={label:string,points:Public<Int>,tier:Public<Tier>,baseline:Public<Int>,effects:readonly Row[]}
export type FeedView={kind:'magazine'|'belt'|'internal',label:string,rounds:Meter}
export type EquipmentSlots={wing:boolean,armor:boolean,mounts:Int}
export type ExactPrice={caps:Amount,exactHundredths:Int|null}
export type LineQuote={basis:'projectile'|'lot',quantity:Int,unit:ExactPrice,total:ExactPrice}
export type CartQuote={option:Key,label:string,quote:Public<LineQuote>}
export type LearningQuote={option:Key,label:string,cost:Public<Int>}
export type GearRow={info:ItemDetail|null,category:string,soundCategory:string|null,detail:string,projectileQuote:Public<LineQuote>,ordinal:Int,label:string,quantity:Int,unit:string,equipped:Public<boolean>,condition:Meter,feed:Public<string>,container:Public<Int>,installed:Public<Int>,powerCell:Public<Int>,handling:readonly string[],rounds:Public<Meter>,shots:Public<Meter>,bulk:Public<string>,rarity:Public<Int>,origin:'kit'|'purchase'|'grant'|'other'}
export type Sheet={
 equipmentSlots:Public<EquipmentSlots>,learningQuotes:readonly LearningQuote[],
 name:string,sex:Identity['sex'],species:Public<string>,body:Public<string>,age:Int,size:Public<string>,background:Public<string>,
 level:Public<Int>,xp:Public<Int>,scores:readonly {ability:Ability,raw:Public<Int>,baseMod:Public<Int>,effectiveMod:Public<Int>}[],
 skills:readonly SkillRow[],leadership:Public<Int>,hp:Meter,sp:Public<Meter>,naturalCasting:Public<boolean>,
 clumsy:Public<Int>,preLoadDC:Public<Int>,rates:readonly {mode:string,preLoadFeet:Public<Int>,feet:Public<Int>,restriction:Public<string>}[],actions:Public<Int>,dodge:Public<Int>,dt:Public<Int>,
 features:readonly Row[],traits:readonly Row[],perks:readonly Row[],spells:readonly Row[],defenses:readonly Row[],effects:readonly Row[],
 inventoryRows?:readonly (Omit<GearRow,'ordinal'>&{ordinal?:Int})[],obligations:readonly Row[],items:readonly GearRow[],load:Public<Load>,feeds:readonly FeedView[],ammo:readonly AmmoSummary[],caps:Public<Int>,incomplete:readonly string[]
}
export type Load={grossLight:Int,packedLight:Int,ignoredLight:Int,chargedBulk:Int,packHauler:Int,soft:Int,hard:Int}
export type AmmoSummary={label:string,loaded:Int,loose:Int,total:Int}
export type DraftAction='Propose'|'Reroll'|'Randomize'|'Restart'|'Preview'|'Cancel'
export type SkillPool={available:Int,spent:Int,remaining:Int,reason:string,rows:readonly {label:string,points:Int,rank:string,progression:string,constraint:string,increase:Edit|null,decrease:Edit|null}[]}
export type DraftView=Stamp&{skillPool:SkillPool|null,fixedSkills:readonly string[],cartQuotes:readonly CartQuote[],rules:Hash,permitted:readonly DraftAction[],choices:Choices,scores:Scores,afterAllocation:Public<Seven>,afterBackground:Public<Seven>,slots:readonly Slot[],budgets:readonly Budget[],settlement:Public<Settlement>,issues:readonly Problem[],removed:readonly PickValue[],sheet:Sheet}
export type Dead=Stamp&{status:'deadOnArrival',name:string,permitted:readonly ['Restart','Cancel']}
export type Edited=DraftView|Dead
export type Review=DraftView&({ready:false,review:null}|{ready:true,review:Token})
export type Change={proposal:Token,before:DraftView,after:DraftView,changed:readonly Node[],unresolved:readonly Node[],canApply:boolean}
export type Entry=Target&{actions:readonly ('ReadStarter'|'Select'|'Archive')[],displayCode:string,name:string,species:string,background:string,archived:boolean}
export type Replies={
 Catalog:{nodes:readonly Node[],pending:readonly Decision[],transfer:false,libraryRev:Int,drafts:readonly (Stamp&{name:string})[]}
 Begin:DraftView,Resume:Edited,Propose:Change,Discard:Stamp,Replace:Edited,Reroll:Edited,Randomize:Edited,Restart:DraftView,Preview:Review,
 Cancel:Stamp,Complete:{completion:Token,sheet:Sheet,savePrompt:true},
 DecideSave:{saved:true,entry:Entry,libraryRev:Int}|{saved:false,source:Extract<Source,{kind:'session'}>},
 Release:{released:true},
 List:{entries:readonly Entry[],libraryRev:Int,next:Token|null},
 ReadStarter:{entry:Entry,sheet:Sheet,libraryRev:Int},
 Select:{source:Source,sheet:Sheet,site:StartSite,selection:Token,ready:true,libraryRev:Int},
 Start:{session:Token,revision:0},Archive:{entry:Entry,libraryRev:Int}
}
export type Failure='invalid'|'version'|'blockedStart'|'unavailable'|'pending'|'stale'|'conflict'|'capacity'|'limit'|'storage'
export type Response={version:'ww15.creator.1'}&(
 | {[K in keyof Replies]:{op:K,ok:true,result:Replies[K]}}[keyof Replies]
 | {ok:false,error:Failure})
// Gameplay remains a separate channel. Only active controlled self can carry a sheet.
export type Inspection={audience:'observed'}|{audience:'self',sheet:Sheet}
// Worker-private only. No Command admits proof bytes, dice, totals or catalog rows.
export type Release={schema:'ww15.release.1',pins:Pins,graph:Hash,authority:Hash,decisions:Hash,compiler:Hash,fixture:Hash}
export type Draw={scope:Hash,set:Hash,count:Int,index:Int,choice:Key}
export type Evidence={method:'roll',initial:Dice,replacements:readonly {ability:Ability,faces:Triple}[]}|{method:'buy',steps:readonly Step[]}
export type ReceiptBook={release:Hash,draft:Token,evidence:Evidence,draws:readonly Draw[]}
export type Recipe={schema:'ww15.recipe.2',forfeited:Int,release:Hash,creation:Token,choices:Choices,activeDraws:readonly Hash[]}
export type Proof={recipe:Recipe,receipt:Hash,trace:Hash}
export type Hooks={familyIntroduction:boolean,debt:Fact<Int>,mailTargets:readonly Ref[],objectives:readonly Ref[],withdrawalChem:Ref|null}
export type Halves=readonly [0|1,0|1,0|1,0|1,0|1,0|1,0|1]
export type Supply<I>=
 | {kind:'device',projectile:I|null,cell:I|null}
 | {kind:'magazine'|'belt'|'internal',ammo:Ref,rounds:Pool}
 | {kind:'cell',shots:Pool}
 | {kind:'loose'}
export type Equipment<I>=Omit<Gear<I>,'ammunition'>&{ammunition:Fact<Supply<I>>,mount:null|1|2}
export type Issuance={serial:Int,origin:'kit'|'purchase'|'grant'|'other',slot:Key}
export type Starter=Omit<Definition,'schema'|'kind'|'origin'|'version'|'previous'|'block'|'items'>&{
 schema:'ww15.starter.1',kind:'unique',origin:Extract<Origin,{kind:'player-created'}>,version:1,previous:null,
 issuance:readonly Issuance[],items:Fact<{coverage:'complete',entries:readonly (Equipment<Int>&{serial:Int})[]}>,identity:Identity,creditHalfUnits:Halves,hooks:Hooks}
export type Stored={schema:'ww15.entry.1',proof:Proof,book:ReceiptBook,definition:Starter,ref:Ref}
export type SiteBinding={alias:'visitor'|'customs'|'test0'|'test1'|'test2'|'test4'|'test5'|'test6'|'test7',id:Domain['main']}
export type World=Omit<Domain,'schema'|'bindings'|'items'>&{schema:'ww15.domain.1'|'ww15.domain.2',release:Hash,starter:Ref,items:readonly (Equipment<ItemId>&Pick<Item,'id'|'owner'|'holder'|'location'>)[],bindings:readonly SiteBinding[]}
export type Genesis={schema:'ww15.genesis.1',session:Token,initial:World,starter:Stored,locale:Hash,mail:null|{region:2,pending:3,targets:readonly []},withdrawal:null|{draw:Draw,active:boolean}}
export type Draft=Stamp&{schema:'ww15.draft.1',release:Hash,choices:Choices,book:ReceiptBook}
export type LocalWriteReceipt={op:Extract<Command,Write>['op'],requestId:Token,inputHash:Hash,resultHash:Hash,revision:Int}
export type StarterTransfer=never
