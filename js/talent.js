/**
 * Charles' Bible - 달란트(Talent) & 퀘스트(Quest) & 커스터마이징 매니저
 * [일일/주간/업적 퀘스트, 달란트 경제, 4종 테스트 아이템, 착용 인벤토리]
 */

const TALENT_ITEMS = {
  'head_straw_hat': {
    id: 'head_straw_hat',
    slot: 'head',
    category: '머리',
    name: '귀여운 밀짚모자',
    price: 5,
    icon: '👒',
    desc: '따스한 햇살을 가려주는 시골 목장 밀짚모자'
  },
  'head_glasses': {
    id: 'head_glasses',
    slot: 'glasses',
    category: '몸통',
    name: '둥근 범생이 안경',
    price: 3,
    icon: '👓',
    desc: '성경을 열심히 연구하는 학구파 찰스 안경'
  },
  'hold_bible': {
    id: 'hold_bible',
    slot: 'hold',
    category: '몸통',
    name: '작은 성경책',
    price: 5,
    icon: '📖',
    desc: '찰스 품에 쏙 안긴 말씀 성경책'
  },
  'back_daisy_field': {
    id: 'back_daisy_field',
    slot: 'grass',
    category: '잔디',
    name: '피크닉 데이지 풀밭',
    price: 7,
    icon: '🌼',
    desc: '찰스 발밑에 화사하게 피어난 꽃 잔디'
  },

  // 🍂 가을 한정 컬렉션 6종 아이템
  'head_maple_beret': {
    id: 'head_maple_beret',
    slot: 'head',
    category: '머리',
    name: '단풍잎 베레모',
    price: 6,
    icon: '🍁',
    desc: '붉게 물든 단풍잎 포인트가 달린 가을 베레모'
  },
  'neck_acorn_scarf': {
    id: 'neck_acorn_scarf',
    slot: 'neck',
    category: '몸통',
    name: '도토리 니트 목도리',
    price: 8,
    icon: '🧣',
    desc: '포근하고 따뜻한 도토리 패턴 핸드메이드 니트 목도리'
  },
  'hold_autumn_lantern': {
    id: 'hold_autumn_lantern',
    slot: 'hold',
    category: '소품',
    name: '가을밤 랜턴',
    price: 7,
    icon: '🏮',
    desc: '어두운 가을밤을 은은하게 비추는 따뜻한 랜턴'
  },
  'hold_apple_basket': {
    id: 'hold_apple_basket',
    slot: 'hold',
    category: '소품',
    name: '꿀사과 바구니',
    price: 8,
    icon: '🍎',
    desc: '가을 수확의 기쁨을 담은 달콤한 꿀사과 바구니'
  },
  'side_autumn_pumpkin': {
    id: 'side_autumn_pumpkin',
    slot: 'side',
    category: '소품',
    name: '탐스러운 가을 단호박',
    price: 6,
    icon: '🎃',
    desc: '찰스 곁에 놓인 탐스럽고 둥글둥글한 가을 단호박'
  },
  'back_maple_carpet': {
    id: 'back_maple_carpet',
    slot: 'grass',
    category: '잔디',
    name: '황금빛 낙엽 카펫',
    price: 9,
    icon: '🍂',
    desc: '찰스 발밑에 곱게 깔린 황금빛 가을 낙엽 카펫'
  },

  // 🎸 청년부 찬양집회 스페셜 악기 & 소품 공식 컬렉션 (8종)
  'hold_worship_mic': {
    id: 'hold_worship_mic',
    slot: 'hold',
    category: '소품',
    name: '워십 보컬 마이크',
    price: 8,
    icon: '🎤',
    desc: '찰스가 오른손에 야무지게 쥐고 주를 향한 감사의 찬양을 드리는 보컬 마이크'
  },
  'side_vintage_stand_mic': {
    id: 'side_vintage_stand_mic',
    slot: 'side',
    category: '소품',
    name: '은빛 스탠드 마이크',
    price: 9,
    icon: '🎙️',
    desc: '찰스 앞에 세워져 은혜로운 찬양을 이끄는 프로페셔널 빈티지 스탠드 마이크'
  },
  'hold_praise_tambourine': {
    id: 'hold_praise_tambourine',
    slot: 'hold',
    category: '소품',
    name: '기쁨의 찬양 탬버린',
    price: 9,
    icon: '🪘',
    desc: '소고 치며 춤추어 주를 찬양할지어다! 기쁨의 리듬을 더하는 찬양 탬버린'
  },
  'side_worship_synth': {
    id: 'side_worship_synth',
    slot: 'side',
    category: '소품',
    name: '워십 건반 신디사이저',
    price: 12,
    icon: '🎹',
    desc: '찰스 곁에 놓여 영혼을 울리는 화음과 감동적인 멜로디를 수놓는 찬양 신디사이저'
  },
  'hold_acoustic_guitar': {
    id: 'hold_acoustic_guitar',
    slot: 'hold',
    category: '소품',
    name: '어쿠스틱 찬양 통기타',
    price: 12,
    icon: '🎸',
    desc: '가슴과 배 아래로 포근히 안고 주님의 선하심을 노래하는 따스한 허니우드 통기타'
  },
  'hold_electric_guitar': {
    id: 'hold_electric_guitar',
    slot: 'hold',
    category: '소품',
    name: '워십 일렉 기타',
    price: 12,
    icon: '🎸',
    desc: '살아계신 주를 힘차게 찬양하는 날렵하고 귀여운 캔디 레드 워십 일렉 기타'
  },
  'head_worship_headphones': {
    id: 'head_worship_headphones',
    slot: 'head',
    category: '머리',
    name: '프로 모니터링 헤드폰',
    price: 10,
    icon: '🎧',
    desc: '찰스의 머리와 귀를 넉넉하고 편안하게 감싸주며 찬양의 화음을 모니터링하는 전문 헤드폰'
  },
  'back_melody_aura': {
    id: 'back_melody_aura',
    slot: 'back',
    category: '이펙트',
    name: '찬양의 멜로디 음표 아우라',
    price: 20,
    icon: '🎵',
    desc: '성도들의 뜨거운 찬양 소리가 천상의 화음으로 넓게 울려 퍼지는 다채로운 찬양 음표 아우라'
  },

  // ❄️ 겨울 & 말씀 신규 컬렉션 (10종)
  'head_santa_hat': {
    id: 'head_santa_hat',
    slot: 'head',
    category: '머리',
    name: '산타 모자',
    price: 8,
    icon: '🎅',
    desc: '성탄의 기쁨을 전하는 따뜻한 붉은 털모자와 하얀 방울'
  },
  'head_snow_earmuffs': {
    id: 'head_snow_earmuffs',
    slot: 'head',
    category: '머리',
    name: '포근한 눈꽃 귀도리',
    price: 8,
    icon: '🎧',
    desc: '겨울 칼바람에도 찰스의 귀를 따스하게 보호해주는 털 귀도리'
  },
  'neck_winter_muffler': {
    id: 'neck_winter_muffler',
    slot: 'neck',
    category: '몸통',
    name: '빨간 체크 방울 목도리',
    price: 8,
    icon: '🧣',
    desc: '찰스의 목둘레를 따스하게 감싸주는 크리스마스 레드 체크 패턴 목도리'
  },
  'hold_hot_cocoa': {
    id: 'hold_hot_cocoa',
    slot: 'hold',
    category: '소품',
    name: '김 솔솔 핫초코 머그잔',
    price: 9,
    icon: '☕',
    desc: '얼어붙은 몸과 마음을 녹여주는 달콤하고 따뜻한 핫초코'
  },
  'side_blessing_giftbox': {
    id: 'side_blessing_giftbox',
    slot: 'side',
    category: '소품',
    name: '선물상자',
    price: 7,
    icon: '🎁',
    desc: '하늘로부터 내려오는 온갖 좋은 은사와 온전한 선물의 상자'
  },
  'side_winter_snowman': {
    id: 'side_winter_snowman',
    slot: 'side',
    category: '소품',
    name: '찰스 꼬마 눈사람',
    price: 10,
    icon: '⛄',
    desc: '찰스를 쏙 빼닮아 방긋 웃고 있는 깜찍한 아기 눈사람'
  },
  'back_snow_carpet': {
    id: 'back_snow_carpet',
    slot: 'grass',
    category: '잔디',
    name: '소복소복 흰 눈밭 카펫',
    price: 10,
    icon: '❄️',
    desc: '찰스의 발걸음마다 뽀드득 맑은 소리가 나는 깨끗하고 포근한 눈밭'
  },
  'back_snow_fall': {
    id: 'back_snow_fall',
    slot: 'back',
    category: '이펙트',
    name: '찰스에도 눈이와요',
    price: 15,
    icon: '❄️',
    desc: '말씀을 사모하는 찰스 위로 가늘고 섬세한 은혜의 눈꽃 결정들이 소복이 내려앉아요'
  },
  'hold_five_loaves': {
    id: 'hold_five_loaves',
    slot: 'hold',
    category: '소품',
    name: '오병이어 바구니',
    price: 5,
    icon: '🐟',
    desc: '감사와 나눔의 기적이 일어나는 풍성한 오병이어 바구니'
  },
  'side_honey_jar': {
    id: 'side_honey_jar',
    slot: 'side',
    category: '소품',
    name: '달콤한 꿀단지',
    price: 5,
    icon: '🍯',
    desc: '주의 말씀의 맛이 내게 어찌 그리 단지요 꿀보다 더 다나이다 (시 119:103)'
  },

  // 🎶 찬양집회 스페셜 컬렉션 머리 위 배너 13종 (특별 이벤트 전용 - 상점 비노출)
  'banner_living_hope': {
    id: 'banner_living_hope',
    slot: 'banner',
    category: '배너',
    name: '산 소망 배너',
    songTitle: '주 예수 나의 산 소망',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '✝️',
    themeColor: '#38bdf8',
    desc: '주 예수 나의 산 소망 - 하늘빛 은혜의 머리 위 응원 배너'
  },
  'banner_king_god': {
    id: 'banner_king_god',
    slot: 'banner',
    category: '배너',
    name: '왕이신 하나님 배너',
    songTitle: '왕이신 하나님',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '👑',
    themeColor: '#eab308',
    desc: '왕이신 하나님 - 눈부신 영광의 골드 머리 위 배너'
  },
  'banner_thank_god': {
    id: 'banner_thank_god',
    slot: 'banner',
    category: '배너',
    name: 'I Thank God 배너',
    songTitle: 'I Thank God',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🔥',
    themeColor: '#f97316',
    desc: 'I Thank God - 감사의 기쁨이 타오르는 비비드 오렌지 배너'
  },
  'banner_rock_ages': {
    id: 'banner_rock_ages',
    slot: 'banner',
    category: '배너',
    name: '만세반석 배너',
    songTitle: '만세반석',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🪨',
    themeColor: '#b45309',
    desc: '만세반석 - 든든하고 견고한 반석 앰버 브라운 배너'
  },
  'banner_only_jesus': {
    id: 'banner_only_jesus',
    slot: 'banner',
    category: '배너',
    name: '오직 예수 배너',
    songTitle: '오직 예수',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '✝️',
    themeColor: '#2563eb',
    desc: '오직 예수 - 순결한 화이트 & 코발트 블루 배너'
  },
  'banner_whisper_love': {
    id: 'banner_whisper_love',
    slot: 'banner',
    category: '배너',
    name: '사랑의 음성 배너',
    songTitle: '사랑한다 말하시네',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '💖',
    themeColor: '#ec4899',
    desc: '사랑한다 말하시네 - 포근하고 따뜻한 로즈 핑크 하트 배너'
  },
  'banner_joyful_devotion': {
    id: 'banner_joyful_devotion',
    slot: 'banner',
    category: '기간한정 이벤트',
    name: '헌신의 배너',
    songTitle: '즐거운 헌신',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '📜',
    themeColor: '#d97706',
    desc: '기쁨과 자원함으로 주님께 드리는 향기로운 제사, 펼쳐진 성경 두루마리 형태의 헌신의 배너'
  },
  'side_church_glow_full_left': {
    id: 'side_church_glow_full_left',
    slot: 'side',
    category: '기간한정 이벤트',
    name: '포켓 서원경',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '⛪',
    themeColor: '#0284c7',
    desc: '찰스 왼편에 다정하게 서 있으며, 서원경교회 종탑 십자가에서 따스한 은혜의 황금빛 광채가 쏟아져 내리는 기간한정 특별 아이템'
  },
  'banner_all_my_possession': {
    id: 'banner_all_my_possession',
    slot: 'banner',
    category: '배너',
    name: '온 맘 다해 배너',
    songTitle: '나의 모습 나의 소유',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🤲',
    themeColor: '#10b981',
    desc: '나의 모습 나의 소유 - 전심으로 주를 찬양하는 에메랄드 배너'
  },
  'banner_love_more': {
    id: 'banner_love_more',
    slot: 'banner',
    category: '배너',
    name: '주 사랑 배너',
    songTitle: '우리가 주를 더욱 사랑하고',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '💕',
    themeColor: '#f43f5e',
    desc: '우리가 주를 더욱 사랑하고 - 사랑이 넘치는 코랄 마젠타 배너'
  },
  'banner_rejoice_lord': {
    id: 'banner_rejoice_lord',
    slot: 'banner',
    category: '배너',
    name: '기쁨의 찬양 배너',
    songTitle: '주안에서 기뻐해',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🎵',
    themeColor: '#facc15',
    desc: '주안에서 기뻐해 - 햇살처럼 밝고 싱그러운 레몬 옐로우 배너'
  },
  'banner_i_am_free': {
    id: 'banner_i_am_free',
    slot: 'banner',
    category: '배너',
    name: '자유의 날개 배너',
    songTitle: '나는 자유해',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🕊️',
    themeColor: '#06b6d4',
    desc: '나는 자유해 - 주 안에서 참 자유를 누리는 청량 터콰이즈 배너'
  },
  'banner_glory_halle': {
    id: 'banner_glory_halle',
    slot: 'banner',
    category: '배너',
    name: '영광 할렐루야 배너',
    songTitle: '영광 할렐루야',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '✨',
    themeColor: '#8b5cf6',
    desc: '영광 할렐루야 - 거룩한 보좌를 비추는 바이올렛 퍼플 배너'
  },
  'banner_the_truth': {
    id: 'banner_the_truth',
    slot: 'banner',
    category: '배너',
    name: '진리의 등불 배너',
    songTitle: '진리',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '📖',
    themeColor: '#4f46e5',
    desc: '진리 - 내 발의 등이요 길의 빛이 되는 딥 인디고 배너'
  },
  'banner_reason_life': {
    id: 'banner_reason_life',
    slot: 'banner',
    category: '배너',
    name: '내 삶의 이유 배너',
    songTitle: '내 삶의 이유라',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🌿',
    themeColor: '#84cc16',
    desc: '내 삶의 이유라 - 오직 주만 따르기로 결단하는 올리브 라벤더 배너'
  },

  // 🎄 2026 크리스마스 특별 이벤트: 나만의 커스텀 크리스마스 트리 (기간한정 이벤트 전용 - 상점 비노출)
  'back_my_christmas_tree': {
    id: 'back_my_christmas_tree',
    slot: 'back',
    category: '기간한정 이벤트',
    name: '나만의 크리스마스 트리',
    price: 0,
    inShop: false,
    isEventReward: true,
    icon: '🎄',
    themeColor: '#16a34a',
    desc: '성경 통독으로 키우고 친구 응원으로 직접 꾸민 세상에 단 하나뿐인 나만의 크리스마스 트리'
  }
};

const CHRISTMAS_EVENT_CONFIG = {
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  stageThresholds: [0, 5, 12, 22, 35], // 1단계:0장, 2단계:5장, 3단계:12장, 4단계:22장, 5단계:35장
  slotCountsByStage: [0, 2, 4, 6, 8],
  dailyCheerCap: 3,
  chaptersPerBonusPoint: 10
};

// 💌 서로 말씀 보내기 편지지 테마 7종 (기본 무료 + 감성 4종 1달란트 + 겨울 스페셜 2종 2달란트 공식 출시!)
const VERSE_CARD_THEMES = {
  default: {
    id: 'default',
    name: '클래식 도트 편지지',
    icon: '✉️',
    cost: 0,
    tier: 'free',
    released: true,
    desc: '언제든 무료로 보낼 수 있는 클래식 양피지 도트 편지지'
  },
  sunlight: {
    id: 'sunlight',
    name: '따스한 햇살',
    icon: '🌅',
    cost: 1,
    tier: 'standard',
    released: true,
    desc: '아침 햇살 도트 일러스트와 앤틱 골드 픽셀 프레임 편지지'
  },
  pasture: {
    id: 'pasture',
    name: '푸른 초장',
    icon: '🌿',
    cost: 1,
    tier: 'standard',
    released: true,
    desc: '데이지 꽃밭과 꼬마 양 찰스 도트 풍경이 담긴 목장 편지지'
  },
  starlight: {
    id: 'starlight',
    name: '베들레헴 밤하늘',
    icon: '🌌',
    cost: 1,
    tier: 'standard',
    released: true,
    desc: '초승달과 반짝이는 베들레헴 도트 별빛 밤하늘 편지지'
  },
  blossom: {
    id: 'blossom',
    name: '은혜의 봄빛',
    icon: '🌸',
    cost: 1,
    tier: 'standard',
    released: true,
    desc: '도트 벚꽃과 흩날리는 꽃잎이 어우러진 로즈 파스텔 편지지'
  },
  christmas: {
    id: 'christmas',
    name: '메리 성탄절 카드',
    icon: '🎄',
    cost: 2,
    tier: 'special',
    released: true,
    desc: '레드·그린 픽셀 체크 프레임과 4면 줄 전구가 반짝이는 성탄 엽서'
  },
  snowfall: {
    id: 'snowfall',
    name: '눈 내리는 편지지',
    icon: '❄️',
    cost: 2,
    tier: 'special',
    released: true,
    desc: '편지지를 펼치면 설원 위로 도트 눈송이가 사뿐사뿐 내리는 특별 편지지'
  }
};

const TalentService = {
  // 현재 유저 키 헬퍼
  getUserKey(key) {
    if (typeof StorageService !== 'undefined' && StorageService.getUserKey) {
      return StorageService.getUserKey(key);
    }
    const uid = (typeof StorageService !== 'undefined' && StorageService.getCurrentUserId) ? StorageService.getCurrentUserId() : 'guest';
    return `charles_user_${uid}_${key}`;
  },

  // 최소 보장 달란트 계산 (수령한 퀘스트 총 보상 - 구매한 아이템 총 가격)
  getExpectedMinTalents() {
    try {
      let minEarned = 0;

      // 🎁 신규 유저 웰컴 이벤트 (10 달란트) 보장
      const welcomeClaimed = localStorage.getItem(this.getUserKey('welcome_event_claimed'));
      if (welcomeClaimed === 'true') {
        minEarned += 10;
      }

      const claimsStr = localStorage.getItem(this.getUserKey('quest_claims'));
      const claims = claimsStr ? JSON.parse(claimsStr) : {};
      if (claims.daily_login) minEarned += 1;
      if (claims.daily_read_3) minEarned += 1;
      if (claims.weekly_streak_cycle) minEarned += Math.max(0, parseInt(claims.weekly_streak_cycle, 10) || 0);
      if (claims.achieve_nt_first_talent_claimed || (claims.achieve_nt_complete && (!claims.bible_cycle || Number(claims.bible_cycle) === 1))) {
        minEarned += 100;
      }

      // 가을 특별 이벤트 미션 보상 반영
      if (claims.event_autumn_15 || claims.event_autumn_read_15) minEarned += 3;
      for (const k in claims) {
        if (!claims[k]) continue;
        if (k.startsWith('event_autumn_morning_')) minEarned += 1;
        else if (k.startsWith('event_autumn_night_')) minEarned += 1;
      }

      const invStr = localStorage.getItem(this.getUserKey('inventory'));
      const inv = invStr ? JSON.parse(invStr) : [];
      let spent = 0;
      if (Array.isArray(inv)) {
        for (const itemId of inv) {
          if (TALENT_ITEMS[itemId] && TALENT_ITEMS[itemId].price) {
            spent += TALENT_ITEMS[itemId].price;
          }
        }
      }

      // 말씀 편지지 테마 발송에 정상 소모된 달란트도 차감 반영
      if (claims.verse_card_spent_talents) {
        spent += Math.max(0, parseInt(claims.verse_card_spent_talents, 10) || 0);
      }

      return Math.max(0, minEarned - spent);
    } catch (e) {
      return 0;
    }
  },

  // ==================== 1. 달란트 잔액 ====================
  getTalents() {
    try {
      const val = localStorage.getItem(this.getUserKey('talents'));
      let talents = val !== null ? Math.max(0, parseInt(val, 10) || 0) : 0;

      // 퀘스트 수령 보상 유실 방지 자동 보정 (Self-Healing)
      const minExpected = this.getExpectedMinTalents();
      if (talents < minExpected) {
        console.warn(`🪙 [Talent Self-Healing] 달란트 유실 감지 (${talents} < 최소보장 ${minExpected}). 정상 복구합니다.`);
        talents = minExpected;
        localStorage.setItem(this.getUserKey('talents'), String(talents));
        localStorage.setItem(this.getUserKey('talents_updated_at'), new Date().toISOString());
        if (typeof StorageService !== 'undefined' && StorageService.scheduleCloudSync) {
          StorageService.scheduleCloudSync();
        }
      }

      return talents;
    } catch (e) {
      return 0;
    }
  },

  setTalents(amount) {
    const safeAmount = Math.max(0, parseInt(amount, 10) || 0);
    localStorage.setItem(this.getUserKey('talents'), String(safeAmount));
    localStorage.setItem(this.getUserKey('talents_updated_at'), new Date().toISOString());
    if (typeof StorageService !== 'undefined' && StorageService.scheduleCloudSync) {
      StorageService.scheduleCloudSync();
    }
    return safeAmount;
  },

  addTalents(amount) {
    const cur = this.getTalents();
    const next = cur + Math.max(0, parseInt(amount, 10) || 0);
    this.setTalents(next);
    return next;
  },

  spendTalents(amount) {
    const cur = this.getTalents();
    const cost = Math.max(0, parseInt(amount, 10) || 0);
    if (cur < cost) return false;
    this.setTalents(cur - cost);
    return true;
  },

  // ==================== 2. 인벤토리 및 착용 ====================
  // 🛡️ 찬양집회 응원 배너 안전 보존 관리자 (배너 자동 유실 방지 및 보존)
  cleanupBannerItems() {
    // 찬양 배너는 찬양집회 정규 이벤트 리워드로 영구 보존됩니다.
    // 어떠한 경우에도 정당하게 획득한 배너를 자동 회수하거나 삭제하지 않습니다.
    return false;
  },

  getInventory() {
    try {
      const data = localStorage.getItem(this.getUserKey('inventory'));
      const list = data ? JSON.parse(data) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  },

  saveInventory(list) {
    const safeList = Array.isArray(list) ? list : [];
    localStorage.setItem(this.getUserKey('inventory'), JSON.stringify(safeList));
    localStorage.setItem(this.getUserKey('talents_updated_at'), new Date().toISOString());
    if (typeof StorageService !== 'undefined' && StorageService.scheduleCloudSync) {
      StorageService.scheduleCloudSync();
    }
  },

  hasItem(itemId) {
    if (!itemId) return false;
    return this.getInventory().includes(itemId);
  },

  buyItem(itemId) {
    const item = TALENT_ITEMS[itemId];
    if (!item) return { success: false, error: '존재하지 않는 아이템입니다.' };
    if (item.inShop === false || item.slot === 'banner' || String(itemId).startsWith('banner_')) {
      return { success: false, error: '상점에서 구매할 수 없는 특별 이벤트 전용 아이템입니다.' };
    }
    if (this.hasItem(itemId)) return { success: false, error: '이미 보유한 아이템입니다.' };
    
    if (!this.spendTalents(item.price)) {
      return { success: false, error: `달란트가 부족합니다. (필요: ${item.price} 달란트)` };
    }

    const inv = this.getInventory();
    inv.push(itemId);
    this.saveInventory(inv);

    // 구매 후 자동 착용
    this.equipItem(itemId);

    // 구매 즉시 클라우드에 인벤토리 및 잔액 확정 전송
    if (typeof StorageService !== 'undefined' && StorageService.saveToCloud) {
      StorageService.saveToCloud();
    }

    return { success: true, item };
  },

  getEquipped() {
    try {
      const data = localStorage.getItem(this.getUserKey('equipped'));
      const equipped = data ? JSON.parse(data) : {};
      
      // 하위 호환성 마이그레이션 (이전 데이터 정규화)
      if (equipped.head === 'head_glasses' && !equipped.glasses) {
        equipped.glasses = 'head_glasses';
        equipped.head = null;
      }
      if (equipped.hold && String(equipped.hold).startsWith('banner_')) {
        if (!equipped.banner) equipped.banner = equipped.hold;
        equipped.hold = null;
      }
      if (equipped.back && !equipped.grass && TALENT_ITEMS[equipped.back] && TALENT_ITEMS[equipped.back].slot === 'grass') {
        equipped.grass = equipped.back;
        equipped.back = null;
      }

      // 찬양집회 배너는 착용 중일 때만 유지 (해제된 경우 강제 재착용하지 않음)
      const validBanner = (equipped.banner && String(equipped.banner).startsWith('banner_')) ? equipped.banner : null;

      // 인벤토리에 배너가 보유되어 있다면 로컬 투표 상태 안전 자가치유 보존
      const inv = this.getInventory();
      const ownedBanner = inv.find(id => String(id).startsWith('banner_'));
      if (ownedBanner) {
        const uid = (typeof StorageService !== 'undefined') ? StorageService.getCurrentUserId() : 'guest';
        if (uid && uid !== 'guest' && !localStorage.getItem(`charles_praise_voted_${uid}`)) {
          try {
            localStorage.setItem(`charles_praise_voted_${uid}`, JSON.stringify({
              bannerId: ownedBanner,
              votedAt: new Date().toISOString()
            }));
          } catch (e) {}
        }
      }

      const resolvedGrass = (equipped.grass && (!TALENT_ITEMS[equipped.grass] || TALENT_ITEMS[equipped.grass].slot === 'grass'))
        ? equipped.grass
        : null;
      const resolvedBack = (equipped.back && (!TALENT_ITEMS[equipped.back] || TALENT_ITEMS[equipped.back].slot === 'back'))
        ? equipped.back
        : ((equipped.grass && TALENT_ITEMS[equipped.grass] && TALENT_ITEMS[equipped.grass].slot === 'back') ? equipped.grass : null);

      return {
        head: equipped.head || null,
        glasses: equipped.glasses || null,
        neck: equipped.neck || null,
        hold: equipped.hold || null,
        side: equipped.side || null,
        banner: validBanner,
        grass: resolvedGrass,
        back: resolvedBack
      };
    } catch (e) {
      return { head: null, glasses: null, neck: null, hold: null, side: null, banner: null, grass: null, back: null };
    }
  },

  saveEquipped(equipped) {
    const cleanEquipped = { ...(equipped || {}) };
    localStorage.setItem(this.getUserKey('equipped'), JSON.stringify(cleanEquipped));
    localStorage.setItem(this.getUserKey('talents_updated_at'), new Date().toISOString());
    // 착용 상태 변경 즉시 클라우드에 확정 동기화 (기기 간 즉시 반영 & 롤백 방지)
    if (typeof StorageService !== 'undefined' && StorageService.saveToCloud) {
      StorageService.saveToCloud();
    }
  },

  equipItem(itemId) {
    const item = TALENT_ITEMS[itemId];
    if (!item || !this.hasItem(itemId)) return false;
    const equipped = this.getEquipped();
    equipped[item.slot] = itemId;
    if (item.slot === 'glasses' && equipped.head === 'head_glasses') {
      equipped.head = null;
    }
    this.saveEquipped(equipped);
    return true;
  },

  // 특정 아이템 ID를 모든 슬롯 및 레거시 키에서 완벽하게 해제
  unequipItem(itemId) {
    if (!itemId) return false;
    const item = TALENT_ITEMS[itemId];
    const equipped = this.getEquipped();
    let changed = false;

    // 1. 모든 표준 슬롯 순회 검사 및 해제
    const allSlots = ['head', 'glasses', 'neck', 'hold', 'side', 'banner', 'grass', 'back'];
    for (const slot of allSlots) {
      if (equipped[slot] === itemId) {
        equipped[slot] = null;
        changed = true;
      }
    }

    // 2. 특수 양방향 매핑 슬롯 해제
    if (item && item.slot) {
      if (equipped[item.slot] === itemId) {
        equipped[item.slot] = null;
        changed = true;
      }
      if (item.slot === 'grass' || item.slot === 'back') {
        if (equipped.grass === itemId) { equipped.grass = null; changed = true; }
        if (equipped.back === itemId) { equipped.back = null; changed = true; }
      }
      if (item.slot === 'glasses') {
        if (equipped.glasses === itemId) { equipped.glasses = null; changed = true; }
        if (equipped.head === itemId) { equipped.head = null; changed = true; }
      }
      if (item.slot === 'banner') {
        if (equipped.banner === itemId) { equipped.banner = null; changed = true; }
        if (equipped.hold === itemId) { equipped.hold = null; changed = true; }
      }
    }

    // 3. 레거시 boolean 또는 body 키 정화
    if (equipped[itemId] !== undefined) {
      delete equipped[itemId];
      changed = true;
    }
    if (equipped.body === itemId) {
      delete equipped.body;
      changed = true;
    }

    if (changed) {
      this.saveEquipped(equipped);
      return true;
    }
    return false;
  },

  unequipSlot(slot) {
    const equipped = this.getEquipped();
    let changed = false;

    if (equipped[slot]) {
      equipped[slot] = null;
      changed = true;
    }
    if (slot === 'grass' || slot === 'back') {
      if (equipped.grass) { equipped.grass = null; changed = true; }
      if (equipped.back) { equipped.back = null; changed = true; }
    }
    if (slot === 'glasses' && equipped.head === 'head_glasses') {
      equipped.head = null;
      changed = true;
    }
    if (slot === 'head' && equipped.glasses === 'head_glasses') {
      equipped.glasses = null;
      changed = true;
    }
    if (slot === 'banner') {
      if (equipped.banner) { equipped.banner = null; changed = true; }
      if (equipped.hold && String(equipped.hold).startsWith('banner_')) {
        equipped.hold = null;
        changed = true;
      }
    }

    if (changed) {
      this.saveEquipped(equipped);
      return true;
    }
    return false;
  },

  isEquipped(itemId) {
    if (!itemId) return false;
    const equipped = this.getEquipped();
    for (const key of Object.keys(equipped)) {
      if (equipped[key] === itemId) return true;
    }
    const item = TALENT_ITEMS[itemId];
    if (!item) return false;
    return equipped[item.slot] === itemId ||
      (itemId === 'head_glasses' && (equipped.glasses === itemId || equipped.head === itemId)) ||
      (itemId === 'back_daisy_field' && (equipped.grass === itemId || equipped.back === itemId)) ||
      (item.slot === 'back' && (equipped.back === itemId || equipped.grass === itemId)) ||
      (item.slot === 'grass' && (equipped.grass === itemId || equipped.back === itemId)) ||
      (item.slot === 'banner' && (equipped.banner === itemId || equipped.hold === itemId));
  },

  // ==================== 3. 퀘스트 수령 내역 관리 ====================
  getClaimedRecord() {
    try {
      const data = localStorage.getItem(this.getUserKey('quest_claims'));
      return data ? JSON.parse(data) : {};
    } catch (e) {
      return {};
    }
  },

  saveClaimedRecord(rec) {
    localStorage.setItem(this.getUserKey('quest_claims'), JSON.stringify(rec || {}));
    localStorage.setItem(this.getUserKey('talents_updated_at'), new Date().toISOString());
    if (typeof StorageService !== 'undefined' && StorageService.scheduleCloudSync) {
      StorageService.scheduleCloudSync();
    }
  },

  // ==================== [가을 특별 이벤트 미션 기본 정의 & 원격 동기화] ====================
  DEFAULT_EVENT_MISSIONS: [
    {
      id: 'event_today_limited_item',
      category: '[🎁 오늘 하루 특별 기간한정 이벤트]',
      subtitle: '오늘 자정(24:00)까지만 참여할 수 있는 깜짝 선물!',
      title: '말씀 1장 읽고 기간한정 아이템 받기!',
      desc: '오늘 말씀 1장 이상 통독 시 [헌신의 배너]와 [포켓 서원경] 선물!',
      icon: '🎁',
      reward: 1, // 달란트 1개 보너스
      reward_items: ['banner_joyful_devotion', 'side_church_glow_full_left'],
      mission_type: 'once',
      rule_type: 'daily_count_1',
      target_count: 1,
      unit: '장',
      start_date: '2026-11-15',
      end_date: '2026-11-15',
      is_active: true,
      display_order: 0
    },
    {
      id: 'event_autumn_15',
      category: '[가을,,,단풍,,,그리고 성경통독,,,]',
      subtitle: '가을은 독서의 계절이 아니라 성경통독의 계절~',
      title: '도전! 성경읽기!!',
      desc: '하루에 15장 이상 읽으면 달란트 3개 (계정당 한번)',
      icon: '🍁',
      reward: 3,
      mission_type: 'once',
      rule_type: 'daily_count_15',
      target_count: 15,
      unit: '장',
      start_date: '2026-10-08',
      end_date: '2026-11-15',
      is_active: true,
      display_order: 1
    },
    {
      id: 'event_autumn_morning',
      category: '[가을,,,단풍,,,그리고 성경통독,,,]',
      subtitle: '가을은 독서의 계절이 아니라 성경통독의 계절~',
      title: '하루의 시작을 말씀과 함께!',
      desc: '오전시간 (오전5시~오전11시)에 1장이상 읽으면 달란트 1개 (매일 반복)',
      icon: '🌅',
      reward: 1,
      mission_type: 'daily',
      rule_type: 'time_morning',
      target_count: 1,
      unit: '장',
      start_date: '2026-10-08',
      end_date: '2026-11-15',
      is_active: true,
      display_order: 2
    },
    {
      id: 'event_autumn_night',
      category: '[가을,,,단풍,,,그리고 성경통독,,,]',
      subtitle: '가을은 독서의 계절이 아니라 성경통독의 계절~',
      title: '고된 하루를 보내고~',
      desc: '저녁시간 (오후9시~밤12시)에 1장이상 읽으면 달란트 1개 (매일 반복)',
      icon: '🌙',
      reward: 1,
      mission_type: 'daily',
      rule_type: 'time_night',
      target_count: 1,
      unit: '장',
      start_date: '2026-10-08',
      end_date: '2026-11-15',
      is_active: true,
      display_order: 3
    }
  ],

  _cachedEventMissions: null,

  // Supabase 원격 테이블에서 이벤트 미션 동적 로드 (미존재 시 자동 Fallback)
  async fetchEventMissions() {
    if (this._cachedEventMissions && this._cachedEventMissions.length > 0) {
      return this._cachedEventMissions;
    }
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('event_missions')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0) {
          this._cachedEventMissions = data.map(item => {
            let title = item.title;
            if (item.id === 'event_autumn_night' || (title && (title.includes('고된') || title.includes('하룰')))) {
              title = '고된 하루를 보내고~';
            }
            let category = item.category;
            let subtitle = item.subtitle;
            if (!category || category.includes('독서의 계절')) {
              category = '[가을,,,단풍,,,그리고 성경통독,,,]';
            }
            if (!subtitle || subtitle.includes('가을,')) {
              subtitle = '가을은 독서의 계절이 아니라 성경통독의 계절~';
            }

            return {
              id: item.id,
              category: category,
              subtitle: subtitle,
              title: title,
              desc: item.description,
              icon: item.icon || '🍁',
              reward: Number(item.reward) || 1,
              reward_items: Array.isArray(item.reward_items) ? item.reward_items : undefined,
              mission_type: item.mission_type || 'daily',
              rule_type: item.rule_type,
              target_count: Number(item.target_count) || 1,
              unit: item.unit || '장',
              start_date: item.start_date || '2026-10-08',
              end_date: item.end_date || '2026-11-15',
              is_active: item.is_active !== false,
              display_order: Number(item.display_order) || 1
            };
          });

          // 원격 DB에 아직 등록되지 않은 코드 내장 특별 이벤트 미션(예: 오늘 하루 기간한정 이벤트) 병합 보존
          const remoteIds = new Set(this._cachedEventMissions.map(m => m.id));
          for (const defMission of this.DEFAULT_EVENT_MISSIONS) {
            if (!remoteIds.has(defMission.id)) {
              this._cachedEventMissions.push({ ...defMission });
            }
          }
          this._cachedEventMissions.sort((a, b) => (a.display_order ?? 99) - (b.display_order ?? 99));

          return this._cachedEventMissions;
        }
      } catch (e) {
        // 조용히 fallback
      }
    }
    this._cachedEventMissions = [...this.DEFAULT_EVENT_MISSIONS];
    return this._cachedEventMissions;
  },

  getEventMissions() {
    return this._cachedEventMissions || this.DEFAULT_EVENT_MISSIONS;
  },

  // 타임스탬프가 한국 표준시(KST) 기준 startHour <= hour < endHour 범위인지 판정
  isKstHourInRange(isoTimestamp, startHour, endHour) {
    if (!isoTimestamp) return false;
    try {
      const d = new Date(isoTimestamp);
      if (isNaN(d.getTime())) return false;
      // UTC + 9 시간 계산
      const kstHour = (d.getUTCHours() + 9) % 24;
      return kstHour >= startHour && kstHour < endHour;
    } catch (e) {
      return false;
    }
  },

  // ==================== 3-1. 트로피 & 뱃지 진열장 조회 ====================
  getTrophyShowcase() {
    const claims = this.getClaimedRecord();
    const todayStr = (typeof StorageService !== 'undefined' && StorageService.getTodayDateStr)
      ? StorageService.getTodayDateStr()
      : new Date().toISOString().slice(0, 10);
    const currentCycle = (typeof StorageService !== 'undefined' && StorageService.getBibleCycle)
      ? StorageService.getBibleCycle()
      : Math.max(1, parseInt(claims.bible_cycle || '1', 10));
    const stats = (typeof StorageService !== 'undefined' && StorageService.getStats)
      ? StorageService.getStats()
      : { ntRead: 0, otRead: 0, totalRead: 0 };

    const list = Array.isArray(claims.trophies) ? [...claims.trophies] : [];
    const seen = new Set(list.map(t => `${t.type}_${t.cycle || 1}`));
    let changed = false;

    const ensureTrophy = (type, cycleNum, dateStr) => {
      const k = `${type}_${cycleNum}`;
      if (!seen.has(k)) {
        list.push({ type, cycle: cycleNum, date: dateStr });
        seen.add(k);
        changed = true;
      }
    };

    // 기존 1독 신약 완독자 자동 뱃지 승계
    if (claims.achieve_nt_complete && currentCycle === 1) {
      ensureTrophy('nt_badge', 1, claims.achieve_nt_claimed_at || todayStr);
    }

    // 현재 회독 실시간 달성 체크 (퀘스트 수령 없이도 완독 즉시 진열장 자동 등재)
    if ((stats.ntRead || 0) >= 260) {
      ensureTrophy('nt_badge', currentCycle, todayStr);
    }
    if ((stats.otRead || 0) >= 929) {
      ensureTrophy('ot_badge', currentCycle, todayStr);
    }
    if ((stats.totalRead || 0) >= 1189) {
      ensureTrophy('bible_trophy', currentCycle, todayStr);
    }

    if (changed) {
      claims.trophies = list;
      this.saveClaimedRecord(claims);
    }

    const bibleTrophies = list.filter(t => t.type === 'bible_trophy').sort((a, b) => (a.cycle || 1) - (b.cycle || 1));
    const ntBadges = list.filter(t => t.type === 'nt_badge').sort((a, b) => (a.cycle || 1) - (b.cycle || 1));
    const otBadges = list.filter(t => t.type === 'ot_badge').sort((a, b) => (a.cycle || 1) - (b.cycle || 1));

    return {
      currentCycle,
      all: list,
      bibleTrophies,
      ntBadges,
      otBadges
    };
  },

  // ==================== 4. 퀘스트 목록 및 달성도 계산 ====================
  getQuestsList() {
    const todayStr = (typeof StorageService !== 'undefined' && StorageService.getTodayDateStr) 
      ? StorageService.getTodayDateStr() 
      : new Date().toISOString().slice(0, 10);
    
    const todayRead = (typeof StorageService !== 'undefined' && StorageService.getTodayReadCount) 
      ? StorageService.getTodayReadCount() 
      : 0;

    const streak = (typeof StorageService !== 'undefined' && StorageService.getStreakInfo) 
      ? StorageService.getStreakInfo() 
      : { count: 0 };
    const streakCount = streak.count || 0;

    const stats = (typeof StorageService !== 'undefined' && StorageService.getStats) 
      ? StorageService.getStats() 
      : { ntRead: 0, otRead: 0, totalRead: 0 };
    const ntRead = stats.ntRead || 0;
    const otRead = stats.otRead || 0;
    const totalRead = stats.totalRead || 0;

    const currentCycle = (typeof StorageService !== 'undefined' && StorageService.getBibleCycle)
      ? StorageService.getBibleCycle()
      : 1;

    const claims = this.getClaimedRecord();

    // 1) 일일 첫 접속 퀘스트
    const loginClaimed = claims.daily_login === todayStr;
    const loginStatus = loginClaimed ? 'claimed' : 'ready'; // 오늘 접속했으므로 항상 완료 가능

    // 2) 매일 3장 이상 읽기 퀘스트
    const read3Claimed = claims.daily_read_3 === todayStr;
    const read3Status = read3Claimed 
      ? 'claimed' 
      : (todayRead >= 3 ? 'ready' : 'progress');

    // 3) 주간 퀘스트: 7일 연속 통독하기
    // 최근 일주일(7일 단위 주기) 수령 여부 확인
    // 기존 유저가 7일 이상 스트릭이 있으면 즉시 ready
    const streakCycle = Math.floor(streakCount / 7);
    const lastClaimedStreakCycle = claims.weekly_streak_cycle || 0;
    const streakEligible = streakCount >= 7 && streakCycle > lastClaimedStreakCycle;
    const streakClaimed = streakCount >= 7 && streakCycle <= lastClaimedStreakCycle;
    const streakStatus = streakClaimed 
      ? 'claimed' 
      : (streakEligible ? 'ready' : 'progress');

    // 4) 업적: 신약 전체 완독 달성하기 (260장, 최초 1회 +100 달란트)
    const ntClaimed = !!claims.achieve_nt_first_talent_claimed || (!!claims.achieve_nt_complete && currentCycle === 1);
    const ntStatus = ntClaimed ? 'claimed' : (ntRead >= 260 ? 'ready' : 'progress');

    // ==================== 5) 가을 특별 이벤트 미션 3종 ====================
    const eventMissions = this.getEventMissions();
    const eventQuests = [];

    const fullHistory = (typeof StorageService !== 'undefined' && StorageService.getHistory)
      ? StorageService.getHistory()
      : [];
    const todayHistory = fullHistory.filter(h => h && h.date === todayStr);

    const dailyCounts = (typeof StorageService !== 'undefined' && StorageService.getDailyCounts)
      ? StorageService.getDailyCounts()
      : {};

    for (const em of eventMissions) {
      if (em.start_date && todayStr < em.start_date) continue;
      if (em.end_date && todayStr > em.end_date) continue;
      if (!em.is_active) continue;

      let current = 0;
      const target = em.target_count || 1;
      let status = 'progress';

      if (em.rule_type === 'daily_count_1') {
        // [오늘 하루 이벤트] 오늘 말씀 1장 이상 통독 (계정당 1회)
        const claimed = !!claims[em.id];
        if (claimed) {
          status = 'claimed';
          current = target;
        } else {
          current = Math.min(target, todayRead);
          status = todayRead >= target ? 'ready' : 'progress';
        }
      } else if (em.rule_type === 'daily_count_15') {
        // [미션 1] 이벤트 시작일(em.start_date) 이후 하루 15장 이상 완독 (계정당 1회)
        const claimed = !!claims[em.id] || !!claims.event_autumn_read_15;
        if (claimed) {
          status = 'claimed';
          current = target;
        } else {
          const minDate = em.start_date || '2026-10-08';
          let maxRead = 0;
          for (const d of Object.keys(dailyCounts)) {
            if (d >= minDate && d !== '__talent_data__') {
              const cnt = dailyCounts[d] || 0;
              if (cnt > maxRead) maxRead = cnt;
            }
          }
          if (todayRead > maxRead) maxRead = todayRead;
          current = Math.min(target, maxRead);
          status = maxRead >= target ? 'ready' : 'progress';
        }
      } else if (em.rule_type === 'time_morning') {
        // [미션 2] 오전 05:00 ~ 11:00 사이 통독 (매일 반복)
        const claimKey = `${em.id}_${todayStr}`;
        const claimed = !!claims[claimKey] || claims[em.id] === todayStr;
        if (claimed) {
          status = 'claimed';
          current = target;
        } else {
          const morningCount = todayHistory.filter(h => this.isKstHourInRange(h.timestamp, 5, 11)).length;
          current = Math.min(target, morningCount);
          status = morningCount >= target ? 'ready' : 'progress';
        }
      } else if (em.rule_type === 'time_night') {
        // [미션 3] 저녁 21:00 ~ 24:00 사이 통독 (매일 반복)
        const claimKey = `${em.id}_${todayStr}`;
        const claimed = !!claims[claimKey] || claims[em.id] === todayStr;
        if (claimed) {
          status = 'claimed';
          current = target;
        } else {
          const nightCount = todayHistory.filter(h => this.isKstHourInRange(h.timestamp, 21, 24)).length;
          current = Math.min(target, nightCount);
          status = nightCount >= target ? 'ready' : 'progress';
        }
      }

      let emTitle = em.title;
      if (em.id === 'event_autumn_night' || (emTitle && (emTitle.includes('고된') || emTitle.includes('하룰')))) {
        emTitle = '고된 하루를 보내고~';
      }
      let emCategory = em.category;
      if (!emCategory || emCategory.includes('독서의 계절')) {
        emCategory = '[가을,,,단풍,,,그리고 성경통독,,,]';
      }
      let emSubtitle = em.subtitle;
      if (!emSubtitle || emSubtitle.includes('가을,')) {
        emSubtitle = '가을은 독서의 계절이 아니라 성경통독의 계절~';
      }

      eventQuests.push({
        id: em.id,
        type: 'event',
        category: emCategory,
        subtitle: emSubtitle,
        title: emTitle,
        desc: em.desc,
        icon: em.icon,
        reward: em.reward,
        reward_items: em.reward_items || null,
        current: current,
        target: target,
        unit: em.unit || '장',
        status: status,
        rule_type: em.rule_type,
        mission_type: em.mission_type
      });
    }

    // 정렬 우선순위: ready (수령 대기 1순위) -> progress (진행 중 2순위) -> claimed (수령 완료 맨 하단 3순위)
    const statusPriority = { ready: 1, progress: 2, claimed: 3 };
    const sortQuests = (list) => {
      return [...list].sort((a, b) => {
        const pA = statusPriority[a.status] || 2;
        const pB = statusPriority[b.status] || 2;
        return pA - pB;
      });
    };

    const regularQuests = [
      {
        id: 'daily_login',
        type: 'daily',
        category: '일일 퀘스트',
        title: '매일 첫 출석하기',
        desc: '찰스 바이블에 하루 1번 접속하기',
        icon: '☀️',
        reward: 1,
        current: 1,
        target: 1,
        unit: '회',
        status: loginStatus
      },
      {
        id: 'daily_read_3',
        type: 'daily',
        category: '일일 퀘스트',
        title: '오늘 말씀 3장 이상 읽기',
        desc: '하루 3장 이상 성경 말씀을 통독하기',
        icon: '📖',
        reward: 1,
        current: Math.min(3, todayRead),
        target: 3,
        unit: '장',
        status: read3Status
      },
      {
        id: 'weekly_streak_7',
        type: 'weekly',
        category: '주간 퀘스트',
        title: '7일 연속 통독하기',
        desc: '쉬지 않고 7일 동안 매일 말씀 읽기',
        icon: '🔥',
        reward: 1,
        current: Math.min(7, streakCount),
        target: 7,
        unit: '일',
        status: streakStatus
      },
      {
        id: 'achieve_nt_complete',
        type: 'achievement',
        category: '영광의 업적',
        title: '신약 전체 완독 달성하기',
        desc: '마태복음부터 요한계시록까지 신약 260장 완독',
        icon: '👑',
        reward: 100,
        current: Math.min(260, ntRead),
        target: 260,
        unit: '장',
        status: ntStatus
      }
    ];

    return [
      ...sortQuests(eventQuests),
      ...sortQuests(regularQuests)
    ];
  },

  // 미수령 퀘스트가 있는지 확인 (두루마리 레드 닷 표시용)
  hasUnclaimedQuests() {
    const quests = this.getQuestsList();
    return quests.some(q => q.status === 'ready');
  },

  // 퀘스트 보상 수령 실행
  claimQuest(questId) {
    const quests = this.getQuestsList();
    const quest = quests.find(q => q.id === questId);
    if (!quest) return { success: false, error: '존재하지 않는 퀘스트입니다.' };
    if (quest.status === 'claimed') return { success: false, error: '이미 수령한 퀘스트입니다.' };
    if (quest.status !== 'ready') return { success: false, error: '아직 퀘스트 목표를 달성하지 못했습니다.' };

    const todayStr = (typeof StorageService !== 'undefined' && StorageService.getTodayDateStr) 
      ? StorageService.getTodayDateStr() 
      : new Date().toISOString().slice(0, 10);
    
    const claims = this.getClaimedRecord();

    const currentCycle = (typeof StorageService !== 'undefined' && StorageService.getBibleCycle)
      ? StorageService.getBibleCycle()
      : Math.max(1, parseInt(claims.bible_cycle || '1', 10));
    if (!Array.isArray(claims.trophies)) claims.trophies = [];
    let awardedTrophyType = null;

    const addTrophyOnce = (type) => {
      if (!claims.trophies.some(t => t && t.type === type && Number(t.cycle || 1) === currentCycle)) {
        claims.trophies.push({ type, cycle: currentCycle, date: todayStr });
      }
      awardedTrophyType = type;
    };

    if (questId === 'daily_login') {
      claims.daily_login = todayStr;
    } else if (questId === 'daily_read_3') {
      claims.daily_read_3 = todayStr;
    } else if (questId === 'weekly_streak_7') {
      const streak = (typeof StorageService !== 'undefined' && StorageService.getStreakInfo) 
        ? StorageService.getStreakInfo() 
        : { count: 0 };
      const streakCycle = Math.max(1, Math.floor((streak.count || 7) / 7));
      claims.weekly_streak_cycle = streakCycle;
      claims.weekly_streak_claimed_at = todayStr;
    } else if (questId === 'achieve_nt_complete') {
      claims.achieve_nt_complete = true;
      claims.achieve_nt_claimed_at = todayStr;
      if (quest.reward > 0) {
        claims.achieve_nt_first_talent_claimed = true;
      }
      addTrophyOnce('nt_badge');
    } else if (questId === 'achieve_ot_complete') {
      claims.achieve_ot_complete = true;
      claims.achieve_ot_claimed_at = todayStr;
      addTrophyOnce('ot_badge');
    } else if (questId === 'achieve_bible_complete') {
      claims.achieve_bible_complete = true;
      claims.achieve_bible_claimed_at = todayStr;
      addTrophyOnce('bible_trophy');
    } else if (questId === 'event_autumn_15' || (quest && quest.rule_type === 'daily_count_15')) {
      claims.event_autumn_15 = todayStr;
      claims.event_autumn_read_15 = todayStr;
      claims[questId] = todayStr;
    } else if (questId === 'event_autumn_morning' || (quest && quest.rule_type === 'time_morning')) {
      claims[`${questId}_${todayStr}`] = true;
      claims[questId] = todayStr;
    } else if (questId === 'event_autumn_night' || (quest && quest.rule_type === 'time_night')) {
      claims[`${questId}_${todayStr}`] = true;
      claims[questId] = todayStr;
    } else if (quest && quest.type === 'event') {
      if (quest.mission_type === 'once') {
        claims[questId] = todayStr;
      } else {
        claims[`${questId}_${todayStr}`] = true;
        claims[questId] = todayStr;
      }
    }

    // 기간한정 아이템 보상이 있는 경우 인벤토리에만 추가 (자동 착용 X)
    let awardedItems = [];
    if (quest.reward_items && Array.isArray(quest.reward_items)) {
      const inv = this.getInventory();
      for (const itId of quest.reward_items) {
        if (!inv.includes(itId)) {
          inv.push(itId);
          awardedItems.push(itId);
        }
      }
      this.saveInventory(inv);
    }

    if (quest.reward && quest.reward > 0) {
      this.addTalents(quest.reward);
    }
    this.saveClaimedRecord(claims);

    // 즉시 클라우드에 퀘스트 수령 및 달란트/인벤토리 잔액을 확정 전송하여 다른 기기 중복 수령 방지
    if (typeof StorageService !== 'undefined' && StorageService.saveToCloud) {
      StorageService.saveToCloud();
    }

    return {
      success: true,
      reward: quest.reward,
      awardedItems: awardedItems,
      awardedTrophyType: awardedTrophyType,
      cycle: currentCycle,
      isNtComplete: questId === 'achieve_nt_complete',
      quest
    };
  },

  // ==================== 5. 🎄 크리스마스 트리 이벤트 데이터 & 응원 포인트 관리 ====================
  getDefaultChristmasTreeConfig() {
    return {
      planted: false,
      stage: 1,
      topper: 'star',
      garland: 'warm',
      pot: 'wood',
      slots: [null, null, null, null, null, null, null, null],
      cheerLog: [],      // ['YYYY-MM-DD_targetUserId', ...]
      unlockedParts: [], // ['ornament:candy_cane', 'garland:rainbow', 'pot:gifts', 'topper:angel', ...]
      updated_at: null
    };
  },

  normalizeChristmasTreeConfig(raw) {
    const def = this.getDefaultChristmasTreeConfig();
    if (!raw || typeof raw !== 'object') return def;
    const slots = Array.isArray(raw.slots) ? raw.slots.slice(0, 8) : [];
    while (slots.length < 8) slots.push(null);
    return {
      planted: !!raw.planted,
      stage: Math.max(1, Math.min(5, parseInt(raw.stage || 1, 10))),
      topper: raw.topper || 'star',
      garland: raw.garland !== undefined ? raw.garland : 'warm',
      pot: raw.pot || 'wood',
      slots,
      cheerLog: Array.isArray(raw.cheerLog) ? Array.from(new Set(raw.cheerLog.filter(Boolean))) : [],
      unlockedParts: Array.isArray(raw.unlockedParts) ? Array.from(new Set(raw.unlockedParts.filter(Boolean))) : [],
      updated_at: raw.updated_at || null
    };
  },

  // 크리스마스 파츠별 해금 비용 조회 (charles-pixel.js와 100% 일치 + 독립 폴백 테이블)
  getChristmasPartCost(partKey) {
    if (!partKey || typeof partKey !== 'string' || !partKey.includes(':')) return 0;
    const [cat, id] = partKey.split(':');
    const fallbackCosts = {
      ornament: { red_ball: 0, gold_ball: 0, candy_cane: 1, sock: 2, gold_bell: 4, gingerbread: 8, mini_charles: 10 },
      garland:  { none: 0, warm: 0, rainbow: 3, ice: 8 },
      pot:      { wood: 0, red_pot: 0, gifts: 6 },
      topper:   { star: 0, ribbon: 6, cross: 10, angel: 10 }
    };
    const catMap = { ornament: 'ornaments', garland: 'garlands', pot: 'pots', topper: 'toppers' };
    if (typeof CHRISTMAS_TREE_PARTS !== 'undefined' && catMap[cat] && CHRISTMAS_TREE_PARTS[catMap[cat]] && CHRISTMAS_TREE_PARTS[catMap[cat]][id]) {
      return Math.max(0, Number(CHRISTMAS_TREE_PARTS[catMap[cat]][id].reqPoints) || 0);
    }
    return (fallbackCosts[cat] && fallbackCosts[cat][id]) ? fallbackCosts[cat][id] : 0;
  },

  // 특정 파츠가 이미 해금되었는지 판정 (0P 기본 파츠는 항상 해금)
  isChristmasPartUnlocked(cfg, category, partId, reqPoints = null) {
    const cost = (reqPoints !== null && reqPoints !== undefined)
      ? Math.max(0, Number(reqPoints) || 0)
      : this.getChristmasPartCost(`${category}:${partId}`);
    if (cost <= 0) return true;
    const list = (cfg && Array.isArray(cfg.unlockedParts)) ? cfg.unlockedParts : [];
    return list.includes(`${category}:${partId}`);
  },

  // 해금된 파츠들로부터 총 사용(소진) 포인트 결정론적 계산
  getChristmasSpentPoints(cfg) {
    const list = (cfg && Array.isArray(cfg.unlockedParts)) ? Array.from(new Set(cfg.unlockedParts)) : [];
    let spent = 0;
    for (const key of list) {
      spent += this.getChristmasPartCost(key);
    }
    return spent;
  },

  // 포인트를 소진하여 파츠 영구 해금 실행
  unlockChristmasPart(category, partId, simBonus = null) {
    const partKey = `${category}:${partId}`;
    const cost = this.getChristmasPartCost(partKey);
    const cfg = this.getChristmasTreeConfig();

    if (cost <= 0 || this.isChristmasPartUnlocked(cfg, category, partId, cost)) {
      const stats = this.getChristmasEventStats(null, cfg, simBonus);
      return { success: true, alreadyUnlocked: true, spent: 0, remainingPoints: stats.availablePoints, cfg };
    }

    const stats = this.getChristmasEventStats(null, cfg, simBonus);
    if (stats.availablePoints < cost) {
      return {
        success: false,
        error: `장식 포인트가 부족해요! (필요 ${cost}P / 보유 ${stats.availablePoints}P)`,
        needed: cost,
        available: stats.availablePoints
      };
    }

    cfg.unlockedParts = Array.from(new Set([...(cfg.unlockedParts || []), partKey]));
    const saved = this.saveChristmasTreeConfig(cfg, true);
    const nextStats = this.getChristmasEventStats(null, saved, simBonus);
    return {
      success: true,
      alreadyUnlocked: false,
      spent: cost,
      remainingPoints: nextStats.availablePoints,
      cfg: saved
    };
  },

  getChristmasTreeConfig(userId = null) {
    try {
      const key = userId
        ? `charles_user_${userId}_christmas_tree`
        : this.getUserKey('christmas_tree');
      const str = localStorage.getItem(key);
      if (!str) return this.getDefaultChristmasTreeConfig();
      return this.normalizeChristmasTreeConfig(JSON.parse(str));
    } catch (e) {
      return this.getDefaultChristmasTreeConfig();
    }
  },

  saveChristmasTreeConfig(cfg, syncNow = true) {
    const normalized = this.normalizeChristmasTreeConfig(cfg);
    normalized.updated_at = new Date().toISOString();
    localStorage.setItem(this.getUserKey('christmas_tree'), JSON.stringify(normalized));
    localStorage.setItem(this.getUserKey('talents_updated_at'), normalized.updated_at);
    if (typeof StorageService !== 'undefined') {
      if (syncNow && StorageService.saveToCloud) {
        StorageService.saveToCloud();
      } else if (StorageService.scheduleCloudSync) {
        StorageService.scheduleCloudSync();
      }
    }
    return normalized;
  },

  // 트리 심기 또는 장착 시 인벤토리 지급 보장 (+ 선택적 자동 장착)
  grantChristmasTreeItem(autoEquip = false) {
    const inv = this.getInventory();
    if (!inv.includes('back_my_christmas_tree')) {
      inv.push('back_my_christmas_tree');
      this.saveInventory(inv);
    }
    if (autoEquip) {
      this.equipItem('back_my_christmas_tree');
    }
    return true;
  },

  // 크리스마스 이벤트 기간 여부 판정 (2026-12-01 ~ 2026-12-31)
  isChristmasEventActive(dateStr = null) {
    const today = dateStr || ((typeof StorageService !== 'undefined' && StorageService.getTodayDateStr)
      ? StorageService.getTodayDateStr()
      : new Date().toISOString().slice(0, 10));
    return today >= CHRISTMAS_EVENT_CONFIG.startDate && today <= CHRISTMAS_EVENT_CONFIG.endDate;
  },

  // 이벤트 기간 통독 장수, 해금 가능 최대 단계, 응원/보너스 장식 포인트 일괄 산출
  getChristmasEventStats(dailyCounts = null, treeConfig = null, simBonus = null) {
    const counts = dailyCounts || ((typeof StorageService !== 'undefined' && StorageService.getDailyCounts) ? StorageService.getDailyCounts() : {});
    const cfg = treeConfig || this.getChristmasTreeConfig();
    const todayStr = (typeof StorageService !== 'undefined' && StorageService.getTodayDateStr)
      ? StorageService.getTodayDateStr()
      : new Date().toISOString().slice(0, 10);

    let eventChapters = 0;
    for (const [d, val] of Object.entries(counts || {})) {
      if (d === '__talent_data__' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      if (d >= CHRISTMAS_EVENT_CONFIG.startDate && d <= CHRISTMAS_EVENT_CONFIG.endDate) {
        eventChapters += Math.max(0, Number(val) || 0);
      }
    }

    const extraChapters = (simBonus && Number(simBonus.extraChapters)) ? Math.max(0, Number(simBonus.extraChapters)) : 0;
    const extraPoints = (simBonus && Number(simBonus.extraPoints)) ? Math.max(0, Number(simBonus.extraPoints)) : 0;
    const effectiveChapters = eventChapters + extraChapters;

    // 1~5단계 해금 가능 최대 단계 계산
    const thresholds = CHRISTMAS_EVENT_CONFIG.stageThresholds;
    let maxUnlockedStage = 1;
    for (let i = 0; i < thresholds.length; i++) {
      if (effectiveChapters >= thresholds[i]) {
        maxUnlockedStage = i + 1;
      }
    }

    // 응원 기록 집계 (하루 최대 3명, 동일 친구 당일 중복 제외)
    const perDateSet = {};
    let cheerPoints = 0;
    const logList = Array.isArray(cfg.cheerLog) ? cfg.cheerLog : [];
    for (const entry of logList) {
      if (typeof entry !== 'string' || !entry.includes('_')) continue;
      const datePart = entry.slice(0, 10);
      const targetPart = entry.slice(11);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !targetPart) continue;
      if (!perDateSet[datePart]) perDateSet[datePart] = new Set();
      if (perDateSet[datePart].size < CHRISTMAS_EVENT_CONFIG.dailyCheerCap && !perDateSet[datePart].has(targetPart)) {
        perDateSet[datePart].add(targetPart);
        cheerPoints++;
      }
    }

    const todayCheerCount = perDateSet[todayStr] ? perDateSet[todayStr].size : 0;
    const bonusReadPoints = Math.floor(effectiveChapters / CHRISTMAS_EVENT_CONFIG.chaptersPerBonusPoint);
    const totalEarnedPoints = cheerPoints + bonusReadPoints + extraPoints;
    const spentPoints = this.getChristmasSpentPoints(cfg);
    const availablePoints = Math.max(0, totalEarnedPoints - spentPoints);

    return {
      startDate: CHRISTMAS_EVENT_CONFIG.startDate,
      endDate: CHRISTMAS_EVENT_CONFIG.endDate,
      isActivePeriod: this.isChristmasEventActive(todayStr),
      todayStr,
      realEventChapters: eventChapters,
      eventChapters: effectiveChapters,
      maxUnlockedStage,
      currentStage: Math.max(1, Math.min(5, cfg.stage || 1)),
      nextStageThreshold: maxUnlockedStage < 5 ? thresholds[maxUnlockedStage] : thresholds[4],
      cheerPoints,
      bonusReadPoints,
      extraPoints,
      totalEarnedPoints,
      spentPoints,
      availablePoints,
      totalPoints: availablePoints,
      todayCheerCount,
      dailyCheerCap: CHRISTMAS_EVENT_CONFIG.dailyCheerCap
    };
  },

  // 양떼목장 친구 응원 시 크리스마스 트리 장식 포인트 기록 (+1P, 하루 최대 3명, 이벤트 기간 12/01~12/31)
  recordCheerForChristmas(targetUserId, options = {}) {
    if (!targetUserId) return { awarded: false, reason: 'no_target' };
    const todayStr = (typeof StorageService !== 'undefined' && StorageService.getTodayDateStr)
      ? StorageService.getTodayDateStr()
      : new Date().toISOString().slice(0, 10);

    if (!options.forceAllowOutsidePeriod && !this.isChristmasEventActive(todayStr)) {
      return { awarded: false, reason: 'out_of_period' };
    }

    const cfg = this.getChristmasTreeConfig();
    const cleanTarget = String(targetUserId).trim().toLowerCase();
    const entryKey = `${todayStr}_${cleanTarget}`;

    const todayEntries = (cfg.cheerLog || []).filter(e => typeof e === 'string' && e.startsWith(`${todayStr}_`));
    if (todayEntries.includes(entryKey)) {
      return { awarded: false, reason: 'already_cheered_today', todayCount: todayEntries.length };
    }
    if (todayEntries.length >= CHRISTMAS_EVENT_CONFIG.dailyCheerCap) {
      return { awarded: false, reason: 'daily_cap_reached', todayCount: todayEntries.length };
    }

    cfg.cheerLog = [...(cfg.cheerLog || []), entryKey];
    this.saveChristmasTreeConfig(cfg, false);
    const stats = this.getChristmasEventStats(null, cfg);
    return {
      awarded: true,
      todayCount: stats.todayCheerCount,
      dailyCap: CHRISTMAS_EVENT_CONFIG.dailyCheerCap,
      totalPoints: stats.totalPoints
    };
  },

  // ==================== 6. 💌 말씀 편지지 테마 달란트 결제 (1회 발송 소모) ====================
  getVerseCardTheme(themeId) {
    return VERSE_CARD_THEMES[themeId] || VERSE_CARD_THEMES.default;
  },

  payForVerseCardTheme(themeId) {
    const theme = this.getVerseCardTheme(themeId);
    const cost = Math.max(0, Number(theme.cost) || 0);
    if (cost === 0) {
      return { success: true, cost: 0, theme, remaining: this.getTalents() };
    }

    const currentTalents = this.getTalents();
    if (currentTalents < cost) {
      return {
        success: false,
        cost,
        theme,
        remaining: currentTalents,
        error: `달란트가 부족해요! (${theme.name}: ${cost} 달란트 필요 / 보유 ${currentTalents} 달란트)`
      };
    }

    // 1) 정상 소모 기록을 먼저 반영해 Self-Healing 오작동 방지
    const claims = this.getClaimedRecord();
    claims.verse_card_spent_talents = Math.max(0, parseInt(claims.verse_card_spent_talents || '0', 10)) + cost;
    this.saveClaimedRecord(claims);

    // 2) 달란트 차감
    this.spendTalents(cost);
    if (typeof StorageService !== 'undefined' && StorageService.saveToCloud) {
      StorageService.saveToCloud();
    }

    return {
      success: true,
      cost,
      theme,
      remaining: this.getTalents()
    };
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TalentService, TALENT_ITEMS, CHRISTMAS_EVENT_CONFIG, VERSE_CARD_THEMES };
}
