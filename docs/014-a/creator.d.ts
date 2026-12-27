// Proposal for 014 only. Imported 013 declarations remain unchanged.
import type {Ability,Definition,Domain,Hash,Int,Key,Origin,Pins,Ref,Tier} from '../013-a/character'
export type Token=string // random 128-bit lowercase hex
export type Decision='D1'|'D2'|'D3'|'D4'|'D5'|'D6'|'D7'|'D8'
export type Node='identity'|'rolls'|'race'|'background'|'training'|'traits'|'derived'|'magic'|'inventory'|'defense'|'preview'|'definition'|'campaign'
export type Field='species'|'background'|'free'|'branch'|'specialty'|'extra'|'traits'|'gifted'|'spells'|'weapon'|'loads'|'buy'|'wear'|'parameter'
export type PickValue={field:Field,slot:Key,option:Key,quantity:Int}
export type Choices={name:string,picks:readonly PickValue[]}
export type Triple=readonly [Int,Int,Int]
export type Dice=readonly [Triple,Triple,Triple,Triple,Triple,Triple,Triple]
export type Seven=readonly [Int,Int,Int,Int,Int,Int,Int]
export type Roll={faces:Dice,base:Seven}
export type Stamp={draft:Token,rev:Int}
export type Target={entry:Token,edition:Int}
type Write={requestId:Token}
type LibraryWrite=Write&{libraryRev:Int}
export type Command=
 | {op:'Catalog'}
 | {op:'Begin',name:string}&Write
 | {op:'Resume',draft:Token}
 | {op:'Propose',choices:Choices}&Stamp
 | {op:'Discard',proposal:Token}&Stamp
 | {op:'Replace',proposal:Token}&Stamp&Write
 | {op:'Roll'}&Stamp&Write
 | {op:'Preview'}&Stamp
 | {op:'Cancel'}&Stamp&Write
 | {op:'Finalize',review:Token}&Stamp&LibraryWrite
 | {op:'List',archived:boolean,cursor:Token|null}
 | {op:'ReadStarter'}&Target
 | {op:'Select',libraryRev:Int}&Target
 | {op:'Start',selection:Token}&LibraryWrite
 | {op:'Archive',archived:boolean}&Target&LibraryWrite
export type Request={version:'ww14.creator.1',command:Command}
export type Public<T>={state:'known',value:T}|{state:'unknown'|'inapplicable'|'pending'}
export type Option={key:Key,label:string,help:string,enabled:boolean,reason:string|null}
export type Slot={field:Field,slot:Key,title:string,min:Int,max:Int,quantityMin:Int,quantityMax:Int,options:readonly Option[]}
export type Problem={node:Node,slot:Key|null,code:'required'|'ineligible'|'budget'|'conflict'|'unsupported'|'decision'|'invalidated',decision:Decision|null,message:string}
export type Amount={numerator:Int,denominator:Int}
export type Budget={key:Key,label:string,unit:string,available:Public<Amount>,used:Public<Amount>,remaining:Public<Amount>}
export type Meter={current:Public<Int>,capacity:Public<Int>}
export type Row={label:string,detail:string}
export type SkillRow={label:string,points:Public<Int>,tier:Public<Tier>,baseline:Public<Int>,effects:readonly Row[]}
export type GearRow={ordinal:Int,label:string,quantity:Int,unit:string,equipped:Public<boolean>,condition:Meter,feed:Public<string>,container:Public<Int>,installed:Public<Int>,rounds:Public<Meter>,shots:Public<Meter>,bulk:Public<string>,rarity:Public<Int>,origin:'kit'|'purchase'|'grant'|'other'}
export type Sheet={
 name:string,species:Public<string>,body:Public<string>,age:Public<string>,size:Public<string>,background:Public<string>,
 level:Public<Int>,xp:Public<Int>,scores:readonly {ability:Ability,raw:Public<Int>,baseMod:Public<Int>,effectiveMod:Public<Int>}[],
 skills:readonly SkillRow[],leadership:Public<Int>,hp:Meter,sp:Meter,naturalCasting:Public<boolean>,
 rates:readonly {mode:string,feet:Public<Int>,restriction:Public<string>}[],actions:Public<Int>,dodge:Public<Int>,dt:Public<Int>,
 features:readonly Row[],traits:readonly Row[],perks:readonly Row[],spells:readonly Row[],defenses:readonly Row[],effects:readonly Row[],
 obligations:readonly Row[],items:readonly GearRow[],caps:Public<Int>,incomplete:readonly string[]
}
export type DraftAction='Propose'|'Roll'|'Preview'|'Cancel'
export type DraftView=Stamp&{rules:Hash,permitted:readonly DraftAction[],rollStatus:'unrolled'|'verified',choices:Choices,roll:Roll|null,afterRace:Public<Seven>,afterBackground:Public<Seven>,slots:readonly Slot[],budgets:readonly Budget[],issues:readonly Problem[],removed:readonly PickValue[],sheet:Sheet}
export type Review=DraftView&{libraryRev:Int}&({ready:false,review:null}|{ready:true,review:Token})
export type Change={proposal:Token,before:DraftView,after:DraftView,changed:readonly Node[],unresolved:readonly Node[],approval:'pending'|'approved'}
export type Site={label:string,yearAEW:299,day:1,second:28800,x:5,y:16}
export type Entry=Target&{actions:readonly ('ReadStarter'|'Select'|'Archive')[],displayCode:string,name:string,species:string,background:string,archived:boolean}
export type Replies={
 Catalog:{nodes:readonly Node[],pending:readonly Decision[],transfer:false,libraryRev:Int,drafts:readonly (Stamp&{name:string})[]}
 Begin:DraftView,Resume:DraftView,Propose:Change,Discard:Stamp,Replace:DraftView,Roll:DraftView,Preview:Review,
 Cancel:Stamp,Finalize:{entry:Entry,libraryRev:Int},
 List:{entries:readonly Entry[],libraryRev:Int,next:Token|null},
 ReadStarter:{entry:Entry,sheet:Sheet,libraryRev:Int},
 Select:{entry:Entry,sheet:Sheet,site:Site,selection:Token,ready:true,libraryRev:Int},
 Start:{session:Token,revision:0},Archive:{entry:Entry,libraryRev:Int}
}
export type Failure='invalid'|'version'|'blockedStart'|'unavailable'|'pending'|'stale'|'conflict'|'capacity'|'limit'|'storage'
export type Response={version:'ww14.creator.1'}&(
 | {[K in keyof Replies]:{op:K,ok:true,result:Replies[K]}}[keyof Replies]
 | {ok:false,error:Failure})
// Gameplay remains a separate channel. Only active controlled self can carry a sheet.
export type Inspection={audience:'observed'}|{audience:'self',sheet:Sheet}
// Worker-private only. No Command admits proof bytes, dice, totals or catalog rows.
export type Release={schema:'ww14.release.1',pins:Pins,graph:Hash,authority:Hash,decisions:Hash,compiler:Hash,fixture:Hash}
export type Recipe={schema:'ww14.recipe.1',release:Hash,creation:Token,choices:Choices,faces:Dice}
export type Proof={recipe:Recipe,receipt:Hash,trace:Hash}
export type Starter=Omit<Definition,'schema'|'kind'|'origin'|'version'|'previous'|'block'>&{
 schema:'ww14.starter.1',kind:'unique',origin:Extract<Origin,{kind:'player-created'}>,version:1,previous:null}
export type Stored={schema:'ww14.entry.1',proof:Proof,definition:Starter,ref:Ref}
export type World=Omit<Domain,'schema'>&{schema:'ww14.domain.1',release:Hash,starter:Ref}
export type Genesis={schema:'ww14.genesis.1',session:Token,initial:World,starter:Stored,locale:Hash}
export type RollRecord={schema:'ww14.roll.1',draft:Token,receipt:Token,release:Hash,faces:Dice}
export type Draft=Stamp&{schema:'ww14.draft.1',release:Hash,choices:Choices,roll:RollRecord|null}
export type LocalWriteReceipt={op:Extract<Command,Write>['op'],requestId:Token,inputHash:Hash,resultHash:Hash,revision:Int}
export type StarterTransfer=never
