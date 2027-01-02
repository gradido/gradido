// AI-GENERATED — not an architecture reference

// What Crea proposed last, kept on this device clipboard-style: the reply draft, the model that
// wrote it, and the public note for the contribution text. Crea's window writes them; the form of
// an open contribution takes them in with one click. Beside them the moderator's signature, which
// lives only here: it is filled into the draft, so the name never reaches the server. The keys of
// the old admin, kept.
const KEYS = {
  draft: 'crea.lastResponse',
  model: 'crea.lastResponseModel',
  note: 'crea.lastSupplement',
  signature: 'crea.moderatorSignature',
  supportSignature: 'crea.supportSignature',
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // private mode and the like: it holds for this visit only where it is read anew
  }
}

/** The last reply draft and the model that wrote it; '' for none. */
export const creaDraft = () => ({ text: read(KEYS.draft), model: read(KEYS.model) })

/** Keeps a reply draft with the model that wrote it. */
export const keepCreaDraft = (text: string, model: string) => {
  write(KEYS.draft, text)
  write(KEYS.model, model)
}

/** The last public note for a contribution text; '' for none. */
export const creaNote = () => read(KEYS.note)

export const keepCreaNote = (note: string) => write(KEYS.note, note)

/** The moderator's signature on this device; '' for none. */
export const creaSignature = () => read(KEYS.signature)

export const keepCreaSignature = (signature: string) => write(KEYS.signature, signature)

// The support's signature is longer than the moderation's, and each who signs in on this device has
// one of their own.
const supportKey = (moderator: string | undefined) => `${KEYS.supportSignature}.${moderator}`

/** The closing words of this moderator under a support letter; '' for none. */
export const supportSignature = (moderator: string | undefined) => read(supportKey(moderator))

export const keepSupportSignature = (moderator: string | undefined, signature: string) =>
  write(supportKey(moderator), signature)
