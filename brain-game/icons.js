// ==========================================================
// 🖋️ 버튼·안내에 쓰는 그림 아이콘 (window.ICON)
// 폰마다 모양이 다른 이모지 대신 같은 굵기·같은 느낌으로 직접 그린 그림. 글자색을 따라간다(currentColor).
//   ICON('gift')            → <svg …> 글자 크기에 맞는 아이콘
//   ICON('gift', 28)        → 28px 아이콘
//   ICON.has('gift')        → 있는 아이콘인지
//   ICON.game('speed', 46)  → 게임마다 정해진 색 네모에 담긴 그림 (색은 코스 진행 줄과 같은 계열)
//   ICON.sky('rain', 40)    → 색이 들어간 날씨 그림    ICON.mood(0~3, 24) → 미세먼지 얼굴
//   ICON.plain('⚡ 순간 포착') → 앞에 붙은 이모지를 뗀 글자
// 안쪽 색칠은 class="t"(옅게) · class="f"(진하게)로 정한다. 선은 저절로 둥글게 이어진다.
// ==========================================================
(function () {
  const SHAPES = {
    // ---- 보상·선물 ----
    gift: '<path class="t" d="M4.500 11h15v8.200a1.800 1.800 0 0 1-1.800 1.800H6.300a1.800 1.800 0 0 1-1.800-1.800z"/><path class="t" d="M3 7.500h18V11H3z"/><path d="M12 7.500V21M12 7.500C9 7.500 6.700 6.600 6.700 4.700 6.700 3.500 7.600 3 8.500 3 10.600 3 12 7.500 12 7.500zM12 7.500c3 0 5.300-.9 5.300-2.800 0-1.200-.9-1.700-1.800-1.700C13.400 3 12 7.500 12 7.500z"/>',
    ice: '<path class="t" d="M12 2.800 20 7.300v9.400l-8 4.500-8-4.500V7.300z"/><path d="M4 7.300l8 4.500 8-4.500M12 11.800v9.400M6.900 12.200l1.700 1.500-1.200 1.900 1.700 1.300M15.300 14.300l1.900-1.600"/>',
    hammer: '<path class="t" d="M12.600 4.200 16 2.800l5.200 5.200-1.400 3.400-2.300-1-1.700 1.700-4.600-4.600 1.700-1.700z"/><path d="M12.700 9.300 4 18a2 2 0 0 0 2.900 2.900l8.700-8.700"/>',
    letter: '<rect class="t" x="3" y="5" width="18" height="14" rx="2.200"/><path d="M3.700 6.500 12 13l8.300-6.500"/>',
    bookmark: '<path class="t" d="M7 3h10a1 1 0 0 1 1 1v17l-6-4.200L6 21V4a1 1 0 0 1 1-1z"/><path d="M12 6.500v6M9.800 8.700h4.400"/>',
    card: '<rect class="t" x="5" y="2.800" width="14" height="18.400" rx="2.400"/><path class="f" d="M12 7.800l1.300 2.700 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z"/>',
    books: '<path class="t" d="M4 4h4.500v16H4zM8.500 6.500H13V20H8.500z"/><path class="t" d="m13.600 7.300 4-1.200 3.500 12.600-4 1.200z"/><path d="M4 16h4.500M8.500 16H13M15.900 15.900l4-1.100"/>',
    star: '<path class="f" d="M12 2.900l2.800 5.700 6.300.9-4.600 4.400 1.100 6.300-5.600-3-5.600 3 1.100-6.300-4.600-4.400 6.300-.9z"/>',
    trophy: '<path class="t" d="M7 3.500h10V10a5 5 0 0 1-10 0z"/><path d="M7 5.500H3.800c0 3.300 1.300 5 3.700 5.300M17 5.500h3.200c0 3.300-1.300 5-3.700 5.300M12 15v3.200M8 21h8M9.500 18.200h5"/>',
    medal: '<circle class="t" cx="12" cy="15" r="6"/><path d="M8.200 10.300 5 3h4.300l2.700 6 2.700-6H19l-3.200 7.300"/><path class="f" d="m12 12.300.9 1.700 1.900.3-1.400 1.300.3 1.900-1.700-.9-1.700.9.300-1.900-1.400-1.300 1.900-.3z"/>',
    coin: '<circle class="t" cx="12" cy="12" r="9"/><path class="f" d="m12 7.300 1.450 2.950 3.250.47-2.350 2.300.55 3.230L12 14.700l-2.900 1.550.55-3.230-2.350-2.300 3.250-.47z"/>',
    // ---- 옷장 ----
    hat: '<path class="t" d="M4.500 15.500C4.500 9.500 7.500 5.500 12 5.500s7.500 4 7.500 10z"/><rect class="t" x="3" y="15.500" width="18" height="4" rx="2"/><circle class="f" cx="12" cy="4" r="1.500"/>',
    scarf: '<path class="t" d="M10.200 9.800 8 20.500h5l1.800-10.700z"/><path class="t" d="M4 7.200C4 4.900 7.600 3 12 3s8 1.900 8 4.200-3.600 4.200-8 4.200-8-1.900-8-4.200z"/><path d="M7.300 7.200c0-1 2.100-1.800 4.700-1.800s4.700.8 4.700 1.800M8.600 17.500h4.900"/>',
    coat: '<path class="t" d="M8.500 3 4.500 5 2.500 12l3 1 .8-2.500V21h11.400V10.500l.8 2.500 3-1-2-7-4-2c-.6 1.500-1.900 2.300-3.500 2.300S9.100 4.500 8.500 3z"/><path d="M12 5.300V21M8 12.500h1.800M8 16h1.800M14.200 12.500H16M14.200 16H16"/>',
    hanger: '<path d="M12 9V7.800c0-.7.500-1.100 1.100-1.500a2.100 2.100 0 1 0-3.200-1.800"/><path class="t" d="M12 9 21 16.200c.9.700.4 2.300-.8 2.300H3.800c-1.200 0-1.700-1.600-.8-2.300z"/>',
    closet: '<rect class="t" x="4" y="2.800" width="16" height="16.700" rx="1.800"/><path d="M12 2.800v16.700M6.500 19.500V21.500M17.500 19.500V21.500M9.800 10v2.500M14.200 10v2.500"/>',
    box: '<path class="t" d="M12 2.800 20.500 7v10L12 21.200 3.500 17V7z"/><path d="M3.500 7l8.500 4.200L20.500 7M12 11.200v10M7.800 4.900l8.500 4.200v3.400"/>',
    // ---- 고르기·움직이기 ----
    check: '<path stroke-width="3" d="M4.500 12.800l4.900 4.900L19.500 7"/>',
    close: '<path stroke-width="2.800" d="M6 6l12 12M18 6 6 18"/>',
    next: '<path stroke-width="2.800" d="M9 5l7 7-7 7"/>',
    prev: '<path stroke-width="2.800" d="M15 5l-7 7 7 7"/>',
    arrow: '<path stroke-width="2.600" d="M4 12h15M13 6l6 6-6 6"/>',
    down: '<path stroke-width="2.800" d="M5 9l7 7 7-7"/>',
    home: '<path class="t" d="M5 10.500V20h14v-9.500"/><path d="M2.800 11.800 12 3.500l9.200 8.300M9.700 20v-5.500h4.600V20"/>',
    retry: '<path stroke-width="2.400" d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400"/><path stroke-width="2.400" d="M19.800 3.500v4.300h-4.300"/>',
    play: '<path class="f" d="M7 4.200v15.600a.9.9 0 0 0 1.400.8l12-7.800a.9.9 0 0 0 0-1.600l-12-7.800A.9.9 0 0 0 7 4.200z"/>',
    pause: '<path class="f" d="M7 4.500h3.200v15H7zM13.800 4.500H17v15h-3.200z"/>',
    zoom: '<circle class="t" cx="10.500" cy="10.500" r="7"/><path stroke-width="2.600" d="M15.700 15.700 21 21"/><path d="M10.500 7.700v5.600M7.700 10.500h5.600"/>',
    eye: '<path class="t" d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle class="f" cx="12" cy="12" r="3"/>',
    hint: '<path class="t" d="M12 3a6.500 6.500 0 0 0-3.700 11.800c.6.500.9 1.200.9 2v.7h5.600v-.7c0-.8.300-1.500.9-2A6.500 6.500 0 0 0 12 3z"/><path d="M9.700 20.700h4.600M10 11l2 1.800L14 11M12 12.800v4.700"/>',
    mic: '<rect class="t" x="9" y="2.800" width="6" height="11.500" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.200M8.500 21.200h7"/>',
    erase: '<path class="t" d="M8.300 5H20a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 20 19H8.300a2 2 0 0 1-1.500-.700L2.500 12l4.300-6.300A2 2 0 0 1 8.300 5z"/><path stroke-width="2.200" d="m11 9.500 5 5M16 9.500l-5 5"/>',
    lock: '<rect class="t" x="4.500" y="10.500" width="15" height="10.500" rx="2.400"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2.700"/>',
    touch: '<path class="t" d="M9 21c-1.700-1.800-3.800-5-4.600-6.500-.6-1.100.8-2.300 1.900-1.500L8.500 15V5.800a1.500 1.500 0 0 1 3 0V11l5.700 1.200c1.300.3 2.100 1.300 2 2.600L18.600 21z"/><path d="M6 6.500a4 4 0 0 1 8 0"/>',
    // ---- 게임 ----
    flame: '<path class="t" d="M12 2.800c.6 3.600 5.800 5.600 5.800 11.200A5.800 5.800 0 0 1 12 21.200 5.800 5.800 0 0 1 6.200 14c0-2.300 1.200-3.700 2.200-4.700.2 1.500.9 2.300 1.700 2.600C9.700 8.500 10.500 5.300 12 2.800z"/><path d="M12 21.200c-1.700 0-2.700-1.300-2.700-2.800 0-1.700 1.500-2.500 2.700-4.200 1.200 1.700 2.700 2.500 2.700 4.200 0 1.500-1 2.800-2.700 2.800z"/>',
    bolt: '<path class="f" d="M13.500 2.500 4.800 13.700h6l-1 7.800 9.400-11.800h-6.300z"/>',
    paw: '<path class="f" d="M12 12c-3 0-5.700 2.900-5.700 5.500 0 1.800 1.300 2.700 2.800 2.700 1.200 0 1.900-.5 2.900-.5s1.700.5 2.900.5c1.500 0 2.800-.9 2.800-2.700C17.700 14.900 15 12 12 12z"/><ellipse class="f" cx="5" cy="11" rx="1.800" ry="2.400"/><ellipse class="f" cx="9.300" cy="6.300" rx="1.900" ry="2.600"/><ellipse class="f" cx="14.700" cy="6.300" rx="1.900" ry="2.600"/><ellipse class="f" cx="19" cy="11" rx="1.800" ry="2.400"/>',
    bone: '<path class="t" d="M7.500 9.700 14.300 16.500a2.500 2.500 0 1 0 3.700 2 2.500 2.500 0 1 0 2-3.700L13.200 8a2.500 2.500 0 1 0-3.700-2 2.500 2.500 0 1 0-2 3.700z" transform="matrix(1 0 0 1 -1.700 -.3)"/>',
    heart: '<path class="f" d="M12 20.500S3.500 15.400 3.500 9.300A4.600 4.600 0 0 1 12 6.900a4.600 4.600 0 0 1 8.500 2.400c0 6.100-8.500 11.200-8.500 11.200z"/>',
    pencil: '<path class="t" d="M4 20l1.200-4.700L16.300 4.200a1.800 1.800 0 0 1 2.500 0l1 1a1.800 1.800 0 0 1 0 2.500L8.700 18.800z"/><path d="m14.300 6.200 3.500 3.500"/>',
    abc: '<rect class="t" x="2.800" y="6" width="18.400" height="12" rx="2.200"/><path d="M6 9.500h.01M9 9.500h.01M12 9.500h.01M15 9.500h.01M18 9.500h.01M6 12.300h.01M18 12.300h.01M8.500 15h7M9 12.300h.01M12 12.300h.01M15 12.300h.01"/>',
    calc: '<rect class="t" x="4.500" y="2.800" width="15" height="18.400" rx="2.200"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16.500h.01M12 16.500h.01M16 16.500h.01" stroke-width="2.200"/>',
    pairs: '<rect class="t" x="2.800" y="5.500" width="9" height="13" rx="1.800"/><rect class="t" x="13" y="5.500" width="8.200" height="13" rx="1.800"/><path d="M7.300 10v4M5.300 12h4M17.100 10v4M15.100 12h4"/>',
    pot: '<path class="t" d="M4.500 10h15v6.500A3.500 3.500 0 0 1 16 20H8a3.500 3.500 0 0 1-3.500-3.500z"/><path d="M2.500 12h2M19.500 12h2M3.500 10h17M9.500 7c-.8-1 .8-2 0-3.200M14 7c-.8-1 .8-2 0-3.200"/>',
    chat: '<path class="t" d="M4.500 4h15A1.500 1.500 0 0 1 21 5.500v9a1.500 1.500 0 0 1-1.500 1.500H12l-5 4v-4H4.500A1.500 1.500 0 0 1 3 14.500v-9A1.500 1.500 0 0 1 4.500 4z"/><path d="M8 8.500h8M8 12h5"/>',
    store: '<path class="t" d="M4 10v10h16V10"/><path class="t" d="M3 9.500 4.800 4h14.400L21 9.500a2.300 2.300 0 0 1-4.500 0 2.300 2.300 0 0 1-4.500 0 2.300 2.300 0 0 1-4.500 0A2.300 2.300 0 0 1 3 9.500z"/><path d="M9.500 20v-5.500h5V20"/>',
    map: '<path class="t" d="M3 6l6-2.500 6 2.500 6-2.500V18l-6 2.500L9 18l-6 2.500z"/><path d="M9 3.500V18M15 6v14.500"/>',
    // ---- 소식·생활 ----
    news: '<path class="t" d="M3 5h14.500v13a2 2 0 0 0 2 2H5a2 2 0 0 1-2-2z"/><path d="M17.500 9H21v9a1.800 1.800 0 0 1-1.700 2M6 8.500h8.500M6 12h3.500v4.500H6zM12 12.500h2.500M12 16h2.500"/>',
    radio: '<rect class="t" x="3" y="8" width="18" height="12.500" rx="2.200"/><circle cx="8.500" cy="14.200" r="3"/><path d="M14.500 12h3.500M14.500 16.300h3.500M6 8l11-5"/>',
    video: '<rect class="t" x="2.500" y="5" width="19" height="14" rx="3.500"/><path class="f" d="M10 9v6l5.200-3z"/>',
    sun: '<circle class="t" cx="12" cy="12" r="4.500"/><path d="M12 2.500v2.200M12 19.300v2.200M2.500 12h2.200M19.300 12h2.200M5.300 5.300l1.500 1.500M17.200 17.200l1.500 1.500M5.300 18.700l1.500-1.500M17.200 6.800l1.500-1.500"/>',
    cloud: '<path class="t" d="M7 18.500a4.500 4.500 0 0 1-.5-9 6 6 0 0 1 11.500 1.300 3.900 3.900 0 0 1-.5 7.700z"/>',
    calendar: '<rect class="t" x="3.500" y="5" width="17" height="15.500" rx="2.200"/><path d="M3.500 10h17M8 2.800V6.500M16 2.800V6.500M8 14h.01M12 14h.01M16 14h.01M8 17.300h.01M12 17.300h.01" stroke-width="2.100"/>',
    chart: '<path class="t" d="M4 13h3.800v7H4zM10.100 8.500h3.800V20h-3.800zM16.200 4H20v16h-3.800z"/>',
    clock: '<circle class="t" cx="12" cy="12" r="9"/><path d="M12 6.800V12l3.500 2.200"/>',
    people: '<circle class="t" cx="8.500" cy="8" r="3.500"/><path class="t" d="M2.500 20c0-3.700 2.500-6 6-6s6 2.300 6 6z"/><path d="M15.500 4.800a3.500 3.500 0 0 1 0 6.400M17 14.300c2.700.6 4.500 2.700 4.500 5.700"/>',
    gear: '<path class="t" d="M12 2.800l1.500 2.600 3-.4.8 2.900 2.800 1.200-1.200 2.900 1.200 2.900-2.800 1.200-.8 2.900-3-.4-1.500 2.600-1.500-2.600-3 .4-.8-2.900-2.800-1.200L5.100 12 3.900 9.100l2.800-1.200.8-2.900 3 .4z"/><circle cx="12" cy="12" r="3"/>',
    tree: '<path class="t" d="M12 2.500 7 9h2.500L5.500 14.500H9L4.500 19h15L15 14.500h3.500L14.500 9H17z"/><path d="M12 19v2.700"/>',
    broom: '<path d="M19.500 3.500 12.500 11"/><path class="t" d="M10.500 9.500l4.500 4.500c-1 4.500-4.500 7-10.500 7.500C5 15.500 6.500 11 10.500 9.500z"/><path d="M8 17l2.500-2.500M10.700 19l1.800-2.500"/>',
    camera: '<path class="t" d="M4.500 7h3l1.500-2.500h6L16.500 7h3A1.500 1.500 0 0 1 21 8.500v9.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18V8.500A1.500 1.500 0 0 1 4.500 7z"/><circle cx="12" cy="13" r="3.700"/>',
    link: '<path stroke-width="2.300" d="M10 14a4 4 0 0 0 5.700 0l3.300-3.300a4 4 0 0 0-5.700-5.700L12 6.300M14 10a4 4 0 0 0-5.700 0L5 13.300A4 4 0 0 0 10.700 19l1.300-1.300"/>',
    logout: '<path class="t" d="M13 3.500H5.500A1.500 1.500 0 0 0 4 5v14a1.500 1.500 0 0 0 1.500 1.500H13"/><path stroke-width="2.300" d="M10 12h10.500M16.500 8l4 4-4 4"/>',
    // ---- 게임 이름 옆 ----
    note: '<path d="M9 17.500V5.800l10-2.300v11.700M9 9.300 19 7"/><ellipse class="f" cx="6.400" cy="17.700" rx="2.700" ry="2.200"/><ellipse class="f" cx="16.400" cy="15.400" rx="2.700" ry="2.200"/>',
    abacus: '<rect class="t" x="2.800" y="4" width="18.400" height="16" rx="2.200"/><path d="M2.800 9.300h18.400M7.300 4v16M12 4v16M16.700 4v16"/><g class="f" stroke="none"><ellipse cx="7.300" cy="6.600" rx="2" ry="1.350"/><ellipse cx="12" cy="6.600" rx="2" ry="1.350"/><ellipse cx="16.700" cy="6.600" rx="2" ry="1.350"/><ellipse cx="7.300" cy="12.200" rx="2" ry="1.350"/><ellipse cx="7.300" cy="15" rx="2" ry="1.350"/><ellipse cx="12" cy="17.300" rx="2" ry="1.350"/><ellipse cx="16.700" cy="14.500" rx="2" ry="1.350"/><ellipse cx="16.700" cy="17.300" rx="2" ry="1.350"/></g>',
    puzzle: '<path class="t" d="M3.500 8h4.700c-1-2.700.3-4.800 2.500-4.800S14.200 5.300 13.200 8H17v4c2.700-1 4.700.3 4.700 2.500S19.700 18 17 17v4H3.500v-4.300c2.300.6 3.900-.5 3.900-2.100s-1.600-2.700-3.900-2.100z"/>',
    target: '<circle class="t" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle class="f" cx="12" cy="12" r="1.600"/>',
    ask: '<path class="t" d="M4.500 3.300h15A1.500 1.500 0 0 1 21 4.800v11a1.500 1.500 0 0 1-1.500 1.500h-7l-5 4v-4h-3A1.500 1.500 0 0 1 3 15.800v-11a1.500 1.500 0 0 1 1.500-1.500z"/><path stroke-width="2.200" d="M9.600 8.100a2.450 2.450 0 1 1 3.600 2.200c-.8.400-1.200.8-1.200 1.500M12 14.300h.01"/>',
    chef: '<path class="t" d="M6.300 13.600A4.400 4.400 0 0 1 7 5a5.300 5.300 0 0 1 10 0 4.400 4.400 0 0 1 .7 8.600V20.500H6.300z"/><path d="M6.300 16.900h11.400M10 13.500v-2.300M14 13.500v-2.300"/>',
    teach: '<rect class="t" x="2.800" y="3.300" width="18.400" height="12.700" rx="1.900"/><path d="M6.300 7.300h6.500M6.300 11.300h4M12 16v2.200M8 21l4-2.800 4 2.800"/><path stroke-width="2.300" d="m17.700 7-3 4.700"/>',
    // ---- 안내·도구 ----
    info: '<circle class="t" cx="12" cy="12" r="9.300"/><path stroke-width="2.600" d="M12 11.200v5.300M12 7.400h.01"/>',
    question: '<circle class="t" cx="12" cy="12" r="9.300"/><path stroke-width="2.300" d="M9.200 9.500a2.900 2.900 0 1 1 4.200 2.600c-1 .5-1.400 1-1.400 2M12 17.300h.01"/>',
    bible: '<path class="t" d="M12 6.300C10 4.900 7 4.400 2.800 4.700v13.800c4.200-.3 7.200.2 9.200 1.600 2-1.400 5-1.900 9.200-1.600V4.700C17 4.400 14 4.900 12 6.300z"/><path d="M12 6.300v13.800M16.600 8.300v6.400M14.600 10.500h4"/>',
    book: '<path class="t" d="M12 6.300C10 4.900 7 4.400 2.800 4.700v13.800c4.200-.3 7.200.2 9.200 1.600 2-1.400 5-1.900 9.200-1.600V4.700C17 4.400 14 4.900 12 6.300z"/><path d="M12 6.300v13.800M5.700 8.700c1.400 0 2.500.2 3.500.5M5.700 12.200c1.400 0 2.500.2 3.500.5M18.300 8.700c-1.400 0-2.500.2-3.500.5M18.300 12.200c-1.400 0-2.500.2-3.500.5"/>',
    list: '<rect class="t" x="4.500" y="4.500" width="15" height="17" rx="2"/><path class="t" d="M9 2.700h6v3.600H9z"/><path d="M8.500 11h7M8.500 15.500h7"/>',
    minus: '<path stroke-width="3.200" d="M5 12h14"/>',
    plus: '<path stroke-width="3.200" d="M5 12h14M12 5v14"/>',
    install: '<rect class="t" x="6" y="2.300" width="12" height="19.400" rx="2.700"/><path stroke-width="2.300" d="M12 6.500v7.700M8.900 11.300l3.100 3.100 3.100-3.100"/><path d="M10.300 18.500h3.400"/>',
    phone: '<rect class="t" x="6" y="2.300" width="12" height="19.400" rx="2.700"/><path d="M10.300 18.500h3.400"/>',
    call: '<path class="t" d="M6.300 3.300 9.500 4l1.300 4.100-2.100 1.700a12.500 12.500 0 0 0 5.500 5.500l1.700-2.100L20 14.500l.7 3.200a2.200 2.200 0 0 1-2.200 2.600C10.700 20.300 3.700 13.300 3.700 5.500a2.200 2.200 0 0 1 2.600-2.200z"/>',
    open: '<path class="t" d="M18 13.800V19a1.700 1.700 0 0 1-1.700 1.700H5A1.700 1.700 0 0 1 3.300 19V7.700A1.700 1.700 0 0 1 5 6h5.200"/><path stroke-width="2.400" d="M14.300 3.300h6.400v6.400M20.200 3.800l-9 9"/>',
    warn: '<path class="t" d="M12 3.200 22 20.500H2z"/><path stroke-width="2.500" d="M12 9.300v5M12 17.500h.01"/>',
    hand: '<path class="t" d="M7.300 12.700V6.400a1.450 1.450 0 0 1 2.900 0V4.500a1.450 1.450 0 0 1 2.900 0v1.400a1.450 1.450 0 0 1 2.900 0v2.500a1.450 1.450 0 0 1 2.900 0V14c0 4.500-2.500 7.500-6.500 7.500-3 0-4.500-1.500-5.900-4l-2.700-4.700c-.8-1.500 1-2.700 2.200-1.500z"/><path d="M10.200 6.400v4.800M13.100 5.900v5.300M16 8.400v3.300"/>',
    thumb: '<path class="t" d="M8 10.300 11.300 3c1.900 0 2.900 1.200 2.700 2.900l-.5 3.600h5a2 2 0 0 1 2 2.400l-1.300 6.500a2.200 2.200 0 0 1-2.200 1.800H8z"/><path class="t" d="M3.300 10.300H8v9.900H3.300z"/>',
    sparkle: '<path class="f" stroke-width="1" d="M10.500 4c.9 5.300 3.200 7.600 8.500 8.500-5.300.9-7.600 3.200-8.500 8.500-.9-5.300-3.200-7.600-8.500-8.500 5.300-.9 7.600-3.200 8.500-8.500z"/><path class="f" stroke-width="1" d="M19 2.300c.3 2 1.100 2.800 3 3.100-1.900.3-2.700 1.100-3 3.100-.3-2-1.100-2.800-3-3.100 1.900-.3 2.700-1.100 3-3.100z"/>',
    timer: '<circle class="t" cx="12" cy="13.700" r="7.900"/><path d="M12 9.700v4.200l2.700 1.700M9.300 2.700h5.400M12 2.700v3.100M18.300 7.300l1.500-1.500"/>',
    flag: '<path stroke-width="2.200" d="M5.300 21.500V3.300"/><path class="t" d="M5.300 4.700c3-2 5.700 1.400 8.700.4 2-.6 3.600-.7 5.200-.2l-2 4.600 2 4.600c-1.600-.5-3.200-.4-5.200.2-3 1-5.700-2.400-8.700-.4z"/>',
    trash: '<path class="t" d="M5.500 7.500h13L17.500 21h-11z"/><path d="M3.500 7.500h17M9 7.500V4.300h6v3.200M10 11.500V17M14 11.500V17"/>',
    lab: '<path class="t" d="M9.500 3v6.500L4.300 18a2.300 2.300 0 0 0 2 3.500h11.400a2.300 2.300 0 0 0 2-3.500l-5.200-8.500V3z"/><path d="M8 3h8M7 14.700h10"/>',
    key: '<circle class="t" cx="8" cy="8" r="4.800"/><path stroke-width="2.300" d="M11.500 11.500 20 20M16 16l2.600-2.600M18.800 18.800l2-2"/>',
    bell: '<path class="t" d="M6 10.300a6 6 0 0 1 12 0c0 5 2.200 6.700 2.200 6.700H3.800S6 15.300 6 10.300z"/><path d="M12 4.300V2.700M10 20.300a2.200 2.200 0 0 0 4 0"/>',
    // ---- 사람·집·계절 ----
    user: '<circle class="t" cx="12" cy="8" r="4.200"/><path class="t" d="M4 20.700c0-4.300 3.200-7 8-7s8 2.700 8 7z"/>',
    family: '<circle class="t" cx="6.800" cy="6.800" r="3"/><circle class="t" cx="17.200" cy="6.800" r="3"/><path d="M2 18.500c0-4.200 1.700-6.700 4.600-6.700.8 0 1.500.2 2 .5M22 18.500c0-4.200-1.700-6.700-4.600-6.700-.8 0-1.500.2-2 .5"/><circle class="t" cx="12" cy="13.300" r="2.400"/><path class="t" d="M7.500 21c0-2.700 1.600-4.300 4.500-4.300s4.500 1.600 4.500 4.300z"/>',
    crown: '<path class="t" d="M3 8l5 3.800 4-7.500 4 7.500L21 8l-1.700 10H4.700z"/><path d="M4.700 21.300h14.600"/>',
    gamepad: '<path class="t" d="M7.500 7h9a5 5 0 0 1 5 5.300l-.3 3.700a2.700 2.700 0 0 1-4.700 1.500L14.700 15.500H9.300l-1.800 2A2.700 2.700 0 0 1 2.800 16l-.3-3.700a5 5 0 0 1 5-5.300z"/><path stroke-width="2.200" d="M8 9.800v3.400M6.300 11.500h3.400M15 10.500h.01M17.300 12.600h.01"/>',
    walk: '<circle class="f" cx="13.200" cy="4.200" r="1.700"/><path stroke-width="2.300" d="M12.500 8.700 11 14.200l3.200 2.600.8 4.500M11 14.200 8.300 21M12.500 8.700l-4 2-1 3M12.500 8.700l2.300 3 3 1"/>',
    pin: '<path class="t" d="M12 21.700s7.300-6.500 7.300-11.700a7.300 7.300 0 0 0-14.600 0c0 5.200 7.300 11.700 7.300 11.700z"/><circle class="f" cx="12" cy="10" r="2.300"/>',
    moon: '<path class="t" d="M20.500 14.300A8.700 8.700 0 0 1 9.700 3.500a8.700 8.700 0 1 0 10.800 10.800z"/>',
    snow: '<path d="M12 2.800v18.400M4 7.400l16 9.200M20 7.400 4 16.600M12 6.700 9.800 4.800M12 6.700l2.200-1.900M12 17.300l-2.200 1.900M12 17.300l2.200 1.900M7.400 9.400l-2.800.9M7.400 9.400l-.6-2.900M16.600 14.600l2.800-.9M16.600 14.600l.6 2.900M16.600 9.400l2.800.9M16.600 9.400l.6-2.900M7.400 14.600l-2.800-.9M7.400 14.600l-.6 2.900"/>',
    flower: '<g class="t" stroke-width="1.500"><circle cx="12" cy="5.700" r="3.600"/><circle cx="18" cy="10.100" r="3.600"/><circle cx="15.700" cy="17.200" r="3.600"/><circle cx="8.300" cy="17.200" r="3.600"/><circle cx="6" cy="10.100" r="3.600"/></g><circle class="f" cx="12" cy="12" r="1.900"/>',
    leaf: '<path class="t" d="M5.700 18.300C2.700 9.700 8.700 3.700 20.300 3.700c.6 11.600-5.600 17.600-14.600 14.600z"/><path d="M3.700 20.700C6 15.700 9.300 12 14.300 9.300"/>',
    pouch: '<path class="t" d="M8 8.700c-3 1.900-4.700 4.800-4.700 7.500 0 3.300 2.700 5.100 8.700 5.100s8.700-1.800 8.700-5.100c0-2.700-1.700-5.600-4.700-7.500z"/><path d="M7.300 8.700h9.400M8.700 8.700 6.500 4l3.700 1L12 2.900 13.800 5l3.700-1-2.200 4.700M9.700 13.500c1.500 1.100 3.100 1.100 4.600 0"/><circle class="f" cx="12" cy="16.500" r="1.100"/>',
    // ---- 날씨 때 챙길 것 ----
    umbrella: '<path class="t" d="M2.800 12.300a9.200 9.200 0 0 1 18.400 0c-1.500-1.400-3.100-1.400-4.600 0-1.500-1.400-3.100-1.400-4.600 0-1.500-1.400-3.100-1.400-4.600 0-1.500-1.400-3.100-1.400-4.600 0z"/><path d="M12 3.100V2M12 12.300v6.400a2.300 2.300 0 0 0 4.500.7"/>',
    mask: '<path class="t" d="M5 8.700C7.500 8.700 9.500 6.700 12 6.700s4.500 2 7 2v4.800c0 3.300-3.400 5.800-7 5.800s-7-2.500-7-5.800z"/><path d="M5 9.700c-1.800-.4-3 .6-3 2.100s1.300 2.500 3.200 2.300M19 9.700c1.800-.4 3 .6 3 2.100s-1.300 2.500-3.200 2.300M8.700 11.500h6.600M8.700 14.700h6.600"/>',
    thermo: '<path class="t" d="M9.300 13.700V5.200a2.700 2.700 0 0 1 5.400 0v8.500a4.700 4.700 0 1 1-5.400 0z"/><path stroke-width="2.500" d="M12 8.300v8.500"/><circle class="f" cx="12" cy="17.500" r="1.500"/>',
    wind: '<path stroke-width="2.200" d="M3 9h11.300a2.900 2.900 0 1 0-2.800-3.700M3 13h15.300a2.900 2.900 0 1 1-2.800 3.700M3 17h7.500a2.300 2.300 0 1 1-2.200 3"/>',
    drop: '<path class="t" d="M12 2.700c3.600 4.600 6.700 7.900 6.700 11.900a6.700 6.700 0 0 1-13.400 0c0-4 3.100-7.300 6.700-11.900z"/><path d="M9 14.700a3.200 3.200 0 0 0 2.700 3"/>',
    // ---- 라디오 갈래 ----
    cross: '<path class="t" d="M9.800 2.700h4.400v5h5v4.400h-5v9.200H9.800v-9.200h-5V7.700h5z"/>',
    violin: '<path class="t" d="M9.700 9.300c1.700-1.700 3.700-1.500 4.400-.7.900.8 1.100 2.800-.6 4.500-.9.900-.5 1.600-.5 2.900a5.400 5.400 0 1 1-6-6c1.300 0 1.800.2 2.700-.7z"/><path d="m11.800 11 7.200-7.200M17.200 2.900l3.200 3.200M6.300 14.300l3 3"/>',
    drum: '<path class="t" d="M3.700 10v6.800c0 2 3.700 3.500 8.300 3.500s8.300-1.500 8.300-3.500V10"/><ellipse class="t" cx="12" cy="10" rx="8.300" ry="3.300"/><path stroke-width="2.200" d="m4.700 3 6 6.300M19.300 3l-6 6.300"/>',
    // ---- 청소 심부름 ----
    plant: '<path class="t" d="M7 15h10l-1.300 6.300H8.300z"/><path class="t" d="M12 15c0-4-2.700-6.700-7.500-6.700C4.500 12.300 7.200 15 12 15zM12 12c0-4.700 2.700-8.300 7.500-8.300 0 5-2.700 8.300-7.500 8.300z"/><path d="M12 15v-3"/>',
  };

  // ---- 게임마다 정해진 그림과 색 ----
  const GAMES = {
    speed: ['bolt', '#D05A36'], memory: ['pairs', '#1A8A77'], seq: ['note', '#A96E12'], math: ['calc', '#8A5AA4'], mathhard: ['abacus', '#6A4BA6'],
    typing: ['pencil', '#B94679'], clean: ['broom', '#22798A'], why: ['ask', '#3C6BB0'], context: ['chat', '#6B45C6'], direction: ['store', '#2470C2'],
    train: ['chef', '#B8570C'], 'train-learn': ['chef', '#B8570C'], 'train-teach': ['teach', '#8F6410'], decompose: ['puzzle', '#3C6FD8'], measure: ['list', '#3C6FD8'],
    coop: ['people', '#C2406A'], recall: ['bookmark', '#A9690F'], library: ['books', '#7A5230'],
  };

  // ---- 색이 들어간 날씨 그림 (48칸) ----
  const CLOUD = 'M14 36a8.700 8.700 0 0 1-1.300-17.300A11.700 11.700 0 0 1 35.200 16.300 9.900 9.900 0 0 1 34.500 36z';
  const RAYS = Array.from({ length: 8 }, (_, i) => `<path d="M24 5.500v4.200" transform="rotate(${i * 45} 24 24)"/>`).join('');
  const sunAt = (id, t = '') => `<g transform="${t}"><g stroke="#FFAE2B" stroke-width="3.400" stroke-linecap="round" fill="none">${RAYS}</g><circle cx="24" cy="24" r="10.300" fill="url(#${id}s)"/></g>`;
  const moonAt = (id, t = '') => `<path transform="${t}" d="M37 29.500A15.500 15.500 0 1 1 21.500 8.700 12.300 12.300 0 0 0 37 29.500z" fill="url(#${id}m)"/>`;
  const cloudAt = (id, t = '', dark = false) => `<path transform="${t}" d="${CLOUD}" fill="url(#${id}${dark ? 'd' : 'c'})" stroke="${dark ? '#64798F' : '#A5BCD4'}" stroke-width="1.300"/>`;
  const drops = (xs, y) => xs.map((x, i) => `<path d="M${x} ${y + (i % 2) * 2.500}l-2.200 5.500" stroke="#2F86EE" stroke-width="3.200" stroke-linecap="round"/>`).join('');
  const flakes = (xs, y) => xs.map((x, i) => `<circle cx="${x}" cy="${y + (i % 2) * 4}" r="2.300" fill="#58B4F2"/>`).join('');
  const SKY = {
    sun: id => sunAt(id), moon: id => moonAt(id) + '<path d="M36 9.500l1 2.700 2.700 1-2.700 1-1 2.700-1-2.700-2.700-1 2.700-1z" fill="#F7BE45"/>',
    sunCloud: id => sunAt(id, 'translate(8 -4) scale(.82)') + cloudAt(id, 'translate(-2 6) scale(.96)'),
    moonCloud: id => moonAt(id, 'translate(14 -2) scale(.72)') + cloudAt(id, 'translate(-2 6) scale(.96)'),
    cloud: id => cloudAt(id, 'translate(0 -1)'),
    fog: id => cloudAt(id, 'translate(0 -8)') + '<path d="M10 34.500h24M15 40.500h23" stroke="#8FA5BC" stroke-width="3.200" stroke-linecap="round"/>',
    sunRain: id => sunAt(id, 'translate(12 -5) scale(.72)') + cloudAt(id, 'translate(0 -5)') + drops([15, 24, 33], 35),
    rain: id => cloudAt(id, 'translate(0 -7)', true) + drops([14, 21, 28, 35], 34),
    snow: id => cloudAt(id, 'translate(0 -7)') + flakes([13, 20.500, 28, 35.500], 35),
    storm: id => cloudAt(id, 'translate(0 -8)', true) + '<path d="M26 25.500l-8 10.500h5.500l-2 8.500 9.500-12h-5.500z" fill="#FFC22E" stroke="#E29A00" stroke-width="1"/>',
  };
  const GRAD = id => [['s', '#FFE57E', '#FF9D1E'], ['m', '#FFEDB4', '#F2B236'], ['c', '#FFFFFF', '#CBDBEC'], ['d', '#B9C9DA', '#8095AB']]
    .map(([k, a, b]) => `<linearGradient id="${id}${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('');
  const MOOD = [['#3182F6', 'M8 14.200a4.800 4.800 0 0 0 8 0'], ['#0E9F5E', 'M8.500 14.700a5.500 5.500 0 0 0 7 0'], ['#E07B00', 'M8.500 15.300h7'], ['#E23B43', 'M8.300 16.600a4.800 4.800 0 0 1 7.400 0']];
  let seq = 0;

  let styled = false;
  function injectStyle() {
    if (styled) return; styled = true;
    const st = document.createElement('style');
    st.textContent = `
      .ico{display:inline-block;width:1.18em;height:1.18em;flex:none;vertical-align:-.24em;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible;}
      .ico .t{fill:currentColor;fill-opacity:.2;}
      .ico .f{fill:currentColor;}
      .ico+span,.ico+b{margin-left:.38em;}
      .gic{flex:none;display:inline-grid;place-items:center;vertical-align:middle;width:var(--s,46px);height:var(--s,46px);border-radius:32%;color:#FFF;background:linear-gradient(165deg,rgba(255,255,255,.26),rgba(255,255,255,0) 62%),var(--tint,#7A5230);box-shadow:inset 0 2px 0 rgba(255,255,255,.3),inset 0 -3px 0 rgba(0,0,0,.17),0 3px 8px rgba(74,52,30,.18);}
      .sky{display:inline-block;flex:none;vertical-align:-.28em;overflow:visible;}`;
    document.head.appendChild(st);
  }

  /** @param {string} name @param {number} [size] px. 없으면 글자 크기를 따라간다 */
  function ICON(name, size) {
    injectStyle();
    const body = SHAPES[name]; if (!body) return '';
    return `<svg class="ico ico-${name}" viewBox="0 0 24 24" aria-hidden="true"${size ? ` style="width:${size}px;height:${size}px"` : ''}>${body}</svg>`;
  }
  /** 색 네모에 담긴 게임 그림. type은 코스·연습 게임 이름, 아니면 [그림 이름, 색] @param {string|[string,string]} type @param {number} [size] */
  ICON.game = (type, size = 46) => {
    const [name, tint] = Array.isArray(type) ? type : (GAMES[type] || ['star', '#7A5230']);
    return `<span class="gic" style="--tint:${tint};--s:${size}px">${ICON(name, Math.round(size * .62))}</span>`;
  };
  ICON.tint = type => (GAMES[type] || ['', '#7A5230'])[1];
  ICON.gameIcon = type => (GAMES[type] || ['star'])[0];
  /** @param {string} kind sun·moon·sunCloud·moonCloud·cloud·fog·sunRain·rain·snow·storm @param {number} [size] */
  ICON.sky = (kind, size = 40) => {
    injectStyle();
    const id = 'sk' + (++seq);
    return `<svg class="sky" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true"><defs>${GRAD(id)}</defs>${(SKY[kind] || SKY.cloud)(id)}</svg>`;
  };
  /** 미세먼지 얼굴 @param {number} level 0 좋음 ~ 3 매우 나쁨 @param {number} [size] */
  ICON.mood = (level, size = 26) => {
    injectStyle();
    const [c, mouth] = MOOD[level] || MOOD[1];
    return `<svg class="sky" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="${c}"/><circle cx="12" cy="8.500" r="8" fill="#FFF" opacity=".16"/><circle cx="8.300" cy="9.700" r="1.500" fill="#FFF"/><circle cx="15.700" cy="9.700" r="1.500" fill="#FFF"/><path d="${mouth}" fill="none" stroke="#FFF" stroke-width="2" stroke-linecap="round"/></svg>`;
  };
  /** 글자 앞에 붙은 이모지를 뗀다 @param {string} text */
  ICON.plain = text => String(text || '').replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]+\s*)+/u, '');
  ICON.has = name => Boolean(SHAPES[name]);
  ICON.names = () => Object.keys(SHAPES);
  window.ICON = ICON;
})();
