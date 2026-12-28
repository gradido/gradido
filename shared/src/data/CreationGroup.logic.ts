// AI-GENERATED — not an architecture reference
/**
 * The form in which two tags are the same group: case does not count, accents do ("Bär" is not
 * "Bar"). NFC after lowering, as lowering can decompose a letter, and a tag typed on macOS arrives
 * decomposed (NFD). creation_groups.tag_key holds it, its unique key decides what exists twice.
 */
export function creationGroupTagKey(tag: string): string {
  return tag.toLowerCase().normalize('NFC')
}
