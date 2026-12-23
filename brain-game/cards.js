// ==========================================================
// 🎴 머털도사 카드 목록 정리 (window.CARDS)
// 1) assets/cards 폴더에는 이름의 저장 방식(한글 조합형·완성형)만 다른 같은 그림이 두 벌씩 올라가 있어서,
//    그대로 읽으면 카드가 두 배로 보인다. 같은 카드는 한 장으로 합치고, 예전에 저장된 번호로 모은 장수도 더해 준다.
//    저장된 회원 기록은 고치지 않는다 (읽을 때만 합친다).
// 2) 원본 그림은 한 장에 2MB가 넘어 느리다. 가벼운 그림(assets/cards_small)이 있으면 그것을 먼저 보여 준다.
//    새 카드는 assets/cards 에 원본만 넣어도 된다. 가벼운 그림도 만들려면:
//    cwebp -resize 640 0 -q 80 원본 -o assets/cards_small/card_NN.webp  → 아래 SMALL에 한 줄 추가
// ==========================================================
(function () {
  const DIR = 'assets/cards/', SMALL_DIR = 'assets/cards_small/';
  const SMALL = {
    '머털도사_1.jpg': 'card_01.webp',
    '머털도사_1_움직임.gif': 'card_02.webp',
    '머털도사_2.png': 'card_03.webp',
    '머털도사_3.png': 'card_04.webp',
    '머털도사_3_스페셜.png': 'card_05.webp',
    '머털도사_4.png': 'card_06.webp',
    '머털도사_6.png': 'card_07.webp',
    '머털도사_7.png': 'card_08.webp',
    '머털도사_8.png': 'card_09.webp',
    '머털도사_9.png': 'card_10.webp',
    '머털도사_10.png': 'card_11.webp',
    '머털도사_11.png': 'card_12.webp',
    '머털도사_12.png': 'card_13.webp',
    '머털도사_13.png': 'card_14.webp',
    '머털도사_14.png': 'card_15.webp',
    '머털도사_15.png': 'card_16.webp',
    '머털도사_16.png': 'card_17.webp',
    '머털도사 17.png': 'card_18.webp',
    '머털도사_18.png': 'card_19.webp',
    '머털도사_19.png': 'card_20.webp',
    '머털도사_20.png': 'card_21.webp',
    '머털도사_21.png': 'card_22.webp',
    '머털도사_22.png': 'card_23.webp',
    '머털도사_23.png': 'card_24.webp',
    '머털도사_24.png': 'card_25.webp',
    '머털도사_25.png': 'card_26.webp',
    '머털도사_26.png': 'card_27.webp',
    '머털도사_27.png': 'card_28.webp',
    '머털도사_28.png': 'card_29.webp',
    '머털도사_29.png': 'card_30.webp',
    '머털도사_30.png': 'card_31.webp',
  };
  const alias = new Map();                                   // 예전 번호 → 지금 쓰는 번호
  const nfc = s => String(s).normalize('NFC');
  const idOf = fileName => 'asset_' + fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9가-힣_-]/g, '_');
  const nameOf = fileName => nfc(fileName).replace(/\.[^.]+$/, '').replace(/_/g, ' ');

  /** 폴더에서 읽은 파일 이름들을 카드 목록으로 바꾼다. 같은 그림은 한 번만 넣는다 */
  function fromFiles(fileNames) {
    const byName = new Map();
    fileNames.forEach(f => { const key = nfc(f), old = byName.get(key); if (!old || f === key) byName.set(key, f); });
    return [...byName.entries()].map(([key, file]) => {
      const id = idOf(key), old = idOf(key.normalize('NFD'));
      if (old !== id) alias.set(old, id);
      return { id, name: nameOf(key), file: DIR + file, small: SMALL[key] ? SMALL_DIR + SMALL[key] : null };
    }).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
  }
  /** 폴더 목록을 못 읽었을 때(인터넷 끊김 등) 쓰는 기본 목록 */
  const known = () => fromFiles(Object.keys(SMALL));

  /** 회원이 모은 카드 {번호: 장수}. 예전 번호로 저장된 것도 합쳐서 새로 만들어 돌려준다 */
  function owned(member) {
    if (!alias.size) known();
    return Object.entries((member && member.cards) || {}).reduce((out, [id, n]) => { const key = alias.get(id) || id; return { ...out, [key]: (out[key] || 0) + (Number(n) || 0) }; }, {});
  }
  const kinds = member => Object.keys(owned(member)).length;
  /** 예전 번호(예전에 복사해 둔 선물 링크 등)를 지금 쓰는 번호로 바꾼다 */
  function resolve(id) { if (!alias.size) known(); return alias.get(id) || id; }

  window.CARDS = { fromFiles, known, owned, kinds, resolve };
})();
