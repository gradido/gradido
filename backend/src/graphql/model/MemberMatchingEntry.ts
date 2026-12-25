// AI-GENERATED — not an architecture reference
import { MatchingEntrySelect } from 'database'
import { Field, ObjectType } from 'type-graphql'
import { MatchingEntry } from './MatchingEntry'

/**
 * An entry of a member whose matching somebody else looks at (MemberMatching), with the words the
 * search finds it under. ⛔ Not on MatchingEntry: the words are German for every entry, whatever
 * language it was written in, and no member sees them.
 *
 * As this server worked them out and sent them on. The GMS reads them through its vocabulary: a
 * second name there counts as the word it stands for, and a muted word for nothing.
 */
@ObjectType()
export class MemberMatchingEntry extends MatchingEntry {
  constructor(entry: MatchingEntrySelect) {
    super(entry)
    this.coreWords = [
      ...new Set(
        [entry.keySubject, entry.keyActor, entry.keySoughtActor].flatMap((word) => word || []),
      ),
    ]
    this.otherWords = (entry.keyWords ?? []).filter((word) => !this.coreWords.includes(word))
  }

  /** What or whom it is about: a match on one of them glows a level brighter than on any other. */
  @Field(() => [String])
  coreWords: string[]

  @Field(() => [String])
  otherWords: string[]
}
