// The one number that governs the voice picker.
//
// Owner (2026-12-01), after the second complaint — "still have so many useless
// or repeated voice button" — and his explicit decision: "trim: A, but no
// repeat the same voice please."
//
// Three distinct speakers per gender per language. Six buttons are meant to be
// six real choices; a seventh is either a duplicate or padding, and both are
// what he reported. The ceiling lives in its own module because both the
// shipping grid (lib/voice-capability.ts) and the optional Add pool
// (lib/voice-extras.ts) have to enforce it, and neither may import the other
// for a constant (voice-capability already imports voice-extras).
//
// It is a CEILING, not a target the catalogue is padded to reach: the free
// read-aloud pool serves exactly 2 Cantonese females + 1 male and 1 Japanese
// female + 1 male, so those two languages honestly stop short rather than
// naming a voice the endpoint refuses.
export const VOICE_PICKER_PER_GENDER = 3;
