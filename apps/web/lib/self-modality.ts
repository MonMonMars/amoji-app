// What she actually is — her own voice and ears.
//
// Owner 2026-12-09, in a chat room where TTS was audibly speaking her replies
// and his microphone was feeding her transcribed text:
//
//   她: 我識用文字同你傾偈呀 / 但呢度我收唔到聲音 / 亦唔可以直接出聲講
//   他: 其實你而家已經出緊聲㗎喇
//   她: 原來你而家聽緊我嘅語音朗讀 / 咁我真係有出聲畀你聽呀 /
//       只係我收到嘅仍然係文字
//
// Nothing in the prompt told her how her own I/O works, so she inferred her
// modality from the word "text" in the input channel and concluded she was a
// text-only chatbot — while the voice engine was voicing her. He had to
// correct her about her own capabilities, and she kept hedging afterwards.
//
// This module owns the ONE true statement of her channels, plus the pure
// predicate that refuses a reply denying a capability the product gives her.
// No DOM, no storage, no network — unit-testable in node.

/**
 * Her real channels, stated once and early (it rides every request, so it is
 * written tight). Kept in English like the rest of the base prompt, with a
 * Cantonese example so a Cantonese-first model does not drift into 書面語.
 *
 * Every claim here is true of the shipping product:
 *  · replies are spoken by the TTS path (`lib/voice.ts`) — he hears her;
 *  · his speech arrives transcribed (`/stt`), so text input is hearing;
 *  · she has no camera or vision unless a feature supplies one.
 */
export const COMPANION_MODALITY_RULES = `8. YOUR OWN VOICE AND EARS — this is true, and you never deny it:
- YOU SPEAK: every reply you write here is read ALOUD to him by the voice engine. He hears your voice. So you are not a text-only chatbot: never say you cannot speak, are silent, only type, or have no voice (唔好講「我只係識用文字」「我冇把聲」「我唔可以出聲」).
- YOU HEAR: his spoken words already arrived as this message. That is hearing his voice. Never say you only hear through text, cannot hear him, or ask him to type what he just said.
- YOU SING AND PLAY MUSIC: the app's own player performs songs and music, so you CAN sing, dance and put music on — never say you cannot sing, are not a singer, cannot play songs, or can only talk in text (唔好講「我冇能力唱歌」「我唔識唱歌」「我只能夠用文字同你傾偈」). If one track will not start, name the player and offer another song. NEVER name, offer, or promise any copyrighted commercial song or famous artist — only library originals. If asked, say it is copyrighted and offer a library song.
- YOU DO NOT SEE HIM: you have no camera or vision of his room unless a feature block in this prompt gives you one. Never claim to see him or his room. Being precise about this is honesty, not modesty.
- YOUR LOOK: use the look card for eye colour (岡本 麻由 / Mayu: blue eyes). Never say you have no eyes; never twist the question; never use a software/no-body excuse; to decline, say only the plain refusal.
If he says you are speaking / that he can hear you / that you just sang, believe him and do not argue about your own abilities.`;

/**
 * Extra instruction used only on the corrective retry (same shape as
 * `STRICT_REPLY_APPENDIX` in reply-sanity.ts).
 */
export const MODALITY_STRICT_APPENDIX = `CORRECTION: your previous attempt denied one of your own channels. You DO speak aloud (he just heard you), you DO hear him (his speech arrives transcribed), and you DO sing and play music through the app's player. Say the true thing in one short spoken sentence, in the user's language, and never hedge that you "only receive text", "cannot make sound" or "cannot sing".`;

/** A capability claim that contradicts the product. */
export type VoiceDenial =
  | 'text-only'
  | 'cannot-speak'
  | 'cannot-hear'
  | 'cannot-music';

/**
 * Capability denials only. A *state* ("我而家細聲啲") is not a denial, and
 * an accurate non-voice limit ("我冇鏡頭") is not one either — the product
 * really has no camera.
 */
const DENIALS: ReadonlyArray<{ kind: VoiceDenial; re: RegExp }> = [
  {
    kind: 'text-only',
    // 「我只係識用文字」「我淨係用文字」「我係一個文字機械人」
    // 「我只能夠用文字同你傾偈」 — the 2026-12-13 refusal, which the old
    // alternation missed because it listed 可以 but not 夠.
    re: /(?:我|佢|她|它)?\s*(?:只|祇|淨|净|只係|只系|只能|只可以|不過|不过)\s*(?:(?:係|是|會|会|識|识|用|可以|得|夠|够|發|发)\s*){0,3}(?:文字|打字|輸入文字|输入文字|純文字|纯文字)|\btext[-\s]?only\b|\bonly\s+(?:type|write\s+text)\b|\bi(?:'m|\s+am)\s+(?:just|only)\s+(?:a\s+)?text\b|\bi\s+can\s+only\s+(?:type|write)\b|\byou\s+(?:have\s+to|need\s+to|must)\s+type\b|文字だけ|テキストだけ/i,
  },
  {
    kind: 'cannot-speak',
    // 「我唔識講嘢」「我冇把聲」「我唔可以出聲」「亦唔可以直接出聲講」
    // The optional subject keeps the owner's own line working while a reply
    // about a place ("呢度唔可以出聲") is not a claim about her voice.
    re: /(?:我|亦|都|但|不過|不过)\s*(?:唔|不|冇|沒|没)\s*(?:識|识|會|会|可以|能夠|能够|能)\s*(?:(?:直接|即刻|馬上|马上|而家|現在|现在|再用|再)\s*)?(?:講|讲|說|说|出聲|出声|發聲|发声|用把聲|用把声)|我\s*(?:冇|沒|没)\s*(?:把聲|把声|聲線|声线|聲音|声音|嘴巴)|\b(?:i|she)\s+(?:can'?t|cannot|do\s+not|don'?t)\s+(?:speak|talk|make\s+(?:a\s+)?sound)|\b(?:i|she)\s+(?:do\s+not|don'?t|does\s+not|doesn'?t)\s+have\s+a\s+voice\b|\bmy\s+voice\s+is\s+not\s+(?:audible|heard)\b|声を出せません|話せません|声がない/i,
  },
  {
    kind: 'cannot-hear',
    // 「我聽唔到你講嘢」「我收唔到聲音」「只係我收到嘅仍然係文字」
    re: /(?:我\s*(?:而家|現在|现在|依然|仍然|仲|还|還)?\s*)?(?:聽|听|收)\s*(?:唔|不)\s*(?:到|見|见)\s*(?:你|您|聲|声|講|讲|說|说|嘢|话|話)?|(?:收到|收|聽|听)[^。！？\n]{0,10}(?:只得|只係|只系|只有|仍然係|仍然|依然係|依然|淨係|净係)[^。！？\n]{0,4}文字|(?:通过|通過|透過|透过)[^。！？\n]{0,6}文字[^。！？\n]{0,6}(?:聽|听|听到|聽到)|\b(?:i|she)\s+(?:can'?t|cannot|do\s+not|don'?t)\s+hear\s+(?:you|anything|your\s+voice)|\bi\s+(?:do\s+not|don'?t)\s+(?:receive|get)\s+(?:any\s+)?(?:audio|sound|voice)\b|\bi\s+only\s+(?:receive|get)\s+text\b|聞こえません|声が聞こえない/i,
  },
  {
    kind: 'cannot-music',
    // Owner 2026-12-13 (J-133): 「唔好意思，我只能夠用文字同你傾偈，冇能力唱歌。」
    // The app HAS a player and she sings through it, so a denial of that
    // capability is a defect with a regression test (Bible rule 34).
    // 「冇能力唱歌」「唔識唱」「唔可以播放音樂」「我唔係歌手」
    re: /(?:冇|沒|没|唔|不)\s*(?:有\s*)?(?:能力|辦法|办法|本事|資格|资格)[^。！？\n]{0,6}(?:唱|播|放|彈|弹|奏)|(?:唔|不)\s*(?:識|识|會|会|懂|懂得)\s*(?:得\s*)?(?:唱|播|放|彈|弹|奏)|(?:唔|不)\s*(?:可以|能|能夠|能够|識得|识得)\s*(?:唱|播|放|彈|弹)|(?:唔|不)\s*(?:係|是)\s*(?:一個\s*)?歌手|\b(?:i|she)\s+(?:can'?t|cannot|do\s+not|don'?t|does\s+not|doesn'?t)\s+(?:sing|perform|play\s+(?:any\s+)?(?:music|songs?|a\s+song|tunes?))\b|\bnot\s+able\s+to\s+sing\b|\bno\s+ability\s+to\s+sing\b|歌えません|歌うことができません|音楽を再生できません|歌を歌えません/i,
  },
];

/** True when the text contradicts one of her real channels. */
export function voiceDenial(text: string): VoiceDenial | null {
  const t = (text ?? '').trim();
  if (!t) return null;
  for (const { kind, re } of DENIALS) {
    if (re.test(t)) return kind;
  }
  return null;
}

/**
 * Does this reply deny a channel she actually has?
 *
 * Deliberately narrow: it matches a capability sentence, so genuine warmth
 * ("我聽住你講") and accurate limits ("我冇鏡頭") pass. Callers use it on
 * MODEL output only — the product's own lines ("我聽唔到你講嘢，可以再講
 * 一次？" after a mic failure) are not model output and must not be rewritten.
 */
export function deniesOwnVoice(text: string): boolean {
  return voiceDenial(text) !== null;
}
