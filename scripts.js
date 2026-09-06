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
    { id: 27, date: "1966", phase: "political-awakening", thread: "political", title: "Anti-Vietnam War article in Daehan Bulgyo", locationId: "seoul-bongeunsa", summary: "Criticizes a Buddhist ceremony blessing the dispatch of South Korean soldiers to Vietnam.", detail: "His critique compared the ceremony’s slogans with those used by the Japanese empire." },
    { id: 28, date: "1967", phase: "political-awakening", thread: "literary", title: "Editor-in-chief at Dongguk Translation Bureau", locationId: "seoul-bongeunsa", summary: "Becomes head of the compilation department at Dongguk Translation Bureau.", detail: "" },

    // DIRECT ACTIVISM (1971-1975)
    { id: 29, date: "1971.4.19", phase: "direct-activism", thread: "political", title: "Co-founds National Council for Protection of Democracy", locationId: "seoul-jongno", summary: "Co-founds NCPD with Ham Seokheon, Jang Junha, Kim Chaejun, and Yi Pyeongnim.", detail: "" },
    { id: 30, date: "1972", phase: "direct-activism", thread: "political", title: "Joins editorial board of Ssi'al-ui Sori", locationId: "seoul-jongno", summary: "Joins the editorial board of Ssi'al-ui Sori (Voice of the People).", detail: "" },
    { id: 31, date: "1972", phase: "direct-activism", thread: "literary", title: "Co-compiles Uri Mal Bulgyo Seongjeon", locationId: "seoul-bongeunsa", summary: "Co-compiles Korean-Language Buddhist Scripture.", detail: "" },
    { id: 32, date: "1973", phase: "direct-activism", thread: "literary", title: "Publishes Yeonghon-ui Moeum (Gathering of Souls)", locationId: "seoul-bongeunsa", summary: "Publishes first essay collection.", detail: "" },
    { id: 33, date: "1974.1", phase: "direct-activism", thread: "political", title: "Surveillance poem: four KCIA agents shadow him", locationId: "seoul-bongeunsa", summary: "Publishes poem describing the four KCIA agents permanently assigned to shadow him.", detail: "Describes shadows that are not shadows, the constant presence of state surveillance woven into daily life." },
    { id: 34, date: "1974.2", phase: "direct-activism", thread: "political", title: '"Speak falsehoods with the mouth, speak truths with the eyes"', locationId: "seoul-bongeunsa", summary: 'Writes poems "Cough Cough" and "Greetings of 1974."', detail: "" },
    { id: 35, date: "1974.11.27", phase: "direct-activism", thread: "political", title: 'Signs "National Declaration" opposing Yusin Constitution', locationId: "seoul-jongno", summary: "The only monk from the Buddhist world to sign.", detail: "" },
    { id: 36, date: "1974.12", phase: "direct-activism", thread: "political", title: "Visits Jang Junha in hospital", locationId: "seoul-jongno", summary: "Receives signature forms for the Second One Million Signature Campaign.", detail: "" },
    { id: 37, date: "1975.4.9", phase: "direct-activism", thread: "political", title: "Inhyeokdang executions", locationId: "seoul-jongno", summary: "Eight defendants sentenced to death and executed the following morning.", detail: '"They killed innocent people. Or rather, we felt responsible, as if we had killed them."' },
    { id: 38, date: "1975.8.17", phase: "direct-activism", thread: "political", title: "Jang Junha dies under suspicious circumstances", locationId: "seoul-jongno", summary: "The Park dictatorship bans all discussion.", detail: "" },
    { id: 39, date: "1975", phase: "direct-activism", thread: "spiritual", title: "Retreats to Songgwang-sa; rebuilds Puril-am", locationId: "songgwang-sa", summary: "Retreats in autumn. Rebuilds the hermitage Puril-am.", detail: "" },
    { id: 40, date: "1975", phase: "direct-activism", thread: "political", title: "Ham Seokheon visits Puril-am", locationId: "songgwang-sa", summary: "Ham Seokheon visits with 15-16 journal group members.", detail: "" },

    // STRATEGIC RETREAT (1975-1993)
    { id: 41, date: "1976", phase: "strategic-retreat", thread: "literary", title: "Publishes Musoyu (Non-Possession)", locationId: "songgwang-sa", summary: "Publishes his breakthrough essay collection.", detail: "" },
    { id: 42, date: "1976", phase: "strategic-retreat", thread: "political", title: "Sends Musoyu royalty to Jang Junha's family", locationId: "songgwang-sa", summary: "Sends entire royalty for Jang's daughter's wedding.", detail: "" },
    { id: 43, date: "1976.8", phase: "strategic-retreat", thread: "political", title: '"A Letter Floating to Teacher Jang Junha"', locationId: "songgwang-sa", summary: "Publishes in Ssi'al-ui Sori, defying the censorship ban.", detail: '"How can you sleep peacefully with so much of this life\'s work left undone?"' },
    { id: 44, date: "1978", phase: "strategic-retreat", thread: "literary", title: "Publishes Seo inneun saramdeul (Standing People)", locationId: "songgwang-sa", summary: 'Dedicated to those "forced to stand while others got to sit."', detail: "" },
    { id: 45, date: "1980.5.17", phase: "strategic-retreat", thread: "political", title: "Buddhist lecture at Gwangju Civic Center", locationId: "gwangju", summary: "Kim Dongsu serves as emcee.", detail: "" },
    { id: 46, date: "1980.5.27", phase: "strategic-retreat", thread: "political", title: "Kim Dongsu killed during the Gwangju Uprising", locationId: "gwangju", summary: "Killed while defending the Provincial Office during the final military assault.", detail: "The uprising began on May 18; Kim Dongsu’s death occurred on May 27." },
    { id: 47, date: "1980", phase: "strategic-retreat", thread: "literary", title: '"The conflict and pain has become internal hemorrhaging"', locationId: "songgwang-sa", summary: "Writes from Puril-am about the aftermath of Gwangju.", detail: "" },
    { id: 48, date: "1983", phase: "strategic-retreat", thread: "literary", title: "Publishes Sanbang Handam (Quiet Chats in a Mountain Cabin)", locationId: "songgwang-sa", summary: "Fourth of the ten collections selected for Pure and Fragrant.", detail: "" },
    { id: 49, date: "1986", phase: "strategic-retreat", thread: "literary", title: "Publishes Mulsori Baramsori", locationId: "songgwang-sa", summary: '"Historical truth cannot be concealed no matter how hard you try."', detail: "" },
    { id: 50, date: "1989", phase: "strategic-retreat", thread: "literary", title: "Publishes Teongbin Chungman (Totally Empty Abundance)", locationId: "songgwang-sa", summary: "Sixth of the ten collections selected for Pure and Fragrant.", detail: "" },
    { id: 51, date: "1989.4", phase: "strategic-retreat", thread: "political", title: "Ham Seokheon dies; Beopjeong writes tribute", locationId: "seoul-jongno", summary: "Beopjeong writes a tribute.", detail: "" },
    { id: 52, date: "1993", phase: "strategic-retreat", thread: "literary", title: "Publishes Beorigo Tteonagi (Abandoning and Departing)", locationId: "", summary: "The Burning House parable explains the arc from activism to retreat.", detail: "Pure and Fragrant groups this volume with the writings from Suryu sanbang in Gangwon-do. No precise cabin marker is assigned." },

    // INSTITUTIONAL (1994-2010)
    { id: 53, date: "1994", phase: "institutional", thread: "spiritual", title: 'Founds "Malggo Hyanggiropge" (Pure and Fragrant) movement', locationId: "", summary: "Launches the Pure and Fragrant civic movement.", detail: "The foundation chronology distinguishes founding on January 1 from public inaugural lectures in March. Sources differ on the March day; the former March 26 event date has therefore been broadened." },
    { id: 54, date: "1996", phase: "institutional", thread: "literary", title: "Publishes The Forest the Birds Have All Left Is So Lonely", locationId: "", summary: "Eighth of the ten collections selected for Pure and Fragrant.", detail: "Associated with the Gangwon-do cabin period, rather than Songgwang-sa." },
    { id: 55, date: "1997", phase: "institutional", thread: "spiritual", title: "Founds Gilsang-sa Temple in Seoul", locationId: "gilsangsa", summary: "Converted from former Daewongak gisaeng house. Cardinal Kim Sou-hwan gives inauguration speech.", detail: "" },
    { id: 56, date: "1999", phase: "institutional", thread: "literary", title: "Publishes Odumak Pyeonji (Letters from the Cabin)", locationId: "", summary: "Ninth of the ten collections selected for Pure and Fragrant.", detail: "Associated with the Gangwon-do cabin period, rather than Songgwang-sa." },
    { id: 57, date: "2004", phase: "institutional", thread: "literary", title: "Publishes Hollo saneun jeulgeoum", locationId: "", summary: "The Pleasure of Living Alone.", detail: "Associated with the Gangwon-do cabin period, rather than Songgwang-sa." },
    { id: 58, date: "2006", phase: "institutional", thread: "literary", title: "May All Beings Be Happy published in English", locationId: "", summary: "Translated by Matty Wegehaupt.", detail: "" },
    { id: 59, date: "2010.3.11", phase: "institutional", thread: "spiritual", title: "Dies of lung cancer at Gilsang-sa", locationId: "gilsangsa", summary: "Simple cremation per his \"Preliminary Will.\" Eleven books on bestseller lists.", detail: "" },
    { id: 60, date: "2021", phase: "institutional", thread: "literary", title: "Pure and Fragrant published in English", locationId: "", summary: "Translated by Matty Wegehaupt.", detail: "" },
    { id: 61, date: "2025.10.19", phase: "institutional", thread: "literary", title: "First Beopjeong Academic Seminar at Gilsang-sa", locationId: "gilsangsa", summary: "The organizer announced a seminar at Gilsang-sa, with presentations by Ingyeong and Yeo Taedong.", detail: "The organizer’s program confirms the date, venue, and speakers. The previously displayed English quotation attributed to Yeo Taedong has not been verified and has been removed." }
  ];

  // Source records distinguish supporting context from unverified exact details.
  var timelineEvidence = {
  "1": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=30",
    "label": "Pure and Fragrant, p. 6",
    "note": ""
  },
  "2": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=30",
    "label": "Pure and Fragrant, p. 6",
    "note": ""
  },
  "3": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=31",
    "label": "Pure and Fragrant, p. 7",
    "note": "Confirms education in Mokpo, but not the exact school-entry year or institution stated here."
  },
  "4": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=31",
    "label": "Pure and Fragrant, p. 7",
    "note": "Confirms education in Mokpo, but not the exact school-entry year or institution stated here."
  },
  "6": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=32",
    "label": "Pure and Fragrant, p. 8",
    "note": ""
  },
  "7": {
    "url": "http://beopjeong.clean94.or.kr/content/page12",
    "label": "Foundation chronology",
    "note": "See also Pure and Fragrant, pp. 8–10, for the broader training sequence."
  },
  "8": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=33",
    "label": "Pure and Fragrant, p. 9",
    "note": "Confirms training at Ssanggye-sa after a year of initiation; the June 1956 date is not established here."
  },
  "9": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=33",
    "label": "Pure and Fragrant, p. 9",
    "note": "Explains the dharma name, but does not support first use in September 1956."
  },
  "10": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=34",
    "label": "Pure and Fragrant, p. 10",
    "note": ""
  },
  "12": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=34",
    "label": "Pure and Fragrant, p. 10",
    "note": "The encounter is documented; its precise year is not supplied."
  },
  "16": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=35",
    "label": "Pure and Fragrant, pp. 11–12",
    "note": "The experience is documented, but the 1959 event year remains unverified. The original essay appeared in 1972."
  },
  "20": {
    "url": "http://beopjeong.clean94.or.kr/content/page12",
    "label": "Foundation chronology",
    "note": ""
  },
  "28": {
    "url": "http://beopjeong.clean94.or.kr/content/page12",
    "label": "Foundation chronology",
    "note": ""
  },
  "26": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=38",
    "label": "Pure and Fragrant, pp. 14–15",
    "note": "October 1963 dates the first poem; the following essay is discussed on p. 15."
  },
  "27": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=39",
    "label": "Pure and Fragrant, p. 15",
    "note": ""
  },
  "30": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=52",
    "label": "Pure and Fragrant, p. 28",
    "note": "Confirms editorial-board participation, but does not establish the 1972 joining date."
  },
  "32": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": "The collection chronology gives 1973. The foundation’s web chronology instead lists 1972; a first-edition review in Geumgang Sinmun also gives January 1, 1973."
  },
  "37": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=40",
    "label": "Pure and Fragrant, p. 16",
    "note": "Confirms the incident and its impact on Beopjeong; the precise execution date and quoted wording need a separate source."
  },
  "38": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=52",
    "label": "Pure and Fragrant, p. 28",
    "note": "Confirms the death and censorship context; the day-specific date requires a separate source."
  },
  "39": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=40",
    "label": "Pure and Fragrant, p. 16",
    "note": ""
  },
  "41": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": "Described as his first bestseller on pp. 24–25."
  },
  "43": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=52",
    "label": "Pure and Fragrant, p. 28",
    "note": "The original publication is identified as August 1976 in the introduction’s notes."
  },
  "44": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=43",
    "label": "Pure and Fragrant, p. 19",
    "note": "Publication year: p. 13. Dedication discussed here."
  },
  "48": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": ""
  },
  "50": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": ""
  },
  "52": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": ""
  },
  "54": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": ""
  },
  "56": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": ""
  },
  "57": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": ""
  },
  "49": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=37",
    "label": "Pure and Fragrant, p. 13",
    "note": "Confirms the publication year; the quoted sentence still needs a page-level source."
  },
  "53": {
    "url": "http://beopjeong.clean94.or.kr/content/page12",
    "label": "Foundation chronology",
    "note": "The March inaugural-lecture day differs across published chronologies."
  },
  "55": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943#page=50",
    "label": "Pure and Fragrant, p. 26",
    "note": ""
  },
  "58": {
    "url": "https://www.yes24.com/Product/goods/1997347",
    "label": "Publisher/catalog record",
    "note": ""
  },
  "59": {
    "url": "http://beopjeong.clean94.or.kr/content/page12",
    "label": "Foundation chronology",
    "note": "Confirms death on March 11, 2010 at Gilsang-sa. The exact bestseller count requires a separate source."
  },
  "60": {
    "url": "https://www.buddhism.or.kr/board/file_down.php?baidx=290943",
    "label": "Pure and Fragrant — title and copyright pages",
    "note": ""
  },
  "61": {
    "url": "https://clean94.or.kr/data/file/letter/3731872275_wfkA1VQ7_5da7996b459c1f8f35184c66578a9bf39140cfd6.pdf",
    "label": "Organizer’s October 2025 newsletter",
    "note": "Program documents the announced event, rather than a transcript of the presentations."
  },
  "46": {
    "url": "https://www3.chosun.ac.kr/bbs/chosun/80/266764/artclView.do",
    "label": "Chosun University — commemorative record",
    "note": "Confirms death on May 27, 1980 while defending the Provincial Office."
  }
};

  var mapLocations = [
    { id: "seondu-ri", name: "Seondu-ri, Haenam", coords: [34.59, 126.31], description: "Birthplace. 'Land's end' (ttang kkeut). Where the Uldolmok channel races past Jindo Island.", dates: "1932-1947", thread: "spiritual" },
    { id: "mokpo", name: "Mokpo", coords: [34.79, 126.38], description: "Education. Commercial School and junior college (1947-1955). War-era bookstores where Beopjeong devoured Japanese-language editions.", dates: "1947-1955", thread: "literary" },
    { id: "mirae-sa", name: "Mirae-sa, Tongyeong", coords: [34.85, 128.43], description: "Postulant period. Received novice precepts from Master Hyobong (1956).", dates: "1956", thread: "spiritual" },
    { id: "ssanggye-sa", name: "Ssanggye-sa, Hadong", coords: [35.27, 127.63], description: "Early training with Hyobong. The exact date of first use of his dharma name remains unverified.", dates: "1956", thread: "spiritual" },
    { id: "haein-sa", name: "Haein-sa, Hapcheon", coords: [35.80, 128.10], description: "Central formation site (1957-1964). Repository of Tripitaka Koreana. Hwadu crisis, Hwaeom-gyeong encounter, sutra translation.", dates: "1957-1964", thread: "spiritual" },
    { id: "tongdo-sa", name: "Tongdo-sa, Yangsan", coords: [35.47, 129.06], description: "Buddhist Dictionary compilation. Where Beopjeong experienced the April 19 Revolution.", dates: "1960-1961", thread: "spiritual" },
    { id: "seoul-jongno", name: "Seoul - Jongno", coords: [37.57, 126.99], description: "Political center. Sasangge offices where Beopjeong first met Jang Junha (1963). Site of democratic movement organizing.", dates: "1963-1975", thread: "political" },
    { id: "seoul-bongeunsa", name: "Seoul - Daraehon/Bongeunsa", coords: [37.51, 127.06], description: "Activism base (1963-1975). Six-plus years at Taraehon residence, 'mingling with democracy activists.'", dates: "1963-1975", thread: "political" },
    { id: "songgwang-sa", name: "Songgwang-sa / Puril-am, Suncheon", coords: [35.0019, 127.2756], description: "Hermitage rebuilt 1975. Site of 'strategic retreat' after Inhyeokdang and Jang Junha's death. Core essay-writing period.", dates: "1975-2010", thread: "spiritual" },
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
    political: '#8B3A3A',
    spiritual: '#4A5D4A',
    literary: '#5C4033'
  };

  // ========================================
  // VIEW TOGGLE
  // ========================================

  var articleView = document.getElementById('article-view');
  var dashboardView = document.getElementById('dashboard-view');
  var navTabs = document.querySelectorAll('.nav-tab');
  var progressBar = document.querySelector('.progress-bar');
  var dashboardInitialized = false;
  var map = null;
  var mapMarkers = {};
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
    // Dynamic event and phase anchors are built before looking up their targets.
    var inDashboard = /^(dashboard|dashboard-view|timeline|life-map|event-\d+|phase-[a-z-]+)$/.test(id);
    if (id === 'main-content') inDashboard = !dashboardView.classList.contains('view-hidden');
    switchView(inDashboard ? 'dashboard-view' : 'article-view');
    if (!id) return;
    var target = document.getElementById(id);
    if (target) requestAnimationFrame(function () {
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }
  window.addEventListener('hashchange', followHash);

  // ========================================
  // TIMELINE RENDERING
  // ========================================

  function renderTimeline() {
    var container = document.getElementById('timeline');
    if (!container) return;

    var html = '';

    for (var p = 0; p < phases.length; p++) {
      var phase = phases[p];
      var phaseEvents = [];
      for (var e = 0; e < timelineEvents.length; e++) {
        if (timelineEvents[e].phase === phase.id) {
          phaseEvents.push(timelineEvents[e]);
        }
      }
      if (phaseEvents.length === 0) continue;

      html += '<div class="timeline-phase" id="phase-' + phase.id + '">';
      html += '<h2 class="timeline-phase-header">' + phase.label + ' <span class="phase-dates">' + phase.dates + '</span></h2>';

      for (var j = 0; j < phaseEvents.length; j++) {
        var ev = phaseEvents[j];
        var evidence = timelineEvidence[ev.id];
        var hasDetail = true;
        var hasLocation = ev.locationId && ev.locationId.length > 0;

        html += '<div class="timeline-event thread-' + ev.thread + '" id="event-' + ev.id + '" data-id="' + ev.id + '"';
        if (hasLocation) html += ' data-location="' + ev.locationId + '"';
        html += '>';

        html += '<div class="timeline-event-date">' + escapeHtml(ev.date) + '</div>';
        html += '<h3 class="timeline-event-title"><button type="button" class="timeline-event-button" aria-expanded="false"' + (hasDetail ? ' aria-controls="event-detail-' + ev.id + '"' : '') + '>' + escapeHtml(ev.title) + '</button></h3>';
        html += '<span class="sr-only">' + escapeHtml(ev.thread) + '</span>';
        html += '<div class="timeline-event-summary">' + escapeHtml(ev.summary) + '</div>';

        if (hasDetail) {
          html += '<div class="timeline-event-detail" id="event-detail-' + ev.id + '">';
          if (ev.detail) html += '<p>' + escapeHtml(ev.detail) + '</p>';
          if (evidence) {
            html += '<p>Source: <a href="' + escapeHtml(evidence.url) + '">' + escapeHtml(evidence.label) + '</a>.</p>';
            if (evidence.note) html += '<p>' + escapeHtml(evidence.note) + '</p>';
          } else {
            html += '<p>The source and exact date for this entry have not yet been verified.</p>';
          }
          html += '</div>';
        }

        if (hasLocation) {
          var locName = getLocationName(ev.locationId);
          if (locName) {
            html += '<div class="timeline-event-location">' + escapeHtml(locName) + '</div>';
          }
        }

        html += '<a class="event-permalink" href="#event-' + ev.id + '" aria-label="Link to ' + escapeHtml(ev.date + ': ' + ev.title).replace(/"/g, '&quot;') + '">Link</a>';
        html += '</div>';
      }

      html += '</div>';
    }

    container.innerHTML = html;

    // Attach event handlers
    var events = container.querySelectorAll('.timeline-event');
    for (var k = 0; k < events.length; k++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          if (e.target.closest('a')) return;
          // Toggle expand
          var wasExpanded = el.classList.contains('expanded');
          // Collapse all
          var all = container.querySelectorAll('.timeline-event.expanded');
          for (var m = 0; m < all.length; m++) {
            all[m].classList.remove('expanded');
            all[m].querySelector('button').setAttribute('aria-expanded', 'false');
          }
          if (!wasExpanded) {
            el.classList.add('expanded');
            el.querySelector('button').setAttribute('aria-expanded', 'true');
          }

          // Sync map
          var locId = el.getAttribute('data-location');
          if (locId) {
            panToLocation(locId);
          }
        });
      })(events[k]);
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
    }).setView([35.5, 127.5], 7);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19
    }).on('tileerror', function () {
      document.getElementById('map-status').textContent = 'Some map tiles could not load. Place descriptions and the timeline remain available.';
    }).addTo(map);

    L.control.scale({ imperial: false }).addTo(map);

    // Add markers
    for (var i = 0; i < mapLocations.length; i++) {
      var loc = mapLocations[i];
      var color = threadColors[loc.thread] || '#6B6560';

      var marker = L.circleMarker(loc.coords, {
        radius: 7,
        fillColor: color,
        color: '#FAF8F3',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9
      }).addTo(map);

      var popupContent = '<div class="map-popup-title">' + escapeHtml(loc.name) + '</div>' +
        '<div class="map-popup-dates">' + escapeHtml(loc.dates) + '</div>' +
        '<div class="map-popup-description">' + escapeHtml(loc.description) + '</div>';

      if (loc.id === 'songgwang-sa') popupContent += '<p><a href="https://www.openstreetmap.org/way/223224868">Temple location on OpenStreetMap</a></p>';
      marker.bindPopup(popupContent, { maxWidth: 280 });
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
    map.setView(marker.getLatLng(), 10, { animate: !reducedMotion.matches });
    document.getElementById('place-select').value = locationId;
    marker.openPopup();
  }

  // ========================================
  // INIT DASHBOARD
  // ========================================

  function initDashboard() {
    renderTimeline();
    initMap();
    var select = document.getElementById('place-select');
    mapLocations.forEach(function (loc) {
      var option = document.createElement('option'); option.value = loc.id; option.textContent = loc.name;
      select.appendChild(option);
    });
    select.addEventListener('change', function () {
      if (!select.value) {
        if (map) { map.closePopup(); map.setView([35.5, 127.5], 7, { animate: !reducedMotion.matches }); }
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
