// AI-GENERATED — not an architecture reference
import { type Header, SharedPromiseCache, type Source } from 'pmtiles'

/**
 * The cache of pmtiles, which lets every tile wait for the one read of the header and of a
 * directory. It also keeps a read that failed, and every later tile would fail with it, until
 * the page is loaded anew: here a failed read is forgotten, and the next tile asks again.
 */
export class TileCache extends SharedPromiseCache {
  getHeader(source: Source) {
    return this.#forgetFailed(source.getKey(), super.getHeader(source))
  }

  getDirectory(
    source: Source,
    offset: number,
    length: number,
    header: Header,
    signal?: AbortSignal,
  ) {
    return this.#forgetFailed(
      // as pmtiles names it
      `${source.getKey()}|${header.etag || ''}|${offset}|${length}`,
      super.getDirectory(source, offset, length, header, signal),
    )
  }

  #forgetFailed<T>(key: string, read: Promise<T>) {
    return read.catch((error) => {
      this.cache.delete(key)
      throw error
    })
  }
}
