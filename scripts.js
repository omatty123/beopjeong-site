/* Reading progress and accessible footnote dialogs. */
(function () {
  'use strict';
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var progressBar = document.querySelector('.progress-bar');
  var indicator = document.querySelector('.scroll-indicator');
  var queued = false;
  function updateReading() {
    queued = false;
    var height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    if (progressBar) progressBar.style.transform = 'scaleX(' + (height > 0 ? window.scrollY / height : 0) + ')';
    if (indicator) indicator.style.opacity = window.scrollY > 200 ? '0' : '';
  }
  function scheduleReading() {
    if (!queued) { queued = true; requestAnimationFrame(updateReading); }
  }
  window.addEventListener('scroll', scheduleReading, { passive: true });
  window.addEventListener('resize', scheduleReading);
  window.addEventListener('hashchange', scheduleReading);
  updateReading();

  var activePopup = null;
  var activeMarker = null;
  var overlay = document.createElement('div');
  overlay.className = 'footnote-overlay';
  document.body.appendChild(overlay);
  function closePopup(restoreFocus) {
    var marker = activeMarker;
    if (activePopup) activePopup.remove();
    if (marker) { marker.classList.remove('footnote-active'); marker.setAttribute('aria-expanded', 'false'); }
    activePopup = null;
    activeMarker = null;
    overlay.classList.remove('visible');
    document.getElementById('main-content').inert = false;
    document.querySelector('.site-nav').inert = false;
    if (restoreFocus && marker) marker.focus({ preventScroll: true });
  }
  overlay.addEventListener('click', function () { closePopup(true); });

  function openNote(ref) {
    var note = document.getElementById(ref.hash.slice(1));
    if (!note) return;
    closePopup(false);
    var content = note.querySelector('p').cloneNode(true);
    content.querySelectorAll('[role="doc-backlink"]').forEach(function (a) { a.remove(); });
    var popup = document.createElement('div');
    popup.className = 'footnote-popup';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', ref.getAttribute('aria-label'));
    var close = document.createElement('button');
    close.type = 'button'; close.className = 'footnote-popup-close';
    close.setAttribute('aria-label', 'Close footnote'); close.textContent = '\u00d7';
    close.addEventListener('click', function () { closePopup(true); });
    var go = document.createElement('a');
    go.className = 'goto-note'; go.href = ref.hash; go.textContent = 'Go to note →';
    popup.append(close, content, go);
    document.body.appendChild(popup);
    if (window.innerWidth < 600) {
      popup.setAttribute('aria-modal', 'true');
      overlay.classList.add('visible');
      document.getElementById('main-content').inert = true;
      document.querySelector('.site-nav').inert = true;
    } else {
      var rect = ref.getBoundingClientRect();
      popup.style.left = Math.max(20, Math.min(rect.left + window.scrollX, window.innerWidth - 420)) + 'px';
      popup.style.top = (rect.bottom + window.scrollY + 8) + 'px';
    }
    activePopup = popup; activeMarker = ref;
    ref.classList.add('footnote-active'); ref.setAttribute('aria-expanded', 'true');
    popup.classList.add('visible');
    close.focus({ preventScroll: true });
  }
  document.querySelectorAll('[role="doc-noteref"]').forEach(function (ref) {
    ref.setAttribute('aria-haspopup', 'dialog'); ref.setAttribute('aria-expanded', 'false');
    ref.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); e.stopPropagation(); openNote(ref);
    });
  });
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (activePopup && link && activePopup.contains(link) && link.hash && link.origin === location.origin && link.pathname === location.pathname) {
      var target = document.getElementById(link.hash.slice(1));
      if (target) {
        e.preventDefault(); var hash = link.hash;
        closePopup(false); location.hash = hash;
        target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
      }
    } else if (activePopup && !activePopup.contains(e.target) && !e.target.closest('[role="doc-noteref"]')) {
      closePopup(false);
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!activePopup) return;
    if (e.key === 'Escape') { e.preventDefault(); closePopup(true); return; }
    if (e.key === 'Tab' && activePopup.getAttribute('aria-modal') === 'true') {
      var items = activePopup.querySelectorAll('a[href], button');
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('hashchange', function () { closePopup(false); });
  window.addEventListener('resize', function () { if (activePopup) closePopup(true); });
})();

/* ============================================================
   Dashboard: Timeline + Map + View Toggle
   ============================================================ */

(function () {
  'use strict';

  // ========================================
  // DATA
  // ========================================

  var timelineEvents = [
    // FORMATION (1932-1955)
    { id: 1, date: "1932", phase: "formation", thread: "spiritual", title: "Born in Seondu-ri, Haenam", locationId: "seondu-ri", summary: "Born Park Jaecheol in Haenam County, South Jeolla Province.", detail: "Born at land's end (ttang kkeut), where the Uldolmok channel races past Jindo Island." },
    { id: 2, date: "~1937", phase: "formation", thread: "spiritual", title: "Father dies of lung cancer", locationId: "seondu-ri", summary: "Father dies of lung cancer when Beopjeong is roughly five years old.", detail: "" },
    { id: 3, date: "1947", phase: "formation", thread: "literary", title: "Enters Mokpo Commercial School", locationId: "mokpo", summary: "Begins formal education at Mokpo Commercial School.", detail: "" },
    { id: 4, date: "1951", phase: "formation", thread: "literary", title: "Enters junior college in Mokpo", locationId: "mokpo", summary: "Enters junior college in Mokpo and reads widely.", detail: "War-era bookstores where Beopjeong devoured Japanese-language editions." },
    { id: 5, date: "~1953", phase: "formation", thread: "literary", title: 'Writes short story "Autumn" (Ga\'eul)', locationId: "mokpo", summary: 'Writes short story "Autumn" (Ga\'eul), an early literary effort.', detail: "" },
    { id: 6, date: "1955.11", phase: "formation", thread: "spiritual", title: "Leaves secular world (chulga)", locationId: "mokpo", summary: "Leaves the secular world. Friends throw a going-away party.", detail: "" },

    // EARLY MONASTIC (1956-1964)
    { id: 7, date: "1956", phase: "early-monastic", thread: "spiritual", title: "Postulant at Mirae-sa; receives novice precepts", locationId: "mirae-sa", summary: "Trains at Mirae-sa in Tongyeong and receives novice precepts under Master Hyobong.", detail: "The foundation chronology lists the Mirae-sa postulant period on February 15 and novice precepts on July 15. Pure and Fragrant, p. 9, describes acceptance under Hyobong in winter 1955; these are distinct stages." },
    { id: 8, date: "1956.6", phase: "early-monastic", thread: "spiritual", title: "Moves to Ssanggye-sa with Hyobong", locationId: "ssanggye-sa", summary: "Follows Master Hyobong to Ssanggye-sa Temple in Hadong.", detail: "" },
    { id: 9, date: "1956.9", phase: "early-monastic", thread: "spiritual", title: 'First uses dharma name "Beopjeong"', locationId: "ssanggye-sa", summary: 'First uses the dharma name Beopjeong, meaning "Dharma Summit."', detail: "" },
    { id: 10, date: "1957", phase: "early-monastic", thread: "spiritual", title: "Arrives at Haein-sa for intensive study", locationId: "haein-sa", summary: "Arrives at Haein-sa, repository of the Tripitaka Koreana, for intensive study.", detail: "" },
    { id: 11, date: "1957.9", phase: "early-monastic", thread: "spiritual", title: "Pilgrimage to Gyeongju and beyond", locationId: "gyeongju", summary: "Pilgrimage to Gyeongju, Bulguk-sa, Seokguram, Tongdo-sa, and Beomeo-sa.", detail: "" },
    { id: 12, date: "1958", phase: "early-monastic", thread: "spiritual", title: "Hwadu crisis resolved", locationId: "haein-sa", summary: 'Hwadu crisis resolved: "Who am I?" becomes his lifelong question.', detail: "" },
    { id: 13, date: "1958.6", phase: "early-monastic", thread: "literary", title: '"Through literature one can discover a new self"', locationId: "haein-sa", summary: "Writes that through literature one can discover a new self.", detail: "" },
    { id: 14, date: "1958.9", phase: "early-monastic", thread: "literary", title: 'Calls Beethoven "my young master"', locationId: "haein-sa", summary: "After reading Romain Rolland's biography, calls Beethoven \"my young master.\"", detail: "" },
    { id: 15, date: "1958", phase: "early-monastic", thread: "political", title: "Hwang Seondeok begins sending Sasangge", locationId: "haein-sa", summary: "Hwang Seondeok begins sending copies of the dissident journal Sasangge to Haein-sa.", detail: "" },
    { id: 16, date: "1959", phase: "early-monastic", thread: "spiritual", title: 'Reads Hwaeom-gyeong "outhouse passage"', locationId: "haein-sa", summary: "Reads the Hwaeom-gyeong and experiences a transformation moment.", detail: "" },
    { id: 17, date: "1959.7", phase: "early-monastic", thread: "political", title: "Reads Ham Seokheon in Sasangge", locationId: "haein-sa", summary: "Reads Ham Seokheon's writings in the journal Sasangge.", detail: "" },
    { id: 18, date: "1960.4", phase: "early-monastic", thread: "political", title: "Experiences April 19 Revolution at Tongdo-sa", locationId: "tongdo-sa", summary: "Experiences the April 19 Revolution while at Tongdo-sa Temple.", detail: "" },
    { id: 19, date: "1960.12", phase: "early-monastic", thread: "spiritual", title: '"I am a natural person"', locationId: "tongdo-sa", summary: 'Writes: "I am a natural person rather than a transcendent ascetic monk."', detail: "" },
    { id: 20, date: "1960–1961", phase: "early-monastic", thread: "literary", title: "Helps compile the Buddhist Dictionary", locationId: "tongdo-sa", summary: "Participates in compiling the Buddhist Dictionary (Bulgyo Sajeon) at Tongdo-sa.", detail: "" },
    { id: 21, date: "1962", phase: "early-monastic", thread: "literary", title: "Translates Seonga Gwigam", locationId: "haein-sa", summary: "Translates Seonga Gwigam from Literary Chinese to Korean.", detail: "" },
    { id: 22, date: "1963", phase: "early-monastic", thread: "literary", title: 'Develops pen name "Sososanin"', locationId: "haein-sa", summary: "Develops the pen name Sososanin at Haein-sa.", detail: "" },
    { id: 23, date: "1964.1", phase: "early-monastic", thread: "spiritual", title: "Leaves Haein-sa; moves to Seoul", locationId: "seoul-bongeunsa", summary: "Leaves Haein-sa after nearly seven years and moves to Seoul.", detail: "" },

    // POLITICAL AWAKENING (1960-1966)
    { id: 24, date: "1963", phase: "political-awakening", thread: "political", title: "First meets Jang Junha at Sasangge offices", locationId: "seoul-jongno", summary: "First meets Jang Junha at the Sasangge offices in Jongno, Seoul.", detail: "" },
    { id: 25, date: "1963", phase: "political-awakening", thread: "political", title: "First meets Ham Seokheon", locationId: "seoul-jongno", summary: "First meets Ham Seokheon, the Quaker-influenced dissident thinker.", detail: "" },
    { id: 26, date: "1963.10", phase: "political-awakening", thread: "literary", title: 'Publishes "A Tree\'s Fury" and "Letter to Buddha"', locationId: "seoul-bongeunsa", summary: "Publishes first original works.", detail: "" },
    { id: 27, date: "1966", phase: "political-awakening", thread: "political", title: "Anti-Vietnam War essay: \"History, Do Not Become Mere Repetition\" (역사여 되풀이 되지 마라)", locationId: "seoul-bongeunsa", summary: "Criticizes a Buddhist ceremony blessing South Korean troop dispatches to Vietnam in Daehan Bulgyo (July 10, 1966).", detail: "Argued that killing is evil no matter the pretext, and that religious leaders cheering war commit a still greater evil; faced KCIA pressure and threats to his monastic registration." },
    { id: 28, date: "1967", phase: "political-awakening", thread: "literary", title: "Editor-in-chief at Dongguk Translation Bureau", locationId: "seoul-bongeunsa", summary: "Becomes head of the compilation department at Dongguk Translation Bureau.", detail: "" },

    // DIRECT ACTIVISM (1971-1975)
    { id: 29, date: "1971.4.19", phase: "direct-activism", thread: "political", title: "Co-founds National Council for Protection of Democracy", locationId: "seoul-jongno", summary: "Co-founds NCPD with Ham Seokheon, Jang Junha, Kim Chaejun, and Yi Pyeongnim.", detail: "" },
    { id: 30, date: "1972", phase: "direct-activism", thread: "political", title: "Joins editorial board of Ssi'al-ui Sori", locationId: "seoul-jongno", summary: "Joins the editorial board of Ssi'al-ui Sori (Voice of the People).", detail: "" },
    { id: 31, date: "1972", phase: "direct-activism", thread: "literary", title: "Co-compiles Uri Mal Bulgyo Seongjeon", locationId: "seoul-bongeunsa", summary: "Co-compiles Korean-Language Buddhist Scripture.", detail: "" },
    { id: 32, date: "1973", phase: "direct-activism", thread: "literary", title: "Publishes Yeonghon-ui Moeum (Gathering of Souls)", locationId: "seoul-bongeunsa", summary: "Publishes first essay collection.", detail: "" },
    { id: 33, date: "1974.1", phase: "direct-activism", thread: "political", title: "Surveillance poem: \"January 1974 — Song of a Certain Unaware Person\"", locationId: "seoul-bongeunsa", summary: "Publishes long resistance poem in Ssi'al-ui Sori describing four plainclothes KCIA agents tailing him 24 hours a day.", detail: "Inside the bus, on the street, and at my residence, shadows that are not shadows follow — four plainclothes agents permanently assigned from the agency (어느 몰지각자의 노래)." },
    { id: 34, date: "1974.2", phase: "direct-activism", thread: "political", title: 'Resistance poems: "Cough Cough" (쿨룩 쿨룩) and "Greetings of 1974" (1974년의 인사)', locationId: "seoul-bongeunsa", summary: 'Writes satirical anti-Emergency Decree poems on being silenced under dictatorship, later published from his notebooks.', detail: "In Cough Cough (쿨룩 쿨룩, Feb 7, 1974): open your mouth to speak in a lawless world, and a martial court hands down fifteen years — so keep your mouth shut and just cough." },
    { id: 35, date: "1974.11.27", phase: "direct-activism", thread: "political", title: 'Signs "National Declaration" opposing Yusin Constitution', locationId: "seoul-jongno", summary: "The only monk from the Buddhist world to sign.", detail: "" },
    { id: 36, date: "1974.12", phase: "direct-activism", thread: "political", title: "Visits Jang Junha in hospital", locationId: "seoul-jongno", summary: "Receives signature forms for the Second One Million Signature Campaign.", detail: "" },
    { id: 37, date: "1975.4.9", phase: "direct-activism", thread: "political", title: "Inhyeokdang executions", locationId: "seoul-jongno", summary: "Eight defendants sentenced to death and executed the following morning.", detail: '"They killed innocent people. Or rather, we felt responsible, as if we had killed them."' },
    { id: 38, date: "1975.8.17", phase: "direct-activism", thread: "political", title: "Jang Junha dies under suspicious circumstances", locationId: "seoul-jongno", summary: "The Park dictatorship bans all discussion.", detail: "" },
    { id: 39, date: "1975", phase: "direct-activism", thread: "spiritual", title: "Retreats to Songgwang-sa; rebuilds Puril-am", locationId: "songgwang-sa", summary: "Retreats in autumn. Rebuilds the hermitage Puril-am.", detail: "" },
    { id: 40, date: "1975", phase: "direct-activism", thread: "political", title: "Ham Seokheon visits Puril-am", locationId: "songgwang-sa", summary: "Ham Seokheon visits with 15-16 journal group members.", detail: "" },

    // STRATEGIC RETREAT (1975-1993)
    { id: 41, date: "1976", phase: "strategic-retreat", thread: "literary", title: "Publishes Musoyu (Non-Possession)", locationId: "songgwang-sa", summary: "Publishes his breakthrough essay collection.", detail: "" },
    { id: 42, date: "1976", phase: "strategic-retreat", thread: "political", title: "Gives Jang Junha's widow money for their daughter's wedding", locationId: "songgwang-sa", summary: "Leaves an envelope of money with Kim Hee-suk, Jang Junha's widow, so the family can hold their eldest daughter's wedding.", detail: "Kim Hee-suk recalled that he knocked early one morning, said only \"Marry off your daughter,\" left the envelope, and hurried away. Yun Cheong-gwang wrote that it was his first royalty from Musoyu, 500,000 won, handed over unopened." },
    { id: 43, date: "1976.8", phase: "strategic-retreat", thread: "political", title: '"A Letter Floating to Teacher Jang Junha"', locationId: "songgwang-sa", summary: "Publishes in Ssi'al-ui Sori, defying the censorship ban.", detail: '"How can you sleep peacefully with so much of this life\'s work left undone?"' },
    { id: 44, date: "1978", phase: "strategic-retreat", thread: "literary", title: "Publishes Seo inneun saramdeul (Standing People)", locationId: "songgwang-sa", summary: 'Dedicated to those "forced to stand while others got to sit."', detail: "" },
    { id: 45, date: "1980.5.17", phase: "strategic-retreat", thread: "political", title: "Buddhist lecture at Gwangju Civic Center", locationId: "gwangju", summary: "Kim Dongsu serves as emcee.", detail: "" },
    { id: 46, date: "1980.5.27", phase: "strategic-retreat", thread: "political", title: "Kim Dongsu killed during the Gwangju Uprising", locationId: "gwangju", summary: "Killed while defending the Provincial Office during the final military assault.", detail: "The uprising began on May 18; Kim Dongsu’s death occurred on May 27." },
    { id: 47, date: "1980", phase: "strategic-retreat", thread: "literary", title: '"The conflict and pain has become internal hemorrhaging"', locationId: "songgwang-sa", summary: "Writes from Puril-am about the aftermath of Gwangju.", detail: "" },
    { id: 48, date: "1983", phase: "strategic-retreat", thread: "literary", title: "Publishes Sanbang Handam (Quiet Chats in a Mountain Cabin)", locationId: "songgwang-sa", summary: "Fourth of the ten collections selected for Pure and Fragrant.", detail: "" },
    { id: 49, date: "1986", phase: "strategic-retreat", thread: "literary", title: "Publishes Mulsori Baramsori", locationId: "songgwang-sa", summary: '"Historical truth cannot be concealed no matter how hard you try."', detail: "" },
    { id: 50, date: "1989", phase: "strategic-retreat", thread: "literary", title: "Publishes Teongbin Chungman (Totally Empty Abundance)", locationId: "songgwang-sa", summary: "Sixth of the ten collections selected for Pure and Fragrant.", detail: "" },
    { id: 51, date: "1989.4", phase: "strategic-retreat", thread: "political", title: "Ham Seokheon dies; Beopjeong writes tribute", locationId: "seoul-jongno", summary: "Beopjeong writes a tribute.", detail: "" },
    { id: 62, date: "1992", phase: "strategic-retreat", thread: "spiritual", title: "Leaves Bulil-am for a mountain cabin in Gangwon-do", locationId: "gangwon-cabin", summary: "Leaves Bulil-am after seventeen years and moves alone to a cabin in Jjeudegi-gol, in the Odaesan foothills of Pyeongchang County, Gangwon-do.", detail: "He lived and practiced there from 1992. The cabin sits on a sunny slope about ten minutes up a footpath from the Jinbu–Yeongok road, across a stream." },
    { id: 52, date: "1993", phase: "strategic-retreat", thread: "literary", title: "Publishes Beorigo Tteonagi (Abandoning and Departing)", locationId: "", summary: "The Burning House parable explains the arc from activism to retreat.", detail: "Pure and Fragrant groups this volume with the writings from Suryu sanbang in Gangwon-do. No precise cabin marker is assigned." },

    // INSTITUTIONAL (1994-2010)
    { id: 53, date: "1994", phase: "institutional", thread: "spiritual", title: 'Founds "Malggo Hyanggiropge" (Pure and Fragrant) movement', locationId: "", summary: "Launches the Pure and Fragrant civic movement.", detail: "The foundation chronology distinguishes founding on January 1 from public inaugural lectures in March. Sources differ on the March day; the former March 26 event date has therefore been broadened." },
    { id: 54, date: "1996", phase: "institutional", thread: "literary", title: "Publishes The Forest the Birds Have All Left Is So Lonely", locationId: "", summary: "Eighth of the ten collections selected for Pure and Fragrant.", detail: "Associated with the Gangwon-do cabin period, rather than Songgwang-sa." },
    { id: 55, date: "1997", phase: "institutional", thread: "spiritual", title: "Founds Gilsang-sa Temple in Seoul", locationId: "gilsangsa", summary: "Converted from former Daewongak gisaeng house. Cardinal Kim Sou-hwan gives inauguration speech.", detail: "" },
    { id: 56, date: "1999", phase: "institutional", thread: "literary", title: "Publishes Odumak Pyeonji (Letters from the Cabin)", locationId: "gangwon-cabin", summary: "Ninth of the ten collections selected for Pure and Fragrant.", detail: "Associated with the Gangwon-do cabin period, rather than Songgwang-sa." },
    { id: 57, date: "2004", phase: "institutional", thread: "literary", title: "Publishes Hollo saneun jeulgeoum", locationId: "gangwon-cabin", summary: "The Pleasure of Living Alone.", detail: "Associated with the Gangwon-do cabin period, rather than Songgwang-sa." },
    { id: 58, date: "2006", phase: "institutional", thread: "literary", title: "May All Beings Be Happy published in English", locationId: "", summary: "Translated by Matty Wegehaupt.", detail: "" },
    { id: 59, date: "2010.3.11", phase: "institutional", thread: "spiritual", title: "Dies of lung cancer at Gilsang-sa", locationId: "gilsangsa", summary: "Simple cremation per his \"Preliminary Will.\" Eleven books on bestseller lists.", detail: "" },
    { id: 60, date: "2021", phase: "institutional", thread: "literary", title: "Pure and Fragrant published in English", locationId: "", summary: "Translated by Matty Wegehaupt.", detail: "" },
    { id: 61, date: "2025.10.19", phase: "institutional", thread: "literary", title: "First Beopjeong Academic Seminar at Gilsang-sa", locationId: "gilsangsa", summary: "The organizer announced a seminar at Gilsang-sa, with presentations by Ingyeong and Yeo Taedong.", detail: "The organizer’s program confirms the date, venue, and speakers. The previously displayed English quotation attributed to Yeo Taedong has not been verified and has been removed." }
  ];

  // Source records distinguish supporting context from unverified exact details.
  var timelineEvidence = {
  "1": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=30",
        "label": "Pure and Fragrant, p. 6"
      }
    ],
    "note": ""
  },
  "2": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=30",
        "label": "Pure and Fragrant, p. 6"
      }
    ],
    "note": ""
  },
  "3": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=31",
        "label": "Pure and Fragrant, p. 7"
      }
    ],
    "note": "Yeo (2025, JBS 17:1) cites Park Kwangsun's memoir confirming Mokpo Commercial School entry in 1947."
  },
  "4": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=31",
        "label": "Pure and Fragrant, p. 7"
      }
    ],
    "note": "Entered junior college in Mokpo (later Chonnam National University) in 1951; documented in Yeo (2025) via Park Kwangsun."
  },
  "5": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 182"
      }
    ],
    "note": "Confirmed in Beopjeong's Oct 7, 1957 letter to cousin Park Seongjik asking him to read his pre-ordination story 'Autumn' (가을); collected in Ma'eum-haneun Au-ya (2011, p. 83)."
  },
  "6": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=32",
        "label": "Pure and Fragrant, p. 8"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      }
    ],
    "note": ""
  },
  "7": {
    "sources": [
      {
        "url": "http://beopjeong.clean94.or.kr/content/page12",
        "label": "Clean & Fragrant chronology"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=32",
        "label": "Pure and Fragrant, pp. 8–10"
      }
    ],
    "note": "The foundation chronology lists the Mirae-sa postulant period on Feb 15, 1956 and novice precepts on July 15, 1956."
  },
  "8": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=33",
        "label": "Pure and Fragrant, p. 9"
      }
    ],
    "note": "Letter dated June 17, 1956 records the move to Ssanggye-sa's Dahpjeon retreat with Hyobong."
  },
  "9": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 178"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=33",
        "label": "Pure and Fragrant, p. 9"
      }
    ],
    "note": "First appears at the end of his Sept 6, 1956 letter to Park Seongjik (Ma'eum-haneun Au-ya, p. 48)."
  },
  "10": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=34",
        "label": "Pure and Fragrant, p. 10"
      }
    ],
    "note": "Letter dated July 26, 1957 records his arrival at Haein-sa."
  },
  "11": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      }
    ],
    "note": "Documented in his Sept 27, 1957 letter from Haein-sa in Ma'eum-haneun Au-ya."
  },
  "12": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=34",
        "label": "Pure and Fragrant, p. 10"
      }
    ],
    "note": "The hwadu encounter is documented in Pure and Fragrant (pp. 10–11); its exact year is approximate."
  },
  "13": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 183"
      }
    ],
    "note": "Letter of June 4, 1958 from Haein-sa (Park Seongjik 2011: 90–92): '문학을 통해 새로운 자아를 발견하고 삶의 보람을 느낄 수 있으니까요.'"
  },
  "14": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 184"
      }
    ],
    "note": "Letter of Sept 19, 1958 (Park Seongjik 2011: 112–116): '베토벤! 나의 젊은 스승이여!'"
  },
  "15": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 188"
      }
    ],
    "note": "Letter of July 12, 1959 from Haein-sa notes Prof. Hwang Seondeok (SNU Law) had been sending Sasangge since summer 1958 (Park Seongjik 2011: 148)."
  },
  "16": {
    "sources": [
      {
        "url": "https://newslibrary.naver.com/viewer/index.naver?publishDate=1972-08-02&officeId=00020&pageNo=1",
        "label": "Dong-a Ilbo scan (Aug 2, 1972)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=35",
        "label": "Pure and Fragrant, pp. 11–12"
      }
    ],
    "note": "First published in Beopjeong's essay 'The Book I Read That Summer' (그 여름에 읽은 책), Dong-a Ilbo, Aug 2, 1972. The exact Haein-sa summer year (~1959) is approximate."
  },
  "17": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 188"
      },
      {
        "url": "https://www.beopbo.com/news/articleView.html?idxno=102788",
        "label": "Beopbo Sinmun (Beopjeong & Ham Seokheon)"
      }
    ],
    "note": "July 12, 1959 letter from Haein-sa recounts reading Ham Seokheon in Sasangge with deep impression (Park Seongjik 2011: 148)."
  },
  "18": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      },
      {
        "url": "http://www.ibulgyo.com/news/articleView.html?idxno=208242",
        "label": "Bulgyo Sinmun (2020)"
      }
    ],
    "note": "Beopjeong recalled encountering the moving world through newspapers and radio at Tongdo-sa in Saedeuri Tteonagan Supeun Jeokmakhada (p. 256)."
  },
  "19": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 190"
      }
    ],
    "note": "Letter of Dec 21, 1960 from Tongdo-sa (Park Seongjik 2011: 172–175): '나는 초월적인 수도승이 아닌 자연인이며, 진리를 찾는 철학자가 되고자 합니다.'"
  },
  "20": {
    "sources": [
      {
        "url": "http://beopjeong.clean94.or.kr/content/page12",
        "label": "Clean & Fragrant chronology"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 191"
      }
    ],
    "note": "Confirmed by Oct 20, 1960 and June 15, 1961 letters and the foundation chronology."
  },
  "21": {
    "sources": [
      {
        "url": "https://www.beopbo.com/news/articleView.html?idxno=29273",
        "label": "Beopbo Sinmun (Seonga Gwigam)"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 191"
      }
    ],
    "note": "Modern Korean rendering of Seosan Hyujeong's Seonga Gwigam, completed after returning to Haein-sa."
  },
  "22": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      }
    ],
    "note": "July 19, 1963 letter from his Haein-sa room Sososanbang (笑笑山房), origin of his pen name Sososanin (笑笑山人)."
  },
  "23": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1"
      }
    ],
    "note": "Letter of Jan 14, 1964 records leaving Haein-sa for good and relocating to Seoul."
  },
  "24": {
    "sources": [
      {
        "url": "https://archives.kdemo.or.kr/contents/view/29",
        "label": "Korea Democracy Foundation Archives"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1"
      }
    ],
    "note": "Met Jang Junha at the Sasangge editorial offices in Jongno, Seoul; documented in Clean & Fragrant recollections and KDF archives."
  },
  "25": {
    "sources": [
      {
        "url": "https://www.beopbo.com/news/articleView.html?idxno=102788",
        "label": "Beopbo Sinmun (Beopjeong & Ham Seokheon)"
      },
      {
        "url": "https://archives.kdemo.or.kr/contents/view/29",
        "label": "Korea Democracy Foundation Archives"
      }
    ],
    "note": "Beopbo Sinmun and KDF archives trace his introduction to Ham Seokheon via Sasangge and Hyobong's Pyongyang Higher Normal School connection (1963–1964)."
  },
  "26": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=38",
        "label": "Pure and Fragrant, pp. 14–15"
      }
    ],
    "note": "October 1963 dates the first poem; the following essay is discussed on p. 15."
  },
  "27": {
    "sources": [
      {
        "url": "http://www.ibulgyo.com/news/articleView.html?idxno=208242",
        "label": "Bulgyo Sinmun (quotes '역사여 되풀이 되지 마라')"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=39",
        "label": "Pure and Fragrant, p. 15"
      }
    ],
    "note": "Published July 10, 1966 in Daehan Bulgyo under the title 'History, Do Not Become Mere Repetition' (역사여 되풀이 되지 마라)."
  },
  "28": {
    "sources": [
      {
        "url": "http://beopjeong.clean94.or.kr/content/page12",
        "label": "Clean & Fragrant chronology"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 191"
      }
    ],
    "note": ""
  },
  "29": {
    "sources": [
      {
        "url": "https://archives.kdemo.or.kr/contents/view/29",
        "label": "Korea Democracy Foundation Archives (NCPD & Beopjeong)"
      },
      {
        "url": "https://encykorea.aks.ac.kr/Article/E0068054",
        "label": "Encyclopedia of Korean Culture (AKS)"
      }
    ],
    "note": "Co-founded Apr 19, 1971 with Ham Seokheon, Jang Junha, Kim Chaejun, Yi Pyeongnim, and Cheon Gwanu."
  },
  "30": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1 (16 Ssi'al-ui Sori pieces)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=52",
        "label": "Pure and Fragrant, p. 28"
      }
    ],
    "note": "Yeo (2021) analyzes all 16 essays, forum pieces, and resistance poems Beopjeong contributed to Ssi'al-ui Sori."
  },
  "31": {
    "sources": [
      {
        "url": "http://www.ibulgyo.com/news/articleView.html?idxno=67603",
        "label": "Bulgyo Sinmun (Uri Mal Bulgyo Seongjeon)"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164",
        "label": "Yeo Taedong (2025), JBS 17:1, p. 191"
      }
    ],
    "note": "Co-compiled with Seo Gyeongsu and colleagues in 1972 to render Buddhist scriptures into modern Korean."
  },
  "32": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": "Pure and Fragrant and first-edition reviews give January 1, 1973; the foundation chronology lists 1972."
  },
  "33": {
    "sources": [
      {
        "url": "http://www.ibulgyo.com/news/articleView.html?idxno=207645",
        "label": "Bulgyo Sinmun (quotes poem '어느 몰지각자의 노래')"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1"
      }
    ],
    "note": "Long resistance poem 'January 1974: Song of a Certain Unaware Person' (1974년 1월 - 어떤 몰지각자의 노래) in Ssi'al-ui Sori: '내 곁에는 노상 그림자 아닌 그림자가 따른다 / 기관에서 고정 배치된 네 개의 사복...'"
  },
  "34": {
    "sources": [
      {
        "url": "https://www.hani.co.kr/arti/culture/book/1184691.html",
        "label": "Hankyoreh (quotes poem '쿨룩 쿨룩')"
      },
      {
        "url": "http://www.ibulgyo.com/news/articleView.html?idxno=207645",
        "label": "Bulgyo Sinmun (quotes '1974년의 인사')"
      }
    ],
    "note": "Written Feb 7 and Feb 10, 1974; 'Cough Cough' (쿨룩 쿨룩) and 'Greetings of 1974' (1974년의 인사) appeared posthumously in his notebooks (간다, 봐라)."
  },
  "35": {
    "sources": [
      {
        "url": "https://dict.kdemo.or.kr/entry/177/",
        "label": "Korea Democracy Foundation Dictionary (민주회복국민회의)"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1"
      }
    ],
    "note": "Signed Nov 27, 1974 alongside 70 civic, religious, and literary figures opposing the Yusin Constitution."
  },
  "36": {
    "sources": [
      {
        "url": "https://archives.kdemo.or.kr/contents/view/29",
        "label": "Korea Democracy Foundation Archives"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1"
      }
    ],
    "note": "Hospital visit and Second One Million Signature Campaign documented in Yeo (2025b) citing Ko Sangman (2012: 261–262); see also KDF archives on Beopjeong and Jang Junha."
  },
  "37": {
    "sources": [
      {
        "url": "https://www.hani.co.kr/arti/culture/book/1184691.html",
        "label": "Hankyoreh (2025)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=40",
        "label": "Pure and Fragrant, p. 16"
      }
    ],
    "note": "Beopjeong reflected on the Apr 9, 1975 executions in Beorigo Tteonagi (1993, pp. 264–265)."
  },
  "38": {
    "sources": [
      {
        "url": "https://www.hani.co.kr/arti/culture/book/1184691.html",
        "label": "Hankyoreh (2025)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=52",
        "label": "Pure and Fragrant, p. 28"
      }
    ],
    "note": "Jang Junha died Aug 17, 1975 under disputed circumstances; the Park regime banned public discussion."
  },
  "39": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=40",
        "label": "Pure and Fragrant, p. 16"
      },
      {
        "url": "https://www.bulkyo21.com/news/articleView.html?idxno=62836",
        "label": "Bulkyo21 (Yeo Taedong seminar)"
      },
      {
        "url": "https://www.hani.co.kr/arti/well/news/938958.html",
        "label": "Hankyoreh (Bulil-am)"
      }
    ],
    "note": ""
  },
  "40": {
    "sources": [
      {
        "url": "https://www.beopbo.com/news/articleView.html?idxno=102788",
        "label": "Beopbo Sinmun (Ham Seokheon at Bulil-am)"
      },
      {
        "url": "https://www.hani.co.kr/arti/well/news/938958.html",
        "label": "Hankyoreh (Bulil-am)"
      }
    ],
    "note": "Ham Seokheon visited Bulil-am with study-group companions and shared boiled sweet potatoes with Beopjeong (accounts date the autumn visit to 1975 or 1976)."
  },
  "41": {
    "sources": [
      {
        "url": "https://encykorea.aks.ac.kr/Article/E0071833",
        "label": "Encyclopedia of Korean Culture (Musoyu)"
      },
      {
        "url": "https://www.hani.co.kr/arti/culture/book/705391.html",
        "label": "Hankyoreh (Musoyu & the 1970s)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": "Described as his first bestseller in Pure and Fragrant, pp. 24–25."
  },
  "42": {
    "sources": [
      {
        "url": "https://www.hyunbulnews.com/news/articleView.html?idxno=302637",
        "label": "Hyundae Bulgyo, Feb 21, 2020 (Kim Hee-suk, 2004 interview)"
      },
      {
        "url": "https://www.asiae.co.kr/article/2011050911153246098",
        "label": "Asia Economy, May 9, 2011 (Yun Cheong-gwang)"
      }
    ],
    "note": "Kim Hee-suk's account, from a 2004 interview, is retold in Byeon Taekju's Hyundae Bulgyo column; she thought the money was his manuscript fees. Yun Cheong-gwang identifies it as the first Musoyu royalty (500,000 won). Neither source gives the year; 1976 follows from Musoyu's publication."
  },
  "43": {
    "sources": [
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1 (Ssi'al-ui Sori)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=52",
        "label": "Pure and Fragrant, p. 28"
      }
    ],
    "note": "Published August 1976 in Ssi'al-ui Sori ('장준하 선생에게 띄우는 편지'), defying the censorship ban."
  },
  "44": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=43",
        "label": "Pure and Fragrant, p. 19"
      }
    ],
    "note": "Publication year: p. 13. Dedication discussed on p. 19."
  },
  "45": {
    "sources": [
      {
        "url": "https://www.youtube.com/watch?v=NnVhYEEC4lE",
        "label": "May 18 Memorial Foundation — 1980-05-17 lecture footage (YouTube)"
      },
      {
        "url": "https://www.bulkwang.co.kr/news/articleView.html?idxno=38527",
        "label": "Bulkwang Media (5.18 & Kim Dongsu)"
      },
      {
        "url": "https://news.bbsi.co.kr/news/articleView.html?idxno=3032774",
        "label": "BBS interview (Kim Dongchae)"
      }
    ],
    "note": "Held May 17, 1980 at Gwangju Civic Center hours before nationwide martial law expanded; emceed by Daebullyeon student leader Kim Dongsu."
  },
  "46": {
    "sources": [
      {
        "url": "https://www3.chosun.ac.kr/bbs/chosun/80/266764/artclView.do",
        "label": "Chosun University commemorative record"
      },
      {
        "url": "https://www.hyunbulnews.com/news/articleView.html?idxno=419293",
        "label": "Hyundae Bulgyo (5.18 45th Anniversary)"
      }
    ],
    "note": "Confirms Kim Dongsu was killed May 27, 1980 defending the South Jeolla Provincial Office."
  },
  "47": {
    "sources": [
      {
        "url": "https://www.bulkyo21.com/news/articleView.html?idxno=62836",
        "label": "Bulkyo21 (Yeo Taedong on Beopjeong's resistance)"
      }
    ],
    "note": "Written in August 1980 ('80.8') and collected in Sanbang Handam (1983; 2010 ed., p. 21)."
  },
  "48": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": ""
  },
  "49": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      },
      {
        "url": "https://www.bulkyo21.com/news/articleView.html?idxno=62836",
        "label": "Bulkyo21 (Yeo Taedong seminar)"
      }
    ],
    "note": "Quote on historical truth appears in Mulsori Baramsori (2010 ed., pp. 378–379), cited in Yeo (2025b)."
  },
  "50": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": ""
  },
  "51": {
    "sources": [
      {
        "url": "https://www.beopbo.com/news/articleView.html?idxno=102788",
        "label": "Beopbo Sinmun (Beopjeong & Ham Seokheon)"
      },
      {
        "url": "https://www.e-jbs.org/archive/view_article?pid=jbs-13-1-41",
        "label": "Yeo Taedong (2021), JBS 13:1"
      }
    ],
    "note": "Beopjeong was among Ham Seokheon's last visitors before his death in 1989 and published a memorial tribute in Ssi'al-ui Sori."
  },
  "52": {
    "sources": [
      {
        "url": "https://archives.kdemo.or.kr/contents/view/29",
        "label": "Korea Democracy Foundation Archives (Burning House parable)"
      },
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": "In Beorigo Tteonagi (1993, p. 266), Beopjeong invokes the Lotus Sutra's Burning House parable: when a neighbor's house catches fire, everyone comes out to extinguish it, then returns to their own work."
  },
  "53": {
    "sources": [
      {
        "url": "http://beopjeong.clean94.or.kr/content/page12",
        "label": "Clean & Fragrant chronology"
      }
    ],
    "note": "The foundation chronology distinguishes founding on January 1, 1994 from the public inaugural lectures in March."
  },
  "54": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": ""
  },
  "55": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=50",
        "label": "Pure and Fragrant, p. 26"
      }
    ],
    "note": ""
  },
  "56": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": ""
  },
  "57": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
        "label": "Pure and Fragrant, p. 13"
      }
    ],
    "note": ""
  },
  "58": {
    "sources": [
      {
        "url": "https://www.yes24.com/Product/goods/1997347",
        "label": "YES24 publisher catalog record"
      }
    ],
    "note": ""
  },
  "59": {
    "sources": [
      {
        "url": "http://beopjeong.clean94.or.kr/content/page12",
        "label": "Clean & Fragrant chronology"
      },
      {
        "url": "https://www.koreajoongangdaily.com/korea/venerable-beopjeongs-body-sent-to-suncheon/10204141",
        "label": "Korea JoongAng Daily (Mar 12, 2010)"
      }
    ],
    "note": "Confirms his death on March 11, 2010 at Gilsang-sa and simple cremation per his will."
  },
  "62": {
    "sources": [
      {
        "url": "https://m.seoul.co.kr/news/2010/03/13/20100313800027",
        "label": "Seoul Shinmun (Mar 13, 2010)"
      },
      {
        "url": "https://www.segye.com/newsView/20100313000969",
        "label": "Segye Ilbo (Mar 13, 2010)"
      }
    ],
    "note": "Both reports, filed on the day of his cremation, describe the Jjeudegi-gol cabin in the Odaesan foothills of Pyeongchang where he lived and practiced from 1992."
  },
  "60": {
    "sources": [
      {
        "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943",
        "label": "Pure and Fragrant — official free PDF (Jogye Order)"
      }
    ],
    "note": ""
  },
  "61": {
    "sources": [
      {
        "url": "https://clean94.or.kr/data/file/letter/3731872275_wfkA1VQ7_5da7996b459c1f8f35184c66578a9bf39140cfd6.pdf",
        "label": "Clean & Fragrant Oct 2025 seminar newsletter (PDF)"
      },
      {
        "url": "https://www.bulkyo21.com/news/articleView.html?idxno=62836",
        "label": "Bulkyo21 seminar report"
      }
    ],
    "note": "Held October 19, 2025 at Gilsang-sa with presentations by Ven. Ingyeong and Yeo Taedong."
  }
};

  var locationSources = {"seondu-ri": {"url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=30", "label": "Pure and Fragrant, p. 6"}, "mokpo": {"url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164", "label": "Yeo Taedong (2025), JBS 17:1"}, "mirae-sa": {"url": "http://beopjeong.clean94.or.kr/content/page12", "label": "Clean & Fragrant chronology"}, "ssanggye-sa": {"url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164", "label": "Yeo Taedong (2025), JBS 17:1"}, "haein-sa": {"url": "https://newslibrary.naver.com/viewer/index.naver?publishDate=1972-08-02&officeId=00020&pageNo=1", "label": "Dong-a Ilbo (Aug 2, 1972)"}, "tongdo-sa": {"url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164", "label": "Yeo Taedong (2025), JBS 17:1"}, "seoul-jongno": {"url": "https://archives.kdemo.or.kr/contents/view/29", "label": "Korea Democracy Foundation Archives"}, "seoul-bongeunsa": {"url": "http://www.ibulgyo.com/news/articleView.html?idxno=207645", "label": "Bulgyo Sinmun (1974 poems)"}, "songgwang-sa": {"url": "https://www.openstreetmap.org/way/223224868", "label": "Songgwang-sa on OpenStreetMap"}, "gwangju": {"url": "https://www.youtube.com/watch?v=NnVhYEEC4lE", "label": "May 18 Foundation — 1980-05-17 video"}, "gilsangsa": {"url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=50", "label": "Pure and Fragrant, p. 26"}, "gyeongju": {"url": "https://www.e-jbs.org/archive/view_article?pid=jbs-17-1-164", "label": "Yeo Taedong (2025), JBS 17:1"}};

  var mapLocations = [
    { id: "seondu-ri", name: "Seondu-ri, Haenam", coords: [34.59, 126.31], description: "Birthplace. 'Land's end' (ttang kkeut). Where the Uldolmok channel races past Jindo Island.", dates: "1932-1947", thread: "spiritual" },
    { id: "mokpo", name: "Mokpo", coords: [34.79, 126.38], description: "Education. Commercial School and junior college (1947-1955). War-era bookstores where Beopjeong devoured Japanese-language editions.", dates: "1947-1955", thread: "literary" },
    { id: "mirae-sa", name: "Mirae-sa, Tongyeong", coords: [34.85, 128.43], description: "Postulant period. Received novice precepts from Master Hyobong (1956).", dates: "1956", thread: "spiritual" },
    { id: "ssanggye-sa", name: "Ssanggye-sa, Hadong", coords: [35.27, 127.63], description: "Early training with Hyobong. The exact date of first use of his dharma name remains unverified.", dates: "1956", thread: "spiritual" },
    { id: "haein-sa", name: "Haein-sa, Hapcheon", coords: [35.80, 128.10], description: "Central formation site (1957-1964). Repository of Tripitaka Koreana. Hwadu crisis, Hwaeom-gyeong encounter, sutra translation.", dates: "1957-1964", thread: "spiritual" },
    { id: "tongdo-sa", name: "Tongdo-sa, Yangsan", coords: [35.47, 129.06], description: "Buddhist Dictionary compilation. Where Beopjeong experienced the April 19 Revolution.", dates: "1960-1961", thread: "spiritual" },
    { id: "seoul-jongno", name: "Seoul - Jongno", coords: [37.57, 126.99], description: "Political center. Sasangge offices where Beopjeong first met Jang Junha (1963). Site of democratic movement organizing.", dates: "1963-1975", thread: "political" },
    { id: "seoul-bongeunsa", name: "Seoul - Daraehon/Bongeunsa", coords: [37.51, 127.06], description: "Activism base (1963-1975). Six-plus years at Taraehon residence, 'mingling with democracy activists.'", dates: "1963-1975", thread: "political" },
    { id: "songgwang-sa", name: "Songgwang-sa / Puril-am, Suncheon", coords: [35.0019, 127.2756], description: "Hermitage rebuilt 1975. Site of 'strategic retreat' after Inhyeokdang and Jang Junha's death. Core essay-writing period. He left for Gangwon-do in 1992.", dates: "1975-1992", thread: "spiritual" },
    { id: "gangwon-cabin", name: "Gangwon-do cabin, Odaesan (approximate)", coords: [37.73, 128.62], description: "Mountain cabin in Jjeudegi-gol, Odaesan foothills, Pyeongchang County, where he lived and practiced from 1992. Privately owned; the pin is approximate.", dates: "1992-2010", thread: "spiritual" },
    { id: "gwangju", name: "Gwangju", coords: [35.16, 126.85], description: "May 17, 1980: Buddhist lecture at Civic Center. Kim Dongsu, who organized the event, killed during the uprising.", dates: "1980", thread: "political" },
    { id: "gilsangsa", name: "Seoul - Gilsang-sa, Seongbuk-dong", coords: [37.60, 127.00], description: "Temple founded 1997. Converted from former Daewongak gisaeng house. Beopjeong's final home. Died here March 11, 2010.", dates: "1997-2010", thread: "spiritual" },
    { id: "gyeongju", name: "Gyeongju", coords: [35.86, 129.22], description: "Pilgrimage site (1957). Visited Bulguk-sa, Seokguram, and other ancient Buddhist sites.", dates: "1957", thread: "spiritual" }
  ];

  var phases = [
    { id: "formation", label: "Formation", dates: "1932-1955" },
    { id: "early-monastic", label: "Early Monastic", dates: "1956-1964" },
    { id: "political-awakening", label: "Political Awakening", dates: "1960-1966" },
    { id: "direct-activism", label: "Direct Activism", dates: "1971-1975" },
    { id: "strategic-retreat", label: "Strategic Retreat", dates: "1975-1993" },
    { id: "institutional", label: "Institutional", dates: "1994-2010+" }
  ];

  // Thread color map (matches CSS custom properties)
  var threadColors = {
    political: '#8b3a3a',
    spiritual: '#1f3b2e',
    literary: '#6b5340'
  };

  var threadLabels = {
    political: 'Political / Resistance',
    spiritual: 'Spiritual / Monastic',
    literary: 'Literary / Publication'
  };

  // ========================================
  // VIEW TOGGLE (BIO / LIFE IS DEFAULT LANDING)
  // ========================================

  var articleView = document.getElementById('article-view');
  var dashboardView = document.getElementById('dashboard-view');
  var navTabs = document.querySelectorAll('.nav-tab');
  var progressBar = document.querySelector('.progress-bar');
  var dashboardInitialized = false;
  var map = null;
  var mapMarkers = {};
  var activeThread = 'all';
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function switchView(viewId) {
    var isArticle = viewId === 'article-view';
    articleView.classList.toggle('view-hidden', !isArticle);
    dashboardView.classList.toggle('view-hidden', isArticle);
    if (progressBar) progressBar.style.display = isArticle ? '' : 'none';
    if (!isArticle && !dashboardInitialized) {
      initDashboard(); dashboardInitialized = true;
    }
    if (!isArticle && map) requestAnimationFrame(function () { map.invalidateSize(); });
    navTabs.forEach(function (tab) {
      var active = tab.getAttribute('data-view') === viewId;
      tab.classList.toggle('active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
  }

  function followHash() {
    var id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { id = ''; }
    var inArticle = /^(essay|article|article-view|section-\d+|heading-[\d-]+|notes|fn[\da-z]+|fnref[\da-z]+)$/.test(id);
    if (id === 'main-content') inArticle = !articleView.classList.contains('view-hidden');
    switchView(inArticle ? 'article-view' : 'dashboard-view');
    if (!id || id === 'life' || id === 'essay' || id === 'article') {
      window.scrollTo(0, 0);
      return;
    }
    var target = document.getElementById(id);
    if (target) requestAnimationFrame(function () {
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }
  window.addEventListener('hashchange', followHash);

  document.querySelectorAll('[data-view-jump]').forEach(function (link) {
    link.addEventListener('click', function () {
      var targetView = link.getAttribute('data-view-jump');
      if (targetView === 'article-view' && location.hash === '#essay') {
        switchView('article-view');
        window.scrollTo(0, 0);
      } else if (targetView === 'dashboard-view' && (location.hash === '#life' || !location.hash)) {
        switchView('dashboard-view');
        window.scrollTo(0, 0);
      }
    });
  });

  // ========================================
  // TIMELINE RENDERING
  // ========================================

  function renderTimeline() {
    var container = document.getElementById('timeline');
    if (!container) return;

    var html = '';
    var shownCount = 0;

    for (var p = 0; p < phases.length; p++) {
      var phase = phases[p];
      var phaseEvents = [];
      for (var e = 0; e < timelineEvents.length; e++) {
        var item = timelineEvents[e];
        if (item.phase === phase.id && (activeThread === 'all' || item.thread === activeThread)) {
          phaseEvents.push(item);
        }
      }
      if (phaseEvents.length === 0) continue;
      shownCount += phaseEvents.length;

      html += '<div class="timeline-phase" id="phase-' + phase.id + '">';
      html += '<h2 class="timeline-phase-header"><span>' + phase.label + '</span><span class="phase-dates">' + phase.dates + '</span></h2>';

      for (var j = 0; j < phaseEvents.length; j++) {
        var ev = phaseEvents[j];
        var evidence = timelineEvidence[ev.id];
        var hasLocation = ev.locationId && ev.locationId.length > 0;

        html += '<div class="timeline-event thread-' + ev.thread + '" id="event-' + ev.id + '" data-id="' + ev.id + '"';
        if (hasLocation) html += ' data-location="' + ev.locationId + '"';
        html += '>';

        html += '<div class="timeline-event-top">';
        html += '<div class="timeline-event-date">' + escapeHtml(ev.date) + '</div>';
        html += '<div class="timeline-event-tag">' + escapeHtml(threadLabels[ev.thread] || ev.thread) + '</div>';
        html += '</div>';

        html += '<h3 class="timeline-event-title"><button type="button" class="timeline-event-button" aria-expanded="false" aria-controls="event-detail-' + ev.id + '">' + escapeHtml(ev.title) + '</button></h3>';
        html += '<div class="timeline-event-summary">' + escapeHtml(ev.summary) + '</div>';

        html += '<div class="timeline-event-detail" id="event-detail-' + ev.id + '">';
        if (ev.detail) html += '<p>' + escapeHtml(ev.detail) + '</p>';
        if (evidence && evidence.note) html += '<p>' + escapeHtml(evidence.note) + '</p>';
        if (evidence && evidence.sources && evidence.sources.length) {
          html += '<p class="detail-sources">Sources: ' + evidence.sources.map(function (s) {
            return '<a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(s.label) + '</a>';
          }).join(' · ') + '</p>';
        }
        html += '</div>';

        html += '<div class="timeline-event-foot">';
        if (hasLocation) {
          var locName = getLocationName(ev.locationId);
          if (locName) {
            html += '<span class="timeline-event-location">' + escapeHtml(locName) + '</span>';
          }
        }
        if (evidence && evidence.sources && evidence.sources.length) {
          html += '<span class="timeline-inline-sources">' + evidence.sources.map(function (s) {
            return '<a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(s.label) + '</a>';
          }).join(' · ') + '</span>';
        }
        html += '<a class="event-permalink" href="#event-' + ev.id + '" aria-label="Link to ' + escapeHtml(ev.date + ': ' + ev.title).replace(/"/g, '&quot;') + '">Link</a>';
        html += '</div>';
        html += '</div>';
      }

      html += '</div>';
    }

    container.innerHTML = html;

    var countEl = document.getElementById('timeline-count');
    if (countEl) {
      countEl.textContent = activeThread === 'all'
        ? shownCount + ' events · ' + mapLocations.length + ' mapped places'
        : shownCount + ' of ' + timelineEvents.length + ' events';
    }

    // Attach event handlers
    var events = container.querySelectorAll('.timeline-event');
    for (var k = 0; k < events.length; k++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          if (e.target.closest('a')) return;
          var wasExpanded = el.classList.contains('expanded');
          var all = container.querySelectorAll('.timeline-event.expanded');
          for (var m = 0; m < all.length; m++) {
            all[m].classList.remove('expanded');
            all[m].querySelector('button').setAttribute('aria-expanded', 'false');
          }
          if (!wasExpanded) {
            el.classList.add('expanded');
            el.querySelector('button').setAttribute('aria-expanded', 'true');
          }

          var locId = el.getAttribute('data-location');
          if (locId) {
            panToLocation(locId);
          }
        });
      })(events[k]);
    }

    // Sync marker opacity with active thread
    if (map) {
      mapLocations.forEach(function (loc) {
        var m = mapMarkers[loc.id];
        if (!m) return;
        var match = activeThread === 'all' || loc.thread === activeThread;
        m.setStyle({ fillOpacity: match ? 0.92 : 0.25, opacity: match ? 1 : 0.35 });
      });
    }
  }

  function getLocationName(id) {
    for (var i = 0; i < mapLocations.length; i++) {
      if (mapLocations[i].id === id) return mapLocations[i].name;
    }
    return null;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  // ========================================
  // MAP
  // ========================================

  function initMap() {
    if (typeof L === 'undefined') {
      document.getElementById('map-status').textContent = 'The interactive map could not load. The timeline and place descriptions remain available.';
      return;
    }

    map = L.map('map', {
      scrollWheelZoom: false
    }).fitBounds(mapLocations.map(function (l) { return l.coords; }), { padding: [24, 24] });

    // Keyless Esri World Light Gray Canvas + Reference labels (avoids CARTO API key watermark)
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
      maxZoom: 13
    }).on('tileerror', function () {
      document.getElementById('map-status').textContent = 'Some map tiles could not load. Place descriptions and the timeline remain available.';
    }).addTo(map);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 13,
      pane: 'overlayPane'
    }).addTo(map);

    L.control.scale({ imperial: false }).addTo(map);

    // Add markers
    for (var i = 0; i < mapLocations.length; i++) {
      var loc = mapLocations[i];
      var color = threadColors[loc.thread] || '#636a66';

      var marker = L.circleMarker(loc.coords, {
        radius: 7,
        fillColor: color,
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92
      }).addTo(map);

      var popupContent = '<div class="map-popup-title">' + escapeHtml(loc.name) + '</div>' +
        '<div class="map-popup-dates">' + escapeHtml(loc.dates) + '</div>' +
        '<div class="map-popup-description">' + escapeHtml(loc.description) + '</div>';

      var lsrc = locationSources[loc.id];
      if (lsrc) popupContent += '<p class="map-popup-source"><a href="' + escapeHtml(lsrc.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(lsrc.label) + ' →</a></p>';
      marker.bindPopup(popupContent, { maxWidth: 260, autoPanPaddingTopLeft: [48, 20] });
      mapMarkers[loc.id] = marker;
    }

    // Draw chronological path
    var pathCoords = [];
    var locationOrder = [
      "seondu-ri", "mokpo", "mirae-sa", "ssanggye-sa", "haein-sa",
      "gyeongju", "tongdo-sa", "haein-sa", "seoul-jongno", "seoul-bongeunsa",
      "songgwang-sa", "gwangju", "songgwang-sa", "gilsangsa"
    ];

    for (var j = 0; j < locationOrder.length; j++) {
      var locId = locationOrder[j];
      for (var k = 0; k < mapLocations.length; k++) {
        if (mapLocations[k].id === locId) {
          pathCoords.push(mapLocations[k].coords);
          break;
        }
      }
    }

    L.polyline(pathCoords, {
      color: '#9B9590',
      weight: 1.5,
      opacity: 0.5,
      dashArray: '6, 8'
    }).addTo(map);
  }

  function panToLocation(locationId) {
    var loc = mapLocations.find(function (place) { return place.id === locationId; });
    if (loc) document.getElementById('map-status').textContent = loc.name + '. ' + loc.description;
    var marker = mapMarkers[locationId];
    if (!marker || !map) return;
    map.setView(marker.getLatLng(), 8, { animate: !reducedMotion.matches });
    document.getElementById('place-select').value = locationId;
    marker.openPopup();
  }

  // ========================================
  // INIT DASHBOARD
  // ========================================

  function initDashboard() {
    renderTimeline();
    initMap();

    var threadBtns = document.querySelectorAll('.thread-btn');
    threadBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeThread = btn.getAttribute('data-thread') || 'all';
        threadBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        renderTimeline();
      });
    });

    var select = document.getElementById('place-select');
    if (select.options[0]) select.options[0].textContent = 'Korea overview (' + mapLocations.length + ' places)';
    mapLocations.forEach(function (loc) {
      var option = document.createElement('option'); option.value = loc.id; option.textContent = loc.name;
      select.appendChild(option);
    });
    select.addEventListener('change', function () {
      if (!select.value) {
        if (map) { map.closePopup(); map.fitBounds(mapLocations.map(function (l) { return l.coords; }), { padding: [24, 24], animate: !reducedMotion.matches }); }
        document.getElementById('map-status').textContent = '';
        return;
      }
      var loc = mapLocations.find(function (place) { return place.id === select.value; });
      document.getElementById('map-status').textContent = loc.name + '. ' + loc.description;
      panToLocation(loc.id);
    });
  }

  // Run only after all initialization state has been assigned.
  followHash();
})();
