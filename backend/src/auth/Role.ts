import { RIGHTS } from './RIGHTS'

export class Role {
  id: string
  rightsSet = new Set<RIGHTS>()

  constructor(id: string, rights: RIGHTS[]) {
    this.id = id
    this.rightsSet = new Set(rights)
  }

  hasRight(right: RIGHTS): boolean {
    return this.rightsSet.has(right)
  }
}
