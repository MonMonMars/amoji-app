// Song bank + melody (r2026-10-03.40) — when sing is triggered, she doesn't
// just strike the pose: she SINGS. Two lyric sources: a short lyric-like
// reply rides the melody as-is; a longer one becomes a little ditty from
// this bank — original, public-domain-safe couplets in all four languages,
// phrase-broken so each clause lands on one note. The melody contour lives
// in SONG_MELODY: the neural path adds these to the SSML pitch delta per
// clause, the speechSynthesis fallback multiplies pitch by (1 + note).
// r2026-10-04.42: DUETS added — call-and-response duets for "sing with me".
// r2026-10-04.48: CHARACTER_SONGS — featured characters own an ORIGINAL
// signature ditty in every language (personality-tuned lyrics), so when she
// offers to sing "a song I just wrote", what you hear is really hers.
// r2026-10-04.49: the ja ruby ditty uses the same full-width tilde (～) as
// the rest of the bank so the ending-character audit matches everywhere.

import { resolveLibraryLength } from './library-length';

export type SongLang = 'yue' | 'zh' | 'ja' | 'en';

/**
 * The melody — one pitch delta per clause, cycling. Gentle waves: rise to a
 * little peak, drift down, land home. Small enough to stay inside SSML's
 * ±50% prosody window, wide enough to be heard as a tune.
 */
export const SONG_MELODY: number[] = [0.02, 0.1, 0.16, 0.08, 0.04, 0.12, 0.06, 0.0];

/** per-language ditty bank — original lyrics, rotated by pickSong */
export const SONGS: Record<SongLang, string[][]> = {
  yue: [
    [
      '啦～啦～啦～，今日見到你，真開心呀。',
      '願你日日笑住過，我會一直，陪住你～',
    ],
    [
      '月光光，照地堂，唱歌仔俾你聽呀。',
      '唔開心嘅時候，記住有我，喺度陪你～',
    ],
    [
      '霓虹閃呀閃，節拍牽住我手跑。',
      '一齊大聲唱出口，今夜呀，燈火都知我驕傲～',
    ],
    [
      '裙擺轉呀轉，節拍跟住我心跳。',
      '大聲唱出自己名，今晚呀，我最閃耀～',
    ],
    [
      '雨絲輕打窗，我想起你個笑容。',
      '粵語情歌輕柔啲，今晚唱俾，我最愛嘅你聽～',
    ],
    [
      '港鐵門一開，城市節奏跟住跑。',
      '耳機入面流行曲，同你一齊，唱到尾～',
    ],
    [
      '海風吹過維港，燈火一閃一閃。',
      '女聲輕輕帶住你，慢板情歌，慢慢聽～',
    ],
    [
      '咖啡未凍，旋律已經響。',
      '慢板拍子搖呀搖，心都放軟，放低忙～',
    ],
    [
      '風扇轉呀轉，夏天嘅午後好慵懶。',
      '我哼一首小調，伴你嘆杯凍檸茶～',
    ],
    [
      '星星掛滿天，街燈照住你背影。',
      '輕輕唱句晚安，今晚發個甜夢～',
    ],
    [
      '巴士慢慢行，窗外風景一路退。',
      '我哋哼住同一句，唔使趕，唔使追～',
    ],
    [
      '小貓瞓喺膝頭，呼嚕呼嚕好溫柔。',
      '我細聲唱首歌，陪住你慢慢抖～',
    ],
  ],
  zh: [
    [
      '啦～啦～啦～，今天見到你，真開心呀。',
      '願你天天笑呵呵，我會一直，陪著你～',
    ],
    [
      '小星星，眨眼睛，唱首歌兒給你聽。',
      '難過的時候，別忘記，有我在這裡～',
    ],
    [
      '霓虹在呼喚，節拍落在心上跳。',
      '一起大聲唱出來，今夜呀，直到天亮～',
    ],
    [
      '裙襬輕輕轉，節拍跟著心跳走。',
      '唱出自己的名字，今晚呀，我最閃耀～',
    ],
    [
      '晚風輕輕吹，想把心事唱給你。',
      '流行情歌慢一點，這一句，只給你～',
    ],
    [
      '地鐵門一開，城市節拍跟著跑。',
      '耳機裡的流行曲，和你一起，唱到尾～',
    ],
    [
      '鋼琴輕輕落，像雨打在窗台。',
      '抒情慢歌抱一抱，今晚不趕，慢慢來～',
    ],
    [
      '咖啡還熱著，旋律已經響。',
      '輕鬆拍子搖呀搖，心也放軟，放下忙～',
    ],
    [
      '風扇慢慢轉，夏日午後好慵懶。',
      '我哼一首小調，陪你喝杯冰紅茶～',
    ],
    [
      '星星掛滿天，路燈照著你背影。',
      '輕輕唱句晚安，今晚做個甜夢～',
    ],
    [
      '公車慢慢開，窗外風景一路退。',
      '我們哼著同一句，不用趕，不用追～',
    ],
    [
      '小貓睡在膝上，呼嚕呼嚕好溫柔。',
      '我小聲唱首歌，陪著你慢慢休息～',
    ],
  ],
  ja: [
    [
      'ら～ら～ら～、今日会えて、うれしいな。',
      'ずっとそばにいるよ、笑顔でいこう、一緒に～',
    ],
    [
      'きらきら光る、星みたいに、歌おうよ。',
      'つらい日には、私の歌、聞いてね～',
    ],
    [
      'ネオンの光、ビートが胸を鳴らす夜。',
      '一緒に声を上げよう、朝まで、輝こう～',
    ],
    [
      'スカートがくるり、リズムにのせて。',
      '自分の名前を歌う、今夜、いちばん輝く～',
    ],
    [
      '雨音が窓を叩く、君の笑顔を思い出す。',
      'やさしいバラードで、今夜は君にだけ歌うよ～',
    ],
    [
      '電車のドアが開く、街のビートが走る。',
      'イヤホンのポップス、一緒に最後まで歌おう～',
    ],
    [
      'ピアノが静かに降る、窓辺の雨みたいに。',
      'ゆっくり歌おう、急がなくていいからね～',
    ],
    [
      'コーヒーがまだ熱い、メロディが始まる。',
      'ゆるい拍子で、心もふわっとほどけて～',
    ],
    [
      '扇風機ゆれる、夏の午後のんびり。',
      '小さな歌をうたうよ、冷たいお茶と一緒に～',
    ],
    [
      '星がいっぱい、街灯が君の影を照らす。',
      'そっとおやすみって歌うね、いい夢見てね～',
    ],
    [
      'バスがゆっくり、窓の景色が流れていく。',
      '同じフレーズを口ずさむ、急がなくていいよ～',
    ],
    [
      '子猫が膝で眠る、ごろごろやさしい音。',
      '小さな声で歌うよ、ゆっくり休んでね～',
    ],
  ],
  en: [
    [
      'La la la~ so happy to see, you today.',
      'I will stay right here, with you, come what may~',
    ],
    [
      'Twinkle twinkle tune, I will sing, just for you.',
      'When your day feels heavy, I will sing, you through~',
    ],
    [
      'Neon lights are calling, heartbeat on the floor tonight.',
      'Lift your voice with me, we can shine, until the morning light~',
    ],
    [
      'Sugar rush and stardust, dancing on my own.',
      'Every little dream I hold, tonight yeah, feels like home~',
    ],
    [
      'City lights like diamonds, humming through the rain.',
      'Pop song on repeat, girl, I sing your name again~',
    ],
    [
      'Soft piano midnight, secrets in the air.',
      'Ballad for your heartache, I will meet, you there~',
    ],
    [
      'Kick drum in my sneakers, chorus in my chest.',
      'Hip-hop little ditty, we can dance, no stress~',
    ],
    [
      'Lo-fi vinyl crackle, coffee getting cold.',
      'Quiet beats and daydreams, stories yet, untold~',
    ],
    [
      'Neon Cantonese evenings, ferry lights below.',
      'Female pop confession, let the soft, chorus flow~',
    ],
    [
      'Ceiling fan is humming, lazy summer afternoon.',
      'I will hum a little tune, with iced tea and you~',
    ],
    [
      'Stars are out tonight, streetlights trace your shadow.',
      'Softly sing goodnight, sweet dreams till tomorrow~',
    ],
    [
      'Bus is rolling slow, scenery sliding by the glass.',
      'We hum the same line, no need to hurry or race~',
    ],
    [
      'Kitten sleeping on your lap, purring soft and low.',
      'I will sing a quiet song, let the evening slow~',
    ],
  ],
};

/**
 * Signature songs (r2026-10-04.48) — each featured character owns an
 * original ditty tuned to her/his personality, in every language. Same shape
 * as SONGS entries: two clauses, phrase-broken so each clause rides the
 * melodic contour. Everyone without an entry falls back to the shared bank.
 */
export const CHARACTER_SONGS: Record<string, Record<SongLang, string[]>> = {
  juno: {
    yue: ['啦～啦～啦～，你嘅笑容，令我著迷呀。', '今晚夜色咁靚，不如同我，跳支舞吖～'],
    zh: ['啦～啦～啦～，你的笑容，讓我著迷呀。', '今晚夜色這麼美，不如和我，跳支舞吧～'],
    ja: ['ら～ら～ら～、君の笑顔、ときめくよ。', '今夜の月がきれい——ひと踊り、どうかな～'],
    en: ['La la la~ your smile, it sets my heart alight.', 'The moon is lovely tonight — shall we, have this dance~'],
  },
  mochi: {
    yue: ['啦～啦～啦～，小小聲，唱首歌俾你。', '如果世界太大，我陪你，慢慢行～'],
    zh: ['啦～啦～啦～，小小聲，唱首歌給你。', '如果世界太大，我陪你，慢慢走～'],
    ja: ['ら～ら～ら～、小さな声で、歌うよ。', '世界が大きくても、そばを、歩こうね～'],
    en: ['La la la~ in a tiny voice, I sing for you.', 'If the world feels too big, I\'ll walk, beside you~'],
  },
  marin: {
    yue: ['啦～啦～啦～，開心爆燈，一齊彈吓跳吓！', '今日嘅主角係你，最閃嗰個，就係你～'],
    zh: ['啦～啦～啦～，開心爆棚，一起蹦蹦跳跳吧！', '今天的主角是你，最閃亮那個，就是你～'],
    ja: ['ら～ら～ら～、ハッピー全開、ジャンプして！', '今日の主役は君、いちばん輝く、君だよ～'],
    en: ['La la la~ full-on happy, jump along with me!', 'You\'re the star today — shining brightest, it\'s you~'],
  },
  ruby: {
    yue: ['彈彈彈！啦啦啦，紅蘿蔔，甜過蜜呀。', '一齊彈吓跳吓，開心到，飛起～'],
    zh: ['彈彈彈！啦啦啦，紅蘿蔔，甜過蜜呀。', '一起蹦蹦跳跳，開心到，飛起來～'],
    ja: ['ぴょんぴょん！ららら、にんじん、あま～い。', '一緒にぴょんぴょん、楽しく、跳ねよう～'],
    en: ['Boing boing! La la la, carrots sweeter than honey.', 'Bounce along with me — happiness, hopping, all the way~'],
  },
  alan: {
    yue: ['啦～啦～啦～，老友記，坐低飲杯茶。', '笑一笑，世界就冇咁難——我唱，你聽～'],
    zh: ['啦～啦～啦～，老朋友，坐下喝杯茶。', '笑一笑，世界就沒那麼難——我唱，你聽～'],
    ja: ['ら～ら～ら～、相棒、座ってお茶をどうぞ。', '笑えば世界は案外優しい——僕が歌う、聞いて～'],
    en: ['La la la~ old friend, sit down, have some tea.', 'Smile and the world goes easier — I\'ll sing, you listen~'],
  },
};

/** her own song when she has one, the shared bank otherwise */
export function pickCharacterSong(characterId: string, lang: SongLang, n: number): string[] {
  const own = CHARACTER_SONGS[characterId]?.[lang] ?? CHARACTER_SONGS[characterId]?.en;
  if (own) return own;
  return pickSong(lang, n);
}

/** deterministic pick — rotates through the bank by n (laugh counter etc.) */
export function pickSong(lang: SongLang, n: number): string[] {
  const bank = SONGS[lang] ?? SONGS.en;
  return bank[Math.abs(n) % bank.length]!;
}

/** Medium original ditties — four clauses, still companion-safe. */
export const SONGS_MEDIUM: Record<SongLang, string[][]> = {
  yue: [
    [
      '窗邊一點燈，夜風輕輕停。',
      '我哼一句細細聲，陪你慢慢聽。',
      '唔使趕，唔使急，今晚可以靜。',
      '唱完呢段小調，心就暖一點～',
    ],
    [
      '碼頭燈一閃，渡輪慢慢返。',
      '我哋並肩企一陣，海風吹過肩。',
      '如果你今日攰，就靠低聲唱。',
      '呢首中調唔長，剛剛夠陪你～',
    ],
  ],
  zh: [
    [
      '窗邊一點燈，夜風輕輕停。',
      '我哼一句細細聲，陪你慢慢聽。',
      '不用趕，不用急，今晚可以靜。',
      '唱完這段小調，心就暖一點～',
    ],
    [
      '碼頭燈一閃，渡輪慢慢回。',
      '我們並肩站一陣，海風吹過肩。',
      '如果你今天累，就靠這小聲唱。',
      '這首中調不長，剛剛好陪你～',
    ],
  ],
  ja: [
    [
      '窓辺に小さな灯、夜風がそっと止まる。',
      '小さな声でひとふし、ゆっくり聞いて。',
      '急がなくていい、今夜は静かでいい。',
      'この中くらいの歌で、心が少しあたたまる～',
    ],
    [
      '港の灯がひとつ、船がゆっくり帰る。',
      '並んで立つだけで、潮風が肩をなでる。',
      '今日が疲れたなら、この声に寄りかかって。',
      '長くない中くらいの歌、そばにいるよ～',
    ],
  ],
  en: [
    [
      'A small lamp by the window, night wind slowing down.',
      'I hum one quiet phrase, and you can rest a while.',
      'No need to hurry, tonight can stay this still.',
      'This middle-length tune is just enough to keep you warm~',
    ],
    [
      'Harbour lights blink once, the ferry finding home.',
      'We stand a little while, sea wind on a shoulder.',
      'If today felt heavy, lean on this softer song.',
      'Not a long concert — a medium tune beside you~',
    ],
  ],
};

/** Long original ditties — six clauses, still original companion lyrics. */
export const SONGS_LONG: Record<SongLang, string[][]> = {
  yue: [
    [
      '天黑之後街燈一盞盞亮起，',
      '我哋由路口慢慢行到海邊。',
      '浪聲一下一下，好似替我哋數拍子。',
      '你如果想講今日，我就停低聽。',
      '你如果只想聽，我就繼續輕輕唱。',
      '呢首長調陪你行完，返到屋企仲記得～',
    ],
  ],
  zh: [
    [
      '天黑之後街燈一盞盞亮起，',
      '我們由路口慢慢走到海邊。',
      '浪聲一下一下，好像替我們數拍子。',
      '你如果想說今天，我就停下來聽。',
      '你如果只想聽，我就繼續輕輕唱。',
      '這首長調陪你走完，回到家還記得～',
    ],
  ],
  ja: [
    [
      '暗くなって街灯がひとつずつともる。',
      '角から海辺まで、ゆっくり歩いていく。',
      '波の音がひとつずつ、拍子を数えてくれる。',
      '今日の話をしたくなったら、止まって聞くよ。',
      'ただ聴きたいなら、このまま小さく歌う。',
      'この長めの歌が家までついていくよ～',
    ],
  ],
  en: [
    [
      'After dark the street lamps light one by one,',
      'and we walk slowly from the corner to the shore.',
      'The waves keep time, one hush after another.',
      'If you want to tell today, I will pause and listen.',
      'If you only want to hear, I will keep singing softly.',
      'This longer tune can walk you home and still feel near~',
    ],
  ],
};

export function songsForLength(
  lang: SongLang,
  length: 'short' | 'medium' | 'long',
): string[][] {
  if (length === 'medium') return SONGS_MEDIUM[lang] ?? SONGS_MEDIUM.en;
  if (length === 'long') return SONGS_LONG[lang] ?? SONGS_LONG.en;
  return SONGS[lang] ?? SONGS.en;
}

export function pickSongForLength(
  lang: SongLang,
  n: number,
  userText = '',
  rotateWhenUnspecified = false,
): string[] {
  const length = resolveLibraryLength(userText, n, { rotateWhenUnspecified });
  const bank = songsForLength(lang, length);
  return bank[Math.abs(n) % bank.length]!;
}

/**
 * Duet bank — call-and-response songs for "sing with me". Each entry is her
 * lines in order; between them the user sings, and the LAST line is the
 * together-finale both sing at once. Original, public-domain-safe lyrics.
 */
export const DUETS: Record<SongLang, string[][]> = {
  yue: [
    [
      '啦～啦～啦～，今日天氣咁好，不如開心啲吖？',
      '你唱一句啦，我幫你和音，得唔得呀？',
      '啦啦啦～你嗰句好聽過我㗎，再嚟一次吖？',
      '最後一句一齊唱——預備，唱～',
    ],
    [
      '流行副歌嚟啦——你接唔接得住呢句？',
      '橋段交俾你，我輕輕同你和，得唔得？',
      '靚呀！呢句和音閃親——再嚟多一次？',
      '大結局一齊唱——燈亮，心亮，唱～',
    ],
    [
      '早晨呀，陽光爬上窗台，我哋唱句早安歌？',
      '你唱「早晨」兩個字，我幫你拉長個尾音？',
      '哈哈，你把聲好似熱奶茶，暖笠笠！',
      '最後一句一齊唱——早晨，你好呀～',
    ],
    [
      '海風吹埋嚟喇，我哋唱首海浪歌好唔好？',
      '你唱一句「嘩啦嘩啦」，我跟住拍浪？',
      '靚呀，浪聲同你把聲夾到啱啱好！',
      '大結局一齊唱——嘩啦嘩啦，海闊天空～',
    ],
    [
      '出面落緊雨，我哋唱首滴滴答答嘅歌？',
      '你唱「滴滴答答」，我幫你數拍子？',
      '好聽呀，雨聲都好似跟住我哋和音！',
      '最後一齊唱——滴滴答答，雨後有彩虹～',
    ],
    [
      '今晚星星好靚，我哋唱首星空小夜曲？',
      '你唱「一閃一閃」，我輕輕和上面？',
      '哇，好似成個天都亮晒！',
      '一齊唱最後一句——一閃一閃，照亮我哋～',
    ],
    [
      '搭緊車定係行緊路？不如唱首旅程歌？',
      '你唱「慢慢行」，我幫你加啲拍子？',
      '好有畫面呀，好似窗邊風景一路退後！',
      '最後一齊唱——慢慢行，前面有風景～',
    ],
    [
      '煮緊嘢食？我哋唱首廚房歌好唔好？',
      '你唱「攪攪攪」，我幫你打拍子？',
      '香噴噴呀，連首歌都聞到味！',
      '一齊唱最後一句——攪攪攪，開飯喇～',
    ],
    [
      '月亮出咗嚟喇，唱首搖籃曲好唔好？',
      '你唱「月光光」，我慢慢同你襯低音？',
      '你把聲好溫柔，好似月光灑喺窗邊！',
      '最後細細聲一齊唱——月光光，瞓個好覺～',
    ],
    [
      '今日想同你唱首朋友歌，多謝你陪住我？',
      '你唱一句「多謝你」，我跟住接落去？',
      '有啲感動呀，朋友真係要一齊大聲唱！',
      '最後一齊唱——多謝你，朋友一齊行～',
    ],
  ],
  zh: [
    [
      '啦～啦～啦～，今天天氣這麼好，開心一點呀？',
      '你唱一句吧，我幫你和聲，好不好呀？',
      '啦啦啦～你那句比我好聽，再來一次呀？',
      '最後一句一起唱——預備，唱～',
    ],
    [
      '流行副歌來了——你接得住這句嗎？',
      '橋段交給你，我輕輕替你和聲，好嗎？',
      '好棒！這段和聲好亮——再來一次？',
      '大結局一起唱——燈亮，心亮，唱～',
    ],
    [
      '早晨呀，陽光爬上窗台，我們唱句早安歌？',
      '你唱「早晨」兩個字，我幫你拉長尾音？',
      '哈哈，你的聲音像熱奶茶，暖呼呼的！',
      '最後一句一起唱——早晨，你好呀～',
    ],
    [
      '海風吹過來了，我們唱首海浪歌好嗎？',
      '你唱一句「嘩啦嘩啦」，我跟著拍浪？',
      '好美，浪聲和你的聲音剛剛好！',
      '大結局一起唱——嘩啦嘩啦，海闊天空～',
    ],
    [
      '外面下著雨，我們唱首滴滴答答的歌？',
      '你唱「滴滴答答」，我幫你數拍子？',
      '好聽呀，雨聲也好像在跟我們和聲！',
      '最後一起唱——滴滴答答，雨後有彩虹～',
    ],
    [
      '今晚星星好美，我們唱首星空小夜曲？',
      '你唱「一閃一閃」，我輕輕和在上面？',
      '哇，好像整片天都亮起來了！',
      '一起唱最後一句——一閃一閃，照亮我們～',
    ],
    [
      '在搭車還是在走路？不如唱首旅程歌？',
      '你唱「慢慢走」，我幫你加點拍子？',
      '好有畫面，好像窗邊風景一路退後！',
      '最後一起唱——慢慢走，前面有風景～',
    ],
    [
      '在煮東西吃？我們唱首廚房歌好嗎？',
      '你唱「攪攪攪」，我幫你打拍子？',
      '香噴噴，連歌都聞到味道！',
      '一起唱最後一句——攪攪攪，開飯啦～',
    ],
    [
      '月亮出來了，唱首搖籃曲好嗎？',
      '你唱「月光光」，我慢慢替你襯低音？',
      '你的聲音好溫柔，像月光灑在窗邊！',
      '最後小聲一起唱——月光光，睡個好覺～',
    ],
    [
      '今天想跟你唱首朋友歌，謝謝你陪著我？',
      '你唱一句「謝謝你」，我接著唱下去？',
      '有點感動，朋友真的要一起大聲唱！',
      '最後一起唱——謝謝你，朋友一起走～',
    ],
  ],
  ja: [
    [
      'ら～ら～ら～、今日はいい天気、楽しくいこう？',
      '君の番だよ、僕がハモるから——ひとつどうぞ？',
      'ららら〜君の声、いい感じ！もういちど？',
      '最後は一緒に——せーの、ら〜〜！',
    ],
    [
      'ポップスのサビだよ——このフレーズ、受け取れる？',
      'ブリッジは君の番、僕がそっとハモるね？',
      'いいね！ハーモニーが光った——もう一回？',
      'ラストは一緒に——灯りも心も、ら〜〜！',
    ],
    [
      'おはよう、朝の光が窓に差し込むね。朝の歌を歌おう？',
      '君が「おはよう」って歌って、僕が続きをハモるね？',
      'いい声、温かいミルクみたい！',
      '最後は一緒に——おはよう、今日もいい日に〜',
    ],
    [
      '潮風が来たよ。波の歌を歌おうか？',
      '君が「ざぶんざぶん」って歌って、僕が波のリズムをとるね？',
      'いいね、波の音と君の声がぴったり！',
      '最後は一緒に——ざぶんざぶん、海は広いよ〜',
    ],
    [
      '外は雨だね。ぽつぽつ雨の歌を歌おう？',
      '君が「ぽつぽつ」って歌って、僕が拍子を数えるね？',
      'いいね、雨音もハモってるみたい！',
      '最後は一緒に——ぽつぽつ、雨上がりに虹だよ〜',
    ],
    [
      '今夜は星がきれい。星の子守唄を歌おう？',
      '君が「きらきら」って歌って、僕が上でハモるね？',
      'わあ、空いっぱいに光が広がったみたい！',
      '最後は一緒に——きらきら、僕らを照らして〜',
    ],
    [
      'おでかけ中？旅の歌を歌おうか？',
      '君が「ゆっくり」って歌って、僕が拍子を入れるね？',
      'いい眺め、窓の外の景色が流れていくみたい！',
      '最後は一緒に——ゆっくり、前には景色が待ってる〜',
    ],
    [
      'ごはん作り中？キッチンの歌を歌おう？',
      '君が「くるくる」って歌って、僕が拍子をとるね？',
      'いい匂い、歌からまで香ってきそう！',
      '最後は一緒に——くるくる、いただきます〜',
    ],
    [
      'お月さまが出たね。子守唄を歌おうか？',
      '君が「お月さま」って歌って、僕が低い音で支えるね？',
      'やさしい声、月あかりが窓辺に降りてくるみたい！',
      '最後は小さく一緒に——お月さま、いい夢見てね〜',
    ],
    [
      '今日は友達の歌を歌いたいな、一緒にいてくれてありがとう？',
      '君が「ありがとう」って歌って、僕が続きを歌うね？',
      'ちょっと感動、友達はやっぱり大きな声で歌おう！',
      '最後は一緒に——ありがとう、友達と歩いていこう〜',
    ],
  ],
  en: [
    [
      'La la la~ the sun is out, so let\'s wear a smile?',
      'Your line now — I\'ll harmonize behind you, ready?',
      'La la la~ you sound even better than me, one more?',
      'Last line together — and a one, and a two, sing~',
    ],
    [
      'Pop chorus rising — can you catch this hook with me?',
      'Your turn on the bridge, I\'ll echo you softly, yeah?',
      'Nice! That harmony glowed — one more sparkle pass?',
      'Finale together — lights up, hearts up, sing~',
    ],
    [
      'Morning light is on the windowsill — shall we sing a little wake-up song?',
      'You sing “good morning” and I will hum the harmony, okay?',
      'Nice voice — warm as a cup of tea!',
      'Last line together — good morning, hello to the day~',
    ],
    [
      'The sea breeze just arrived. How about a wave song?',
      'You sing “splash and sway” and I will keep the rhythm?',
      'Lovely — your voice and the waves are in step!',
      'Finale together — splash and sway, the sea is wide~',
    ],
    [
      'It is raining outside. Let us sing a pitter-patter song?',
      'You sing “pitter-patter” and I will count the beat?',
      'Pretty — even the rain sounds like harmony!',
      'Last line together — pitter-patter, a rainbow after the rain~',
    ],
    [
      'The stars are bright tonight. A little starry serenade?',
      'You sing “twinkle, twinkle” and I will float above it?',
      'Wow, it feels like the whole sky lit up!',
      'Finale together — twinkle, twinkle, shine on us~',
    ],
    [
      'Out on a journey? Let us sing a travelling song?',
      'You sing “slow and steady” and I will tap the beat?',
      'What a picture — like scenery sliding past the window!',
      'Last line together — slow and steady, something lovely ahead~',
    ],
    [
      'Cooking something? Shall we sing a kitchen song?',
      'You sing “stir, stir, stir” and I will keep time?',
      'Smells delicious — even the song is fragrant!',
      'Finale together — stir, stir, stir, time to eat~',
    ],
    [
      'The moon is up. How about a lullaby?',
      'You sing “moon so bright” and I will hold the low note?',
      'So gentle — like moonlight settling on the sill!',
      'Last line, soft together — moon so bright, sweet dreams tonight~',
    ],
    [
      'I feel like a friendship song today — thank you for staying with me?',
      'You sing “thank you” and I will carry the next line?',
      'A little misty-eyed — friends should sing out loud together!',
      'Finale together — thank you, friends walking side by side~',
    ],
  ],
};

/** deterministic duet pick — rotates by n */
export function pickDuet(lang: SongLang, n: number): string[] {
  const bank = DUETS[lang] ?? DUETS.en;
  return bank[Math.abs(n) % bank.length]!;
}
