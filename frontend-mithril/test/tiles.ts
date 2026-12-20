// AI-GENERATED — not an architecture reference
import { zxyToTileId } from 'pmtiles'

/** Protobuf's and PMTiles' numbers: seven bits a byte, the lowest first. */
function varint(value: number): number[] {
  return value < 0x80 ? [value] : [(value & 0x7f) | 0x80, ...varint(value >>> 7)]
}

/** A protobuf field that holds bytes: its number, the length, the bytes. */
function field(number: number, bytes: Iterable<number>) {
  const content = [...bytes]
  return [...varint((number << 3) | 2), ...varint(content.length), ...content]
}

// One vector tile (Mapbox Vector Tile 2.1): a layer `water`, in it one square over the whole tile.
const SQUARE = [9, 0, 0, 26, 8192, 0, 0, 8192, 8191, 0, 15].flatMap(varint)
const WATER = [
  ...[...varint((15 << 3) | 0), 2],
  ...field(1, new TextEncoder().encode('water')),
  // a feature of type 3, a polygon
  ...field(2, [...varint((3 << 3) | 0), 3, ...field(4, SQUARE)]),
  ...[...varint((5 << 3) | 0), ...varint(4096)],
]
export const TILE = Uint8Array.from(field(3, WATER))

/** One entry of a PMTiles directory; `runLength` 0 leads to another directory. */
function directory(entry: { runLength: number; length: number }) {
  return [1, zxyToTileId(0, 0, 0), entry.runLength, ...varint(entry.length), 1]
}

/**
 * A whole tile file (PMTiles 3) of that one tile, which is the world: header and root directory,
 * a second directory, the tile, as the planet's is read.
 */
export const TILES = tileFile()

function tileFile() {
  const second = directory({ runLength: 1, length: TILE.length })
  const root = directory({ runLength: 0, length: second.length })
  const rootAt = 127
  const metadataAt = rootAt + root.length
  const metadata = [...new TextEncoder().encode('{}')]
  const secondAt = metadataAt + metadata.length
  const tileAt = secondAt + second.length

  const header = new DataView(new ArrayBuffer(rootAt))
  new Uint8Array(header.buffer).set(new TextEncoder().encode('PMTiles'))
  header.setUint8(7, 3)
  const parts = [
    [rootAt, root.length],
    [metadataAt, metadata.length],
    [secondAt, second.length],
    [tileAt, TILE.length],
  ].flat()
  parts.forEach((value, index) => {
    header.setUint32(8 + index * 8, value, true)
  })
  // neither the directories nor the tile compressed, vector tiles, zoom 0 only
  header.setUint8(97, 1)
  header.setUint8(98, 1)
  header.setUint8(99, 1)
  // the bounds in ten millionths of a degree: the world
  ;[-180, -85, 180, 85].forEach((degrees, index) => {
    header.setInt32(102 + index * 4, degrees * 1e7, true)
  })
  return Uint8Array.from([
    ...new Uint8Array(header.buffer),
    ...root,
    ...metadata,
    ...second,
    ...TILE,
  ])
}

/** What a server answers to `range` (`bytes=0-16383`), the header a tile file is read with. */
export function partOfTiles(range: string) {
  const [from, to] = range.replace('bytes=', '').split('-').map(Number)
  const body = Buffer.from(TILES.slice(from, to + 1))
  return {
    status: 206,
    headers: {
      'content-length': String(body.length),
      'content-range': `bytes ${from}-${from + body.length - 1}/${TILES.length}`,
    },
    body,
  }
}
