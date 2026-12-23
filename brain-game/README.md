# 오늘의 두뇌 운동 — 배포 가이드

## 1. 폴더 구성
```
index.html          ← 게임 본체 (로그인·오늘의 코스·관리자 화면)
*.js                ← 게임별 모듈 (context.js, direction.js, train.js, clean.js, glass.js, pet.js 등)
vendor/             ← 외부 라이브러리 (three.module.min.js: 편의점 가기 3D)
sw.js               ← 오프라인·캐시 (JS를 바꾸면 CACHE_VERSION을 올린다)
assets/              ← 그림·아이콘·소식 데이터, assets/cards/ 기본 카드
README.md           ← 이 안내문
```

> 지금은 저장소 `main` 브랜치에 푸시하면 GitHub Pages로 바로 배포됩니다(`https://marhacker-marketing-calendar.kr/brain-game/`). 아래 2번은 처음 만들 때의 안내입니다.

## 2. GitHub Pages로 배포하기

1. github.com에서 새 저장소(Repository)를 만듭니다. (Public으로 설정)
2. 이 폴더 안의 파일들(index.html, assets 폴더, README.md)을 저장소에 그대로 업로드합니다.
   - GitHub 웹사이트에서 저장소 페이지 → "Add file" → "Upload files"로 드래그앤드롭하면 됩니다.
3. 저장소 상단 메뉴 Settings → 왼쪽 메뉴 Pages로 들어갑니다.
4. Source를 "Deploy from a branch"로, Branch를 "main" / "/ (root)"로 선택 후 Save를 누릅니다.
5. 1~2분 뒤 `https://[내아이디].github.io/[저장소이름]/` 주소로 접속할 수 있습니다.
6. 이 주소를 부모님 폰에 링크로 보내드리면 됩니다. 홈 화면에 추가해두면 앱처럼 아이콘으로 쓸 수 있습니다.

## 3. 기본 카드(에셋 폴더) 등록하는 법

캐릭터 이미지 파일을 준비하신 뒤:

1. 이미지 파일을 `assets/cards/` 폴더 안에 넣습니다. (예: `assets/cards/pikachu.png`)
2. `index.html`을 열어 `DEFAULT_CARDS` 배열을 찾습니다. (파일 상단 스크립트 부분, `// 에셋 폴더 기본 카드` 라고 주석이 달려 있습니다)
3. 아래처럼 한 줄씩 추가합니다.

```js
const DEFAULT_CARDS = [
  { id:'default_pikachu', name:'피카츄', file:'assets/cards/pikachu.png' },
  { id:'default_naruto',  name:'나루토', file:'assets/cards/naruto.png' },
];
```

- `id`는 반드시 `default_`로 시작해야 합니다. (관리자 페이지에서 삭제 버튼이 안 뜨고 "기본" 표시가 붙습니다)
- `file`은 `assets/cards/` 안의 실제 파일 경로입니다.
- 다 넣으신 뒤 index.html을 다시 GitHub에 업로드(커밋)하시면 반영됩니다.

이 방식으로 넣은 카드는 base64 변환 없이 파일 그대로 로딩되기 때문에 브라우저 저장 용량(localStorage)을 전혀 쓰지 않습니다. 몇 장을 넣든 부담이 없습니다.

## 4. 관리자 페이지에서 나중에 추가하는 카드

배포 후에도 관리자 페이지(하단 "관리자 페이지" → 비밀번호 1128)에서 드래그앤드롭으로 카드를 계속 추가할 수 있습니다. 이렇게 추가한 카드는 그 기기의 브라우저(localStorage)에 저장되며, 장당 1.5MB 이하를 권장합니다. 여러 기기에서 똑같이 보이게 하려면 3번처럼 에셋 폴더에 파일로 넣는 방법을 쓰시는 게 안전합니다.

## 5. 데이터가 초기화되지 않는지 궁금하실 때

> 지금 회원 기록은 Firebase Firestore(`members/{생년월일 6자리}`)에 저장되고, Firestore를 못 쓸 때만 아래 localStorage 방식으로 저장됩니다.

이 배포 방식은 회원 정보·카드 수집 현황을 브라우저의 localStorage에 저장합니다. index.html이나 assets 폴더 내용을 나중에 업데이트해도, 주소(URL)가 그대로면 기존에 모은 데이터는 사라지지 않습니다. 저장 키 이름(`bg:member:`, `bg:cards:index` 등)을 코드에서 바꾸지 않는 한 안전합니다.

## 6. 최근 추가된 핵심 인지 훈련 게임

### 💬 무슨 뜻일까? (`context.js`)
- **만든 이유**: 문장이나 일상 대화의 문맥·의도를 파악하는 데 어려움을 겪는 어르신을 위해, 기존 `why.js`("왜?" 게임)의 복잡한 3단계 꼬리물기 대신 기초부터 차근차근 문맥을 익힐 수 있도록 제작했습니다. 엄마·아빠 두 분 메인 코스에서 기존 `why.js` 자리를 대체합니다.
- **게임 방식 (친절한 주관식)**:
  - 처음에는 보기가 숨겨진 **주관식 입력**으로 진행되어 찍지 않고 직접 뜻을 떠올려 1~2단어로 답합니다. (음성 입력 지원 기기에서는 `🎤` 말하기 입력 가능)
  - 동의어·어간 중심의 관대한 채점으로 타이핑 부담을 줄였습니다.
  - 1회 틀리거나 `💡 힌트`를 누르면 지문 속 핵심 단서에 **노란 형광펜**을 칠해 주고, 2회 틀리면 **도움 카드 3개**를 열어 좌절 없이 이해하고 넘어가도록 돕습니다.
- **4단계 구성**: 1단계(핵심 정보 찾기) → 2단계(상대 기분·상태 읽기) → 3단계(돌려 말하기·숨은 뜻 파악) → 4단계(짧은 대화 흐름 이해).

### 🏪 편의점 가기 (`direction.js`, 엄마 전용 격일 코스)
- 왼쪽·오른쪽·반대편 개념이 헷갈리는 어르신을 위한 **1인칭 여름 여의도 3D 사거리 방향 연습**입니다. 엄마 코스에서 격일로 나오며, 틀렸을 때 화살표 위치가 아니라 내 몸 기준 방향의 뜻을 그림과 함께 설명합니다.
- 장면은 진짜 3D(`direction_3d.js`, Three.js)로 그리고, 폰이 WebGL을 못 쓰거나 느리면 자동으로 2D 그림(`direction_scene.js`)으로 바뀝니다. 거리 배치는 `direction_scene.js`의 `layout()` 하나를 두 화면이 같이 씁니다. 나무·사람·자동차 같은 소품은 `direction_props.js`에 있습니다.
- 3단계 앞에는 시간 제한 없이 "반대편"만 익히는 짧은 연습(`direction_opposite.js`)이 하루 한 번 먼저 나옵니다.
- 버튼·카드·진행 줄 등 앱 전체 겉모습은 `theme.css`에서 다듬습니다.
- 싸우는 게임의 몬스터는 `monster3d.js`·`monster_models.js`, 홈 거실의 가족과 강아지는 `pet3d.js`·`pet3d_people.js`·`pet3d_props.js`가 3D로 그립니다. 둘 다 폰이 느리면 원래 그림으로 돌아갑니다.
- 관리자(1128) 홈의 `🧪 신기능 바로 해보기`에서 단계를 골라 바로 시험할 수 있고, 장면 왼쪽 위에 `3D` / `그림 화면` 표시가 뜹니다.
