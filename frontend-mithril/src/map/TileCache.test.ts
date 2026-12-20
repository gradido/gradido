// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { PMTiles, type Source } from 'pmtiles'
import { TILE, TILES } from '../../test/tiles'
import { TileCache } from './TileCache'

// The tile file, whose read number `failing` fails.
function openTiles(failing?: number) {
  let reads = 0
  const source: Source = {
    getKey: () => 'tiles',
    getBytes: async (offset, length) => {
      reads++
      if (reads === failing) {
        throw new Error('offline')
      }
      return { data: TILES.slice(offset, offset + length).buffer }
    },
  }
  const file = new PMTiles(source, new TileCache())
  return {
    tile: async () => new Uint8Array((await file.getZxy(0, 0, 0))?.data ?? []),
    reads: () => reads,
  }
}

describe('TileCache', () => {
  it('reads the header and the directory once for tiles asked at the same moment', async () => {
    const { tile, reads } = openTiles()
    expect(await Promise.all([tile(), tile()])).toEqual([TILE, TILE])
    // header, directory, and the two tiles
    expect(reads()).toBe(4)
  })

  it.each([
    ['header', 1],
    ['directory', 2],
  ])('reads the %s again after it failed', async (_what, failing) => {
    const { tile } = openTiles(failing)
    await expect(tile()).rejects.toThrow('offline')
    expect(await tile()).toEqual(TILE)
  })
})
