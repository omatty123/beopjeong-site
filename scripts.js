/* ============================================================
   scripts.js — "Entry into the Realm of the Beopjeong"
   Reading progress, footnote popups, smooth scroll, highlights
   ============================================================ */

(function () {
  'use strict';

  // Check for reduced motion preference
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ----------------------------------------
  // Reading Progress Bar
  // ----------------------------------------
  var progressBar = document.querySelector('.progress-bar');

  function updateProgress() {
    var scrollTop = window.scrollY || document.documentElement.scrollTop;
    var docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    var progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    if (progressBar) {
      progressBar.style.width = progress + '%';
    }
  }

  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  // ----------------------------------------
  // Scroll Indicator: hide after scrolling
  // ----------------------------------------
  var scrollIndicator = document.querySelector('.scroll-indicator');

  function handleScrollIndicator() {
    if (!scrollIndicator) return;
    if (window.scrollY > 200) {
      scrollIndicator.style.opacity = '0';
      scrollIndicator.style.pointerEvents = 'none';
    } else {
      scrollIndicator.style.opacity = '';
      scrollIndicator.style.pointerEvents = '';
    }
  }

  window.addEventListener('scroll', handleScrollIndicator, { passive: true });

  // ----------------------------------------
  // Footnote Popups
  // ----------------------------------------
  var activePopup = null;
  var activeMarker = null;
  var overlay = null;

  // Create overlay element for mobile
  function getOverlay() {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'footnote-overlay';
      document.body.appendChild(overlay);
      overlay.addEventListener('click', closePopup);
    }
    return overlay;
  }

  function isMobile() {
    return window.innerWidth < 600;
  }

  function closePopup() {
    if (activePopup) {
      activePopup.classList.remove('visible');
      setTimeout(function () {
        if (activePopup && activePopup.parentNode) {
          activePopup.parentNode.removeChild(activePopup);
        }
        activePopup = null;
      }, prefersReducedMotion ? 0 : 200);
    }
    if (activeMarker) {
      activeMarker.classList.remove('footnote-active');
      activeMarker = null;
    }
    var ov = getOverlay();
    ov.classList.remove('visible');
  }

  function createPopup(noteId, marker) {
    // Close any existing popup first
    if (activePopup) {
      closePopup();
    }

    // Find the endnote content
    var endnote = document.getElementById(noteId);
    if (!endnote) return;

    // Get the text content from the endnote
    var noteContent = endnote.querySelector('p');
    if (!noteContent) return;

    // Clone the content but strip the backlink
    var cloned = noteContent.cloneNode(true);
    var backlinks = cloned.querySelectorAll('a[role="doc-backlink"]');
    for (var i = 0; i < backlinks.length; i++) {
      backlinks[i].parentNode.removeChild(backlinks[i]);
    }

    // Create the popup
    var popup = document.createElement('div');
    popup.className = 'footnote-popup';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', 'Footnote');

    // Close button
    var closeBtn = document.createElement('button');
    closeBtn.className = 'footnote-popup-close';
    closeBtn.setAttribute('aria-label', 'Close footnote');
    closeBtn.textContent = '\u00D7';
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closePopup();
    });

    // Content container
    var contentDiv = document.createElement('div');
    contentDiv.innerHTML = cloned.innerHTML;

    // "Go to note" link
    var gotoLink = document.createElement('a');
    gotoLink.className = 'goto-note';
    gotoLink.href = '#' + noteId;
    gotoLink.textContent = 'Go to note \u2192';
    gotoLink.addEventListener('click', function () {
      closePopup();
    });

    popup.appendChild(closeBtn);
    popup.appendChild(contentDiv);
    popup.appendChild(gotoLink);

    // Position the popup
    if (isMobile()) {
      // Mobile: bottom sheet
      document.body.appendChild(popup);
      getOverlay().classList.add('visible');
    } else {
      // Desktop: position near the marker
      document.body.appendChild(popup);
      var markerRect = marker.getBoundingClientRect();
      var popupWidth = 400;

      // Position below and to the right of the marker
      var left = markerRect.left + window.scrollX;
      var top = markerRect.bottom + window.scrollY + 8;

      // Ensure popup doesn't overflow right edge
      if (left + popupWidth > window.innerWidth - 20) {
        left = window.innerWidth - popupWidth - 20;
      }

      // Ensure popup doesn't go offscreen left
      if (left < 20) {
        left = 20;
      }

      popup.style.left = left + 'px';
      popup.style.top = top + 'px';
    }

    // Trigger visibility after a frame for transition
    requestAnimationFrame(function () {
      popup.classList.add('visible');
    });

    // Highlight the marker
    marker.classList.add('footnote-active');

    activePopup = popup;
    activeMarker = marker;

    // Focus the close button for keyboard accessibility
    closeBtn.focus();
  }

  // Attach click handlers to all footnote references
  var footnoteRefs = document.querySelectorAll('a[role="doc-noteref"]');
  for (var i = 0; i < footnoteRefs.length; i++) {
    (function (ref) {
      ref.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var noteId = ref.getAttribute('href').replace('#', '');
        createPopup(noteId, ref);
      });
    })(footnoteRefs[i]);
  }

  // Close popup on click outside
  document.addEventListener('click', function (e) {
    if (activePopup && !activePopup.contains(e.target)) {
      var isMarker = e.target.closest('a[role="doc-noteref"]');
      if (!isMarker) {
        closePopup();
      }
    }
  });

  // Close popup on Escape
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && activePopup) {
      closePopup();
      if (activeMarker) {
        activeMarker.focus();
      }
    }
  });

  // ----------------------------------------
  // Smooth Scroll with Offset for Back-Links
  // ----------------------------------------
  var backlinks = document.querySelectorAll('a[role="doc-backlink"]');
  for (var j = 0; j < backlinks.length; j++) {
    (function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var targetId = link.getAttribute('href').replace('#', '');
        var target = document.getElementById(targetId);
        if (target) {
          var targetPos = target.getBoundingClientRect().top + window.scrollY - 40;
          if (prefersReducedMotion) {
            window.scrollTo(0, targetPos);
          } else {
            window.scrollTo({
              top: targetPos,
              behavior: 'smooth'
            });
          }
        }
      });
    })(backlinks[j]);
  }

  // ----------------------------------------
  // Footnote Target Highlight on Hash Change
  // ----------------------------------------
  function highlightTarget() {
    var hash = window.location.hash;
    if (!hash) return;
    var target = document.querySelector(hash);
    if (target && target.closest('.endnotes-list')) {
      // The CSS :target animation handles the highlight
      // But we also add a brief class for JS-driven highlighting
      target.style.backgroundColor = 'rgba(139, 58, 58, 0.08)';
      setTimeout(function () {
        target.style.backgroundColor = '';
      }, 2000);
    }
  }

  window.addEventListener('hashchange', highlightTarget);

  // Handle the "Go to note" link clicks from within popups
  document.addEventListener('click', function (e) {
    var gotoNote = e.target.closest('.goto-note');
    if (gotoNote) {
      e.preventDefault();
      closePopup();
      var targetId = gotoNote.getAttribute('href').replace('#', '');
      var target = document.getElementById(targetId);
      if (target) {
        var targetPos = target.getBoundingClientRect().top + window.scrollY - 40;
        if (prefersReducedMotion) {
          window.scrollTo(0, targetPos);
        } else {
          window.scrollTo({
            top: targetPos,
            behavior: 'smooth'
          });
        }
        // Update hash for :target styling
        history.pushState(null, '', '#' + targetId);
        highlightTarget();
      }
    }
  });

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
    { id: 6, date: "1955", phase: "formation", thread: "spiritual", title: "Leaves secular world (chulga)", locationId: "mokpo", summary: "Leaves the secular world. Friends throw a going-away party.", detail: "" },

    // EARLY MONASTIC (1956-1964)
    { id: 7, date: "1956.3", phase: "early-monastic", thread: "spiritual", title: "Postulant at Mirae-sa", locationId: "mirae-sa", summary: "Becomes a postulant at Mirae-sa Temple in Tongnyeong. Receives novice precepts from Master Hyobong.", detail: "" },
    { id: 8, date: "1956.6", phase: "early-monastic", thread: "spiritual", title: "Moves to Ssanggye-sa with Hyobong", locationId: "ssanggye-sa", summary: "Follows Master Hyobong to Ssanggye-sa Temple in Hadong.", detail: "" },
    { id: 9, date: "1956.9", phase: "early-monastic", thread: "spiritual", title: 'First uses dharma name "Beopjeong"', locationId: "ssanggye-sa", summary: 'First uses the dharma name Beopjeong, meaning "Dharma Summit."', detail: "" },
    { id: 10, date: "1957.7", phase: "early-monastic", thread: "spiritual", title: "Arrives at Haein-sa for intensive study", locationId: "haein-sa", summary: "Arrives at Haein-sa, repository of the Tripitaka Koreana, for intensive study.", detail: "" },
    { id: 11, date: "1957.9", phase: "early-monastic", thread: "spiritual", title: "Pilgrimage to Gyeongju and beyond", locationId: "gyeongju", summary: "Pilgrimage to Gyeongju, Bulguk-sa, Seokguram, Tongdo-sa, and Beomeo-sa.", detail: "" },
    { id: 12, date: "1958", phase: "early-monastic", thread: "spiritual", title: "Hwadu crisis resolved", locationId: "haein-sa", summary: 'Hwadu crisis resolved: "Who am I?" becomes his lifelong question.', detail: "" },
    { id: 13, date: "1958.6", phase: "early-monastic", thread: "literary", title: '"Through literature one can discover a new self"', locationId: "haein-sa", summary: "Writes that through literature one can discover a new self.", detail: "" },
    { id: 14, date: "1958.9", phase: "early-monastic", thread: "literary", title: 'Calls Beethoven "my young master"', locationId: "haein-sa", summary: "After reading Romain Rolland's biography, calls Beethoven \"my young master.\"", detail: "" },
    { id: 15, date: "1958", phase: "early-monastic", thread: "political", title: "Hwang Seondeok begins sending Sasangge", locationId: "haein-sa", summary: "Hwang Seondeok begins sending copies of the dissident journal Sasangge to Haein-sa.", detail: "" },
    { id: 16, date: "1959", phase: "early-monastic", thread: "spiritual", title: 'Reads Hwaeom-gyeong "outhouse passage"', locationId: "haein-sa", summary: "Reads the Hwaeom-gyeong and experiences a transformation moment.", detail: "" },
    { id: 17, date: "1959.7", phase: "early-monastic", thread: "political", title: "Reads Ham Seokheon in Sasangge", locationId: "haein-sa", summary: "Reads Ham Seokheon's writings in the journal Sasangge.", detail: "" },
    { id: 18, date: "1960.4", phase: "early-monastic", thread: "political", title: "Experiences April 19 Revolution at Tongdo-sa", locationId: "tongdo-sa", summary: "Experiences the April 19 Revolution while at Tongdo-sa Temple.", detail: "" },
    { id: 19, date: "1960.12", phase: "early-monastic", thread: "spiritual", title: '"I am a natural person"', locationId: "tongdo-sa", summary: 'Writes: "I am a natural person rather than a transcendent ascetic monk."', detail: "" },
    { id: 20, date: "1961", phase: "early-monastic", thread: "literary", title: "Buddhist Dictionary completed", locationId: "haein-sa", summary: "Completes the Buddhist Dictionary (Bulgyo Sajeon).", detail: "" },
    { id: 21, date: "1962", phase: "early-monastic", thread: "literary", title: "Translates Seonga Gwigam", locationId: "haein-sa", summary: "Translates Seonga Gwigam from Literary Chinese to Korean.", detail: "" },
    { id: 22, date: "1963", phase: "early-monastic", thread: "literary", title: 'Develops pen name "Sososanin"', locationId: "haein-sa", summary: "Develops the pen name Sososanin at Haein-sa.", detail: "" },
    { id: 23, date: "1964.1", phase: "early-monastic", thread: "spiritual", title: "Leaves Haein-sa; moves to Seoul", locationId: "seoul-bongeunsa", summary: "Leaves Haein-sa after nearly seven years and moves to Seoul.", detail: "" },

    // POLITICAL AWAKENING (1960-1966)
    { id: 24, date: "1963", phase: "political-awakening", thread: "political", title: "First meets Jang Junha at Sasangge offices", locationId: "seoul-jongno", summary: "First meets Jang Junha at the Sasangge offices in Jongno, Seoul.", detail: "" },
    { id: 25, date: "1963", phase: "political-awakening", thread: "political", title: "First meets Ham Seokheon", locationId: "seoul-jongno", summary: "First meets Ham Seokheon, the Quaker-influenced dissident thinker.", detail: "" },
    { id: 26, date: "1963.10", phase: "political-awakening", thread: "literary", title: 'Publishes "A Tree\'s Fury" and "Letter to Buddha"', locationId: "seoul-bongeunsa", summary: "Publishes first original works.", detail: "" },
    { id: 27, date: "1966.7", phase: "political-awakening", thread: "political", title: "Anti-Vietnam War article in Daehan Bulgyo", locationId: "seoul-bongeunsa", summary: "Publishes \"History, Do Not Become Mere Repetition.\" Nearly loses monastic registration. KCIA applies pressure.", detail: "Argued that muunjanggu slogans being used for Vietnam were the same ones used by the Japanese empire." },
    { id: 28, date: "1967", phase: "political-awakening", thread: "literary", title: "Editor-in-chief at Dongguk Translation Bureau", locationId: "seoul-bongeunsa", summary: "Becomes editor-in-chief for Lotus Sutra and Suttanipata translations.", detail: "" },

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
    { id: 41, date: "1976", phase: "strategic-retreat", thread: "literary", title: "Publishes Musoyu (Non-Possession)", locationId: "songgwang-sa", summary: "Becomes one of Korea's most important books.", detail: "" },
    { id: 42, date: "1976", phase: "strategic-retreat", thread: "political", title: "Sends Musoyu royalty to Jang Junha's family", locationId: "songgwang-sa", summary: "Sends entire royalty for Jang's daughter's wedding.", detail: "" },
    { id: 43, date: "1976.8", phase: "strategic-retreat", thread: "political", title: '"A Letter Floating to Teacher Jang Junha"', locationId: "songgwang-sa", summary: "Publishes in Ssi'al-ui Sori, defying the censorship ban.", detail: '"How can you sleep peacefully with so much of this life\'s work left undone?"' },
    { id: 44, date: "1978", phase: "strategic-retreat", thread: "literary", title: "Publishes Seo inneun saramdeul (Standing People)", locationId: "songgwang-sa", summary: 'Dedicated to those "forced to stand while others got to sit."', detail: "" },
    { id: 45, date: "1980.5.17", phase: "strategic-retreat", thread: "political", title: "Buddhist lecture at Gwangju Civic Center", locationId: "gwangju", summary: "Kim Dongsu serves as emcee.", detail: "" },
    { id: 46, date: "1980.5.18", phase: "strategic-retreat", thread: "political", title: "Gwangju Uprising; Kim Dongsu killed", locationId: "gwangju", summary: "Kim Dongsu, age 22, killed at the Provincial Office.", detail: "" },
    { id: 47, date: "1980", phase: "strategic-retreat", thread: "literary", title: '"The conflict and pain has become internal hemorrhaging"', locationId: "songgwang-sa", summary: "Writes from Puril-am about the aftermath of Gwangju.", detail: "" },
    { id: 48, date: "1983", phase: "strategic-retreat", thread: "literary", title: "Publishes Sanbang Handam (Quiet Chats in a Mountain Cabin)", locationId: "songgwang-sa", summary: "Third essay collection.", detail: "" },
    { id: 49, date: "1986", phase: "strategic-retreat", thread: "literary", title: "Publishes Mulsori Baramsori", locationId: "songgwang-sa", summary: '"Historical truth cannot be concealed no matter how hard you try."', detail: "" },
    { id: 50, date: "1989", phase: "strategic-retreat", thread: "literary", title: "Publishes Teongbin Chungman (Totally Empty Abundance)", locationId: "songgwang-sa", summary: "His largest collection.", detail: "" },
    { id: 51, date: "1989.4", phase: "strategic-retreat", thread: "political", title: "Ham Seokheon dies; Beopjeong writes tribute", locationId: "seoul-jongno", summary: "Beopjeong writes a tribute.", detail: "" },
    { id: 52, date: "1993", phase: "strategic-retreat", thread: "literary", title: "Publishes Beorigo Tteonagi (Abandoning and Departing)", locationId: "songgwang-sa", summary: "The Burning House parable explains the arc from activism to retreat.", detail: "" },

    // INSTITUTIONAL (1994-2010)
    { id: 53, date: "1994.3.26", phase: "institutional", thread: "spiritual", title: 'Founds "Malggo Hyanggiropge" (Pure and Fragrant) movement', locationId: "gilsangsa", summary: '"Good deeds are nothing other than sharing."', detail: "" },
    { id: 54, date: "1996", phase: "institutional", thread: "literary", title: "Publishes The Forest the Birds Have All Left Is So Lonely", locationId: "songgwang-sa", summary: "Seventh essay collection.", detail: "" },
    { id: 55, date: "1997", phase: "institutional", thread: "spiritual", title: "Founds Gilsang-sa Temple in Seoul", locationId: "gilsangsa", summary: "Converted from former Daewongak gisaeng house. Cardinal Kim Sou-hwan gives inauguration speech.", detail: "" },
    { id: 56, date: "1999", phase: "institutional", thread: "literary", title: "Publishes Odumak Pyeonji (Letters from the Cabin)", locationId: "songgwang-sa", summary: "Eighth essay collection.", detail: "" },
    { id: 57, date: "2004", phase: "institutional", thread: "literary", title: "Publishes Hollo saneun jeulgeoum", locationId: "songgwang-sa", summary: "The Pleasure of Living Alone.", detail: "" },
    { id: 58, date: "2006", phase: "institutional", thread: "literary", title: "May All Beings Be Happy published in English", locationId: "gilsangsa", summary: "Translated by Matty Wegehaupt.", detail: "" },
    { id: 59, date: "2010.3.11", phase: "institutional", thread: "spiritual", title: "Dies of lung cancer at Gilsang-sa", locationId: "gilsangsa", summary: "Simple cremation per his \"Preliminary Will.\" Eleven books on bestseller lists.", detail: "" },
    { id: 60, date: "2021", phase: "institutional", thread: "literary", title: "Pure and Fragrant published in English", locationId: "gilsangsa", summary: "Translated by Matty Wegehaupt.", detail: "" },
    { id: 61, date: "2025.10.19", phase: "institutional", thread: "literary", title: "First Beopjeong Academic Seminar at Gilsang-sa", locationId: "gilsangsa", summary: 'Yeo Taedong: "Beopjeong\'s silence was resistance, not surrender."', detail: "" }
  ];

  var mapLocations = [
    { id: "seondu-ri", name: "Seondu-ri, Haenam", coords: [34.59, 126.31], description: "Birthplace. 'Land's end' (ttang kkeut). Where the Uldolmok channel races past Jindo Island.", dates: "1932-1947", thread: "spiritual" },
    { id: "mokpo", name: "Mokpo", coords: [34.79, 126.38], description: "Education. Commercial School and junior college (1947-1955). War-era bookstores where Beopjeong devoured Japanese-language editions.", dates: "1947-1955", thread: "literary" },
    { id: "mirae-sa", name: "Mirae-sa, Tongnyeong", coords: [34.85, 128.43], description: "Postulant period. Received novice precepts from Master Hyobong (1956).", dates: "1956", thread: "spiritual" },
    { id: "ssanggye-sa", name: "Ssanggye-sa, Hadong", coords: [35.27, 127.63], description: "Early training with Hyobong. First used dharma name 'Beopjeong' (September 1956).", dates: "1956", thread: "spiritual" },
    { id: "haein-sa", name: "Haein-sa, Hapcheon", coords: [35.80, 128.10], description: "Central formation site (1957-1964). Repository of Tripitaka Koreana. Hwadu crisis, Hwaeom-gyeong encounter, sutra translation.", dates: "1957-1964", thread: "spiritual" },
    { id: "tongdo-sa", name: "Tongdo-sa, Yangsan", coords: [35.47, 129.06], description: "Buddhist Dictionary compilation. Where Beopjeong experienced the April 19 Revolution.", dates: "1960-1961", thread: "spiritual" },
    { id: "seoul-jongno", name: "Seoul - Jongno", coords: [37.57, 126.99], description: "Political center. Sasangge offices where Beopjeong first met Jang Junha (1963). Site of democratic movement organizing.", dates: "1963-1975", thread: "political" },
    { id: "seoul-bongeunsa", name: "Seoul - Daraehon/Bongeunsa", coords: [37.51, 127.06], description: "Activism base (1963-1975). Six-plus years at Taraehon residence, 'mingling with democracy activists.'", dates: "1963-1975", thread: "political" },
    { id: "songgwang-sa", name: "Songgwang-sa / Puril-am, Suncheon", coords: [34.98, 127.00], description: "Hermitage rebuilt 1975. Site of 'strategic retreat' after Inhyeokdang and Jang Junha's death. Core essay-writing period.", dates: "1975-2010", thread: "spiritual" },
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

  function switchView(viewId) {
    // Toggle views
    if (viewId === 'article-view') {
      articleView.classList.remove('view-hidden');
      dashboardView.classList.add('view-hidden');
      if (progressBar) progressBar.style.display = '';
    } else {
      articleView.classList.add('view-hidden');
      dashboardView.classList.remove('view-hidden');
      if (progressBar) progressBar.style.display = 'none';
      if (!dashboardInitialized) {
        initDashboard();
        dashboardInitialized = true;
      }
    }

    // Update nav tabs
    for (var i = 0; i < navTabs.length; i++) {
      navTabs[i].classList.remove('active');
      if (navTabs[i].getAttribute('data-view') === viewId) {
        navTabs[i].classList.add('active');
      }
    }

    // Scroll to top
    window.scrollTo(0, 0);
  }

  // Attach nav tab click handlers
  for (var i = 0; i < navTabs.length; i++) {
    (function (tab) {
      tab.addEventListener('click', function (e) {
        e.preventDefault();
        var viewId = tab.getAttribute('data-view');
        switchView(viewId);
        history.replaceState(null, '', viewId === 'dashboard-view' ? '#dashboard' : '#');
      });
    })(navTabs[i]);
  }

  // Check hash on load
  if (window.location.hash === '#dashboard') {
    switchView('dashboard-view');
  }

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

      html += '<div class="timeline-phase">';
      html += '<div class="timeline-phase-header">' + phase.label + '<span class="phase-dates">' + phase.dates + '</span></div>';

      for (var j = 0; j < phaseEvents.length; j++) {
        var ev = phaseEvents[j];
        var hasDetail = ev.detail && ev.detail.length > 0;
        var hasLocation = ev.locationId && ev.locationId.length > 0;

        html += '<div class="timeline-event thread-' + ev.thread + '" data-id="' + ev.id + '"';
        if (hasLocation) html += ' data-location="' + ev.locationId + '"';
        html += '>';

        html += '<div class="timeline-event-date">' + escapeHtml(ev.date) + '</div>';
        html += '<div class="timeline-event-title">' + escapeHtml(ev.title) + '</div>';
        html += '<div class="timeline-event-summary">' + escapeHtml(ev.summary) + '</div>';

        if (hasDetail) {
          html += '<div class="timeline-event-detail">' + escapeHtml(ev.detail) + '</div>';
        }

        if (hasLocation) {
          var locName = getLocationName(ev.locationId);
          if (locName) {
            html += '<div class="timeline-event-location">' + escapeHtml(locName) + '</div>';
          }
        }

        html += '</div>';
      }

      html += '</div>';
    }

    container.innerHTML = html;

    // Attach event handlers
    var events = container.querySelectorAll('.timeline-event');
    for (var k = 0; k < events.length; k++) {
      (function (el) {
        el.addEventListener('click', function () {
          // Toggle expand
          var wasExpanded = el.classList.contains('expanded');
          // Collapse all
          var all = container.querySelectorAll('.timeline-event.expanded');
          for (var m = 0; m < all.length; m++) {
            all[m].classList.remove('expanded');
          }
          if (!wasExpanded) {
            el.classList.add('expanded');
          }

          // Sync map
          var locId = el.getAttribute('data-location');
          if (locId && map) {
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

  var map = null;
  var mapMarkers = {};

  function initMap() {
    if (typeof L === 'undefined') return;

    map = L.map('map', {
      scrollWheelZoom: false
    }).setView([35.5, 127.5], 7);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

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
    var marker = mapMarkers[locationId];
    if (!marker || !map) return;
    map.setView(marker.getLatLng(), 10, { animate: true });
    marker.openPopup();
  }

  // ========================================
  // INIT DASHBOARD
  // ========================================

  function initDashboard() {
    renderTimeline();
    initMap();
  }

})();
