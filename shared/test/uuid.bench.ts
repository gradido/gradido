// biome-ignore-all lint/suspicious/noConsole: a benchmark prints its figures
// Uuid's TypeScript conversions against arnm's through Node-API. Run under both runtimes:
//   bun shared/test/uuid.bench.ts
//   bunx tsx shared/test/uuid.bench.ts   (node)
import { randomUUID } from 'node:crypto'
import { uuidFromString, uuidToString } from 'shared-native'
import { Uuid } from '../src/data/Uuid'

const ROUNDS = 1_000_000
const texts = Array.from({ length: 1000 }, () => randomUUID())
const buffers = texts.map((t) => Buffer.from(Uuid.parse(t).bytes))
const uuids = buffers.map((b) => Uuid.fromBytes(b))

function run<T>(name: string, data: T[], f: (value: T) => unknown): void {
  for (let i = 0; i < 100_000; i++) {
    f(data[i % data.length])
  }
  const start = process.hrtime.bigint()
  for (let i = 0; i < ROUNDS; i++) {
    f(data[i % data.length])
  }
  const ns = Number(process.hrtime.bigint() - start) / ROUNDS
  console.log(`${name.padEnd(36)} ${ns.toFixed(1)} ns/op`)
}

console.log(typeof Bun !== 'undefined' ? `bun ${Bun.version}` : `node ${process.version}`)
run('toString   napi uuidToString', buffers, uuidToString)
run('toString   Uuid.toString', uuids, (u) => u.toString())
run('toString   Buffer hex + slices', buffers, (b) => {
  const h = b.toString('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
})
run('fromString napi uuidFromString', texts, uuidFromString)
run('fromString Uuid.fromString', texts, Uuid.fromString)
run('fromString regex + Buffer hex', texts, (t) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)
    ? Buffer.from(t.replace(/-/g, ''), 'hex')
    : null,
)
