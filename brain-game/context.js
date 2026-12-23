// ==========================================================
// 💬 무슨 뜻일까? (일상 대화·문장 문맥 파악 — 주관식 연습)
// 보기에서 찍는 게 아니라, 짧은 문장·대화를 읽고 핵심 뜻을 내 말로 직접 적는다.
//  - 1단계: 핵심 정보 찾기 (언제·어디서·무엇을 — 1~2단어 짧은 주관식)
//  - 2단계: 상대 기분·상태 읽기 (아픔·피곤·기쁨·걱정·거절 등)
//  - 3단계: 돌려 말하기 · 숨은 뜻 파악 (에어컨이 세네요 → 춥다/줄여달라 등)
//  - 4단계: 짧은 대화 흐름 파악 (이유·다음 할 일·상황 이해)
// 막힐 때는 [💡 힌트 보기]로 지문 속 핵심 단서에 형광펜 + 글자 힌트를 보여 주고,
// 두 번 틀리면 단어 카드를 열어 좌절 없이 이해하고 넘어갈 수 있게 돕는다.
// ==========================================================
(function () {
  const MAX_LV = 4, LOG_CAP = 200;
  const GOAL = 4; // 한 판에 4문제 완료

  // 문제 은행 (단계별 12~14문제, 총 52문제)
  // clue: 지문 속 형광펜 칠할 핵심 구절
  // accept: 이 중 하나라도 포함되면 정답 (어간·동의어·띄어쓰기 무시)
  // sample: 모범 답안 (설명 & 2회 오답 시 카드에 표시)
  // choices: 2회 오답 시 띄워줄 도움 카드 3개 (sample 포함)
  // why: 상냥하고 자세한 이유 설명
  const BANK = {
    1: [
      {
        who: '딸 문자', face: '👩',
        text: '엄마, 내일 낮 12시에 약국 앞에서 만나요. 같이 점심 먹어요!',
        clue: '약국 앞에서',
        q: '내일 어디서 만나기로 했나요?',
        placeholder: '예: 약국 앞',
        hint: '지문에서 "○○ 앞"을 찾아 적어 보세요.',
        accept: ['약국'],
        sample: '약국 앞',
        choices: ['약국 앞', '병원 앞', '집 앞'],
        why: '문자에 <b>"약국 앞에서 만나요"</b>라고 적혀 있어요. 만나는 장소는 <b>약국 앞</b>이에요.',
      },
      {
        who: '아들 전화', face: '👨',
        text: '오늘 오후에 비 온대요. 나가실 때 우산 꼭 챙겨 나가세요!',
        clue: '우산 꼭 챙겨',
        q: '나갈 때 무엇을 챙기라고 했나요?',
        placeholder: '예: 우산',
        hint: '비 올 때 쓰는 물건 2글자예요.',
        accept: ['우산'],
        sample: '우산',
        choices: ['우산', '모자', '지갑'],
        why: '<b>"우산 꼭 챙겨 나가세요"</b>라고 했지요? 비가 온다고 해서 <b>우산</b>을 챙기라는 말이에요.',
      },
      {
        who: '병원 안내 문자', face: '🏥',
        text: '김 어르신, 다음 진료는 수요일 오전 10시입니다. 식사하고 오세요.',
        clue: '수요일 오전 10시',
        q: '다음 진료는 무슨 요일인가요?',
        placeholder: '예: 수요일',
        hint: '문자에 나온 요일을 적어 보세요.',
        accept: ['수요일', '수요'],
        sample: '수요일',
        choices: ['수요일', '월요일', '금요일'],
        why: '<b>"다음 진료는 수요일 오전 10시"</b>라고 적혀 있어요. <b>수요일</b>에 가는 거예요.',
      },
      {
        who: '이웃 아주머니', face: '🧑‍🦱',
        text: '떡을 좀 많이 쪄서 현관문 앞에 걸어 뒀어요. 따뜻할 때 드세요!',
        clue: '현관문 앞에',
        q: '떡을 어디에 두었다고 했나요?',
        placeholder: '예: 현관문 앞',
        hint: '집 들어오는 문 앞을 뭐라고 했나요?',
        accept: ['현관', '문앞', '문 앞'],
        sample: '현관문 앞',
        choices: ['현관문 앞', '경비실', '식탁 위'],
        why: '<b>"현관문 앞에 걸어 뒀어요"</b>라고 했지요? 문 열어 보시면 <b>현관문 앞</b>에 있어요.',
      },
      {
        who: '손주 문자', face: '👦',
        text: '할머니! 이번 토요일 저녁에 댁으로 놀러 갈게요. 갈비 먹고 싶어요!',
        clue: '이번 토요일 저녁',
        q: '손주는 무슨 요일에 온다고 했나요?',
        placeholder: '예: 토요일',
        hint: '주말 요일 중 하나예요.',
        accept: ['토요일', '토요'],
        sample: '토요일',
        choices: ['토요일', '일요일', '금요일'],
        why: '<b>"이번 토요일 저녁에 놀러 갈게요"</b>라고 했어요. <b>토요일</b>에 와요.',
      },
      {
        who: '약사 선생님', face: '👩‍⚕️',
        text: '이 약은 아침, 저녁 하루 두 번 밥 드신 뒤에 꼭 드세요.',
        clue: '밥 드신 뒤에',
        q: '이 약은 밥 먹기 전인가요, 뒤인가요?',
        placeholder: '예: 뒤 (또는 식후)',
        hint: '밥을 먹은 "전"인지 "뒤"인지 적어 보세요.',
        accept: ['뒤', '식후', '후', '먹고'],
        sample: '밥 먹은 뒤',
        choices: ['밥 먹은 뒤', '밥 먹기 전', '자기 전'],
        why: '<b>"밥 드신 뒤에 꼭 드세요"</b>라고 했으니 <b>밥 먹은 뒤(식후)</b>에 드시는 약이에요.',
      },
      {
        who: '택배 기사님', face: '📦',
        text: '집에 안 계셔서 택배 상자는 경비실에 맡겨 두었습니다.',
        clue: '경비실에 맡겨',
        q: '택배를 어디에 맡겨 두었나요?',
        placeholder: '예: 경비실',
        hint: '아파트 입구에 있는 곳 3글자예요.',
        accept: ['경비실', '경비'],
        sample: '경비실',
        choices: ['경비실', '현관 앞', '우체통'],
        why: '<b>"경비실에 맡겨 두었습니다"</b>라고 했어요. <b>경비실</b>에서 찾으시면 돼요.',
      },
      {
        who: '동창 친구', face: '🧓',
        text: '이번 모임 장소가 바뀌었어. 시청역 3번 출구로 나오면 돼!',
        clue: '시청역 3번 출구',
        q: '몇 번 출구로 나오라고 했나요?',
        placeholder: '예: 3번',
        hint: '출구 번호 숫자를 적어 보세요.',
        accept: ['3', '삼'],
        sample: '3번 출구',
        choices: ['3번 출구', '1번 출구', '5번 출구'],
        why: '<b>"시청역 3번 출구로 나오면 돼"</b>라고 했어요. <b>3번 출구</b>예요.',
      },
      {
        who: '은행 직원', face: '🏦',
        text: '통장을 새로 만드시려면 신분증을 꼭 가져오셔야 합니다.',
        clue: '신분증을 꼭',
        q: '은행에 갈 때 무엇을 가져가야 하나요?',
        placeholder: '예: 신분증',
        hint: '주민등록증 같은 3글자예요.',
        accept: ['신분증', '주민등록증', '민증', '면허증'],
        sample: '신분증',
        choices: ['신분증', '도장', '현금'],
        why: '<b>"신분증을 꼭 가져오셔야 합니다"</b>라고 안내했어요. <b>신분증</b>이 필요해요.',
      },
      {
        who: '딸 전화', face: '👩',
        text: '냉장고 맨 위 칸에 수박 잘라 뒀어요. 시원하게 꺼내 드세요.',
        clue: '냉장고 맨 위 칸',
        q: '수박은 냉장고 어느 칸에 있나요?',
        placeholder: '예: 맨 위 칸',
        hint: '위쪽인지 아래쪽인지 적어 보세요.',
        accept: ['위', '맨위', '윗칸'],
        sample: '맨 위 칸',
        choices: ['맨 위 칸', '맨 아래 칸', '냉동실'],
        why: '<b>"냉장고 맨 위 칸에 수박 잘라 뒀어요"</b>라고 했어요. <b>맨 위 칸</b>에 있어요.',
      },
      {
        who: '미용실 원장님', face: '💇‍♀️',
        text: '매주 월요일은 쉬는 날이라 화요일부터 오시면 됩니다.',
        clue: '매주 월요일은 쉬는 날',
        q: '미용실은 무슨 요일에 쉬나요?',
        placeholder: '예: 월요일',
        hint: '한 주의 첫 요일이에요.',
        accept: ['월요일', '월요'],
        sample: '월요일',
        choices: ['월요일', '화요일', '일요일'],
        why: '<b>"매주 월요일은 쉬는 날"</b>이라고 했지요? <b>월요일</b>이 휴무예요.',
      },
      {
        who: '아들 문자', face: '👨',
        text: '저녁에 퇴근하면서 마트에서 계란이랑 두부 사 갈게요.',
        clue: '계란이랑 두부',
        q: '아들이 사 온다고 한 것 중 하나만 적어 보세요.',
        placeholder: '예: 계란 또는 두부',
        hint: '마트에서 사 온다고 한 반찬 재료예요.',
        accept: ['계란', '달걀', '두부'],
        sample: '계란, 두부',
        choices: ['계란, 두부', '사과, 배', '우유, 빵'],
        why: '<b>"계란이랑 두부 사 갈게요"</b>라고 적혀 있어요. 둘 중 하나만 적어도 정답이에요!',
      },
    ],
    2: [
      {
        who: '이웃 할머니', face: '👵',
        text: '어제부터 무릎이 쿡쿡 쑤셔서 계단 올라가기가 너무 힘드네…',
        clue: '무릎이 쿡쿡 쑤셔서',
        q: '이 분은 지금 어디가 불편하신가요?',
        placeholder: '예: 무릎',
        hint: '몸에서 아픈 부위 2글자를 적어 보세요.',
        accept: ['무릎', '다리'],
        sample: '무릎이 아픔',
        choices: ['무릎이 아픔', '머리가 아픔', '배가 고픔'],
        why: '<b>"무릎이 쿡쿡 쑤셔서"</b>라고 하셨어요. 지금 <b>무릎이 아파서</b> 걷기 힘드신 상태예요.',
      },
      {
        who: '친구 문자', face: '🧓',
        text: '우리 손녀가 이번에 대학에 붙었어! 어찌나 날아갈 것 같은지 몰라.',
        clue: '날아갈 것 같은지',
        q: '친구의 기분은 지금 어떤가요?',
        placeholder: '예: 기쁘다 / 좋다',
        hint: '기분이 좋은지, 슬픈지 한 단어로 적어 보세요.',
        accept: ['기쁘', '기뻐', '기쁨', '좋', '행복', '신나', '뿌듯', '즐거'],
        sample: '매우 기쁘다',
        choices: ['매우 기쁘다', '많이 속상하다', '화가 났다'],
        why: '<b>"날아갈 것 같다"</b>는 말은 너무 <b>기쁘고 행복하다</b>는 뜻이에요.',
      },
      {
        who: '아들 문자', face: '👨',
        text: '요즘 야근이 사흘째 이어져서 눈이 막 감기네요… 주말엔 푹 자야겠어요.',
        clue: '눈이 막 감기네요',
        q: '아들은 지금 어떤 상태인가요?',
        placeholder: '예: 피곤하다 / 졸리다',
        hint: '야근을 오래 해서 몸이 어떤 상태일까요?',
        accept: ['피곤', '졸리', '졸려', '힘들', '힘드', '지치', '지쳐', '수면', '잠'],
        sample: '많이 피곤하다',
        choices: ['많이 피곤하다', '심심하다', '배가 부르다'],
        why: '야근이 이어져 <b>"눈이 막 감기고 푹 자야겠다"</b>고 했으니 지금 <b>많이 피곤하고 졸린</b> 상태예요.',
      },
      {
        who: '딸 전화', face: '👩',
        text: '엄마, 밤에 비도 많이 오는데 아직 안 들어오셔서 마음이 조마조마했어요.',
        clue: '마음이 조마조마했어요',
        q: '딸은 어떤 마음이었을까요?',
        placeholder: '예: 걱정됐다',
        hint: '"조마조마하다"는 무슨 마음일까요?',
        accept: ['걱정', '불안', '염려', '초조'],
        sample: '걱정했다',
        choices: ['걱정했다', '재미있었다', '부러웠다'],
        why: '<b>"마음이 조마조마했다"</b>는 건 무슨 일 있을까 봐 <b>걱정되고 불안했다</b>는 뜻이에요.',
      },
      {
        who: '동생 문자', face: '👩',
        text: '언니가 보내 준 김치 너무 맛있게 잘 먹었어! 덕분에 밥 두 공기 뚝딱했네.',
        clue: '너무 맛있게 잘 먹었어',
        q: '동생은 언니에게 어떤 마음을 전하고 있나요?',
        placeholder: '예: 고맙다 / 감사',
        hint: '김치를 보내 줘서 전하는 따뜻한 마음이에요.',
        accept: ['고맙', '고마', '감사', '만족', '맛있', '좋'],
        sample: '고마워한다',
        choices: ['고마워한다', '미안해한다', '서운해한다'],
        why: '맛있게 먹었다고 인사를 전하는 건 <b>고맙고 감사한 마음</b>을 표현하는 거예요.',
      },
      {
        who: '남편 이야기', face: '👴',
        text: '다 같이 모이기로 했는데 나한테만 연락이 안 와서 좀 씁쓸하더라고.',
        clue: '좀 씁쓸하더라고',
        q: '이 분은 기분이 어떤가요?',
        placeholder: '예: 서운하다 / 속상하다',
        hint: '나만 빠져서 느끼는 마음이에요.',
        accept: ['서운', '속상', '섭섭', '슬프', '슬퍼', '쓸쓸', '기분나쁘', '기분 나쁘', '아쉽'],
        sample: '서운하다',
        choices: ['서운하다', '기쁘다', '편안하다'],
        why: '<b>"씁쓸하다"</b>는 건 나만 연락을 못 받아서 <b>서운하고 섭섭하다</b>는 뜻이에요.',
      },
      {
        who: '손자 전화', face: '👦',
        text: '할머니, 내일 학교에서 발표하는데 떨려서 잠이 안 와요…',
        clue: '떨려서 잠이 안 와요',
        q: '손자는 지금 어떤 마음인가요?',
        placeholder: '예: 긴장된다 / 떨린다',
        hint: '발표 앞에 두고 두근거리는 마음이에요.',
        accept: ['긴장', '떨리', '떨려', '불안', '걱정', '무서', '두근'],
        sample: '긴장하고 떨린다',
        choices: ['긴장하고 떨린다', '신나서 춤춘다', '화가 많이 났다'],
        why: '<b>"떨려서 잠이 안 온다"</b>는 건 발표 때문에 <b>긴장되고 불안하다</b>는 뜻이에요.',
      },
      {
        who: '친구 전화', face: '👵',
        text: '내가 약속 시간을 착각해서 너를 30분이나 기다리게 했네… 얼굴을 못 들겠어.',
        clue: '얼굴을 못 들겠어',
        q: '친구는 지금 어떤 마음인가요?',
        placeholder: '예: 미안하다',
        hint: '늦어서 상대에게 느끼는 마음이에요.',
        accept: ['미안', '죄송', '부끄', '민망'],
        sample: '많이 미안해한다',
        choices: ['많이 미안해한다', '자랑스럽다', '궁금해한다'],
        why: '<b>"얼굴을 못 들겠다"</b>는 말은 잘못해서 <b>너무 미안하고 민망하다</b>는 뜻이에요.',
      },
      {
        who: '식당 손님', face: '🧑',
        text: '주문한 지 40분이 지났는데 아직도 음식이 안 나오네요. 언제 나오나요?',
        clue: '40분이 지났는데 아직도',
        q: '손님의 기분은 지금 어떤가요?',
        placeholder: '예: 화나다 / 답답하다',
        hint: '음식이 너무 늦어서 생기는 기분이에요.',
        accept: ['화', '짜증', '답답', '불만', '안좋', '안 좋', '기분나쁘', '기분 나쁘', '지치'],
        sample: '화나고 답답하다',
        choices: ['화나고 답답하다', '기분이 좋다', '느긋하고 편하다'],
        why: '40분이나 기다렸는데 음식이 안 나와서 <b>답답하고 화가 난</b> 상태예요.',
      },
      {
        who: '딸 문자', face: '👩',
        text: '병원 검사 결과 다 정상이라고 나왔어요! 이제야 한시름 놓았네요.',
        clue: '한시름 놓았네요',
        q: '딸은 지금 어떤 마음인가요?',
        placeholder: '예: 안심된다 / 다행이다',
        hint: '걱정이 사라졌을 때 느끼는 마음이에요.',
        accept: ['안심', '다행', '놓이', '편안', '편해', '후련', '좋', '기쁘'],
        sample: '안심하고 다행스러워한다',
        choices: ['안심하고 다행스러워한다', '더 걱정한다', '화를 낸다'],
        why: '<b>"한시름 놓았다"</b>는 말은 걱정이 풀려서 <b>안심되고 다행이다</b>는 뜻이에요.',
      },
    ],
    3: [
      {
        who: '카페에서 친구', face: '👩',
        text: '어머, 여기는 에어컨이 좀 세게 나오네요… 팔에 소름이 돋네.',
        clue: '에어컨이 좀 세게 나오네요',
        q: '이 사람은 지금 무슨 뜻으로 말한 걸까요?',
        placeholder: '예: 춥다 / 에어컨 줄여달라',
        hint: '에어컨이 세면 몸이 어떨까요? 무엇을 바라는 걸까요?',
        accept: ['춥', '추워', '추우', '줄여', '줄이', '꺼', '끄', '온도', '자리', '옮기', '시원하긴', '서늘'],
        sample: '추우니까 에어컨을 줄여 달라',
        choices: ['추우니까 에어컨을 줄여 달라', '더우니까 더 세게 틀어 달라', '커피가 맛있다'],
        why: '<b>"에어컨이 세다, 소름이 돋는다"</b>는 말은 <b>지금 추우니 에어컨을 줄이거나 자리를 옮기고 싶다</b>는 돌려 말하기예요.',
      },
      {
        who: '집에 온 손님', face: '👨',
        text: '아이고, 아닙니다! 오는 길에 배부르게 먹고 와서 정말 괜찮아요.',
        clue: '배부르게 먹고 와서 정말 괜찮아요',
        q: '손님이 밥을 드시겠다는 뜻인가요, 안 드시겠다는 뜻인가요?',
        placeholder: '예: 안 먹겠다 / 거절',
        hint: '식사 권유를 받아들이는 걸까요, 사양하는 걸까요?',
        accept: ['안먹', '안 먹', '거절', '사양', '안드', '안 드', '괜찮', '배불', '배부', '필요없', '필요 없', '안받', '안 받'],
        sample: '안 먹겠다 (정중한 거절)',
        choices: ['안 먹겠다 (정중한 거절)', '지금 바로 먹겠다', '포장해 가겠다'],
        why: '<b>"먹고 와서 괜찮아요"</b>는 식사를 정중하게 <b>사양(거절)하는 뜻</b>이에요.',
      },
      {
        who: '버스 옆자리 분', face: '🧓',
        text: '저기요… 저 다음 정거장에서 내려야 하는데요.',
        clue: '다음 정거장에서 내려야 하는데요',
        q: '이 분은 지금 무엇을 부탁하는 걸까요?',
        placeholder: '예: 비켜달라 / 길 열어달라',
        hint: '내리려면 통로에 앉은 사람에게 무엇을 바랄까요?',
        accept: ['비켜', '비키', '길', '지나가', '내리', '자리', '열어', '통로'],
        sample: '지나가게 비켜 달라',
        choices: ['지나가게 비켜 달라', '버스 요금을 내 달라', '창문을 열어 달라'],
        why: '<b>"다음 정거장에서 내려야 해요"</b>는 나갈 수 있게 <b>잠깐 비켜 달라</b>는 정중한 부탁이에요.',
      },
      {
        who: '방문한 이웃', face: '👵',
        text: '어머나, 벌써 시간이 이렇게 됐네! 시계가 벌써 다섯 시야.',
        clue: '벌써 시간이 이렇게 됐네',
        q: '이웃분은 지금 무엇을 하려는 걸까요?',
        placeholder: '예: 집에 가려 한다 / 일어나려 한다',
        hint: '시간이 늦었다고 말하며 보통 어떤 행동을 할까요?',
        accept: ['집에', '가려', '간다', '갈게', '일어나', '돌아가', '나가', '인사', '마무리', '끝'],
        sample: '이제 집에 가려고 한다',
        choices: ['이제 집에 가려고 한다', '더 오래 있겠다고 한다', '시계를 고치려고 한다'],
        why: '대화하다 <b>"벌써 시간이 이렇게 됐네!"</b>라고 하는 건 <b>이제 슬슬 일어나서 집에 가야겠다</b>는 신호예요.',
      },
      {
        who: '식당에서 일행', face: '👨',
        text: '어우, 오늘 찌개가 조금 짜네요. 물이 자꾸 당기네…',
        clue: '찌개가 조금 짜네요',
        q: '일행은 음식이 어떻다고 말하고 있나요?',
        placeholder: '예: 짜다 / 물 필요하다',
        hint: '찌개 맛이 어떻다는 뜻일까요?',
        accept: ['짜', '짠', '간이', '물', '싱겁게', '육수', '덜짜'],
        sample: '음식이 짜다 (물을 원함)',
        choices: ['음식이 짜다 (물을 원함)', '음식이 너무 싱겁다', '음식이 너무 달다'],
        why: '<b>"조금 짜네요, 물이 당기네"</b>는 <b>간이 짜다(물을 좀 마셔야겠다)</b>는 뜻이에요.',
      },
      {
        who: '전화 통화 중 딸', face: '👩',
        text: '엄마, 지금 잠깐 운전 중이라서요. 이따가 도착해서 바로 걸게요!',
        clue: '지금 잠깐 운전 중이라서요',
        q: '딸은 지금 통화를 계속할 수 있다는 뜻인가요, 끊겠다는 뜻인가요?',
        placeholder: '예: 끊겠다 / 나중에 통화',
        hint: '운전 중이니까 지금은 어떻게 하자는 걸까요?',
        accept: ['끊', '나중', '이따', '못', '어렵', '어려', '다시', '잠깐'],
        sample: '지금은 끊고 나중에 다시 전화한다',
        choices: ['지금은 끊고 나중에 다시 전화한다', '지금 길게 통화하자', '집으로 오라는 뜻'],
        why: '<b>"운전 중이라 이따 걸게요"</b>는 위험하니 <b>지금은 전화를 끊고 도착해서 다시 통화하자</b>는 뜻이에요.',
      },
      {
        who: '거실에서 가족', face: '👴',
        text: '창문 쪽에서 찬 바람이 솔솔 들어오네…',
        clue: '찬 바람이 솔솔 들어오네',
        q: '이 말은 무엇을 해 달라는 뜻일까요?',
        placeholder: '예: 창문 닫아달라',
        hint: '찬 바람을 막으려면 창문을 어떻게 해야 할까요?',
        accept: ['닫', '창문', '춥', '추워'],
        sample: '창문을 닫아 달라',
        choices: ['창문을 닫아 달라', '창문을 더 활짝 열어 달라', '선풍기를 틀어 달라'],
        why: '<b>"창문 쪽에서 찬 바람이 들어온다"</b>는 건 <b>추우니 창문을 닫자</b>는 돌려 말하기예요.',
      },
      {
        who: '가게 점원', face: '🧑‍🍳',
        text: '손님, 이 옷은 세탁기에 돌리시면 줄어들 수 있어요. 손빨래해 주세요.',
        clue: '세탁기에 돌리시면 줄어들 수 있어요',
        q: '이 옷은 어떻게 빨아야 하나요?',
        placeholder: '예: 손빨래',
        hint: '세탁기 대신 직접 하는 빨래 3글자예요.',
        accept: ['손빨래', '손세탁', '손으로'],
        sample: '손빨래',
        choices: ['손빨래', '세탁기', '삶기'],
        why: '세탁기에 넣으면 줄어든다고 했으니 <b>손빨래</b>로 빨아야 한다는 뜻이에요.',
      },
      {
        who: '함께 걷던 친구', face: '👵',
        text: '잠깐만, 저기 벤치 좀 봐. 다리가 슬슬 뻐근하네…',
        clue: '벤치 좀 봐. 다리가 슬슬 뻐근하네',
        q: '친구는 지금 무엇을 하고 싶은 걸까요?',
        placeholder: '예: 쉬고 싶다 / 앉고 싶다',
        hint: '다리가 뻐근해서 벤치를 가리키는 이유예요.',
        accept: ['쉬', '앉', '휴식', '잠깐', '멈추'],
        sample: '벤치에 앉아서 잠깐 쉬고 싶다',
        choices: ['벤치에 앉아서 잠깐 쉬고 싶다', '더 빨리 뛰어가고 싶다', '벤치를 사고 싶다'],
        why: '<b>"벤치 좀 봐, 다리가 뻐근하네"</b>는 <b>잠깐 벤치에 앉아서 쉬어 가자</b>는 뜻이에요.',
      },
      {
        who: '병원 의사 선생님', face: '👨‍⚕️',
        text: '혈압이 조금 높으시니 앞으로 국물은 남기고 건더기 위주로 드세요.',
        clue: '국물은 남기고 건더기 위주로',
        q: '앞으로 식사할 때 무엇을 덜 먹으라는 뜻인가요?',
        placeholder: '예: 국물 / 짠 음식',
        hint: '남기라고 한 것 2글자예요.',
        accept: ['국물', '소금', '짠', '나트륨', '국'],
        sample: '국물 (짜게 먹지 않기)',
        choices: ['국물 (짜게 먹지 않기)', '건더기', '물'],
        why: '<b>"국물은 남기고 건더기 위주로"</b>는 짠 <b>국물을 덜 드시라</b>는 뜻이에요.',
      },
    ],
    4: [
      {
        who: '아들과의 대화', face: '💬',
        text: '엄마: "오늘 저녁에 된장찌개 끓여 놓을까?"\n아들: "어, 저 오늘 회사 회식 있어서 밖에서 먹고 늦게 들어가요!"',
        clue: '밖에서 먹고 늦게 들어가요',
        q: '오늘 아들 저녁밥을 차려 놓아야 할까요, 안 차려도 될까요?',
        placeholder: '예: 안 차려도 된다',
        hint: '아들이 밖에서 먹고 온다고 했어요.',
        accept: ['안', '필요없', '필요 없', '말', '먹고', '없', '아니', '안차', '안 차'],
        sample: '안 차려도 된다',
        choices: ['안 차려도 된다', '꼭 차려 놓아야 한다', '아침에 먹는다'],
        why: '아들이 <b>"회식이 있어서 밖에서 먹고 늦게 들어간다"</b>고 했으니 <b>저녁을 안 차려 놓아도 된다</b>는 뜻이에요.',
      },
      {
        who: '이웃과의 대화', face: '💬',
        text: '이웃: "어머니, 내일 오전에 수도 공사해서 10시부터 12시까지 물이 안 나온대요."\n나: "아이고, 큰일 날 뻔했네!"',
        clue: '10시부터 12시까지 물이 안 나온대요',
        q: '내일 오전 10시 전에 미리 해 두면 좋은 일은 무엇일까요?',
        placeholder: '예: 물 받아두기 / 미리 씻기',
        hint: '물이 안 나오기 전에 무엇을 준비해 두면 좋을까요?',
        accept: ['물', '받', '씻', '빨래', '설거지', '준비', '미리'],
        sample: '물을 미리 받아 둔다 (미리 씻기)',
        choices: ['물을 미리 받아 둔다 (미리 씻기)', '11시에 빨래를 돌린다', '창문을 열어 둔다'],
        why: '10시~12시에 단수된다고 했으니 <b>10시 전에 물을 미리 받아 두거나 씻어 두어야</b> 해요.',
      },
      {
        who: '약국에서의 대화', face: '💬',
        text: '약사: "이 감기약은 드시면 많이 졸리실 수 있어요."\n나: "네, 알겠습니다."',
        clue: '드시면 많이 졸리실 수 있어요',
        q: '이 약을 먹은 뒤에는 어떤 일을 피하는 게 좋을까요?',
        placeholder: '예: 운전 / 외출',
        hint: '졸릴 때 하면 위험한 활동이에요.',
        accept: ['운전', '외출', '위험', '기계', '차', '자전거', '걷'],
        sample: '운전 (위험한 일 피하기)',
        choices: ['운전 (위험한 일 피하기)', '집에서 쉬기', '물 마시기'],
        why: '약이 졸리다고 했으니 먹고 나서 <b>운전이나 위험한 외출을 피하고 쉬는 게</b> 안전해요.',
      },
      {
        who: '마트에서의 대화', face: '💬',
        text: '직원: "손님, 이 사과는 오늘 마감 할인이라 반값인데, 멍이 조금 있어요."\n나: "아, 바로 먹을 거라 괜찮아요."',
        clue: '반값인데, 멍이 조금 있어요',
        q: '이 사과가 왜 반값으로 싼가요?',
        placeholder: '예: 멍이 있어서 / 마감 할인',
        hint: '직원이 말해 준 이유를 적어 보세요.',
        accept: ['멍', '마감', '할인', '흠', '상처', '조금'],
        sample: '멍이 있고 마감 할인이라서',
        choices: ['멍이 있고 마감 할인이라서', '새로 막 들어온 사과라서', '크기가 아주 커서'],
        why: '직원이 <b>"마감 할인이고 멍이 조금 있다"</b>고 이유를 알려 주었어요.',
      },
      {
        who: '딸과의 문자', face: '💬',
        text: '딸: "엄마, 보일러가 자꾸 꺼지면 관리실에 전화해 보시라고 했잖아요. 해보셨어요?"\n엄마: "아차, 깜빡했네!"',
        clue: '관리실에 전화해 보시라고',
        q: '엄마가 지금 바로 해야 할 일은 무엇인가요?',
        placeholder: '예: 관리실에 전화하기',
        hint: '깜빡하고 아직 못 한 일이에요.',
        accept: ['관리실', '전화', '연락', '신고', '수리', '보일러'],
        sample: '관리실에 전화하기',
        choices: ['관리실에 전화하기', '에어컨 켜기', '가스 불 켜기'],
        why: '보일러가 자꾸 꺼지니 <b>관리실에 전화해서</b> 점검을 받아야 해요.',
      },
      {
        who: '친구와의 약속', face: '💬',
        text: '친구: "비도 오고 길도 미끄러운데, 오늘 산책은 다음 주로 미루는 게 어때?"\n나: "그래, 그게 좋겠다."',
        clue: '오늘 산책은 다음 주로 미루는 게 어때',
        q: '두 사람은 오늘 만나나요, 안 만나나요?',
        placeholder: '예: 안 만난다 / 다음 주',
        hint: '산책을 다음 주로 미루기로 했어요.',
        accept: ['안', '아니', '다음', '미루', '미뤘', '취소', '못'],
        sample: '오늘 안 만나고 다음 주로 미룬다',
        choices: ['오늘 안 만나고 다음 주로 미룬다', '비 맞으며 오늘 만난다', '내일 아침에 만난다'],
        why: '<b>"다음 주로 미루자 → 그래, 그게 좋겠다"</b>고 했으니 <b>오늘은 안 만나고 다음 주로 미룬</b> 거예요.',
      },
      {
        who: '은행 창구 대화', face: '💬',
        text: '직원: "어르신, 모르는 사람이 전화해서 계좌번호랑 비밀번호를 알려 달라고 하면 절대 알려 주시면 안 돼요."',
        clue: '절대 알려 주시면 안 돼요',
        q: '모르는 사람이 비밀번호를 물으면 어떻게 해야 할까요?',
        placeholder: '예: 알려주지 않는다 / 끊는다',
        hint: '알려 줘야 할까요, 거절하고 끊어야 할까요?',
        accept: ['안', '절대', '끊', '거절', '말', '신고', '비밀'],
        sample: '절대 알려 주지 않고 전화를 끊는다',
        choices: ['절대 알려 주지 않고 전화를 끊는다', '친절하게 다 알려 준다', '문자로 보내 준다'],
        why: '보이스피싱 예방 안내예요. 비밀번호는 <b>절대 알려 주지 말고 바로 끊어야</b> 해요.',
      },
      {
        who: '가족 단톡방', face: '💬',
        text: '아들: "어머니 생신 식사, 일요일 1시로 예약했어요. 따로 준비하실 건 없고 몸만 오세요!"',
        clue: '따로 준비하실 건 없고 몸만 오세요',
        q: '일요일 식사에 엄마가 음식을 준비해 가야 하나요?',
        placeholder: '예: 아니요 / 안 해도 된다',
        hint: '"몸만 오세요"는 무슨 뜻일까요?',
        accept: ['아니', '안', '없', '그냥', '몸만', '필요'],
        sample: '아니요, 아무것도 준비 안 해도 된다',
        choices: ['아니요, 아무것도 준비 안 해도 된다', '미역국을 끓여 가야 한다', '선물을 사 가야 한다'],
        why: '<b>"따로 준비하실 건 없고 몸만 오세요"</b>는 <b>아무것도 준비하지 말고 편하게 오시라</b>는 뜻이에요.',
      },
    ],
  };

  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const norm = s => String(s || '').toLowerCase().replace(/[\s.,!?~'"·()]/g, '');

  function level() {
    const v = currentMember && currentMember.ctxLevel;
    return Math.min(MAX_LV, Math.max(1, Number.isFinite(v) ? v : 1));
  }

  function checkAnswer(item, rawInput) {
    const clean = norm(rawInput);
    if (!clean) return false;
    return item.accept.some((kw) => clean.includes(norm(kw)));
  }

  function highlightClue(text, clue) {
    const safe = esc(text).replace(/\n/g, '<br>');
    if (!clue) return safe;
    const safeClue = esc(clue);
    return safe.replace(safeClue, `<mark class="cx-mark">${safeClue}</mark>`);
  }

  function pickQuestions(L) {
    const pool = BANK[L] || BANK[1];
    const seen = (currentMember && Array.isArray(currentMember.ctxSeen)) ? new Set(currentMember.ctxSeen.slice(-24)) : new Set();
    const fresh = pool.filter((q) => !seen.has(q.q + q.clue));
    const ordered = [...shuffle(fresh), ...shuffle(pool.filter((q) => seen.has(q.q + q.clue)))];
    return ordered.slice(0, GOAL);
  }

  function injectStyle() {
    if (document.getElementById('ctxStyle')) return;
    const st = document.createElement('style');
    st.id = 'ctxStyle';
    st.textContent = `
      .cx-panel{padding:14px!important;text-align:left;}
      .cx-hud{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;}
      .cx-badge{background:#EDE9FE;color:#5B21B6;font-family:'Jua';font-size:15px;padding:5px 12px;border-radius:999px;}
      .cx-prog{font-family:'Jua';font-size:15px;color:#0F766E;background:#CCFBF1;padding:5px 12px;border-radius:999px;}
      .cx-card{background:#FFFDF7;border:2.5px solid #E2E8F0;border-radius:20px;padding:16px 15px;box-shadow:0 6px 18px rgba(15,23,42,.06);animation:cxIn .3s cubic-bezier(.22,1,.36,1) both;}
      @keyframes cxIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}
      .cx-who{display:inline-flex;align-items:center;gap:6px;background:#F1F5F9;color:#334155;font-family:'Jua';font-size:14.5px;padding:4px 11px;border-radius:999px;margin-bottom:10px;}
      .cx-msg{font-size:21px;line-height:1.58;font-weight:700;color:#0F172A;word-break:keep-all;}
      .cx-mark{background:#FEF08A;color:#713F12;padding:1px 4px;border-radius:6px;font-weight:900;}
      .cx-q{margin-top:12px;background:#EFF6FF;border:2px solid #93C5FD;border-radius:16px;padding:12px 14px;font-family:'Jua';font-size:20px;color:#1E3A8A;line-height:1.4;word-break:keep-all;}
      .cx-form{margin-top:12px;display:flex;flex-direction:column;gap:8px;}
      .cx-inp-row{display:flex;gap:8px;align-items:stretch;}
      .cx-inp{flex:1;min-width:0;border:2.5px solid #CBD5E1;border-radius:16px;padding:14px 14px;font-size:20px;font-weight:700;font-family:inherit;color:#0F172A;background:#FFFFFF;outline:none;transition:border-color .2s ease,box-shadow .2s ease;}
      .cx-inp:focus{border-color:#6366F1;box-shadow:0 0 0 4px rgba(99,102,241,.16);}
      .cx-mic{flex:0 0 54px;border:2px solid #CBD5E1;border-radius:16px;background:#F8FAFC;font-size:24px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background-color .2s ease,border-color .2s ease;}
      .cx-mic.on{background:#FEE2E2;border-color:#EF4444;animation:cxPulse 1.1s ease-in-out infinite;}
      @keyframes cxPulse{0%,100%{transform:scale(1);}50%{transform:scale(1.06);}}
      .cx-actions{display:flex;gap:8px;}
      .cx-hint-btn{flex:0 0 auto;border:2px solid #F59E0B;background:#FFFBEB;color:#92400E;border-radius:14px;padding:12px 14px;font-family:'Jua';font-size:16px;cursor:pointer;white-space:nowrap;}
      .cx-submit-btn{flex:1;border:0;border-radius:14px;padding:13px 14px;background:linear-gradient(135deg,#4F46E5,#6366F1);color:#FFFFFF;font-family:'Jua';font-size:19px;cursor:pointer;box-shadow:0 4px 0 #3730A3;}
      .cx-submit-btn:active{transform:translateY(2px);}
      .cx-hint-box{margin-top:10px;background:#FFFBEB;border:2px solid #FCD34D;border-radius:14px;padding:10px 12px;font-size:16px;font-weight:700;color:#78350F;line-height:1.45;}
      .cx-help-cards{margin-top:10px;display:flex;flex-direction:column;gap:7px;}
      .cx-help-title{font-family:'Jua';font-size:15px;color:#475569;margin-bottom:2px;}
      .cx-chip{border:2px solid #CBD5E1;background:#FFFFFF;border-radius:14px;padding:12px 14px;font-family:'Jua';font-size:18px;color:#1E293B;text-align:left;cursor:pointer;transition:transform .14s ease,border-color .18s ease;}
      .cx-chip:active{transform:scale(.98);}
      .cx-fb{margin-top:12px;border-radius:18px;padding:14px;animation:cxIn .3s ease both;}
      .cx-fb.ok{background:#ECFDF5;border:2.5px solid #22C55E;color:#14532D;}
      .cx-fb.no{background:#FFF1F2;border:2.5px solid #FDA4AF;color:#881337;}
      .cx-fb-hd{font-family:'Jua';font-size:19px;margin-bottom:6px;}
      .cx-fb-body{font-size:17px;line-height:1.55;color:#1E293B;word-break:keep-all;}
      .cx-intro{background:#F5F3FF;border:2.5px solid #C4B5FD;border-radius:18px;padding:16px;font-size:18.5px;line-height:1.6;color:#3B0764;}
    `;
    document.head.appendChild(st);
  }

  function play({ onDone, lv } = {}) {
    injectStyle();
    clear();
    const L = lv || level();
    const startedAt = Date.now();
    const list = pickQuestions(L);
    let idx = 0, firstTryOk = 0, wrongTotal = 0, usedHint = 0, usedCard = 0, triesHere = 0;
    const bar = typeof stageBar === 'function' && typeof session !== 'undefined' && session ? stageBar() : '';

    const v = el(`
      <div class="fade">${bar}
        <div class="panel cx-panel">
          <div class="cx-hud">
            <span class="cx-badge">💬 무슨 뜻일까? · ${L}단계</span>
            <span class="cx-prog" id="cxProg">${list.length}문제 중 첫 번째</span>
          </div>
          <div id="cxBody"></div>
        </div>
      </div>`);
    app.appendChild(v);
    const body = v.querySelector('#cxBody');
    const progEl = v.querySelector('#cxProg');

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    let activeRec = null;
    const stopRec = () => { if (activeRec) { try { activeRec.stop(); } catch (e) {} activeRec = null; } };

    function renderIntro() {
      const lvDesc = [
        '',
        '1단계: 짧은 글에서 핵심 정보(어디·언제·무엇)를 직접 적어 봐요.',
        '2단계: 상대방이 지금 어떤 기분·상태인지 읽어 보고 적어 봐요.',
        '3단계: 돌려 말한 문장의 진짜 속뜻을 파악해서 적어 봐요.',
        '4단계: 짧은 대화를 읽고 상황에 맞는 답을 직접 적어 봐요.',
      ][L] || '';
      body.innerHTML = `
        <div class="cx-intro">
          <b>💬 무슨 뜻일까? (내 말로 답하기)</b><br>
          짧은 문자나 대화를 천천히 읽고, <b>무슨 뜻인지 빈칸에 직접 적어 보세요.</b> 😊<br>
          길게 안 써도 돼요! <b>핵심 단어 1~2개</b>만 적어도 정답이에요.<br>
          잘 떠오르지 않으면 <b>💡 힌트 보기</b>를 눌러 보세요.
          <div style="margin-top:8px;padding:8px 10px;border-radius:12px;background:#FFFFFF;font-size:15.5px;font-weight:700;color:#4C1D95;">${lvDesc}</div>
        </div>
        <button class="btn btn-primary" type="button" id="cxStart" style="margin-top:12px;font-size:22px;padding:16px;">시작하기 →</button>
      `;
      body.querySelector('#cxStart').addEventListener('click', () => renderQuestion());
    }

    function renderQuestion() {
      stopRec();
      const item = list[idx];
      api.current = item;
      triesHere = 0;
      let hintShown = false;
      progEl.textContent = idx ? `${list.length}문제 중 ${idx}개 했어요` : `${list.length}문제 중 첫 번째`;

      body.innerHTML = `
        <div class="cx-card">
          <div class="cx-who">${item.face} ${esc(item.who)}</div>
          <div class="cx-msg" id="cxMsg">${esc(item.text).replace(/\n/g, '<br>')}</div>
          <div class="cx-q">❓ ${esc(item.q)}</div>
        </div>
        <div class="cx-form" id="cxForm">
          <div class="cx-inp-row">
            <input type="text" class="cx-inp" id="cxInp" placeholder="핵심 단어 1~2개로 적어 보세요" autocomplete="off">
            ${SpeechRec ? '<button type="button" class="cx-mic" id="cxMic" title="말로 입력하기">🎤</button>' : ''}
          </div>
          <div class="cx-actions">
            <button type="button" class="cx-hint-btn" id="cxHintBtn">💡 힌트</button>
            <button type="button" class="cx-submit-btn" id="cxSubmitBtn">정답 확인하기 ✓</button>
          </div>
        </div>
        <div id="cxExtra"></div>
      `;

      const msgEl = body.querySelector('#cxMsg');
      const inp = body.querySelector('#cxInp');
      const extra = body.querySelector('#cxExtra');
      const hintBtn = body.querySelector('#cxHintBtn');
      const submitBtn = body.querySelector('#cxSubmitBtn');
      const micBtn = body.querySelector('#cxMic');

      const showHint = () => {
        if (!hintShown) {
          hintShown = true;
          usedHint++;
          msgEl.innerHTML = highlightClue(item.text, item.clue);
        }
        extra.innerHTML = `<div class="cx-hint-box">💡 <b>단서 형광펜을 칠해 드렸어요!</b><br>${esc(item.hint)}</div>`;
      };

      const showResult = (isOk, typed) => {
        stopRec();
        msgEl.innerHTML = highlightClue(item.text, item.clue);
        const formEl = body.querySelector('#cxForm');
        if (formEl) formEl.style.display = 'none';
        if (typeof beep === 'function') beep(isOk ? 880 : 320, 0.12);
        const isLast = idx >= list.length - 1;
        extra.innerHTML = `
          <div class="cx-fb ${isOk ? 'ok' : 'no'}">
            <div class="cx-fb-hd">${isOk ? '🎉 정확해요! 문맥을 딱 이해하셨어요!' : '🌷 괜찮아요! 이런 뜻이었어요'}</div>
            <div class="cx-fb-body">
              ${typed ? `<div style="margin-bottom:6px;font-size:15px;color:#475569;">적으신 답: <b>"${esc(typed)}"</b> · 모범 답: <b>${esc(item.sample)}</b></div>` : ''}
              ${item.why}
            </div>
          </div>
          <button class="btn btn-primary" type="button" id="cxNextBtn" style="margin-top:10px;font-size:21px;padding:15px;">${isLast ? '결과 보기 →' : '다음 문제 →'}</button>
        `;
        extra.querySelector('#cxNextBtn').addEventListener('click', () => {
          idx++;
          if (idx >= list.length) finish();
          else renderQuestion();
        });
      };

      const showHelpCards = (typed) => {
        usedCard++;
        msgEl.innerHTML = highlightClue(item.text, item.clue);
        const opts = shuffle(item.choices || [item.sample]);
        extra.innerHTML = `
          <div class="cx-fb no" style="margin-top:8px;">
            <div class="cx-fb-hd">😊 조금 헷갈리셨죠? 노란 형광펜 부분을 보며 골라 보세요!</div>
            <div class="cx-fb-body" style="font-size:15.5px;">적으신 말("${esc(typed)}")과 뜻이 조금 달라요. 아래 카드 중에서 가장 가까운 뜻을 눌러 보세요.</div>
          </div>
          <div class="cx-help-cards">
            <div class="cx-help-title">🃏 도움 카드 (이 중에서 골라 보세요)</div>
            ${opts.map((c, i) => `<button type="button" class="cx-chip" data-c="${esc(c)}" data-i="${i}">${esc(c)}</button>`).join('')}
          </div>
        `;
        extra.querySelectorAll('.cx-chip').forEach((btn) => {
          btn.addEventListener('click', () => {
            const picked = btn.dataset.c;
            if (picked === item.sample) {
              showResult(true, picked);
            } else {
              wrongTotal++;
              btn.style.opacity = '0.45';
              btn.disabled = true;
              if (typeof beep === 'function') beep(260, 0.1);
            }
          });
        });
      };

      const onSubmit = () => {
        const val = (inp.value || '').trim();
        if (!val) {
          extra.innerHTML = `<div class="cx-hint-box">✍️ 생각나는 핵심 단어 1~2개만 짧게 적어 보세요! 잘 모르겠으면 <b>💡 힌트</b>를 눌러도 돼요.</div>`;
          inp.focus();
          return;
        }
        if (checkAnswer(item, val)) {
          if (triesHere === 0) firstTryOk++;
          showResult(true, val);
          return;
        }
        triesHere++;
        wrongTotal++;
        if (typeof beep === 'function') beep(260, 0.12);
        if (triesHere === 1) {
          hintShown = true;
          msgEl.innerHTML = highlightClue(item.text, item.clue);
          extra.innerHTML = `
            <div class="cx-fb no" style="margin-top:8px;">
              <div class="cx-fb-hd">😊 아깝네요! 한 번 더 생각해 볼까요?</div>
              <div class="cx-fb-body">위 지문에 <b>노란 형광펜</b>을 칠해 드렸어요.<br>💡 ${esc(item.hint)}</div>
            </div>
          `;
          inp.select();
          inp.focus();
        } else {
          showHelpCards(val);
        }
      };

      hintBtn.addEventListener('click', showHint);
      submitBtn.addEventListener('click', onSubmit);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit(); } });

      if (micBtn && SpeechRec) {
        micBtn.addEventListener('click', () => {
          if (activeRec) { stopRec(); micBtn.classList.remove('on'); return; }
          try {
            const rec = new SpeechRec();
            rec.lang = 'ko-KR';
            rec.interimResults = false;
            rec.maxAlternatives = 1;
            activeRec = rec;
            micBtn.classList.add('on');
            rec.onresult = (ev) => {
              const txt = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
              if (txt) inp.value = txt.trim();
            };
            rec.onend = () => { activeRec = null; micBtn.classList.remove('on'); };
            rec.onerror = () => { activeRec = null; micBtn.classList.remove('on'); };
            rec.start();
          } catch (e) { activeRec = null; micBtn.classList.remove('on'); }
        });
      }
    }

    function finish() {
      stopRec();
      const score = Math.max(55, Math.min(100, Math.round(100 - wrongTotal * 8 - usedCard * 5)));
      const passed = firstTryOk >= 3 && wrongTotal <= 2;
      if (currentMember) {
        currentMember.ctxLevel = passed ? Math.min(MAX_LV, L + 1) : L;
        const prevSeen = Array.isArray(currentMember.ctxSeen) ? currentMember.ctxSeen : [];
        currentMember.ctxSeen = [...prevSeen, ...list.map(x => x.q + x.clue)].slice(-60);
        currentMember.ctxLog = [...(currentMember.ctxLog || []), {
          ts: new Date().toISOString(),
          lv: L,
          q: list.length,
          firstOk: firstTryOk,
          wrong: wrongTotal,
          hint: usedHint,
          card: usedCard,
          score,
          sec: Math.round((Date.now() - startedAt) / 1000),
        }].slice(-LOG_CAP);
        if (typeof saveMember === 'function') saveMember();
      }
      if (typeof confetti === 'function') confetti(wrongTotal === 0 ? 8 : 4);
      const inCourse = typeof session !== 'undefined' && session && session.stages[session.idx] && session.stages[session.idx].type === 'context';
      body.innerHTML = `
        <div class="cx-intro" style="text-align:center;">
          <div style="font-size:48px;margin-bottom:6px;">💬✨</div>
          <div style="font-family:'Jua';font-size:23px;color:#3B0764;margin-bottom:6px;">오늘의 문맥 연습 완료!</div>
          <div>${list.length}문제 중 <b>${firstTryOk}문제</b>를 한 번에 내 말로 맞히셨어요! 😊</div>
          <div style="font-size:15px;color:#5B21B6;margin-top:6px;">점수 ${score}점 · ${passed && L < MAX_LV ? `🚀 다음엔 ${L + 1}단계로 올라가요!` : '천천히 꾸준히 할수록 문맥이 더 또렷해져요!'}</div>
        </div>
        ${inCourse ? '<div class="wy-ask" style="margin-top:10px;">오늘은 아직 끝나지 않았어요. 다음 게임으로 넘어가요!</div>' : ''}
        <button class="btn btn-primary" type="button" id="cxDoneBtn" style="margin-top:10px;font-size:21px;padding:16px;">${inCourse ? '다음 게임 하러 가기 →' : '연습 마치기'}</button>
      `;
      body.querySelector('#cxDoneBtn').addEventListener('click', () => { if (onDone) onDone(score); });
    }

    renderIntro();
  }

  function injectAdminPanel(detailView, member) {
    const log = (member.ctxLog || []).slice().reverse();
    if (!log.length) return;
    const d = iso => { const t = new Date(iso); return `${t.getMonth() + 1}/${t.getDate()}`; };
    const panel = document.createElement('div');
    panel.className = 'admin-panel';
    panel.innerHTML = `<div class="section-title">💬 무슨 뜻일까? (${log.length}회 · 지금 ${Math.min(MAX_LV, Math.max(1, member.ctxLevel || 1))}단계)</div>
      ${log.slice(0, 12).map(r => `<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:14px;display:flex;justify-content:space-between;gap:8px;"><span>${d(r.ts)} · ${r.lv}단계 · ${r.sec}초</span><span>한번에 ${r.firstOk}/${r.q} · 힌트 ${r.hint} · 카드 ${r.card} · ${r.score}점</span></div>`).join('')}`;
    const anchor = detailView.querySelector('#back2');
    if (anchor) anchor.parentNode.insertBefore(panel, anchor); else detailView.appendChild(panel);
  }

  const api = { play, injectAdminPanel, checkAnswer, BANK, MAX_LV, current: null };
  window.CTX = api;
})();
