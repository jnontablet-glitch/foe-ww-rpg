import type {Actor,Definition,Fact,Instance,Inspection,ItemId,Ref,Scalar,Score} from './character.js'
declare const scout: Actor
declare const edition: Definition
declare const item: ItemId
declare const total:Fact<number>
declare const absent:Fact<number>
const score:Score={raw:absent,printedMod:total}
const knownZero:Scalar<number>={state:'known',value:0}
const permitted:Inspection={audience:'self',special:{CHA:{baseMod:knownZero}}}
const observed:Inspection={audience:'observed'}
// @ts-expect-error observed inspection is closed
const leak:Inspection={audience:'observed',caps:knownZero}
// @ts-expect-error concealed is omission, never an extra fact state
const leakFlag:Scalar<number>={state:'concealed'}
// @ts-expect-error unknown is not zero
const bad:Scalar<number>={state:'unknown',value:0}
// @ts-expect-error no value without evidence
const hp:Fact<number>={state:'known',value:0}
// @ts-expect-error partial keys cannot select a version
const ref:Ref=['qa.rules.pc',1]
// @ts-expect-error type of owner is not item ID
const owner:Instance=item
// @ts-expect-error campaign state is never held by the edition
const placement=edition.placement
// @ts-expect-error no mutable role discriminator
const role=scout.isNPC
// @ts-expect-error narrow by state before use
const pay=scout.values.caps.value-1
import type {Branch,PrintedAbility,Gear,Grant} from './character.js'
// @ts-expect-error insufficient to select an exact branch
const partial:Branch={kind:'campaign',campaign:'qa.a'}
// @ts-expect-error authored evidence is not an acquired perk
const mislabeled:Grant['kind']='block'
// @ts-expect-error unsupported cost
const free:PrintedAbility['actionCost']='free'
// @ts-expect-error installed magazine owns the rounds
const double:Extract<Gear<ItemId>['ammunition'],{state:'known'}>['value']={kind:'detachable',magazine:item,rounds:8}
