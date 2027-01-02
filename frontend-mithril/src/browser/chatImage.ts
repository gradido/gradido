// AI-GENERATED — not an architecture reference

/** Why a picture could not be opened or made small (`ChatImageError.problem`); `FORMAT` where unsaid. */
export function chatImageProblem(error: unknown) {
  return error instanceof Object && 'problem' in error ? String(error.problem) : 'FORMAT'
}
