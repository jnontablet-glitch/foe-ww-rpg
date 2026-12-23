import {createSession} from '../../packages/local/session.ts'
import catalog from '../../tests/b1/catalog.json' with {type:'json'}
import {response} from '../../packages/local/contracts.ts'
const dispatch = createSession(catalog)
self.onmessage = async e => self.postMessage(response.parse(await dispatch(e.data)))
