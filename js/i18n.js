/* English and Korean text. The engine stays English-only; Korean hint sentences are built here. */
(function (root) {
  'use strict';

  const TEXT = {
    en: {
      title: 'Sedecim · 16×16 Sudoku',
      subtitle: '16×16 Sudoku',
      timer: 'Elapsed time',
      pause: 'Pause', pauseTitle: 'Pause (P)', resume: 'Resume', paused: 'Paused',
      theme: 'Switch theme', help: 'How to play', newGame: 'New game',
      boardLabel: '16 by 16 sudoku board', symbols: 'Symbols', closeHint: 'Close hint',
      quick: 'Rapid entry', quickTitle: 'Pick a symbol, then tap cells', quickHint: 'Pick a symbol on the keypad, then tap cells. Tap a cell again to remove it.', armed: 'Placing {symbol}: tap cells',
      selectCell: 'Select a cell', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
      back: 'Back', next: 'Next',
      undo: 'Undo', undoTitle: 'Undo (Ctrl+Z)', redo: 'Redo', redoTitle: 'Redo (Ctrl+Y)',
      erase: 'Erase', eraseTitle: 'Erase (Delete)', notes: 'Notes', notesTitle: 'Pencil mode (N)',
      auto: 'Auto notes', autoTitle: 'Fill in all candidates', wipe: 'Clear notes', wipeTitle: 'Remove all pencil marks',
      check: 'Check', checkTitle: 'Mark wrong entries', hint: 'Hint', hintTitle: 'Explain the next move (H)',
      puzzleNumber: 'Puzzle number', random: 'random',
      sameNumber: 'The same level and number always give the same puzzle.',
      cancel: 'Cancel', start: 'Start', building: 'Building a puzzle…',
      candidate: 'Candidate {n}: removing clues and checking the logic…',
      buildFailed: 'Could not build that puzzle. Try another number.',
      helpRules: 'Fill the grid so every row, column and 4×4 box holds each of the sixteen symbols <b>1–9</b> and <b>A–G</b> exactly once. Every puzzle has one solution and can be solved by logic alone.',
      helpTable: '<tr><th>Move</th><td>Arrow keys, click or tap</td></tr><tr><th>Enter symbol</th><td>1–9, A–G, or the keypad</td></tr><tr><th>Pencil mark</th><td>Shift + symbol, or N for notes mode</td></tr><tr><th>Erase</th><td>Delete, Backspace or 0</td></tr><tr><th>Undo / redo</th><td>Ctrl+Z / Ctrl+Y</td></tr><tr><th>Hint · Pause</th><td>H · P</td></tr>',
      helpPhone: '<b>Rapid entry</b>: turn it on, pick a symbol, then tap cells one after another (works with Notes too). Pencil marks are small on a phone: select a cell to read them below the board, or use Zoom.',
      gotIt: 'Got it', solved: 'Solved!', admire: 'Admire the grid', another: 'Another puzzle',
      best: 'best {time}', left: '{symbol}, {n} left',
      given: 'given', yours: 'your', notesWord: 'notes', empty: 'empty',
      oneWrongHint: 'Before a hint: {cell} is wrong. Erase it and try again.',
      manyWrongHint: 'Before a hint: {n} entries are wrong (marked red).',
      noStep: 'No logical step found from here.',
      step: 'Step {i} of {n}', place: 'Place {symbol}',
      wrongOne: '1 wrong entry.', wrongMany: '{n} wrong entries.', noMistakes: 'No mistakes so far.',
      win: '{level} #{number} in {time}', winHint: ' with 1 hint.', winHints: ' with {n} hints.', winBest: '. New best time!', winEnd: '.',
      daily: 'Daily puzzle', dailyShort: 'Daily', dailyLabel: 'Daily {date} · {level}', close: 'Close',
      streakCurrent: 'Current streak', streakBest: 'Best streak', streakTotal: 'Days solved',
      dailyNew: 'Not started yet. Everyone gets this same puzzle today.',
      dailyProgress: 'In progress: {time} so far.', dailySolved: 'Solved in {time}. A new puzzle arrives at midnight.',
      dailyStart: 'Play today\u2019s puzzle', dailyContinue: 'Continue', dailyView: 'View the grid',
      dailyYesterday: 'Finish yesterday\u2019s puzzle (still counts today)', dailyBack: 'Back to my other game',
      dailyReplaces: 'Starting today\u2019s puzzle discards yesterday\u2019s unfinished one.',
      dailyRules: 'Solve each day\u2019s puzzle to build a streak. A puzzle finished the next day still counts. Monday is Easy and the week builds to Master on Sunday.',
      helpDaily: '<b>Daily puzzle</b>: the ★ button. Everyone with the same date gets the same grid, and your streak is kept in this browser only.',
      dailyDone: 'Daily puzzle solved. Current streak: {n}.',
      dailyLate: 'This daily was finished too late to count toward your streak.',
      newDailyOpen: 'A new daily puzzle is out. This one still counts if you finish it today.',
      dailyExpired: 'This daily no longer counts toward your streak. A new one is waiting.',
      share: 'Share', shareLabel: 'Result to share', copied: 'Copied.', copyManually: 'Select the text and copy it.',
      shareTitle: 'Sedecim 16×16 daily {date} · {level}', shareSolved: 'Solved in {time}',
      shareNoHints: ', no hints', shareHint: ', 1 hint', shareHints: ', {n} hints', shareStreak: 'Streak {n} (best {best})',
    },
    ko: {
      title: 'Sedecim · 16×16 스도쿠',
      subtitle: '16×16 스도쿠',
      timer: '경과 시간',
      pause: '일시정지', pauseTitle: '일시정지 (P)', resume: '계속하기', paused: '일시정지',
      theme: '밝은/어두운 화면', help: '게임 방법', newGame: '새 게임',
      boardLabel: '16×16 스도쿠 판', symbols: '기호', closeHint: '힌트 닫기',
      quick: '연속 입력', quickTitle: '숫자를 고른 뒤 칸을 누르기', quickHint: '키패드에서 숫자를 고른 뒤 칸을 톡톡 누르세요. 다시 누르면 지워집니다.', armed: '{symbol} 입력 중: 칸을 누르세요',
      selectCell: '칸을 선택하세요', zoomIn: '확대', zoomOut: '축소',
      back: '이전', next: '다음',
      undo: '실행 취소', undoTitle: '실행 취소 (Ctrl+Z)', redo: '다시 실행', redoTitle: '다시 실행 (Ctrl+Y)',
      erase: '지우기', eraseTitle: '지우기 (Delete)', notes: '메모', notesTitle: '메모 모드 (N)',
      auto: '자동 메모', autoTitle: '후보를 모두 채우기', wipe: '메모 삭제', wipeTitle: '모든 메모 지우기',
      check: '검사', checkTitle: '틀린 칸 표시', hint: '힌트', hintTitle: '다음 수 설명 (H)',
      puzzleNumber: '퍼즐 번호', random: '무작위',
      sameNumber: '난이도와 번호가 같으면 항상 같은 퍼즐이 나옵니다.',
      cancel: '취소', start: '시작', building: '퍼즐을 만드는 중…',
      candidate: '후보 {n}: 숫자를 지우며 풀이를 확인하는 중…',
      buildFailed: '퍼즐을 만들지 못했습니다. 다른 번호를 입력해 보세요.',
      helpRules: '모든 가로줄, 세로줄, 4×4 상자에 16개의 기호 <b>1–9</b>와 <b>A–G</b>가 한 번씩 들어가도록 채우세요. 모든 퍼즐은 정답이 하나이며, 찍지 않고 논리만으로 풀 수 있습니다.',
      helpTable: '<tr><th>이동</th><td>방향키, 클릭 또는 터치</td></tr><tr><th>기호 입력</th><td>1–9, A–G 또는 화면 키패드</td></tr><tr><th>메모</th><td>Shift + 기호, 또는 N으로 메모 모드</td></tr><tr><th>지우기</th><td>Delete, Backspace 또는 0</td></tr><tr><th>실행 취소 / 다시 실행</th><td>Ctrl+Z / Ctrl+Y</td></tr><tr><th>힌트 · 일시정지</th><td>H · P</td></tr><tr><th>칸 이름</th><td>R은 가로줄, C는 세로줄 (R2C5 = 2행 5열)</td></tr>',
      helpPhone: '<b>연속 입력</b>: 켜고 숫자를 고른 뒤 칸을 차례로 누르면 바로 들어갑니다(메모에서도 됩니다). 휴대폰에서는 메모 글자가 작습니다. 칸을 선택하면 판 아래에 크게 나오며, 확대해서 볼 수도 있습니다.',
      gotIt: '확인', solved: '완성!', admire: '판 감상하기', another: '다른 퍼즐',
      best: '최고 {time}', left: '{symbol}, {n}개 남음',
      given: '처음 숫자', yours: '내 입력', notesWord: '메모', empty: '빈칸',
      oneWrongHint: '힌트 전에 확인하세요: {cell} 칸이 틀렸습니다. 지우고 다시 시도하세요.',
      manyWrongHint: '힌트 전에 확인하세요: 틀린 칸이 {n}개 있습니다(빨간색).',
      noStep: '여기서는 논리적인 다음 수를 찾지 못했습니다.',
      step: '{i} / {n} 단계', place: '{symbol} 넣기',
      wrongOne: '틀린 칸 1개.', wrongMany: '틀린 칸 {n}개.', noMistakes: '지금까지 틀린 곳이 없습니다.',
      win: '{level} #{number}, 기록 {time}', winHint: ' (힌트 1번)', winHints: ' (힌트 {n}번)', winBest: ' · 최고 기록!', winEnd: '',
      daily: '오늘의 퍼즐', dailyShort: '오늘', dailyLabel: '오늘의 퍼즐 {date} · {level}', close: '닫기',
      streakCurrent: '현재 연속', streakBest: '최고 연속', streakTotal: '푼 날',
      dailyNew: '아직 시작하지 않았습니다. 오늘은 모두가 같은 퍼즐을 풉니다.',
      dailyProgress: '푸는 중: 지금까지 {time}.', dailySolved: '{time}에 풀었습니다. 자정에 새 퍼즐이 나옵니다.',
      dailyStart: '오늘의 퍼즐 풀기', dailyContinue: '이어서 풀기', dailyView: '판 보기',
      dailyYesterday: '어제 퍼즐 마저 풀기 (오늘까지 인정)', dailyBack: '하던 게임으로 돌아가기',
      dailyReplaces: '오늘의 퍼즐을 시작하면 풀다 만 어제 퍼즐은 지워집니다.',
      dailyRules: '날마다 퍼즐을 풀어 연속 기록을 쌓으세요. 다음 날까지 풀어도 인정됩니다. 월요일은 쉬움이고 일요일의 마스터까지 점점 어려워집니다.',
      helpDaily: '<b>오늘의 퍼즐</b>: ★ 버튼. 날짜가 같으면 모두 같은 판을 풀고, 연속 기록은 이 브라우저에만 저장됩니다.',
      dailyDone: '오늘의 퍼즐 완성! 현재 연속 기록: {n}일.',
      dailyLate: '기한이 지나 연속 기록에는 포함되지 않습니다.',
      newDailyOpen: '새 오늘의 퍼즐이 나왔습니다. 이 퍼즐은 오늘 안에 풀면 인정됩니다.',
      dailyExpired: '이 퍼즐은 더 이상 연속 기록에 포함되지 않습니다. 새 퍼즐이 기다리고 있습니다.',
      share: '공유', shareLabel: '공유할 결과', copied: '복사했습니다.', copyManually: '글을 선택해서 복사하세요.',
      shareTitle: 'Sedecim 16×16 오늘의 퍼즐 {date} · {level}', shareSolved: '풀이 시간 {time}',
      shareNoHints: ', 힌트 없음', shareHint: ', 힌트 1번', shareHints: ', 힌트 {n}번', shareStreak: '연속 {n}일 (최고 {best}일)',
    },
  };

  const LEVELS_KO = {
    easy: ['쉬움', '한 곳뿐인 자리·후보'],
    medium: ['보통', '잠긴 후보'],
    hard: ['어려움', '둘·셋 묶음'],
    expert: ['전문가', '넷 묶음, X-Wing, Swordfish'],
    master: ['마스터', 'Jellyfish, XY-Wing, XYZ-Wing'],
  };

  const TECHNIQUES_KO = {
    'hidden-single': '숨은 싱글', 'naked-single': '단일 후보', pointing: '잠긴 후보 (포인팅)', claiming: '잠긴 후보 (클레이밍)',
    'naked-pair': '드러난 쌍', 'hidden-pair': '숨은 쌍', 'naked-triple': '드러난 삼중', 'hidden-triple': '숨은 삼중',
    'x-wing': 'X-Wing', 'naked-quad': '드러난 사중', 'hidden-quad': '숨은 사중', swordfish: 'Swordfish', jellyfish: 'Jellyfish',
    'xy-wing': 'XY-Wing', 'xyz-wing': 'XYZ-Wing',
  };

  /* Sentences are worded so no Korean particle has to follow a symbol, whose reading varies. */
  function describeKo(E, step) {
    const cell = (i) => E.cellName(i);
    const unit = (u) => (u < 16 ? u + 1 + '행' : u < 32 ? u - 15 + '열' : '상자 ' + (u - 31));
    const cells = step.cells.map(cell).join(', ');
    const d = step.digits.map((x) => E.SYMBOLS[x]).join(', ');
    const u = step.units;
    const removed = '(후보 ' + step.elims.length + '개 제거)';
    switch (step.tech) {
      case 'hidden-single':
        return `${unit(u[0])}에서 ${d} 자리는 ${cells} 한 곳뿐입니다. ${cells} 칸의 값: ${d}.`;
      case 'naked-single':
        return `${cells} 칸은 같은 행·열·상자에 이미 있거나 제외된 기호를 빼면 후보가 하나만 남습니다: ${d}.`;
      case 'pointing':
      case 'claiming':
        return `${unit(u[0])}의 ${d} 후보 자리는 모두 ${unit(u[1])}에도 속합니다. 그중 한 칸에 반드시 들어가므로, ${unit(u[1])}의 나머지 칸에서는 ${d} 후보를 지울 수 있습니다 ${removed}.`;
      case 'naked-pair':
      case 'naked-triple':
      case 'naked-quad':
        return `${unit(u[0])}의 ${cells} 칸에는 후보가 ${d} 뿐입니다. 이 기호 ${step.cells.length}개는 이 칸들이 차지하므로, ${unit(u[0])}의 다른 칸에서 지울 수 있습니다 ${removed}.`;
      case 'hidden-pair':
      case 'hidden-triple':
      case 'hidden-quad':
        return `${unit(u[0])}에서 기호 ${d} 자리는 ${cells} 칸뿐입니다. 이 칸들은 해당 기호의 몫이므로, 여기서 다른 후보를 모두 지웁니다 ${removed}.`;
      case 'x-wing':
      case 'swordfish':
      case 'jellyfish': {
        const size = u.length / 2;
        const base = u.slice(0, size).map(unit).join(', ');
        const cover = u.slice(size).map(unit).join(', ');
        return `${base}에서 ${d} 후보는 ${cover} 안에만 있습니다. 이 줄들이 ${cover}의 ${d} 자리를 하나씩 차지하므로, ${cover}의 나머지 칸에서는 ${d} 후보를 지울 수 있습니다 ${removed}.`;
      }
      case 'xy-wing':
      case 'xyz-wing': {
        const [p, a, b] = step.cells;
        const z = E.SYMBOLS[step.elims[0][1]];
        const who = step.tech === 'xyz-wing' ? '기준 칸이나 날개 칸 중 하나' : '두 날개 칸 중 하나';
        return `기준 칸 ${cell(p)}, 날개 칸 ${cell(a)}·${cell(b)} (기호 ${d}): 기준 칸에 무엇이 오든 ${who}에는 반드시 ${z} 값이 들어갑니다. 따라서 이 칸들을 모두 보는 칸에서는 ${z} 후보를 지웁니다 ${removed}.`;
      }
      default:
        return '';
    }
  }

  let lang = 'en';
  const api = {
    TEXT,
    LEVELS_KO,
    TECHNIQUES_KO,
    describeKo,
    get lang() {
      return lang;
    },
    set lang(next) {
      lang = TEXT[next] ? next : 'en';
    },
    t(key, params) {
      return TEXT[lang][key].replace(/\{(\w+)\}/g, (m, name) => params[name]);
    },
    levelName: (level) => (lang === 'ko' ? LEVELS_KO[level.key][0] : level.name),
    levelNeeds: (level) => (lang === 'ko' ? LEVELS_KO[level.key][1] : level.needs),
    technique: (E, tech) => (lang === 'ko' ? TECHNIQUES_KO[tech] : E.TECHNIQUES[tech].name),
    describe: (E, step) => (lang === 'ko' ? describeKo(E, step) : E.describe(step)),
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SedecimText = api;
})(this);
