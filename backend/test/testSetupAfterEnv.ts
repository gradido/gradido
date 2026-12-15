import { expect } from '@jest/globals'
import cluster from 'node:cluster'
import { AppContext, Uuid } from 'shared'

// The hashing thread test/testSetup.ts started for this file. Without this every file in the
// run leaves its thread behind, and jest reports the thread-safe function as an open handle.
afterAll(() => {
  AppContext.getInstance().destroyPasswordHashing()
})

// log4js listens for the messages of cluster workers, on Node's own `cluster`, which every
// file of the run shares. Left there, the listener of each file keeps all that file loaded
// alive: some 30 MB a file, and the run ends on the heap limit before its last file.
afterAll(() => {
  cluster.removeAllListeners('message')
})

// A GraphQL answer carries a uuid as its string, a row as a Uuid: an expectation may name the
// one by the other. Two Uuids still compare by their bytes, and a resolver that hands GraphQL a
// Uuid instead of its string still fails, on the String scalar.
expect.addEqualityTesters([
  (a: unknown, b: unknown) => {
    if (a instanceof Uuid && typeof b === 'string') {
      return a.equals(Uuid.fromString(b))
    }
    if (typeof a === 'string' && b instanceof Uuid) {
      return b.equals(Uuid.fromString(a))
    }
    return undefined
  },
])
