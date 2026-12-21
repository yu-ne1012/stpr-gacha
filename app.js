
const SHEET_CSV_URLS = [
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vQxRZ9N3VSgkOw5Intyd3_hc10DpJTFWrOCFO5OkOFFNY-mZ4xHs98W-6ILSH4c_Ajt4zu9T3lWz-SM/pub?gid=513152155&single=true&output=csv',
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vQxRZ9N3VSgkOw5Intyd3_hc10DpJTFWrOCFO5OkOFFNY-mZ4xHs98W-6ILSH4c_Ajt4zu9T3lWz-SM/pub?gid=1003&single=true&output=csv'
    ];

    const GAS_REPORT_API_URL = 'https://script.google.com/macros/s/AKfycbxE0rx_0D6CzItKQrvlcvcawDCkmiFAsY-prA_r463Ocde0zMbJK0s2fWabKfbPLSd78Q/exec';

    const OLD_FAV_KEY = 'stpr_gacha_favorites_v1';
    const SETLISTS_KEY = 'stpr_gacha_setlists_v2';
    const HISTORY_KEY = 'stpr_gacha_history_v2';
    const TOP_FAV_KEY = 'stpr_gacha_top_fav_v2';
    const TOP_FAV_DECO_KEY = 'stpr_gacha_top_fav_deco_v1';
    const VISITS_KEY = 'stpr_gacha_visits_v1';
    const DRAW_COUNT_KEY = 'stpr_gacha_draw_count_v1';
    const PINNED_CREATORS_KEY = 'stpr_gacha_pinned_creators_v1';
    const REPORTED_VIDEOS_KEY = 'stpr_gacha_reported_v1';
    const BUNDLE_CACHE_KEY = 'stpr_gacha_csv_bundle_v3';
    const DAILY_PICK_KEY = 'stpr_gacha_daily_pick_v1';

    /* 確定チケット（10連天井）設定 */
    const PITY_STATE_KEY = 'stpr_gacha_pity_v1';
    const PITY_GOAL = 10;
    const SPECIAL_TICKET_NAME = '確定チケット';

    /* VIPルーム（5回再生解放・初回観音開きフラグ）設定 */
    const VIP_THRESHOLD = 5;
    const VIP_WELCOMED_KEY = 'stpr_gacha_vip_welcomed_v1';

    let cachedBundle = null;
    let arenaBuilt = false;
    let currentSong = null;
    let isCurrentSongDailyPick = false;
    let activePage = 'stage';
    let previousPage = 'stage';

    let filterState = {
      groups: [],
      category: 'ALL',
      unexploredOnly: false
    };

    let setlists = [];
    let activeSetlistId = null;
    let historyList = [];
    let topFavorite = null;
    let topFavDeco = { frame: 'normal', effect: 'none', ribbon: '' };
    let tempDecoDraft = { frame: 'normal', effect: 'none', ribbon: '' };
    let visitMap = {};
    let totalDrawsCount = 0;
    let pinnedCreators = [];
    let reportedVideoSet = new Set();

    let pityState = {
      gauge: 0,
      tickets: 0
    };
    let specialCondition = {
      targetType: 'solo',
      selectedTargets: []
    };

    let vipSongsList = [];
    let vipCardIndex = 0;
    let vipEntranceTimers = [];
    let vipStartX = 0;
    let vipStartY = 0;
    let vipIsDragging = false;
    let vipMovedDist = 0;

    let historySubTab = 'stubs';
    let currentAlbumPageIndex = 0;
    let creatorAlbumFilter = 'ALL';
    const HISTORY_PAGE_SIZE = 10;
    let historyCurrentPage = 1;
    let currentFilteredHistory = [];
    let lastRequestSentAt = 0;

    let pickerTargetSong = null;
    let setlistEditMode = 'create';
    let shareContext = { mode: 'song' };

    const CREATOR_DISPLAY_ORDER = [
      'ころん', 'るぅと', 'ジェル', '莉犬',
      'しゆん', 'タケヤキ翔', 'ばぁう', 'てるとくん',
      'あっきぃ', 'まぜ太', 'ぷりっつ', 'ちぐさくん', 'あっと', 'けちゃ',
      '心音', 'ロゼ', 'Lapis', 'メルト・ダ・テンシ', 'みかさくん', '明雷らいと',
      'にしき', 'らお', 'だいきり', 'たちばな', 'ゆたくん', 'やなと', 'おさでい',
      'そあら', 'ものくろ', 'パルオ', 'つきしろやしろ。', 'はりま', 'まひろまる。',
      'さとみ', 'ななもり。', 'まひとくん',
      'おとみや', 'こあ', 'せーあ', '凜', '十六夜ルクス', 'しぇる。', 'めお。',
      'いりやま', 'どろっぷ', 'かえくん', '青鹿ヒナタ', 'メガネアオ', 'しぶらいん', 'かんパリ。'
    ];

    const ALBUM_GROUPS = [
      'すとぷり',
      '騎士X - Knight X -',
      'AMPTAKxCOLORS',
      'Meteorites',
      'すにすて',
      'とぅるりぷ',
      'BOYS'
    ];

    initState();
    initThemeMode();
    initRandom10MemberOptions();
    initVipCarouselInteractions();
    renderAll();
    updateFilterPreviewCount();

    window.addEventListener('load', function() {
      const localCached = loadJson(BUNDLE_CACHE_KEY, null);
      if (localCached && Array.isArray(localCached.songs) && localCached.songs.length > 0) {
        cachedBundle = localCached;
        initRandom10MemberOptions();
        renderAll();
        updateFilterPreviewCount();
      }

      loadBundleFromGoogleSheetsCsv()
        .then(function(bundle) {
          cachedBundle = bundle;
          try {
            localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(bundle));
          } catch (e) {}
          syncSavedSongsWithMaster(bundle);
          initRandom10MemberOptions();
          renderAll();
          updateFilterPreviewCount();
        })
        .catch(function(err) {
          if (!cachedBundle) {
            showError('楽曲データの読み込みに失敗しました: ' + err.message);
          }
        });
    });

  function refreshHistoryOnReturn() {
      if (activePage === 'history' && historySubTab === 'stubs' && typeof renderHistoryPage === 'function') {
        renderHistoryPage();
      }
    }

    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) {
        refreshHistoryOnReturn();
      }
    });

    window.addEventListener('pageshow', function() {
      refreshHistoryOnReturn();
    });

    async function postToGasApi(payload) {
      const res = await fetch(GAS_REPORT_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }
      return await res.json();
    }

    function getSongLogKey(song) {
      if (!song) return '';
      const id = String(song.id || '').trim();
      if (id) return id;

      const vid = String(song.videoId || song.v || '').trim();
      if (vid) return vid;

      const album = String(song.albumName || song.al || '').trim();
      const title = String(song.title || song.n || '').trim();
      const artist = String(song.artist || song.a || '').trim();
      const group = String(song.group || song.g || '').trim();
      return 'track:' + [album, group, artist, title].join('__');
    }

    function isAlbumTrackSong(song) {
      if (!song) return false;
      if (song.isAlbum === true) return true;
      const mVal = String(song.mCol || song.albumName || song.al || '').trim();
      return mVal.length > 0;
    }

    function isOriginalStyleSong(song) {
      if (!song) return false;
      const cat = String(song.subCategory || song.c || '').trim();
      return cat === 'オリ曲' || isAlbumTrackSong(song);
    }

    function parseCsvRows(text) {
      const rows = [];
      let row = [];
      let cell = '';
      let inQuotes = false;

      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];

        if (inQuotes) {
          if (ch === '"' && next === '"') {
            cell += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            cell += ch;
          }
        } else {
          if (ch === '"') {
            inQuotes = true;
          } else if (ch === ',') {
            row.push(cell);
            cell = '';
          } else if (ch === '\r' && next === '\n') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
            i++;
          } else if (ch === '\n' || ch === '\r') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
          } else {
            cell += ch;
          }
        }
      }
      if (cell.length > 0 || row.length > 0) {
        row.push(cell);
        rows.push(row);
      }
      return rows;
    }

    function getDefaultColorConfig() {
      return {
        group: {
          'すとぷり': '#FF6B95',
          '騎士X - Knight X -': '#3D424D',
          'Knight A - 騎士A -': '#3D424D',
          'AMPTAKxCOLORS': '#FFA01C',
          'Meteorites': '#9B6BFF',
          'すにすて': '#7CE0FF',
          'とぅるりぷ': '#F23838',
          'BOYS': '#38BDF8',
          'other': '#FFFFFF'
        },
        artist: {
          'ころん': '#00B2FF',
          'るぅと': '#FFE000',
          'ジェル': '#FF6D00',
          '莉犬': '#FF1736',
          'しゆん': '#00C875',
          'タケヤキ翔': '#F8FAFC',
          'ばぁう': '#D90036',
          'てるとくん': '#FF5CA8',
          'あっきぃ': '#FED600',
          'まぜ太': '#7850FF',
          'ぷりっつ': '#65E600',
          'ちぐさくん': '#00AADD',
          'あっと': '#E60000',
          'けちゃ': '#FE629F',
          '心音': '#8A2BE2',
          'ロゼ': '#FF002B',
          'Lapis': '#1CC5FF',
          'メルト・ダ・テンシ': '#F8FAFC',
          'みかさくん': '#FF3B9A',
          '明雷らいと': '#FFD000',
          'にしき': '#FFFFFF',
          'らお': '#FF2438',
          'だいきり': '#FFE100',
          'たちばな': '#0055FF',
          'ゆたくん': '#00C8FF',
          'やなと': '#FFE600',
          'おさでい': '#1ED4FF',
          'そあら': '#38BDF8',
          'ものくろ': '#F4F7FA',
          'パルオ': '#FF5789',
          'つきしろやしろ。': '#8E3DFF',
          'はりま': '#FF5E1A',
          'まひろまる。': '#FFC800',
          'さとみ': '#FF75B5',
          'ななもり。': '#9B51E0',
          'まひとくん': '#29D0FF'
        },
        groupMembers: {
          'すとぷり': ['#00B2FF', '#FFE000', '#FF6D00', '#FF1736'],
          '騎士X - Knight X -': ['#00C875', '#F8FAFC', '#D90036', '#FF5CA8'],
          'Knight A - 騎士A -': ['#00C875', '#F8FAFC', '#D90036', '#FF5CA8'],
          'AMPTAKxCOLORS': ['#FED600', '#7850FF', '#65E600', '#00AADD', '#E60000', '#FE629F'],
          'Meteorites': ['#8A2BE2', '#FF002B', '#1CC5FF', '#F8FAFC', '#FF3B9A', '#FFD000'],
          'すにすて': ['#FFFFFF', '#FF2438', '#FFE100', '#0055FF', '#00C8FF', '#FFE600', '#1ED4FF'],
          'とぅるりぷ': ['#38BDF8', '#F4F7FA', '#FF5789', '#8E3DFF', '#FF5E1A', '#FFC800']
        }
      };
    }

    async function loadBundleFromGoogleSheetsCsv() {
      const texts = await Promise.all(
        SHEET_CSV_URLS.map(async function(url) {
          const res = await fetch(url, { cache: 'no-cache' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return await res.text();
        })
      );

      const songSheetRowsList = [];
      let colorRows = null;

      texts.forEach(function(csvText) {
        const parsed = parseCsvRows(csvText);
        if (!parsed || parsed.length < 2) return;
        const header = parsed[0].map(function(h) { return String(h || '').trim().toLowerCase(); });
        if (header.indexOf('対象名') !== -1 || header.indexOf('カラーコード') !== -1) {
          colorRows = parsed;
        } else {
          songSheetRowsList.push(parsed);
        }
      });

      if (songSheetRowsList.length === 0) {
        throw new Error('楽曲CSVデータが空です');
      }

      const colors = getDefaultColorConfig();
      if (colorRows && colorRows.length >= 2) {
        const dynamicMembers = {};
        for (let i = 1; i < colorRows.length; i++) {
          const r = colorRows[i];
          const name = String(r[0] || '').trim();
          const kind = String(r[1] || '').trim();
          const hex = String(r[3] || '').trim();
          const belongsTo = String(r[5] || '').trim();

          if (name && hex.indexOf('#') === 0) {
            if (kind === 'グループ') {
              colors.group[name] = hex;
            } else {
              colors.artist[name] = hex;
              if (belongsTo) {
                if (!dynamicMembers[belongsTo]) dynamicMembers[belongsTo] = [];
                if (dynamicMembers[belongsTo].indexOf(hex) === -1) {
                  dynamicMembers[belongsTo].push(hex);
                }
              }
            }
          }
        }
        Object.keys(dynamicMembers).forEach(function(gKey) {
          if (dynamicMembers[gKey].length > 0) {
            colors.groupMembers[gKey] = dynamicMembers[gKey];
          }
        });
      }

      function pickCol(headers, names, fallback) {
        for (let i = 0; i < names.length; i++) {
          const idx = headers.indexOf(names[i]);
          if (idx !== -1) return idx;
        }
        return typeof fallback === 'number' ? fallback : -1;
      }

      const songs = [];

      songSheetRowsList.forEach(function(songRows) {
        const h0 = songRows[0].map(function(h) { return String(h || '').trim().toLowerCase(); });

        let colId = pickCol(h0, ['id', 'track_id', 'song_id'], -1);
        let colPosted = pickCol(h0, ['posted_at', 'リリース日', '投稿日'], 0);
        let colGroup = pickCol(h0, ['group', 'グループ', 'グループ名'], 1);
        let colArtist = pickCol(h0, ['artist', 'アーティスト', 'メンバー'], 2);
        let colType = pickCol(h0, ['type', '種別', '区分'], 3);
        let colTitle = pickCol(h0, ['title', '曲名', 'タイトル'], 4);
        let colVideoId = pickCol(h0, ['video_id', 'videoid', 'youtube_id'], 5);
        let colSubCat = pickCol(h0, ['sub_category', 'subcategory', 'category', 'ジャンル'], 6);
        let colAlbumName = pickCol(h0, ['album_name', 'album', 'アルバム名'], -1);
        let colSpotify = pickCol(h0, ['spotify_url', 'spotify'], -1);
        let colApple = pickCol(h0, ['apple_music_url', 'apple_music', 'applemusic_url'], -1);
        let colYtMusic = pickCol(h0, ['youtube_music_url', 'youtube_music', 'youtubemusic_url'], -1);
        let colAmazon = pickCol(h0, ['amazon_music_url', 'amazon_music', 'amazonmusic_url'], -1);
        let colJacket = pickCol(h0, ['jacket_url', 'jacket', 'ジャケットurl'], -1);
        let colActive = pickCol(h0, ['is_active', 'active', '有効'], -1);
        // M列（インデックス 12）
        let colAddedAt = pickCol(h0, ['added_at', '追加日'], 13);
        const colM = 12;

        for (let i = 1; i < songRows.length; i++) {
          const row = songRows[i];
          if (!row || row.length < 4) continue;

          if (colActive !== -1 && colActive < row.length) {
            const act = String(row[colActive] || '').trim().toUpperCase();
            if (act === 'FALSE' || act === '0' || act === '無効') continue;
          }

          const mVal = (row.length > colM) ? String(row[colM] || '').trim() : '';
          const isAlbumItem = mVal.length > 0;

          const id = (colId !== -1) ? String(row[colId] || '').trim() : '';
          const videoId = (colVideoId !== -1) ? String(row[colVideoId] || '').trim() : '';
          const title = (colTitle !== -1) ? String(row[colTitle] || '').trim() : '';
          const albumName = (colAlbumName !== -1) ? String(row[colAlbumName] || '').trim() : (isAlbumItem ? mVal : '');
          const spotifyUrl = (colSpotify !== -1) ? String(row[colSpotify] || '').trim() : '';
          const appleMusicUrl = (colApple !== -1) ? String(row[colApple] || '').trim() : '';
          const youtubeMusicUrl = (colYtMusic !== -1) ? String(row[colYtMusic] || '').trim() : '';
          const amazonMusicUrl = (colAmazon !== -1) ? String(row[colAmazon] || '').trim() : '';
          const jacketUrl = (colJacket !== -1) ? String(row[colJacket] || '').trim() : '';

          if (!title) continue;
          if (!videoId && !id && !isAlbumItem) continue;

          const postedAt = (colPosted !== -1) ? String(row[colPosted] || '').trim() : '';
          const addedAt = (colAddedAt !== -1 && colAddedAt < row.length) ? String(row[colAddedAt] || '').trim() : '';
          const group = (colGroup !== -1) ? (String(row[colGroup] || 'other').trim() || 'other') : 'other';
          const artist = (colArtist !== -1) ? (String(row[colArtist] || group).trim() || group) : group;
          let type = (colType !== -1) ? String(row[colType] || '').trim() : '';
          if (!type) type = (artist === group) ? 'グループ' : '個人';

          let subCategory = (colSubCat !== -1) ? String(row[colSubCat] || '').trim() : '';
          if (!subCategory) {
            subCategory = isAlbumItem ? 'アルバム' : 'その他・未分類';
          }

          songs.push({
            id: id,
            d: postedAt,
            ad: addedAt,
            g: group,
            a: artist,
            t: type,
            n: title,
            v: videoId,
            c: subCategory,
            al: albumName,
            mCol: mVal,
            j: jacketUrl,
            sp: spotifyUrl,
            am: appleMusicUrl,
            ym: youtubeMusicUrl,
            az: amazonMusicUrl,
            isAlbum: isAlbumItem
          });
        }
      });

      return { songs: songs, colors: colors };
    }

    function initState() {
      historyList = loadJson(HISTORY_KEY, []);
      topFavorite = loadJson(TOP_FAV_KEY, null);
      topFavDeco = Object.assign({ frame: 'normal', effect: 'none', ribbon: '' }, loadJson(TOP_FAV_DECO_KEY, {}));
      visitMap = loadJson(VISITS_KEY, {});
      totalDrawsCount = Number(loadJson(DRAW_COUNT_KEY, historyList.length)) || historyList.length;
      pinnedCreators = loadJson(PINNED_CREATORS_KEY, []);
      reportedVideoSet = new Set(loadJson(REPORTED_VIDEOS_KEY, []));
      pityState = Object.assign({ gauge: 0, tickets: 0 }, loadJson(PITY_STATE_KEY, {}));
      setlists = loadJson(SETLISTS_KEY, null);

      if (!Array.isArray(setlists) || setlists.length === 0) {
        const legacyFavs = loadJson(OLD_FAV_KEY, []);
        setlists = [{
          id: 'sl_' + Date.now(),
          name: 'マイセトリ 1',
          comment: '',
          songs: Array.isArray(legacyFavs) ? legacyFavs : []
        }];
        saveJson(SETLISTS_KEY, setlists);
      }
      activeSetlistId = setlists[0].id;
    }

    function loadJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    }

    function saveJson(key, val) {
      try {
        localStorage.setItem(key, JSON.stringify(val));
      } catch (e) {
        showError('データの保存に失敗しました');
      }
    }

    function showToast(msg, isStamp) {
      const el = document.getElementById('toastEl') || createToastEl();
      el.textContent = msg;
      el.classList.toggle('is-stamp', Boolean(isStamp));
      el.classList.add('show');
      clearTimeout(el._timer);
      el._timer = setTimeout(function() {
        el.classList.remove('show');
        el.classList.remove('is-stamp');
      }, isStamp ? 2800 : 2100);
    }

    function createToastEl() {
      const el = document.createElement('div');
      el.id = 'toastEl';
      el.className = 'toast';
      document.body.appendChild(el);
      return el;
    }

    function showError(msg) {
      const banner = document.getElementById('errorBanner');
      if (!msg) {
        banner.classList.remove('show');
        banner.textContent = '';
      } else {
        banner.textContent = msg;
        banner.classList.add('show');
      }
    }

    function navigateTo(page, keepHistoryTab) {
      showError('');
      if (activePage === 'result' && page !== 'result') {
        document.getElementById('ytPlayer').src = '';
      }
      if (page !== 'result') {
        previousPage = page;
      }
      activePage = page;

      ['stage', 'special', 'new', 'setlist', 'history', 'result'].forEach(function(p) {
        const el = document.getElementById(p + 'Screen');
        if (el) el.classList.toggle('active', p === page);
      });

      document.getElementById('navStage').classList.toggle('active', page === 'stage' || page === 'special');
      document.getElementById('navNew').classList.toggle('active', page === 'new');
      document.getElementById('navSetlist').classList.toggle('active', page === 'setlist');
      document.getElementById('navHistory').classList.toggle('active', page === 'history');

      updateVipCrownVisibility();
      document.body.classList.toggle('stage-active', page === 'stage');

      if (page === 'stage') renderStage();
      if (page === 'special') renderSpecialPage();
      if (page === 'new') renderNewPage();
      if (page === 'setlist') {
        initRandom10MemberOptions();
        renderSetlistPage();
      }
      if (page === 'history') {
     if (keepHistoryTab) {
       if (typeof switchHistorySubTab === 'function') {
         switchHistorySubTab(historySubTab || 'stubs');
       }
       if (historySubTab !== 'album') renderHistoryPage();
     } else {
       historyCurrentPage = 1;
       if (typeof switchHistorySubTab === 'function') {
         switchHistorySubTab('stubs');
       } else {
         renderHistoryPage();
       }
     }
   }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function backFromResult() {
   navigateTo(previousPage || 'stage', true);
 }

    function renderAll() {
      renderStage();
      renderNewPage();
      renderSetlistPage();
      renderHistoryPage();
      if (historySubTab === 'album') renderAlbumPage();
    }

    const THEME_STORAGE_KEY = 'stpr_gacha_theme_mode';

    function replayCrownSwitchMotion() {
      const crownBtn = document.getElementById('vipCrownBtn');
      const crownInner = crownBtn ? crownBtn.querySelector('.vip-crown-inner') : null;
      if (!crownBtn || !crownInner || !crownBtn.classList.contains('show')) return;

      crownInner.style.animation = 'none';
      void crownInner.offsetWidth;
      crownInner.style.animation = '';
    }

    function startDarkToLightCrownSequence() {
      const crownBtn = document.getElementById('vipCrownBtn');
      const crownInner = crownBtn ? crownBtn.querySelector('.vip-crown-inner') : null;
      if (!crownBtn || !crownInner || !crownBtn.classList.contains('show')) return;

      clearTimeout(crownInner._lightSwitchTimer);
      crownInner.classList.remove('is-light-entering');
      crownInner.style.animation = 'none';
      void crownInner.offsetWidth;

      crownInner.classList.add('is-light-entering');
      crownInner.style.animation = '';

      crownInner._lightSwitchTimer = setTimeout(function() {
        crownInner.classList.remove('is-light-entering');
        crownInner.style.animation = 'none';
        void crownInner.offsetWidth;
        crownInner.style.animation = '';
      }, 650);
    }

    function applyThemeMode(mode) {
      const isLight = mode === 'light';
      const body = document.body;
      const previousMode = body.classList.contains('light-mode') ? 'light' : 'dark';

      body.classList.add('is-theme-switching');
      body.classList.toggle('light-mode', isLight);
          updateStatusBarColor();

      const btn = document.getElementById('themeToggleBtn');
      if (btn) {
        btn.setAttribute('aria-label', isLight ? 'ダークモードに切り替え' : 'ライトモードに切り替え');
      }

      if (previousMode !== mode) {
        if (previousMode === 'dark' && isLight) {
          startDarkToLightCrownSequence();
        } else {
          replayCrownSwitchMotion();
        }
      }

      requestAnimationFrame(function() {
        requestAnimationFrame(function() {
          body.classList.remove('is-theme-switching');
        });
      });
    }

    function updateStatusBarColor(overrideHex) {
      const meta = document.getElementById('themeColorMeta');
      if (!meta) return;
      if (overrideHex) {
        meta.setAttribute('content', overrideHex);
        return;
      }
      const isLight = document.body.classList.contains('light-mode');
      meta.setAttribute('content', isLight ? '#f5f3ef' : '#090b12');
    }

    function toggleThemeMode() {
      const nextMode = document.body.classList.contains('light-mode') ? 'dark' : 'light';
      applyThemeMode(nextMode);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch (e) {}
    }

    function initThemeMode() {
      let saved = 'dark';
      try {
        saved = localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
      } catch (e) {}
      applyThemeMode(saved);
      document.body.classList.add('stage-active');
    }

    function getHistoryIdSet() {
      return new Set(
        historyList
          .map(function(s) { return getSongLogKey(s); })
          .filter(Boolean)
      );
    }

    function getFilteredCandidates(state) {
      if (!cachedBundle || !cachedBundle.songs) return [];
      const seenSet = getHistoryIdSet();
      const selectedGroups = Array.isArray(state.groups)
        ? state.groups.filter(function(g) { return g && g !== 'ALL'; })
        : (state.group && state.group !== 'ALL' ? [state.group] : []);

      return cachedBundle.songs.filter(function(s) {
        const matchG = (selectedGroups.length === 0) || selectedGroups.some(function(g) {
          return matchHistoryGroup(s.g, g);
        });
        const matchC = (state.category === 'ALL') || (s.c === state.category);
        const matchU = (!state.unexploredOnly) || (!seenSet.has(getSongLogKey(s)));
        return matchG && matchC && matchU;
      });
    }

    function getTotalUnexploredCount() {
      if (!cachedBundle || !cachedBundle.songs) return null;
      const seenSet = getHistoryIdSet();
      let count = 0;
      cachedBundle.songs.forEach(function(s) {
        if (!seenSet.has(getSongLogKey(s))) count++;
      });
      return count;
    }

    function formatShortDate(dateObj) {
      const yy = String(dateObj.getFullYear()).slice(-2);
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      return yy + '.' + mm + '.' + dd;
    }

    function recordSongVisit(song) {
      const key = getSongLogKey(song);
      if (!song || !key) return;
      if (isCurrentSongDailyPick && currentSong && getSongLogKey(currentSong) === key) {
        return;
      }
      const prev = visitMap[key] || { count: 0, lastDate: '' };
      visitMap[key] = {
        count: prev.count + 1,
        lastDate: formatShortDate(new Date())
      };
      saveJson(VISITS_KEY, visitMap);
      updateResultVisitStatus();
      updateVipCrownVisibility();
      if (typeof renderHistoryPage === 'function') {
        renderHistoryPage();
      }
      if (activePage === 'history' && historySubTab === 'album' && typeof renderAlbumPage === 'function') {
        renderAlbumPage();
      }
    }


    function updateResultVisitStatus() {
      const el = document.getElementById('resultVisitStatus');
      if (!el || !currentSong) return;
      if (isCurrentSongDailyPick) {
        el.textContent = "TODAY'S PICK（半券・参戦スタンプ対象外）";
        return;
      }
      const key = getSongLogKey(currentSong);
      const info = visitMap[key];
      if (!info || !info.count) {
        el.textContent = '未参戦（リンクから聴くと半券にスタンプ）';
      } else {
        el.textContent = '参戦スタンプ済：' + info.count + '回（最終 ' + info.lastDate + '）';
      }
    }

    function resolveSongColors(song) {
      const gCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group && cachedBundle.colors.group[song.group]) || song.groupColor || '#64748b';
      const aCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.artist && cachedBundle.colors.artist[song.artist]) || song.artistColor || gCol;
      return { groupColor: gCol, artistColor: aCol };
    }

    /* =========================================================
       VIPルーム
    ========================================================= */
    function getVipSongs() {
      const qualifiedKeys = Object.keys(visitMap).filter(function(k) {
        return visitMap[k] && Number(visitMap[k].count) >= VIP_THRESHOLD;
      });
      if (qualifiedKeys.length === 0) return [];

      const historyByKey = {};
      historyList.forEach(function(h) {
        const k = getSongLogKey(h);
        if (k) historyByKey[k] = h;
      });

      const masterByKey = {};
      if (cachedBundle && Array.isArray(cachedBundle.songs)) {
        cachedBundle.songs.forEach(function(s) {
          const k = getSongLogKey(s);
          if (k) masterByKey[k] = s;
        });
      }

      const list = [];
      qualifiedKeys.forEach(function(k) {
        const vInfo = visitMap[k];
        const hItem = historyByKey[k];
        const mItem = masterByKey[k];

        if (hItem) {
          const cols = resolveSongColors(hItem);
          list.push(Object.assign({}, hItem, cols, {
            playCount: Number(vInfo.count) || VIP_THRESHOLD,
            unlockedAt: vInfo.lastDate || hItem.tornAt || ''
          }));
        } else if (mItem) {
          const colorsObj = (cachedBundle && cachedBundle.colors) || {};
          const gCol = (colorsObj.group && colorsObj.group[mItem.g]) || '#64748b';
          const aCol = (colorsObj.artist && colorsObj.artist[mItem.a]) || gCol;
          list.push({
            id: mItem.id || '',
            postedAt: mItem.d,
            group: mItem.g,
            artist: mItem.a,
            type: mItem.t,
            title: mItem.n,
            videoId: mItem.v,
            subCategory: mItem.c,
            albumName: mItem.al || '',
            jacketUrl: mItem.j || '',
            spotifyUrl: mItem.sp || '',
            appleMusicUrl: mItem.am || '',
            youtubeMusicUrl: mItem.ym || '',
            amazonMusicUrl: mItem.az || '',
            groupColor: gCol,
            artistColor: aCol,
            playCount: Number(vInfo.count) || VIP_THRESHOLD,
            unlockedAt: vInfo.lastDate || mItem.d || ''
          });
        } else {
          list.push({
            id: k,
            postedAt: '',
            group: 'STPR',
            artist: 'STPR',
            type: 'グループ',
            title: 'VIP TRACK (' + k + ')',
            videoId: k,
            subCategory: 'オリ曲',
            groupColor: '#fde047',
            artistColor: '#fde047',
            playCount: Number(vInfo.count) || VIP_THRESHOLD,
            unlockedAt: vInfo.lastDate || ''
          });
        }
      });

      list.sort(function(a, b) { return (b.playCount || 0) - (a.playCount || 0); });
      return list;
    }

    function updateVipCrownVisibility() {
      const crownBtn = document.getElementById('vipCrownBtn');
      if (!crownBtn) return;
      if (activePage !== 'stage') {
        crownBtn.classList.remove('show');
        return;
      }
      const hasVip = Object.keys(visitMap).some(function(k) {
        return visitMap[k] && Number(visitMap[k].count) >= VIP_THRESHOLD;
      });
      crownBtn.classList.toggle('show', hasVip);
    }

    function spawnVipGoldConfetti() {
      const overlay = document.getElementById('entranceOverlay');
      if (!overlay) return;
      const colors = ['#f7e7b4', '#d4af37', '#fef08a', '#ffffff', '#b8860b'];
      for (let i = 0; i < 40; i++) {
        const p = document.createElement('div');
        p.className = 'gold-particle';
        const angle = Math.random() * Math.PI * 2;
        const dist = 80 + Math.random() * 210;
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist - 22;
        const rot = (Math.random() * 720 - 360).toFixed(0) + 'deg';
        const size = 4 + Math.random() * 5;

        p.style.left = '50%';
        p.style.top = '50%';
        p.style.width = size + 'px';
        p.style.height = (size * 0.6) + 'px';
        p.style.background = colors[i % colors.length];
        p.style.boxShadow = '0 0 8px rgba(212, 175, 55, 0.75)';
        p.style.setProperty('--tx', tx.toFixed(0) + 'px');
        p.style.setProperty('--ty', ty.toFixed(0) + 'px');
        p.style.setProperty('--rot', rot);
        p.style.setProperty('--dur', (1.2 + Math.random() * 0.75).toFixed(2) + 's');

        overlay.appendChild(p);
        setTimeout(function() { p.remove(); }, 2050);
      }
    }

    function clearVipEntranceTimers() {
      vipEntranceTimers.forEach(function(id) { clearTimeout(id); });
      vipEntranceTimers = [];
    }

    function finishVipEntranceAndOpenRoom() {
      clearVipEntranceTimers();
      const entranceOverlay = document.getElementById('entranceOverlay');
      entranceOverlay.classList.remove('active', 'opening');
      entranceOverlay.setAttribute('aria-hidden', 'true');
      openVipRoomScreen();
    }

    function enterVipRoomFlow() {
          updateStatusBarColor('#010205');
      const list = getVipSongs();
      if (list.length === 0) return;
      vipSongsList = list;
      vipCardIndex = 0;

      clearVipEntranceTimers();
      buildAndRenderVipCarousel();
      document.getElementById('vipRoomScreen').classList.add('active');
      document.getElementById('vipRoomScreen').setAttribute('aria-hidden', 'false');

      const entranceOverlay = document.getElementById('entranceOverlay');
      entranceOverlay.classList.remove('opening');
      entranceOverlay.classList.add('active');
      entranceOverlay.setAttribute('aria-hidden', 'false');

      vipEntranceTimers.push(setTimeout(function() {
        entranceOverlay.classList.add('opening');
        spawnVipGoldConfetti();
      }, 240));

      vipEntranceTimers.push(setTimeout(function() {
        finishVipEntranceAndOpenRoom();
      }, 2350));
    }

    function openVipRoomScreen() {
      buildAndRenderVipCarousel();
      const screen = document.getElementById('vipRoomScreen');
      screen.classList.add('active');
      screen.setAttribute('aria-hidden', 'false');
    }

    function closeVipRoom() {
      clearVipEntranceTimers();
      const entranceOverlay = document.getElementById('entranceOverlay');
      if (entranceOverlay) {
        entranceOverlay.classList.remove('active', 'opening');
        entranceOverlay.setAttribute('aria-hidden', 'true');
      }
      const screen = document.getElementById('vipRoomScreen');
      screen.classList.remove('active');
      screen.setAttribute('aria-hidden', 'true');
      resetVipCardTilt();
          updateStatusBarColor();
    }

    function buildAndRenderVipCarousel() {
      const viewport = document.getElementById('carouselViewport');
      const dotsWrap = document.getElementById('carouselDots');
      if (!viewport || !dotsWrap) return;

      viewport.innerHTML = '';
      dotsWrap.innerHTML = '';

      vipSongsList.forEach(function(song, idx) {
        const innerHex = getSongMainColor(song);
        const safeHex = isDarkColor(innerHex) ? '#e2e8f0' : innerHex;
        const rankLabel = 'NO. ' + String(idx + 1).padStart(2, '0');
        const modeTag = (song.type === 'グループ' ? 'GROUP' : 'SOLO') + ' · ' + (song.subCategory || 'TRACK');
        const subtitle = (song.type === 'グループ') ? song.group : (song.artist + ' · ' + song.group);
        const dateStr = song.unlockedAt ? ('ARCHIVED ' + song.unlockedAt) : 'VIP ARCHIVE';
        const thumbSrc = song.videoId
          ? ('https://i.ytimg.com/vi/' + escapeHtml(song.videoId) + '/hqdefault.jpg')
          : (toDisplayableJacketUrl(song.jacketUrl || song.j) || '');

        const slot = document.createElement('div');
        slot.className = 'vip-card-slot';
        slot.dataset.index = String(idx);

        slot.innerHTML = `
          <div class="vip-card-float">
            <div class="vip-card-inner"
              data-song-idx="${idx}"
              style="--card-aura: ${hexToRgba(safeHex, 0.3)}; --card-glow-soft: ${hexToRgba(safeHex, 0.22)}; --card-inner-line: ${hexToRgba(safeHex, 0.92)}; --card-inner-glow: ${hexToRgba(safeHex, 0.28)}; --vip-accent: ${safeHex}; --vip-tag-border: ${hexToRgba(safeHex, 0.5)}; --vip-foot-border: ${hexToRgba(safeHex, 0.28)};">
              <div class="vip-card-glare"></div>
              <span class="card-corner cc-tl"></span>
              <span class="card-corner cc-tr"></span>
              <span class="card-corner cc-bl"></span>
              <span class="card-corner cc-br"></span>

              <div class="vip-card-top-row">
                <span class="vip-card-no">${rankLabel}</span>
                <span class="vip-card-plays">PLAYED ${song.playCount || VIP_THRESHOLD} TIMES</span>
              </div>

              <div class="vip-inner-color-layer">
                ${thumbSrc ? `<div class="vip-card-thumb-box"><img alt="${escapeHtml(song.title)}" src="${escapeHtml(thumbSrc)}"></div>` : ''}
                <span class="vip-card-mode-tag">${escapeHtml(modeTag)}</span>
                <div class="vip-card-song-title">${escapeHtml(song.title)}</div>
                <div class="vip-card-divider"></div>
                <div class="vip-card-sub">${escapeHtml(subtitle)}</div>
              </div>

              <div class="vip-card-bottom-row">
                <span class="vip-card-date">${escapeHtml(dateStr)}</span>
                <span class="vip-card-play-label">PLAY ▶</span>
              </div>
            </div>
          </div>
          <div class="pedestal-glow"></div>
        `;

        viewport.appendChild(slot);

        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'vip-dot-btn';
        dot.onclick = function() {
          vipCardIndex = idx;
          renderVipCarouselPositions();
        };
        dotsWrap.appendChild(dot);
      });

      renderVipCarouselPositions();
    }

    function renderVipCarouselPositions() {
      const viewport = document.getElementById('carouselViewport');
      const dotsWrap = document.getElementById('carouselDots');
      if (!viewport || !dotsWrap) return;

      const slots = viewport.querySelectorAll('.vip-card-slot');
      const dots = dotsWrap.querySelectorAll('.vip-dot-btn');
      const total = vipSongsList.length;

      slots.forEach(function(slot, idx) {
        const diff = idx - vipCardIndex;
        slot.classList.toggle('is-center', diff === 0);

        if (diff === 0) {
          slot.style.transform = 'translateX(0%) scale(1)';
          slot.style.opacity = '1';
          slot.style.zIndex = '20';
          slot.style.filter = 'brightness(1)';
          slot.style.pointerEvents = 'auto';
        } else if (diff === -1) {
          slot.style.transform = 'translateX(-89%) scale(0.84)';
          slot.style.opacity = '0.32';
          slot.style.zIndex = '10';
          slot.style.filter = 'brightness(0.55)';
          slot.style.pointerEvents = 'auto';
        } else if (diff === 1) {
          slot.style.transform = 'translateX(89%) scale(0.84)';
          slot.style.opacity = '0.32';
          slot.style.zIndex = '10';
          slot.style.filter = 'brightness(0.55)';
          slot.style.pointerEvents = 'auto';
        } else {
          const dir = diff < 0 ? -155 : 155;
          slot.style.transform = 'translateX(' + dir + '%) scale(0.72)';
          slot.style.opacity = '0';
          slot.style.zIndex = '1';
          slot.style.pointerEvents = 'none';
        }

        if (diff !== 0) {
          const inner = slot.querySelector('.vip-card-inner');
          const glare = slot.querySelector('.vip-card-glare');
          if (inner) {
            inner.classList.remove('is-interacting');
            inner.style.transform = 'perspective(1050px) rotateX(0deg) rotateY(0deg)';
          }
          if (glare) glare.style.setProperty('--glare-op', '0');
        }
      });

      dots.forEach(function(dot, idx) {
        dot.classList.toggle('active', idx === vipCardIndex && total > 0);
      });
    }

    function goVipPrev() {
      if (vipCardIndex > 0) {
        vipCardIndex--;
        renderVipCarouselPositions();
      }
    }

    function goVipNext() {
      if (vipCardIndex < vipSongsList.length - 1) {
        vipCardIndex++;
        renderVipCarouselPositions();
      }
    }

    function applyVipCardTilt(clientX, clientY) {
      const viewport = document.getElementById('carouselViewport');
      if (!viewport) return;
      const activeSlot = viewport.querySelector('.vip-card-slot.is-center');
      if (!activeSlot) return;
      const inner = activeSlot.querySelector('.vip-card-inner');
      const glare = activeSlot.querySelector('.vip-card-glare');
      if (!inner) return;

      const rect = inner.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

      const rotateY = (relX - 0.5) * 13;
      const rotateX = (0.5 - relY) * 12;

      activeSlot.classList.add('is-tilting');
      inner.classList.add('is-interacting');
      inner.style.transform = 'perspective(1050px) rotateX(' + rotateX.toFixed(1) + 'deg) rotateY(' + rotateY.toFixed(1) + 'deg) scale(1.008)';

      if (glare) {
        glare.style.setProperty('--glare-x', (relX * 100).toFixed(1) + '%');
        glare.style.setProperty('--glare-y', (relY * 100).toFixed(1) + '%');
        glare.style.setProperty('--glare-op', '0.85');
      }
    }

    function resetVipCardTilt() {
      const viewport = document.getElementById('carouselViewport');
      if (!viewport) return;
      viewport.querySelectorAll('.vip-card-slot').forEach(function(slot) {
        slot.classList.remove('is-tilting');
        const inner = slot.querySelector('.vip-card-inner');
        const glare = slot.querySelector('.vip-card-glare');
        if (inner) {
          inner.classList.remove('is-interacting');
          inner.style.transform = 'perspective(1050px) rotateX(0deg) rotateY(0deg)';
        }
        if (glare) {
          glare.style.setProperty('--glare-op', '0');
        }
      });
    }

    function handleVipCardTap(target) {
      if (!target || typeof target.closest !== 'function') return;
      const slot = target.closest('.vip-card-slot');
      if (!slot) return;
      const idx = Number(slot.dataset.index);
      if (idx !== vipCardIndex) {
        vipCardIndex = idx;
        renderVipCarouselPositions();
      } else {
        const song = vipSongsList[idx];
        if (song) {
          closeVipRoom();
          openSongResult(song, false, false, song.encoreCount || 1);
        }
      }
    }

    function initVipCarouselInteractions() {
      const viewport = document.getElementById('carouselViewport');
      if (!viewport) return;

      viewport.addEventListener('touchstart', function(e) {
        if (!e.touches || e.touches.length === 0) return;
        const t = e.touches[0];
        vipStartX = t.clientX;
        vipStartY = t.clientY;
        vipMovedDist = 0;
        vipIsDragging = true;
        applyVipCardTilt(t.clientX, t.clientY);
      }, { passive: true });

      viewport.addEventListener('touchmove', function(e) {
        if (!vipIsDragging || !e.touches || e.touches.length === 0) return;
        const t = e.touches[0];
        vipMovedDist = Math.hypot(t.clientX - vipStartX, t.clientY - vipStartY);
        applyVipCardTilt(t.clientX, t.clientY);
      }, { passive: true });

      viewport.addEventListener('touchend', function(e) {
        if (!vipIsDragging) return;
        vipIsDragging = false;
        resetVipCardTilt();
        const endX = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientX : vipStartX;
        const diffX = endX - vipStartX;
        if (diffX < -42) {
          goVipNext();
        } else if (diffX > 42) {
          goVipPrev();
        } else if (vipMovedDist < 10 && e.target) {
          handleVipCardTap(e.target);
        }
      });

      viewport.addEventListener('touchcancel', function() {
        vipIsDragging = false;
        resetVipCardTilt();
      });

      viewport.addEventListener('mousedown', function(e) {
        vipStartX = e.clientX;
        vipStartY = e.clientY;
        vipMovedDist = 0;
        vipIsDragging = true;
        applyVipCardTilt(e.clientX, e.clientY);
      });

      viewport.addEventListener('mousemove', function(e) {
        if (vipIsDragging) {
          vipMovedDist = Math.hypot(e.clientX - vipStartX, e.clientY - vipStartY);
        }
        applyVipCardTilt(e.clientX, e.clientY);
      });

      viewport.addEventListener('mouseleave', function() {
        if (!vipIsDragging) resetVipCardTilt();
      });

      window.addEventListener('mouseup', function(e) {
        if (!vipIsDragging) return;
        vipIsDragging = false;
        resetVipCardTilt();
        const diffX = e.clientX - vipStartX;
        if (diffX < -45) {
          goVipNext();
        } else if (diffX > 45) {
          goVipPrev();
        } else if (vipMovedDist < 8 && e.target) {
          handleVipCardTap(e.target);
        }
      });
    }

    /* =========================================================
       確定チケット（10連天井・専用ページ）
    ========================================================= */
    function renderPityOrbBar() {
      const dotsWrap = document.getElementById('pityDotsWrap');
      const entryBtn = document.getElementById('pityTicketEntryBtn');
      const badgeEl = document.getElementById('pityTicketCountBadge');
      if (!dotsWrap) return;

      dotsWrap.innerHTML = '';
      for (let i = 0; i < PITY_GOAL; i++) {
        const dot = document.createElement('span');
        dot.className = 'pity-dot' + (i < pityState.gauge ? ' lit' : '');
        dotsWrap.appendChild(dot);
      }

      const hasTicket = (pityState.tickets || 0) > 0;
      if (badgeEl) badgeEl.textContent = String(pityState.tickets || 0);
      if (entryBtn) {
        entryBtn.classList.toggle('show', hasTicket);
      }
    }

    function advancePityGaugeOnNormalDraw() {
      pityState.gauge = (Number(pityState.gauge) || 0) + 1;
      let earnedTicket = false;
      if (pityState.gauge >= PITY_GOAL) {
        pityState.gauge = pityState.gauge % PITY_GOAL;
        pityState.tickets = (Number(pityState.tickets) || 0) + 1;
        earnedTicket = true;
      }
      saveJson(PITY_STATE_KEY, pityState);
      renderPityOrbBar();
      return earnedTicket;
    }

    function openSpecialTicketPage() {
      if ((pityState.tickets || 0) <= 0) {
        showToast(SPECIAL_TICKET_NAME + 'をまだ持っていません');
        return;
      }
      backToSpecialConfig();
      navigateTo('special');
    }

    function switchSpecialTargetType(type) {
      specialCondition.targetType = type;
      specialCondition.selectedTargets = [];
      renderSpecialPage();
    }

    function clearSpecialSelections() {
      specialCondition.selectedTargets = [];
      renderSpecialPage();
    }

    function toggleSpecialTarget(name) {
      const idx = specialCondition.selectedTargets.indexOf(name);
      if (idx !== -1) {
        specialCondition.selectedTargets.splice(idx, 1);
      } else {
        specialCondition.selectedTargets.push(name);
      }
      renderSpecialPage();
    }

    function getSpecialMatchingSongs() {
      if (!cachedBundle || !Array.isArray(cachedBundle.songs)) return [];
      const selected = specialCondition.selectedTargets;
      if (!selected || selected.length === 0) return [];

      return cachedBundle.songs.filter(function(s) {
        if (specialCondition.targetType === 'group') {
          return s.t === 'グループ' && selected.indexOf(s.g) !== -1;
        } else {
          return s.t === '個人' && selected.indexOf(s.a) !== -1;
        }
      });
    }

    function renderSpecialPage() {
      const stockEl = document.getElementById('specialTicketStockLabel');
      if (stockEl) stockEl.textContent = '所持：' + (pityState.tickets || 0) + '枚';

      const isSolo = specialCondition.targetType === 'solo';
      document.getElementById('spTabSoloBtn').classList.toggle('active', isSolo);
      document.getElementById('spTabGroupBtn').classList.toggle('active', !isSolo);
      document.getElementById('specialSoloSection').style.display = isSolo ? 'flex' : 'none';
      document.getElementById('specialGroupSection').style.display = !isSolo ? 'flex' : 'none';

      const allSongs = (cachedBundle && cachedBundle.songs) ? cachedBundle.songs : [];
      const colors = (cachedBundle && cachedBundle.colors) || { group: {}, artist: {} };

      if (isSolo) {
        const soloGrid = document.getElementById('specialSoloGrid');
        soloGrid.innerHTML = '';
        const soloSet = new Set();
        allSongs.forEach(function(s) {
          if (s.t === '個人' && s.a && !/[&＆、,×]/.test(s.a)) soloSet.add(s.a);
        });
        const soloList = Array.from(soloSet).sort(function(a, b) {
          const ia = CREATOR_DISPLAY_ORDER.indexOf(a);
          const ib = CREATOR_DISPLAY_ORDER.indexOf(b);
          return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        });

        soloList.forEach(function(name) {
          const chipCol = colors.artist[name] || '#38bdf8';
          const isSel = specialCondition.selectedTargets.indexOf(name) !== -1;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'special-pick-chip' + (isSel ? ' selected' : '');
          btn.style.setProperty('--chip-accent', chipCol);
          btn.innerHTML = '<span>' + (isSel ? '✓ ' : '') + escapeHtml(name) + '</span>';
          btn.onclick = function() { toggleSpecialTarget(name); };
          soloGrid.appendChild(btn);
        });
      } else {
        const groupGrid = document.getElementById('specialGroupGrid');
        groupGrid.innerHTML = '';
        const groupSet = new Set();
        allSongs.forEach(function(s) {
          if (s.t === 'グループ' && s.g) groupSet.add(s.g);
        });
        const groupList = Array.from(groupSet);

        groupList.forEach(function(gName) {
          const rawCol = colors.group[gName] || '#ff4d8d';
          const chipCol = isDarkColor(rawCol) ? '#e2e8f0' : rawCol;
          const isSel = specialCondition.selectedTargets.indexOf(gName) !== -1;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'special-pick-chip' + (isSel ? ' selected' : '');
          btn.style.setProperty('--chip-accent', chipCol);
          btn.innerHTML = '<span>' + (isSel ? '✓ ' : '') + escapeHtml(gName) + '</span>';
          btn.onclick = function() { toggleSpecialTarget(gName); };
          groupGrid.appendChild(btn);
        });
      }

      const matched = getSpecialMatchingSongs();
      const previewEl = document.getElementById('specialCandidatePreview');
      const confirmBtn = document.getElementById('confirmSpecialCondBtn');
      const selCount = specialCondition.selectedTargets.length;

      if (selCount === 0) {
        previewEl.textContent = '対象を1つ以上選択してください';
        confirmBtn.disabled = true;
      } else {
        previewEl.textContent = '選択中：' + selCount + '件（抽選対象：' + matched.length + '曲）';
        confirmBtn.disabled = (matched.length === 0 || (pityState.tickets || 0) <= 0);
      }
    }

    function confirmSpecialCondition() {
      const matched = getSpecialMatchingSongs();
      if (matched.length === 0) {
        showToast('対象楽曲が見つかりませんでした');
        return;
      }
      if ((pityState.tickets || 0) <= 0) {
        showToast(SPECIAL_TICKET_NAME + 'がありません');
        return;
      }

      const labelNames = specialCondition.selectedTargets.join(' / ');
      document.getElementById('luxuryTicketHeadline').textContent =
        specialCondition.targetType === 'group' ? 'GROUP GUARANTEE' : 'CREATOR GUARANTEE';
      document.getElementById('luxuryTicketSubline').textContent =
        labelNames + '（' + matched.length + '曲対象）';

      document.getElementById('specialConfigStep').style.display = 'none';
      document.getElementById('specialTicketStep').style.display = 'flex';
    }

    function backToSpecialConfig() {
      document.getElementById('specialConfigStep').style.display = 'flex';
      document.getElementById('specialTicketStep').style.display = 'none';
    }

    function drawSpecialGacha() {
      if ((pityState.tickets || 0) <= 0) {
        showToast(SPECIAL_TICKET_NAME + 'がありません');
        navigateTo('stage');
        return;
      }

      const candidates = getSpecialMatchingSongs();
      if (!candidates || candidates.length === 0) {
        showToast('抽選対象の曲が見つかりませんでした');
        return;
      }

      if (!arenaBuilt) {
        try {
          buildArenaElements();
          arenaBuilt = true;
        } catch (e) {
          arenaBuilt = true;
        }
      }

      const luxBtn = document.getElementById('luxuryTicketDrawBtn');
      if (luxBtn) {
        luxBtn.disabled = true;
        luxBtn.classList.add('is-tearing');
      }

      setTimeout(function() {
        try {
          if (luxBtn) luxBtn.classList.remove('is-tearing');

          pityState.tickets = Math.max(0, (Number(pityState.tickets) || 0) - 1);
          saveJson(PITY_STATE_KEY, pityState);
          renderPityOrbBar();

          const picked = candidates[Math.floor(Math.random() * candidates.length)];
          const colorsObj = (cachedBundle && cachedBundle.colors) || {};
          const groupColor = (colorsObj.group && colorsObj.group[picked.g]) || '#64748b';
          const artistColor = (colorsObj.artist && colorsObj.artist[picked.a]) || groupColor;
          const memberColors = (colorsObj.groupMembers && colorsObj.groupMembers[picked.g]) || [groupColor];

          const songObj = {
            id: picked.id || '',
            postedAt: picked.d,
            group: picked.g,
            artist: picked.a,
            type: picked.t,
            title: picked.n,
            videoId: picked.v,
            subCategory: picked.c,
            spotifyUrl: picked.sp || '',
            appleMusicUrl: picked.am || '',
            youtubeMusicUrl: picked.ym || '',
            amazonMusicUrl: picked.az || '',
            jacketUrl: picked.j || '',
            albumName: picked.al || '',
            groupColor: groupColor,
            artistColor: artistColor,
            memberColors: memberColors
          };

          let drawMeta = { encoreCount: 1, newlyUnlocked: [] };
          try {
            drawMeta = recordSongToHistory(songObj) || { encoreCount: 1, newlyUnlocked: [] };
          } catch (histErr) {
            drawMeta = { encoreCount: 1, newlyUnlocked: [] };
          }

          previousPage = 'stage';
          playLiveOpeningReveal(songObj, drawMeta.newlyUnlocked, false, drawMeta.encoreCount);
        } catch (err) {
          showError('確定ガチャでエラーが発生しました: ' + err.message);
        } finally {
          if (luxBtn) luxBtn.disabled = false;
        }
      }, 420);
    }

    /* =========================================================
       STAGE画面（チケット・MY #1 FAVORITE ＋ デコ・TODAY'S PICK）
    ========================================================= */
    function renderStage() {
      updateVipCrownVisibility();

      const btn = document.getElementById('ticketDrawBtn');
      const passLabel = document.getElementById('ticketPassLabel');
      const stamp = document.getElementById('ticketUnexploredStamp');
      const subline = document.getElementById('ticketSubline');
      const filterBtn = document.getElementById('openFilterBtn');
      const clearBtn = document.getElementById('clearFilterBtn');
      const unexploredText = document.getElementById('stageUnexploredText');

      btn.className = 'ticket-btn';
      btn.style.removeProperty('--ticket-bg');
      btn.style.removeProperty('--ticket-stub-bg');
      btn.style.removeProperty('--ticket-glow');
      btn.style.removeProperty('--ticket-border');
      btn.style.removeProperty('--ticket-text');
      btn.style.removeProperty('--stamp-color');

      const selectedGroups = Array.isArray(filterState.groups) ? filterState.groups : [];
      const isFiltered = (selectedGroups.length > 0) || (filterState.category !== 'ALL') || filterState.unexploredOnly;
      filterBtn.classList.toggle('is-filtered', isFiltered);
      clearBtn.classList.toggle('show', isFiltered);
      stamp.classList.toggle('show', filterState.unexploredOnly);

      if (selectedGroups.length === 1) {
        const singleGroup = selectedGroups[0];
        const isKX = isKnightXGroup(singleGroup);
        passLabel.textContent = singleGroup + ' STAGE';
        if (isKX) {
          btn.classList.add('mode-knightx');
        } else {
          const gHex = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group[singleGroup]) || '#FF6B95';
          const textCol = getContrastTextColor(gHex);
          btn.style.setProperty('--ticket-bg', 'linear-gradient(135deg, ' + gHex + ' 0%, ' + shadeHex(gHex, -24) + ' 100%)');
          btn.style.setProperty('--ticket-stub-bg', 'linear-gradient(160deg, ' + shadeHex(gHex, -20) + ' 0%, ' + shadeHex(gHex, -42) + ' 100%)');
          btn.style.setProperty('--ticket-glow', hexToRgba(gHex, 0.45));
          btn.style.setProperty('--ticket-text', textCol);
          btn.style.setProperty('--ticket-border', textCol === '#111827' ? 'rgba(17,24,39,0.28)' : 'rgba(255,255,255,0.45)');
          if (isDarkColor(gHex)) {
            btn.style.setProperty('--stamp-color', 'rgba(248, 250, 252, 0.82)');
          }
        }
      } else if (selectedGroups.length > 1) {
        passLabel.textContent = selectedGroups.join(' / ') + ' STAGE';
      } else if (filterState.category === 'オリ曲') {
        btn.classList.add('mode-original');
        passLabel.textContent = 'ORIGINAL GOLD PASS';
      } else if (filterState.category === '歌ってみた') {
        btn.classList.add('mode-cover');
        passLabel.textContent = 'COVER SILVER PASS';
      } else {
        passLabel.textContent = 'STPR ALL STAGE';
      }

      if (filterState.category === 'オリ曲') {
        subline.textContent = 'ORIGINAL MV EDITION';
      } else if (filterState.category === '歌ってみた') {
        subline.textContent = 'COVER SONG EDITION';
      } else {
        subline.textContent = 'ALL TRACKS // RANDOM';
      }

      const unexplored = getTotalUnexploredCount();
      if (unexplored === null) {
        unexploredText.innerHTML = '楽曲データを準備中...';
      } else {
        unexploredText.innerHTML = 'まだ出会っていない曲：<strong>あと ' + unexplored + ' 曲</strong>';
      }

      renderPityOrbBar();
      renderTopFavoriteCard();
      renderDailyPickCard();
    }

    function renderTopFavoriteCard() {
      const box = document.getElementById('topFavContainer');
      const decoBtn = document.getElementById('openFavDecoBtn');
      if (!topFavorite) {
        if (decoBtn) decoBtn.style.display = 'none';
        box.innerHTML = '<div class="top-fav-empty">まだ設定されていません。<br>結果画面や履歴から、一番お気に入りの1曲を飾れます！</div>';
        return;
      }

      if (decoBtn) decoBtn.style.display = 'inline-block';

      const resolved = resolveSongColors(topFavorite);
      const displaySong = Object.assign({}, topFavorite, resolved);
      const mainHex = getSongMainColor(displaySong);
      const isKX = isKnightXGroup(displaySong.group);
      const isOriginal = displaySong.subCategory === 'オリ曲';
      const ytUrl = isAlbumTrackSong(displaySong)
          ? (
              String(displaySong.youtubeMusicUrl || displaySong.ym || '').trim() ||
              String(displaySong.spotifyUrl || displaySong.sp || '').trim() ||
              String(displaySong.appleMusicUrl || displaySong.am || '').trim() ||
              String(displaySong.amazonMusicUrl || displaySong.az || '').trim() ||
              (displaySong.videoId ? ('https://www.youtube.com/watch?v=' + displaySong.videoId) : '')
            )
          : (
              displaySong.videoId
                ? ('https://www.youtube.com/watch?v=' + displaySong.videoId)
                : (
                    String(displaySong.youtubeMusicUrl || displaySong.ym || '').trim() ||
                    String(displaySong.spotifyUrl || displaySong.sp || '').trim() ||
                    String(displaySong.appleMusicUrl || displaySong.am || '').trim() ||
                    String(displaySong.amazonMusicUrl || displaySong.az || '').trim() ||
                    ''
                  )
            );

      const frameCls = (topFavDeco.frame && topFavDeco.frame !== 'normal') ? (' deco-frame-' + topFavDeco.frame) : '';
      const card = document.createElement('div');
      card.className = 'top-fav-showcase' + (isOriginal ? ' is-original' : '') + frameCls;
      card.style.setProperty('--fav-color', mainHex);
      card.style.setProperty('--fav-glow', hexToRgba(mainHex, 0.45));
      card.style.setProperty('--fav-btn-text', getContrastTextColor(mainHex));

      if (topFavDeco.effect && topFavDeco.effect !== 'none') {
        const pLayer = document.createElement('div');
        pLayer.className = 'fav-deco-particles';
        const confettiCols = ['#ffd000', '#ff4d8d', '#38bdf8', '#a78bfa', '#34d399'];
        const heartCols = ['#ff4d8d', '#f472b6', '#fda4af', '#fde047'];
        const symbols = ['♪', '♫', '★', '✦'];
        const hearts = ['♥', '♡', '✿', '✦'];

        for (let i = 0; i < 16; i++) {
          const p = document.createElement('div');
          p.className = 'fav-particle ' + topFavDeco.effect;
          p.style.left = ((i * 29 + 7) % 94) + '%';
          p.style.top = ((i * 41 + 11) % 88) + '%';
          p.style.setProperty('--dur', (3.2 + (i % 4) * 0.7) + 's');
          p.style.setProperty('--delay', ((i % 5) * -0.6) + 's');
          p.style.setProperty('--op', (0.45 + (i % 3) * 0.15).toFixed(2));

          if (topFavDeco.effect === 'sparkle') {
            p.style.setProperty('--sz', (4 + (i % 3) * 2) + 'px');
          } else if (topFavDeco.effect === 'confetti') {
            p.style.setProperty('--p-col', confettiCols[i % confettiCols.length]);
            p.style.setProperty('--rot', ((i * 37) % 360) + 'deg');
          } else if (topFavDeco.effect === 'symbol') {
            p.textContent = symbols[i % symbols.length];
          } else if (topFavDeco.effect === 'heart') {
            p.style.setProperty('--p-col', heartCols[i % heartCols.length]);
            p.textContent = hearts[i % hearts.length];
          } else if (topFavDeco.effect === 'halo') {
            p.style.setProperty('--sz', (10 + (i % 3) * 5) + 'px');
          }
          pLayer.appendChild(p);
        }
        card.appendChild(pLayer);
      }

      if (topFavDeco.ribbon && topFavDeco.ribbon.trim()) {
        const ribbon = document.createElement('div');
        ribbon.className = 'fav-ribbon-note';
        ribbon.textContent = '★ ' + topFavDeco.ribbon.trim();
        card.appendChild(ribbon);
      }

      const badges = document.createElement('div');
      badges.className = 'badges';

      const catBadge = document.createElement('span');
      catBadge.className = 'badge ' + (isOriginal ? 'badge-original' : 'badge-cover');
      catBadge.textContent = isOriginal ? 'ORIGINAL MV' : displaySong.subCategory;
      badges.appendChild(catBadge);

      const groupBadge = document.createElement('span');
      groupBadge.className = 'badge';
      groupBadge.style.backgroundColor = displaySong.groupColor;
      groupBadge.style.color = getContrastTextColor(displaySong.groupColor);
      if (isKX) groupBadge.style.border = '1px solid rgba(248, 250, 252, 0.55)';
      groupBadge.textContent = displaySong.group;
      badges.appendChild(groupBadge);

      if (displaySong.type === '個人') {
        const artistBadge = document.createElement('span');
        artistBadge.className = 'badge';
        artistBadge.style.backgroundColor = displaySong.artistColor;
        artistBadge.style.color = getContrastTextColor(displaySong.artistColor);
        artistBadge.textContent = displaySong.artist;
        badges.appendChild(artistBadge);
      }

      const title = document.createElement('div');
      title.className = 'top-fav-title';
      title.textContent = displaySong.title;

      const meta = document.createElement('div');
      meta.className = 'top-fav-meta';
      meta.textContent = '投稿日：' + (displaySong.postedAt || '');

      const thumbLink = document.createElement('a');
      thumbLink.className = 'top-fav-thumb-wrap';
      if (ytUrl) {
        thumbLink.href = ytUrl;
        thumbLink.target = '_blank';
        thumbLink.rel = 'noopener';
        thumbLink.onclick = function() { recordSongVisit(displaySong); };
      }

      const thumbImg = document.createElement('img');
      thumbImg.alt = displaySong.title;
      thumbImg.loading = 'lazy';
      if (displaySong.videoId) {
        thumbImg.src = 'https://i.ytimg.com/vi/' + displaySong.videoId + '/hqdefault.jpg';
        thumbImg.onerror = function() {
          this.onerror = null;
          this.src = 'https://i.ytimg.com/vi/' + displaySong.videoId + '/mqdefault.jpg';
        };
      } else {
        thumbImg.src = toDisplayableJacketUrl(displaySong.jacketUrl || displaySong.j) || '';
      }
      thumbLink.appendChild(thumbImg);

      const ytBtn = document.createElement('a');
      ytBtn.className = 'top-fav-yt-btn';
      ytBtn.href = ytUrl || '#';
      ytBtn.target = '_blank';
      ytBtn.rel = 'noopener';
      ytBtn.textContent = isAlbumTrackSong(displaySong) ? '配信サービスで聴く' : 'YouTubeで聴く';
      ytBtn.onclick = function() { recordSongVisit(displaySong); };

      card.appendChild(badges);
      card.appendChild(title);
      card.appendChild(meta);
      card.appendChild(thumbLink);
      card.appendChild(ytBtn);

      box.innerHTML = '';
      box.appendChild(card);
    }

    const FAV_DECO_REQ = {
      frame: {
        normal: 0,
        gold: 0,
        ticket: 10,
        neon: 30,
        hologram: 60,
        vipgold: 100
      },
      effect: {
        none: 0,
        sparkle: 0,
        confetti: 10,
        symbol: 30,
        heart: 60,
        halo: 100
      }
    };

    function getCurrentTotalDraws() {
      return Math.max(Number(totalDrawsCount) || 0, historyList.length);
    }

    function isFavDecoUnlocked(kind, val) {
      const map = FAV_DECO_REQ[kind] || {};
      const req = Number(map[val]) || 0;
      return getCurrentTotalDraws() >= req;
    }

    function openFavDecoModal() {
      tempDecoDraft = Object.assign({}, topFavDeco);
      if (!isFavDecoUnlocked('frame', tempDecoDraft.frame)) tempDecoDraft.frame = 'normal';
      if (!isFavDecoUnlocked('effect', tempDecoDraft.effect)) tempDecoDraft.effect = 'none';
      document.getElementById('favDecoRibbonInput').value = tempDecoDraft.ribbon || '';
      syncFavDecoChoiceButtons();
      openModal('favDecoModal');
    }

    function selectFavDecoFrame(val) {
      const req = FAV_DECO_REQ.frame[val] || 0;
      if (!isFavDecoUnlocked('frame', val)) {
        const left = Math.max(0, req - getCurrentTotalDraws());
        showToast('累計ガチャ' + req + '回で解放（あと' + left + '回）');
        return;
      }
      tempDecoDraft.frame = val;
      syncFavDecoChoiceButtons();
    }

    function selectFavDecoEffect(val) {
      const req = FAV_DECO_REQ.effect[val] || 0;
      if (!isFavDecoUnlocked('effect', val)) {
        const left = Math.max(0, req - getCurrentTotalDraws());
        showToast('累計ガチャ' + req + '回で解放（あと' + left + '回）');
        return;
      }
      tempDecoDraft.effect = val;
      syncFavDecoChoiceButtons();
    }

    function syncFavDecoChoiceButtons() {
      const curDraws = getCurrentTotalDraws();

      document.querySelectorAll('#decoFrameChoices .deco-choice-btn').forEach(function(btn) {
        const val = btn.getAttribute('data-val');
        const req = Number(btn.getAttribute('data-req')) || 0;
        const baseLabel = btn.getAttribute('data-label') || btn.textContent;
        const unlocked = curDraws >= req;

        btn.classList.toggle('is-locked', !unlocked);
        btn.classList.toggle('selected', unlocked && tempDecoDraft.frame === val);
        btn.setAttribute('aria-disabled', String(!unlocked));
        btn.textContent = unlocked ? baseLabel : (baseLabel + '（' + req + '回）');
      });

      document.querySelectorAll('#decoEffectChoices .deco-choice-btn').forEach(function(btn) {
        const val = btn.getAttribute('data-val');
        const req = Number(btn.getAttribute('data-req')) || 0;
        const baseLabel = btn.getAttribute('data-label') || btn.textContent;
        const unlocked = curDraws >= req;

        btn.classList.toggle('is-locked', !unlocked);
        btn.classList.toggle('selected', unlocked && tempDecoDraft.effect === val);
        btn.setAttribute('aria-disabled', String(!unlocked));
        btn.textContent = unlocked ? baseLabel : (baseLabel + '（' + req + '回）');
      });
    }

    function resetFavDeco() {
      tempDecoDraft = { frame: 'normal', effect: 'none', ribbon: '' };
      document.getElementById('favDecoRibbonInput').value = '';
      syncFavDecoChoiceButtons();
    }

    function saveFavDeco() {
      if (!isFavDecoUnlocked('frame', tempDecoDraft.frame)) tempDecoDraft.frame = 'normal';
      if (!isFavDecoUnlocked('effect', tempDecoDraft.effect)) tempDecoDraft.effect = 'none';
      tempDecoDraft.ribbon = (document.getElementById('favDecoRibbonInput').value || '').trim().slice(0, 30);
      topFavDeco = Object.assign({}, tempDecoDraft);
      saveJson(TOP_FAV_DECO_KEY, topFavDeco);
      closeModal('favDecoModal');
      renderTopFavoriteCard();
      showToast('お気に入りデコを保存しました！');
    }

    /* TODAY'S PICK */
    function renderDailyPickCard() {
      const box = document.getElementById('dailyPickContainer');
      const dateLabel = document.getElementById('dailyPickDateLabel');
      if (!box) return;

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      if (dateLabel) dateLabel.textContent = yyyy + '.' + mm + '.' + dd + ' 今日の一曲';

      if (!cachedBundle || !cachedBundle.songs || cachedBundle.songs.length === 0) {
        box.innerHTML = '<div class="section-sub">楽曲データを読み込み中...</div>';
        return;
      }

      const todayKey = yyyy + '-' + mm + '-' + dd;
      const savedDaily = loadJson(DAILY_PICK_KEY, null);
      let picked = null;

      if (savedDaily && savedDaily.date === todayKey && savedDaily.key) {
        picked = cachedBundle.songs.find(function(s) {
          return getSongLogKey(s) === savedDaily.key;
        }) || null;
      }

      if (!picked) {
        const seedStr = todayKey + '-STPR-DAILY';
        let hash = 2166136261;
        for (let i = 0; i < seedStr.length; i++) {
          hash ^= seedStr.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        const idx = Math.abs(hash) % cachedBundle.songs.length;
        picked = cachedBundle.songs[idx];
        saveJson(DAILY_PICK_KEY, { date: todayKey, key: getSongLogKey(picked) });
      }

      const gColor = (cachedBundle.colors && cachedBundle.colors.group[picked.g]) || '#ff4d8d';
      const aColor = (cachedBundle.colors && cachedBundle.colors.artist[picked.a]) || gColor;
      const mainHex = (picked.t === 'グループ') ? gColor : aColor;

      const songObj = {
        id: picked.id || '',
        postedAt: picked.d,
        group: picked.g,
        artist: picked.a,
        type: picked.t,
        title: picked.n,
        videoId: picked.v,
        subCategory: picked.c,
        spotifyUrl: picked.sp || '',
        appleMusicUrl: picked.am || '',
        youtubeMusicUrl: picked.ym || '',
        amazonMusicUrl: picked.az || '',
        jacketUrl: picked.j || '',
        albumName: picked.al || '',
        groupColor: gColor,
        artistColor: aColor
      };

      const card = document.createElement('div');
      card.className = 'daily-pick-card';
      card.style.setProperty('--pick-color', mainHex);
      card.onclick = function() { openSongResult(songObj, false, true, 1); };

      const img = document.createElement('img');
      img.className = 'daily-pick-thumb';
      img.alt = picked.n;
      img.loading = 'lazy';
      img.src = picked.v
        ? ('https://i.ytimg.com/vi/' + picked.v + '/mqdefault.jpg')
        : (toDisplayableJacketUrl(picked.j) || '');

      const info = document.createElement('div');
      info.className = 'daily-pick-info';

      const meta = document.createElement('div');
      meta.className = 'daily-pick-meta';
      const singer = (picked.t === 'グループ') ? picked.g : (picked.a + '（' + picked.g + '）');
      meta.textContent = picked.c + ' / ' + singer;

      const title = document.createElement('div');
      title.className = 'daily-pick-title';
      title.textContent = picked.n;

      info.appendChild(meta);
      info.appendChild(title);
      card.appendChild(img);
      card.appendChild(info);

      box.innerHTML = '';
      box.appendChild(card);
    }

    /* =========================================================
       NEW（今月の新曲ページ）
    ========================================================= */
    function parseYearMonthFromPostedAt(str) {
       const m = String(str || '').trim().match(/^(\d{4})[\/\-](\d{1,2})/);
       if (!m) return null;
       return { y: Number(m[1]), m: Number(m[2]) };
    }

    function parseDateToNumber_(str) {
     const m = String(str || '').trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
     if (!m) return 0;
     return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
    }

    function renderNewPage() {
      const container = document.getElementById('newSongsContainer');
      const titleEl = document.getElementById('newScreenTitle');
      const countEl = document.getElementById('newScreenCount');
      if (!container) return;

      const now = new Date();
      const curY = now.getFullYear();
      const curM = now.getMonth() + 1;
      if (titleEl) titleEl.textContent = curY + '年' + curM + '月の新曲';

      if (!cachedBundle || !cachedBundle.songs) {
        if (countEl) countEl.textContent = '読み込み中...';
        container.innerHTML = '<div class="empty-note">楽曲データを読み込み中です...</div>';
        return;
      }

      const monthlySongs = cachedBundle.songs
       .filter(function(s) {
        const ym = parseYearMonthFromPostedAt(s.d);
        return ym && ym.y === curY && ym.m === curM;
      })
      .sort(function(a, b) {
        // 1. 追加日(added_at) の新しい順
        const adDiff = parseDateToNumber_(b.ad) - parseDateToNumber_(a.ad);
             if (adDiff !== 0) return adDiff;
        // 2. 同じ追加日なら投稿日(posted_at) の新しい順
        return parseDateToNumber_(b.d) - parseDateToNumber_(a.d);
      });

      const seenSet = getHistoryIdSet();
      const unlockedCount = monthlySongs.filter(function(s) { return seenSet.has(getSongLogKey(s)); }).length;

      if (countEl) {
        countEl.textContent = '解放 ' + unlockedCount + ' / ' + monthlySongs.length + '曲';
      }

      if (monthlySongs.length === 0) {
        container.innerHTML = '<div class="empty-note">今月アップされた曲はまだ登録されていません。<br>スプレッドシートに今月投稿の曲が追加されると自動でここに並びます！</div>';
        return;
      }

      const listDiv = document.createElement('div');
      listDiv.className = 'new-song-list';

      monthlySongs.forEach(function(s) {
        const sKey = getSongLogKey(s);
        const isDiscovered = seenSet.has(sKey);
        const gColor = (cachedBundle.colors && cachedBundle.colors.group[s.g]) || '#64748b';
        const aColor = (cachedBundle.colors && cachedBundle.colors.artist[s.a]) || gColor;
        const mainHex = (s.t === 'グループ') ? gColor : aColor;

        const card = document.createElement('div');
        card.className = 'new-song-card ' + (isDiscovered ? 'is-discovered' : 'is-locked');
        card.style.setProperty('--new-color', isDiscovered ? mainHex : '#475569');

        if (isDiscovered) {
          card.onclick = function() {
            const histMatch = historyList.find(function(h) { return getSongLogKey(h) === sKey; });
            const enc = (histMatch && histMatch.encoreCount) || 1;
            openSongResult({
              id: s.id || '',
              postedAt: s.d,
              group: s.g,
              artist: s.a,
              type: s.t,
              title: s.n,
              videoId: s.v,
              subCategory: s.c,
              spotifyUrl: s.sp || '',
              appleMusicUrl: s.am || '',
              youtubeMusicUrl: s.ym || '',
              amazonMusicUrl: s.az || '',
              jacketUrl: s.j || '',
              albumName: s.al || '',
              groupColor: gColor,
              artistColor: aColor
            }, false, false, enc);
          };
        }

        const main = document.createElement('div');
        main.className = 'new-song-main';

        const top = document.createElement('div');
        top.className = 'new-song-top';
        const singer = (s.t === 'グループ') ? s.g : (s.a + '（' + s.g + '）');
        top.textContent = (s.d || '') + ' ・ ' + s.c + ' ・ ' + singer;

        const title = document.createElement('div');
        title.className = 'new-song-title';
        title.textContent = s.n;

        main.appendChild(top);
        main.appendChild(title);

        const status = document.createElement('div');
        status.className = 'new-song-status ' + (isDiscovered ? 'unlocked' : 'locked');
        status.innerHTML = isDiscovered ? 'DISCOVERED<br>再生する' : 'LOCKED<br>ガチャで解放';

        card.appendChild(main);
        card.appendChild(status);
        listDiv.appendChild(card);
      });

      container.innerHTML = '';
      container.appendChild(listDiv);
    }

    /* =========================================================
       SETLIST（セトリ）＆ ランダム10曲セトリ生成
    ========================================================= */
    function getActiveSetlist() {
      let found = setlists.find(function(s) { return s.id === activeSetlistId; });
      if (!found && setlists.length > 0) {
        found = setlists[0];
        activeSetlistId = found.id;
      }
      return found;
    }

    function initRandom10MemberOptions() {
      const grpSel = document.getElementById('random10GroupSelect');
      const memSel = document.getElementById('random10MemberSelect');
      if (!grpSel || !memSel) return;

      const selectedGroup = grpSel.value || 'ALL';
      const prevMember = memSel.value || 'ALL';

      const creatorSet = new Set();
      historyList.forEach(function(h) {
        if (h.type === '個人' && h.artist && !/[&＆、,×]/.test(h.artist)) {
          if (selectedGroup === 'ALL' || matchHistoryGroup(h.group, selectedGroup)) {
            creatorSet.add(h.artist);
          }
        }
      });
      if (cachedBundle && Array.isArray(cachedBundle.songs)) {
        cachedBundle.songs.forEach(function(s) {
          if (s.t === '個人' && s.a && !/[&＆、,×]/.test(s.a)) {
            if (selectedGroup === 'ALL' || matchHistoryGroup(s.g, selectedGroup)) {
              creatorSet.add(s.a);
            }
          }
        });
      }

      const sortedCreators = Array.from(creatorSet).sort(function(a, b) {
        const ia = CREATOR_DISPLAY_ORDER.indexOf(a);
        const ib = CREATOR_DISPLAY_ORDER.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });

      memSel.innerHTML = '<option value="ALL">個人：すべて</option>';
      sortedCreators.forEach(function(name) {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        if (name === prevMember) opt.selected = true;
        memSel.appendChild(opt);
      });
    }

    function onRandom10GroupChanged() {
      const memSel = document.getElementById('random10MemberSelect');
      if (memSel) memSel.value = 'ALL';
      initRandom10MemberOptions();
    }

    function getActiveSongKeySet() {
      if (!cachedBundle || !Array.isArray(cachedBundle.songs)) return null;
      return new Set(cachedBundle.songs.map(function(s) { return getSongLogKey(s); }).filter(Boolean));
    }

    function applyRandom10ToCurrentSetlist(sourcePool, labelSuffix) {
      if (!Array.isArray(sourcePool) || sourcePool.length === 0) {
        showToast('対象の履歴（半券）がありません');
        return;
      }

      const activeKeySet = getActiveSongKeySet();
      const uniqueByKey = [];
      const seen = new Set();
      sourcePool.forEach(function(s) {
        if (!s || isAlbumTrackSong(s)) return;
        const k = getSongLogKey(s);
        if (!k || seen.has(k)) return;
        if (activeKeySet && !activeKeySet.has(k)) return;
        seen.add(k);
        uniqueByKey.push(Object.assign({}, s, resolveSongColors(s)));
      });

      if (uniqueByKey.length === 0) {
        showToast('対象の有効な履歴（半券）がありません');
        return;
      }

      const shuffled = uniqueByKey.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = shuffled[i];
        shuffled[i] = shuffled[j];
        shuffled[j] = tmp;
      }
      const picked10 = shuffled.slice(0, 10);

      const todayLabel = formatShortDate(new Date());
      const newSl = {
        id: 'sl_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        name: 'ランダム10曲 (' + labelSuffix + '・' + todayLabel + ')',
        comment: '履歴からランダム生成（' + labelSuffix + ' / ' + picked10.length + '曲）',
        songs: picked10
      };

      setlists.push(newSl);
      activeSetlistId = newSl.id;
      saveJson(SETLISTS_KEY, setlists);
      renderSetlistPage();
      showToast('新しいセトリ「' + newSl.name + '」を作成しました！');
    }

    function generateRandom10SetlistFromSelector() {
      const grpVal = (document.getElementById('random10GroupSelect') && document.getElementById('random10GroupSelect').value) || 'ALL';
      const memVal = (document.getElementById('random10MemberSelect') && document.getElementById('random10MemberSelect').value) || 'ALL';

      const pool = historyList.filter(function(song) {
        if (memVal !== 'ALL') {
          return song.type === '個人' && song.artist === memVal;
        }
        if (grpVal !== 'ALL') {
          return matchHistoryGroup(song.group, grpVal);
        }
        return true;
      });

      const labelParts = [];
      if (grpVal !== 'ALL') labelParts.push(grpVal);
      if (memVal !== 'ALL') labelParts.push(memVal);
      const labelSuffix = labelParts.length > 0 ? labelParts.join('・') : '全履歴';

      applyRandom10ToCurrentSetlist(pool, labelSuffix);
    }

    function createRandom10SetlistFromCurrentHistory() {
      if (!currentFilteredHistory || currentFilteredHistory.length === 0) {
        showToast('対象の履歴（半券）がありません');
        return;
      }

      const activeKeySet = getActiveSongKeySet();
      const uniqueByKey = [];
      const seen = new Set();
      currentFilteredHistory.forEach(function(s) {
        if (!s || isAlbumTrackSong(s)) return;
        const k = getSongLogKey(s);
        if (!k || seen.has(k)) return;
        if (activeKeySet && !activeKeySet.has(k)) return;
        seen.add(k);
        uniqueByKey.push(Object.assign({}, s, resolveSongColors(s)));
      });

      if (uniqueByKey.length === 0) {
        showToast('対象の有効な履歴（半券）がありません');
        return;
      }

      const shuffled = uniqueByKey.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = shuffled[i];
        shuffled[i] = shuffled[j];
        shuffled[j] = tmp;
      }
      const picked10 = shuffled.slice(0, 10);

      const todayLabel = formatShortDate(new Date());
      const newSl = {
        id: 'sl_' + Date.now(),
        name: 'ランダム10曲 (' + todayLabel + ')',
        comment: '履歴の絞り込み条件からランダム生成（' + picked10.length + '曲）',
        songs: picked10
      };

      setlists.push(newSl);
      activeSetlistId = newSl.id;
      saveJson(SETLISTS_KEY, setlists);
      showToast('ランダム' + picked10.length + '曲のセトリを作成しました！');
      navigateTo('setlist');
    }

    function renderSetlistPage() {
      const tabsWrap = document.getElementById('setlistTabsWrap');
      tabsWrap.innerHTML = '';

      setlists.forEach(function(sl) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'setlist-pill' + (sl.id === activeSetlistId ? ' active' : '');
        pill.textContent = sl.name + ' (' + sl.songs.length + ')';
        pill.onclick = function() {
          activeSetlistId = sl.id;
          renderSetlistPage();
        };
        tabsWrap.appendChild(pill);
      });

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'setlist-add-pill';
      addBtn.textContent = '+ 新しいセトリ';
      addBtn.onclick = function() { openSetlistEditModal('create'); };
      tabsWrap.appendChild(addBtn);

      const activeSl = getActiveSetlist();
      if (!activeSl) return;

      document.getElementById('activeSetlistName').textContent = activeSl.name;
      const commentEl = document.getElementById('activeSetlistComment');
      if (activeSl.comment && activeSl.comment.trim()) {
        commentEl.textContent = activeSl.comment;
        commentEl.style.display = 'block';
      } else {
        commentEl.style.display = 'none';
      }

      const hasSongs = activeSl.songs.length > 0;
      document.getElementById('playAllYtBtn').disabled = !hasSongs;
      document.getElementById('shareSetlistBtn').disabled = !hasSongs;
      document.getElementById('deleteSetlistBtn').style.display = (setlists.length > 1) ? 'inline-block' : 'none';

      const container = document.getElementById('setlistTracksContainer');

      if (!hasSongs) {
        container.innerHTML = '<div class="empty-note">このセトリにはまだ曲がありません。<br>結果画面や履歴から曲を追加して、YouTubeで連続再生できます！</div>';
        return;
      }

      const listDiv = document.createElement('div');
      listDiv.className = 'track-list';

      activeSl.songs.forEach(function(song, idx) {
        const displaySong = Object.assign({}, song, resolveSongColors(song));
        const item = document.createElement('div');
        item.className = 'track-item';
        item.style.setProperty('--item-color', getSongMainColor(displaySong));
        item.onclick = function() { openSongResult(displaySong); };

        const num = document.createElement('div');
        num.className = 'track-num';
        num.textContent = 'M' + String(idx + 1).padStart(2, '0');

        const info = document.createElement('div');
        info.className = 'track-info';
        const meta = document.createElement('div');
        meta.className = 'track-meta';
        const singer = (displaySong.type === 'グループ') ? displaySong.group : (displaySong.artist + '（' + displaySong.group + '）');
        meta.textContent = displaySong.subCategory + ' / ' + singer;
        const title = document.createElement('div');
        title.className = 'track-title';
        title.textContent = displaySong.title;
        info.appendChild(meta);
        info.appendChild(title);

        const controls = document.createElement('div');
        controls.className = 'track-controls';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'icon-mini-btn';
        upBtn.textContent = '↑';
        upBtn.disabled = (idx === 0);
        upBtn.onclick = function(e) { e.stopPropagation(); moveSetlistSong(idx, -1); };

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'icon-mini-btn';
        downBtn.textContent = '↓';
        downBtn.disabled = (idx === activeSl.songs.length - 1);
        downBtn.onclick = function(e) { e.stopPropagation(); moveSetlistSong(idx, 1); };

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-mini-btn danger';
        delBtn.textContent = 'x';
        delBtn.onclick = function(e) { e.stopPropagation(); removeSongFromActiveSetlist(idx); };

        controls.appendChild(upBtn);
        controls.appendChild(downBtn);
        controls.appendChild(delBtn);

        item.appendChild(num);
        item.appendChild(info);
        item.appendChild(controls);
        listDiv.appendChild(item);
      });

      container.innerHTML = '';
      container.appendChild(listDiv);

      if (activeSl.songs.length > 50) {
        const note = document.createElement('div');
        note.className = 'section-sub';
        note.style.marginTop = '8px';
        note.textContent = '※ YouTubeの仕様上、連続再生は先頭50曲までが対象になります。';
        container.appendChild(note);
      }
     
    }

    function moveSetlistSong(index, delta) {
      const sl = getActiveSetlist();
      if (!sl) return;
      const target = index + delta;
      if (target < 0 || target >= sl.songs.length) return;
      const temp = sl.songs[index];
      sl.songs[index] = sl.songs[target];
      sl.songs[target] = temp;
      saveJson(SETLISTS_KEY, setlists);
      renderSetlistPage();
    }

    function removeSongFromActiveSetlist(index) {
      const sl = getActiveSetlist();
      if (!sl) return;
      sl.songs.splice(index, 1);
      saveJson(SETLISTS_KEY, setlists);
      renderSetlistPage();
    }

    function buildSetlistYouTubeUrl(sl) {
      const ids = sl.songs.slice(0, 50).map(function(s) { return s.videoId; }).filter(Boolean);
      if (ids.length === 0) return '';
      if (ids.length === 1) return 'https://www.youtube.com/watch?v=' + ids[0];
      return 'https://www.youtube.com/watch_videos?video_ids=' + ids.join(',');
    }

    function playCurrentSetlistOnYouTube() {
      const sl = getActiveSetlist();
      if (!sl || sl.songs.length === 0) return;

      const todayStr = formatShortDate(new Date());
      let stampedCount = 0;

      sl.songs.slice(0, 50).forEach(function(s) {
        const key = getSongLogKey(s);
        if (!key) return;
        const prev = visitMap[key] || { count: 0, lastDate: '' };
        visitMap[key] = {
          count: prev.count + 1,
          lastDate: todayStr
        };
        stampedCount++;
      });

      saveJson(VISITS_KEY, visitMap);
      updateVipCrownVisibility();
      if (typeof renderHistoryPage === 'function') {
        renderHistoryPage();
      }

      if (stampedCount > 0) {
        showToast(stampedCount + '曲に参戦スタンプを押しました！');
      }

      const url = buildSetlistYouTubeUrl(sl);
      if (url) {
        window.open(url, '_blank', 'noopener');
      }
    }

    function deleteCurrentSetlist() {
      if (setlists.length <= 1) return;
      const sl = getActiveSetlist();
      if (!sl) return;
      if (!confirm('セトリ「' + sl.name + '」を削除しますか？')) return;
      setlists = setlists.filter(function(item) { return item.id !== sl.id; });
      activeSetlistId = setlists[0].id;
      saveJson(SETLISTS_KEY, setlists);
      renderSetlistPage();
      showToast('セトリを削除しました');
    }

    /* =========================================================
       HISTORY & ログアルバム
    ========================================================= */
    function deleteHistoryStubByKey(songKey) {
    if (!songKey) return;
    historyList = historyList.filter(function(item) {
      return getSongLogKey(item) !== songKey;
    });
    saveJson(HISTORY_KEY, historyList);

    if (topFavorite && getSongLogKey(topFavorite) === songKey) {
      topFavorite = null;
      saveJson(TOP_FAV_KEY, null);
      renderTopFavoriteCard();
    }

    updateVipCrownVisibility();
    renderHistoryPage();
    initRandom10MemberOptions();
    showToast('半券を1枚削除しました');
  }
  

　　function switchHistorySubTab(tab) {
      historySubTab = tab;
      document.getElementById('tabStubsBtn').classList.toggle('active', tab === 'stubs');
      document.getElementById('tabAlbumBtn').classList.toggle('active', tab === 'album');
      document.getElementById('historyStubsView').style.display = (tab === 'stubs') ? 'flex' : 'none';
      document.getElementById('historyAlbumView').style.display = (tab === 'album') ? 'flex' : 'none';
      if (tab === 'album') renderAlbumPage();
    }

    function recordSongToHistory(song) {
      let beforeStamps = [];
      try {
        beforeStamps = computeUnlockedStampIds();
      } catch (e) {}

      totalDrawsCount += 1;
      saveJson(DRAW_COUNT_KEY, totalDrawsCount);

      const songKey = getSongLogKey(song);
      const nowStr = formatShortDate(new Date());
      const existingItem = historyList.find(function(item) {
        return getSongLogKey(item) === songKey;
      });
      const nextEncoreCount = existingItem ? ((Number(existingItem.encoreCount) || 1) + 1) : 1;
      const firstDate = existingItem ? (existingItem.firstTornAt || existingItem.tornAt || nowStr) : nowStr;

      const stampedSong = {
        id: String(song.id || '').trim(),
        spotifyUrl: song.spotifyUrl || song.sp || '',
        appleMusicUrl: song.appleMusicUrl || song.am || '',
        youtubeMusicUrl: song.youtubeMusicUrl || song.ym || '',
        amazonMusicUrl: song.amazonMusicUrl || song.az || '',
        jacketUrl: song.jacketUrl || song.j || '',
        albumName: song.albumName || song.al || '',
        postedAt: song.postedAt || '',
        group: song.group || song.g || '',
        artist: song.artist || song.a || '',
        type: song.type || song.t || '',
        title: song.title || song.n || '',
        videoId: String(song.videoId || song.v || '').trim(),
        subCategory: song.subCategory || song.c || '',
        groupColor: song.groupColor || '',
        artistColor: song.artistColor || '',
        tornAt: nowStr,
        firstTornAt: firstDate,
        encoreCount: nextEncoreCount
      };

      historyList = historyList.filter(function(item) {
        return getSongLogKey(item) !== songKey;
      });
      historyList.unshift(stampedSong);
      saveJson(HISTORY_KEY, historyList);

      historyCurrentPage = 1;
      try {
        renderHistoryPage();
      } catch (e) {}

      let newlyUnlocked = [];
      try {
        const afterStamps = computeUnlockedStampIds();
        newlyUnlocked = afterStamps.filter(function(st) { return beforeStamps.indexOf(st.id) === -1; });
      } catch (e) {}

      return {
        encoreCount: nextEncoreCount,
        newlyUnlocked: newlyUnlocked
      };
    }

    function onHistoryFilterChanged() {
      historyCurrentPage = 1;
      renderHistoryPage();
    }

    function changeHistoryPage(delta, totalPages) {
      const next = historyCurrentPage + delta;
      if (next < 1 || next > totalPages) return;
      historyCurrentPage = next;
      renderHistoryPage();
      const viewEl = document.getElementById('historyStubsView');
      if (viewEl && viewEl.scrollIntoView) {
        viewEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function createSetlistFromUnvisited() {
      const unvisitedSongs = currentFilteredHistory.filter(function(song) {
      if (isAlbumTrackSong(song)) return false;
      const vInfo = visitMap[getSongLogKey(song)];
      return !(vInfo && vInfo.count > 0);
    });

      if (unvisitedSongs.length === 0) {
        showToast('未参戦の曲はありません');
        return;
      }

      const targetSongs = unvisitedSongs.slice(0, 50);
      const todayLabel = formatShortDate(new Date());
      const newSl = {
        id: 'sl_' + Date.now(),
        name: '未聴消化 (' + todayLabel + ')',
        comment: '未参戦の曲を一括でまとめた再生リスト',
        songs: targetSongs
      };

      setlists.push(newSl);
      activeSetlistId = newSl.id;
      saveJson(SETLISTS_KEY, setlists);

      if (unvisitedSongs.length > 50) {
        showToast('未参戦 ' + unvisitedSongs.length + '曲のうち先頭50曲をセトリに入れました！');
      } else {
        showToast('未参戦 ' + targetSongs.length + '曲を新しいセトリにまとめました！');
      }
      navigateTo('setlist');
    }

    let resetConfirmTimer = null;
    let isResetArmed = false;

    function resetHistoryData() {
      if (historyList.length === 0 && Object.keys(visitMap).length === 0) {
        showToast('リセットする履歴がありません');
        return;
      }

      const btn = document.getElementById('resetHistoryBtn');

      if (!isResetArmed) {
        isResetArmed = true;
        if (btn) {
          btn.textContent = '本当にリセットする？（もう一度タップで実行）';
          btn.style.color = '#ff4d8d';
          btn.style.opacity = '1';
        }
        showToast('もう一度「リセット」を押すと履歴とスタンプが消去されます');

        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(function() {
          isResetArmed = false;
          if (btn) {
            btn.textContent = '履歴をリセット';
            btn.style.color = '';
            btn.style.opacity = '0.65';
          }
        }, 4500);
        return;
      }

      clearTimeout(resetConfirmTimer);
      isResetArmed = false;
      if (btn) {
        btn.textContent = '履歴をリセット';
        btn.style.color = '';
        btn.style.opacity = '0.65';
      }

      historyList = [];
      visitMap = {};
      totalDrawsCount = 0;
      historyCurrentPage = 1;
      saveJson(HISTORY_KEY, historyList);
      saveJson(VISITS_KEY, visitMap);
      saveJson(DRAW_COUNT_KEY, 0);
      updateVipCrownVisibility();
      renderAll();
      showToast('履歴とスタンプをリセットしました');
    }

    function normalizeGroupKey(name) {
      return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    }

    function matchHistoryGroup(songGroup, filterGroup) {
      if (!filterGroup || filterGroup === 'ALL') return true;
      if (filterGroup === '騎士X - Knight X -') {
        return isKnightXGroup(songGroup);
      }
      if (filterGroup === 'BOYS') {
        const gNorm = normalizeGroupKey(songGroup);
        return gNorm === 'boys' || gNorm === 'stpr boys' || gNorm.indexOf('stpr boys') !== -1;
      }
      return String(songGroup || '').trim() === String(filterGroup || '').trim();
    }

    function syncSavedSongsWithMaster(bundle) {
      if (!bundle || !Array.isArray(bundle.songs) || bundle.songs.length === 0) return;

      const masterMap = {};
      bundle.songs.forEach(function(s) {
        const key = getSongLogKey(s);
        if (key) masterMap[key] = s;
      });

      const mergeLatest = function(item) {
        if (!item) return item;
        const m = masterMap[getSongLogKey(item)];
        if (!m) return item;

        return Object.assign({}, item, {
          spotifyUrl: m.sp || item.spotifyUrl || '',
          appleMusicUrl: m.am || item.appleMusicUrl || '',
          youtubeMusicUrl: m.ym || item.youtubeMusicUrl || '',
          amazonMusicUrl: m.az || item.amazonMusicUrl || '',
          jacketUrl: m.j || item.jacketUrl || '',
          albumName: m.al || item.albumName || '',
          mCol: m.mCol || item.mCol || '',
          isAlbum: m.isAlbum || item.isAlbum || false
        });
      };

      // 1. 過去の半券（履歴）を更新
      if (Array.isArray(historyList) && historyList.length > 0) {
        historyList = historyList.map(mergeLatest);
        saveJson(HISTORY_KEY, historyList);
      }

      // 2. お気に入り（MY #1 FAVORITE）も更新
      if (topFavorite) {
        topFavorite = mergeLatest(topFavorite);
        saveJson(TOP_FAV_KEY, topFavorite);
      }

      // 3. セトリ内の曲も更新
      if (Array.isArray(setlists) && setlists.length > 0) {
        setlists = setlists.map(function(sl) {
          if (!sl || !Array.isArray(sl.songs)) return sl;
          return Object.assign({}, sl, { songs: sl.songs.map(mergeLatest) });
        });
        saveJson(SETLISTS_KEY, setlists);
      }
    }

    function renderHistoryPage() {
      const whoSelect = document.getElementById('histWhoFilter');
      const catSelect = document.getElementById('histCategoryFilter');
      const visitSelect = document.getElementById('histVisitFilter');

      const whoVal = whoSelect ? whoSelect.value : 'ALL';
      const catVal = catSelect ? catSelect.value : 'ALL';
      const visitVal = visitSelect ? visitSelect.value : 'ALL';

      if (whoSelect) whoSelect.classList.toggle('is-active', whoVal !== 'ALL');
      if (catSelect) catSelect.classList.toggle('is-active', catVal !== 'ALL');
      if (visitSelect) visitSelect.classList.toggle('is-active', visitVal !== 'ALL');

      const container = document.getElementById('historyListContainer');
      const q = (document.getElementById('historySearchInput').value || '').trim().toLowerCase();

      const scopeHistory = historyList.filter(function(song) {
        if (whoVal.indexOf('G:') === 0 && !matchHistoryGroup(song.group, whoVal.slice(2))) return false;
        if (whoVal.indexOf('A:') === 0 && !(song.type === '個人' && song.artist === whoVal.slice(2))) return false;
        if (catVal !== 'ALL' && song.subCategory !== catVal) return false;
        return true;
      });

      const filtered = scopeHistory.filter(function(song) {
      const vInfo = visitMap[getSongLogKey(song)];
      const hasVisit = Boolean(vInfo && vInfo.count > 0);
      if (visitVal === 'VISITED' && !hasVisit) return false;
      if (visitVal === 'UNVISITED') {
        if (isAlbumTrackSong(song)) return false;
        if (hasVisit) return false;
      }

      if (!q) return true;
      const hay = [song.title, song.artist, song.group, song.subCategory, song.albumName].join(' ').toLowerCase();
      return hay.includes(q);
    });

      currentFilteredHistory = filtered;

      const rand10Bar = document.getElementById('historyRandom10Bar');
      const rand10Text = document.getElementById('historyRandom10Text');
      if (rand10Bar && rand10Text) {
        const showRand10 = filtered.length > 0;
        rand10Bar.style.display = showRand10 ? 'flex' : 'none';
        if (showRand10) {
          rand10Text.textContent = '表示中の履歴：' + filtered.length + '曲';
        }
      }

      const batchBar = document.getElementById('batchUnvisitedBar');
      const batchText = document.getElementById('batchUnvisitedText');
      if (batchBar && batchText) {
        const showBatch = (visitVal === 'UNVISITED') && (filtered.length > 0);
        batchBar.style.display = showBatch ? 'flex' : 'none';
        if (showBatch) {
          batchText.textContent = '表示中の未参戦：' + filtered.length + '曲';
        }
      }

      const discCountEl = document.getElementById('histDiscoveredCount');
      const discLabelSpan = discCountEl ? discCountEl.parentElement : null;
      const unEl = document.getElementById('histUnexploredCount');
      const fillEl = document.getElementById('discoveryProgressFill');

      let scopeLabel = '';
      let barColor = '';
      if (whoVal.indexOf('G:') === 0) {
        const gName = whoVal.slice(2);
        scopeLabel = gName;
        barColor = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group[gName]) || '';
      } else if (whoVal.indexOf('A:') === 0) {
        const aName = whoVal.slice(2);
        scopeLabel = aName;
        barColor = (cachedBundle && cachedBundle.colors && cachedBundle.colors.artist[aName]) || '';
      }
      if (catVal !== 'ALL') {
        const catText = (catVal === 'オリ曲') ? 'オリジナル' : catVal;
        scopeLabel = scopeLabel ? (scopeLabel + '・' + catText) : catText;
      }

      if (!cachedBundle || !cachedBundle.songs) {
        if (discLabelSpan) {
          discLabelSpan.innerHTML = (scopeLabel ? escapeHtml(scopeLabel) + ' ' : '出会った曲 ')
            + '<strong id="histDiscoveredCount">' + scopeHistory.length + '</strong>曲';
        }
        unEl.textContent = '未遭遇 読み込み中...';
      } else {
        const masterMatched = cachedBundle.songs.filter(function(s) {
          if (whoVal.indexOf('G:') === 0 && !matchHistoryGroup(s.g, whoVal.slice(2))) return false;
          if (whoVal.indexOf('A:') === 0 && !(s.t === '個人' && s.a === whoVal.slice(2))) return false;
          if (catVal !== 'ALL' && s.c !== catVal) return false;
          return true;
        });

        const totalScope = masterMatched.length;
        const gotScope = scopeHistory.length;
        const unScope = Math.max(0, totalScope - gotScope);
        const pct = totalScope > 0 ? Math.min(100, Math.round((gotScope / totalScope) * 100)) : 0;

        if (discLabelSpan) {
          const prefix = scopeLabel ? (escapeHtml(scopeLabel) + ' ') : '出会った曲 ';
          discLabelSpan.innerHTML = prefix + '<strong id="histDiscoveredCount">' + gotScope + '</strong> / ' + totalScope + '曲';
        }
        unEl.textContent = '未遭遇 ' + unScope + '曲（発見率 ' + pct + '%）';
        fillEl.style.width = pct + '%';
        fillEl.style.background = barColor
          ? ('linear-gradient(90deg, ' + barColor + ' 0%, ' + shadeHex(barColor, -22) + ' 100%)')
          : 'linear-gradient(90deg, #ff4d8d 0%, #8b3dff 100%)';
      }

      if (filtered.length === 0) {
        container.innerHTML = historyList.length === 0
          ? '<div class="empty-note">まだ履歴がありません。<br>ガチャを回すと、出会った曲がチケット半券としてここに記録されます！</div>'
          : '<div class="empty-note">条件に一致する半券が見つかりませんでした。</div>';
        return;
      }

      const totalPages = Math.max(1, Math.ceil(filtered.length / HISTORY_PAGE_SIZE));
      if (historyCurrentPage > totalPages) historyCurrentPage = totalPages;
      if (historyCurrentPage < 1) historyCurrentPage = 1;

      const startIdx = (historyCurrentPage - 1) * HISTORY_PAGE_SIZE;
      const visibleSongs = filtered.slice(startIdx, startIdx + HISTORY_PAGE_SIZE);

      const listDiv = document.createElement('div');
      listDiv.className = 'stub-list';

      visibleSongs.forEach(function(song) {
        const displaySong = Object.assign({}, song, resolveSongColors(song));
        const songKey = getSongLogKey(displaySong);
        const originalIndex = historyList.findIndex(function(h) { return getSongLogKey(h) === songKey; });
        const serialNum = historyList.length - (originalIndex >= 0 ? originalIndex : 0);
        const stubColor = getSongMainColor(displaySong);
        const isOrig = isOriginalStyleSong(displaySong);
        const isGroupSong = displaySong.type === 'グループ';
        const encoreCount = Number(displaySong.encoreCount) || 1;
        const rankClass = encoreCount >= 3 ? ' rank-gold' : (encoreCount === 2 ? ' rank-silver' : '');

        const textCol = getContrastTextColor(stubColor);
        const isLightBg = (textCol === '#111827');

        const swipeWrap = document.createElement('div');
        swipeWrap.className = 'stub-swipe-wrap';

        const delDrawer = document.createElement('button');
        delDrawer.type = 'button';
        delDrawer.className = 'stub-delete-drawer';
        delDrawer.textContent = '削除';
        delDrawer.onclick = function(e) {
          e.stopPropagation();
          deleteHistoryStubByKey(songKey);
        };

        const stub = document.createElement('div');
        stub.className = 'stub-ticket '
          + (isOrig ? 'type-original ' : 'type-cover ')
          + (isGroupSong ? 'kind-group' : 'kind-solo')
          + rankClass;
        stub.style.setProperty('--stub-color', stubColor);
        stub.style.setProperty('--stub-text', textCol);
        stub.style.setProperty('--stub-subtext', isLightBg ? 'rgba(17, 24, 39, 0.8)' : 'rgba(248, 250, 252, 0.88)');
        stub.style.setProperty('--stub-border', isLightBg ? 'rgba(17, 24, 39, 0.35)' : 'rgba(255, 255, 255, 0.45)');
        stub.style.setProperty('--stub-inner-frame', isLightBg ? 'rgba(17, 24, 39, 0.28)' : 'rgba(255, 255, 255, 0.42)');
        stub.style.setProperty('--stub-chip-bg', isLightBg ? 'rgba(17, 24, 39, 0.12)' : 'rgba(0, 0, 0, 0.25)');
        stub.style.setProperty('--stub-band', isLightBg ? 'rgba(17, 24, 39, 0.24)' : 'rgba(0, 0, 0, 0.28)');
        stub.style.setProperty('--stub-pattern', isLightBg ? 'rgba(17, 24, 39, 0.08)' : 'rgba(255, 255, 255, 0.14)');

        let startX = 0;
        let startY = 0;
        let currentDx = 0;
        let wasOpenOnStart = false;
        let movedHorizontally = false;

        stub.addEventListener('touchstart', function(e) {
          if (!e.touches || e.touches.length === 0) return;
          const t = e.touches[0];
          startX = t.clientX;
          startY = t.clientY;
          currentDx = 0;
          movedHorizontally = false;
          wasOpenOnStart = swipeWrap.classList.contains('is-open');

          listDiv.querySelectorAll('.stub-swipe-wrap.is-open').forEach(function(other) {
            if (other !== swipeWrap) other.classList.remove('is-open');
          });
          swipeWrap.classList.add('is-swiping');
        }, { passive: true });

        stub.addEventListener('touchmove', function(e) {
          if (!e.touches || e.touches.length === 0) return;
          const t = e.touches[0];
          const dx = t.clientX - startX;
          const dy = t.clientY - startY;

          if (!movedHorizontally && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
            movedHorizontally = true;
          }
          if (!movedHorizontally) return;

          const base = wasOpenOnStart ? -76 : 0;
          currentDx = Math.max(-88, Math.min(0, base + dx));
          stub.style.transform = 'translateX(' + currentDx + 'px)';
        }, { passive: true });

        stub.addEventListener('touchend', function() {
          swipeWrap.classList.remove('is-swiping');
          stub.style.transform = '';
          if (movedHorizontally) {
            const shouldOpen = currentDx <= -36;
            swipeWrap.classList.toggle('is-open', shouldOpen);
          }
        });

        stub.onclick = function() {
          if (movedHorizontally) {
            movedHorizontally = false;
            return;
          }
          if (swipeWrap.classList.contains('is-open')) {
            swipeWrap.classList.remove('is-open');
            return;
          }
          openSongResult(displaySong, false, false, encoreCount);
        };

        const mainCol = document.createElement('div');
        mainCol.className = 'stub-main-col';

        const headLine = document.createElement('div');
        headLine.className = 'stub-header-line';

        const noSpan = document.createElement('span');
        noSpan.className = 'stub-no';
        noSpan.textContent = 'NO.' + String(serialNum).padStart(3, '0');

        headLine.appendChild(noSpan);

        if (encoreCount >= 2) {
          const rankBadge = document.createElement('span');
          rankBadge.className = 'stub-rank-badge ' + (encoreCount >= 3 ? 'gold' : 'silver');
          rankBadge.textContent = '×' + encoreCount;
          headLine.appendChild(rankBadge);
        }

        const catTag = document.createElement('span');
        catTag.className = 'stub-cat-tag' + (isOrig ? ' is-orig' : '');
        catTag.textContent = isOrig ? 'ORIGINAL' : 'COVER';
        headLine.appendChild(catTag);

        const titleEl = document.createElement('div');
        titleEl.className = 'stub-song-title';
        titleEl.textContent = displaySong.title;

        const artistEl = document.createElement('div');
        artistEl.className = 'stub-artist-line';
        artistEl.textContent = isGroupSong ? displaySong.group : (displaySong.artist + ' / ' + displaySong.group);

        const datesRow = document.createElement('div');
        datesRow.className = 'stub-dates-row';

        if (displaySong.postedAt) {
          const postedChip = document.createElement('span');
          postedChip.className = 'stub-date-chip';
          postedChip.innerHTML = '<span class="stub-date-label">POSTED</span> ' + escapeHtml(displaySong.postedAt);
          datesRow.appendChild(postedChip);
        }

        if (displaySong.tornAt) {
          const tornChip = document.createElement('span');
          tornChip.className = 'stub-date-chip';
          tornChip.innerHTML = '<span class="stub-date-label">TORN</span> ' + escapeHtml(displaySong.tornAt);
          datesRow.appendChild(tornChip);
        }

        mainCol.appendChild(headLine);
        mainCol.appendChild(titleEl);
        mainCol.appendChild(artistEl);
        if (datesRow.childNodes.length > 0) {
          mainCol.appendChild(datesRow);
        }

        const visitInfo = visitMap[songKey];
        if (visitInfo && visitInfo.count > 0) {
          const pm = document.createElement('div');
          const isVip = visitInfo.count >= 5;
          pm.className = 'postmark-stamp' + (isVip ? ' is-vip' : '');

          const pmInk = isVip
            ? (isLightBg ? '#92400e' : '#fde047')
            : (isLightBg ? 'rgba(17, 24, 39, 0.85)' : 'rgba(255, 255, 255, 0.92)');
          const pmBg = isLightBg ? 'rgba(255, 255, 255, 0.35)' : 'rgba(15, 23, 42, 0.42)';
          pm.style.setProperty('--pm-ink', pmInk);
          pm.style.setProperty('--pm-bg', pmBg);

          const pmTop = document.createElement('div');
          pmTop.className = 'postmark-top';
          pmTop.textContent = isVip ? 'VIP PASS' : 'ATTENDED';

          const pmDate = document.createElement('div');
          pmDate.className = 'postmark-date';
          pmDate.textContent = visitInfo.lastDate || '';

          const pmCount = document.createElement('div');
          pmCount.className = 'postmark-count';
          pmCount.textContent = visitInfo.count > 1 ? ('×' + visitInfo.count + ' PLAYS') : 'VERIFIED';

          pm.appendChild(pmTop);
          pm.appendChild(pmDate);
          pm.appendChild(pmCount);
          stub.appendChild(pm);
        }

        const rightCol = document.createElement('div');
        rightCol.className = 'stub-right-col';

        const ytUrl = isAlbumTrackSong(displaySong)
          ? (
              String(displaySong.youtubeMusicUrl || displaySong.ym || '').trim() ||
              String(displaySong.spotifyUrl || displaySong.sp || '').trim() ||
              String(displaySong.appleMusicUrl || displaySong.am || '').trim() ||
              String(displaySong.amazonMusicUrl || displaySong.az || '').trim() ||
              (displaySong.videoId ? ('https://www.youtube.com/watch?v=' + displaySong.videoId) : '')
            )
          : (
              displaySong.videoId
                ? ('https://www.youtube.com/watch?v=' + displaySong.videoId)
                : (
                    String(displaySong.youtubeMusicUrl || displaySong.ym || '').trim() ||
                    String(displaySong.spotifyUrl || displaySong.sp || '').trim() ||
                    String(displaySong.appleMusicUrl || displaySong.am || '').trim() ||
                    String(displaySong.amazonMusicUrl || displaySong.az || '').trim() ||
                    ''
                  )
            );

        if (ytUrl) {
          const ytBtn = document.createElement('a');
          ytBtn.className = 'icon-mini-btn yt-jump';
          ytBtn.href = ytUrl;
          ytBtn.target = '_blank';
          ytBtn.rel = 'noopener';
          ytBtn.title = '聴く（スタンプ更新）';
          ytBtn.textContent = '▶';
          ytBtn.onclick = function(e) {
            e.stopPropagation();
            recordSongVisit(displaySong);
          };
          rightCol.appendChild(ytBtn);
        }

        const isTop = topFavorite && getSongLogKey(topFavorite) === songKey;
        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'icon-mini-btn' + (isTop ? ' is-star' : '');
        starBtn.title = 'トップの1番お気に入りに設定';
        starBtn.textContent = isTop ? '★' : '☆';
        starBtn.onclick = function(e) {
          e.stopPropagation();
          setTopFavorite(displaySong);
          renderHistoryPage();
        };

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'icon-mini-btn';
        addBtn.title = 'セトリに追加';
        addBtn.textContent = '+';
        addBtn.onclick = function(e) {
          e.stopPropagation();
          openAddToSetlistModal(displaySong);
        };

        rightCol.appendChild(starBtn);
        rightCol.appendChild(addBtn);

        stub.appendChild(mainCol);
        stub.appendChild(rightCol);

        if (encoreCount >= 2) {
          const shineEl = document.createElement('span');
          shineEl.className = 'stub-shine-sweep';
          shineEl.setAttribute('aria-hidden', 'true');
          stub.appendChild(shineEl);
        }

        swipeWrap.appendChild(delDrawer);
        swipeWrap.appendChild(stub);
        listDiv.appendChild(swipeWrap);
      });

      container.innerHTML = '';
      container.appendChild(listDiv);

      if (totalPages > 1) {
        const navBar = document.createElement('div');
        navBar.className = 'history-pagination-bar';

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'ghost-btn';
        prevBtn.textContent = '◀ 前へ';
        prevBtn.disabled = (historyCurrentPage <= 1);
        prevBtn.onclick = function() { changeHistoryPage(-1, totalPages); };

        const indicator = document.createElement('div');
        indicator.className = 'history-page-indicator';
        indicator.textContent = historyCurrentPage + ' / ' + totalPages + ' ページ（全' + filtered.length + '件）';

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'ghost-btn';
        nextBtn.textContent = '次へ ▶';
        nextBtn.disabled = (historyCurrentPage >= totalPages);
        nextBtn.onclick = function() { changeHistoryPage(1, totalPages); };

        navBar.appendChild(prevBtn);
        navBar.appendChild(indicator);
        navBar.appendChild(nextBtn);
        container.appendChild(navBar);
      }
    }

    /* =========================================================
       ログアルバム＆スタンプ判定ロジック
    ========================================================= */
    function getAlbumStatsSnapshot() {
      const seenSet = getHistoryIdSet();
      const allSongs = (cachedBundle && cachedBundle.songs) ? cachedBundle.songs : [];
      const discoveredCount = historyList.length;
      const origCount = historyList.filter(function(s) { return s.subCategory === 'オリ曲'; }).length;
      const coverCount = historyList.filter(function(s) { return s.subCategory === '歌ってみた'; }).length;
      const visitedKeys = Object.keys(visitMap).filter(function(k) { return visitMap[k] && visitMap[k].count > 0; });
      const attendedSongsCount = visitedKeys.length;
      const vipSongsCount = visitedKeys.filter(function(k) { return visitMap[k].count >= 5; }).length;
      const totalPlaysCount = visitedKeys.reduce(function(acc, k) { return acc + (visitMap[k].count || 0); }, 0);

      const groupStats = {};
      ALBUM_GROUPS.forEach(function(g) {
        const masterG = allSongs.filter(function(s) { return matchHistoryGroup(s.g, g); });
        const histG = historyList.filter(function(s) { return matchHistoryGroup(s.group, g); });
        const origG = histG.filter(function(s) { return s.subCategory === 'オリ曲'; }).length;
        const coverG = histG.filter(function(s) { return s.subCategory === '歌ってみた'; }).length;
        let topSong = null;
        let topPlays = 0;
        histG.forEach(function(s) {
          const p = (visitMap[getSongLogKey(s)] && visitMap[getSongLogKey(s)].count) || 0;
          if (p > topPlays) {
            topPlays = p;
            topSong = s;
          }
        });
        groupStats[g] = {
          totalMaster: masterG.length,
          discovered: histG.length,
          orig: origG,
          cover: coverG,
          topSong: topSong,
          topPlays: topPlays
        };
      });

      const creatorMap = {};
      allSongs.forEach(function(s) {
        if (s.t !== '個人' || !s.a || /[&＆、,×]/.test(s.a)) return;
        if (!creatorMap[s.a]) {
          creatorMap[s.a] = { name: s.a, group: s.g, totalMaster: 0, discovered: 0 };
        }
        creatorMap[s.a].totalMaster += 1;
        if (seenSet.has(getSongLogKey(s))) creatorMap[s.a].discovered += 1;
      });
      const creatorList = Object.values(creatorMap);

      const allGroupsCleared = ALBUM_GROUPS.every(function(g) { return groupStats[g].discovered >= 1; });
      const allCreatorsCleared = creatorList.length > 0 && creatorList.every(function(c) { return c.discovered >= 1; });

      return {
        totalMaster: allSongs.length,
        discoveredCount: discoveredCount,
        totalDraws: Math.max(totalDrawsCount, discoveredCount),
        origCount: origCount,
        coverCount: coverCount,
        attendedSongsCount: attendedSongsCount,
        vipSongsCount: vipSongsCount,
        totalPlaysCount: totalPlaysCount,
        groupStats: groupStats,
        creatorList: creatorList,
        allGroupsCleared: allGroupsCleared,
        allCreatorsCleared: allCreatorsCleared
      };
    }

    function buildAllStampDefinitions(st) {
      const list = [];
      [1, 10, 50, 100, 300, 500, 1000].forEach(function(n) {
        list.push({
          id: 'disc_' + n,
          label: n === 1 ? 'FIRST TICKET' : (n + ' SONGS'),
          title: n === 1 ? '初チケット獲得' : ('出会い ' + n + '曲達成'),
          desc: '累計 ' + n + ' 曲と出会う',
          unlocked: st.discoveredCount >= n,
          accent: '#ff4d8d'
        });
      });
      [10, 50, 100, 300].forEach(function(n) {
        list.push({
          id: 'orig_' + n,
          label: 'ORIG ' + n,
          title: 'オリジナル ' + n + '曲',
          desc: 'オリ曲に ' + n + '曲出会う',
          unlocked: st.origCount >= n,
          accent: '#ffd000'
        });
      });
      [10, 50, 100, 300].forEach(function(n) {
        list.push({
          id: 'cov_' + n,
          label: 'COVER ' + n,
          title: '歌ってみた ' + n + '曲',
          desc: '歌ってみたに ' + n + '曲出会う',
          unlocked: st.coverCount >= n,
          accent: '#cbd5e1'
        });
      });
      [1, 10, 50, 100].forEach(function(n) {
        list.push({
          id: 'att_' + n,
          label: 'LIVE ' + n,
          title: 'ライブ参戦 ' + n + '曲',
          desc: 'YouTubeで ' + n + '曲聴く',
          unlocked: st.attendedSongsCount >= n,
          accent: '#38bdf8'
        });
      });
      [1, 5, 10].forEach(function(n) {
        list.push({
          id: 'vip_' + n,
          label: 'VIP ×' + n,
          title: 'VIPパス ' + n + '曲獲得',
          desc: '5回以上再生の曲を ' + n + '曲作る',
          unlocked: st.vipSongsCount >= n,
          accent: '#facc15'
        });
      });

      list.push({
        id: 'comp_all_groups',
        label: 'ALL GROUPS',
        title: '全7グループ制覇',
        desc: '全グループで1曲以上出会う',
        unlocked: st.allGroupsCleared,
        accent: '#a78bfa'
      });
      list.push({
        id: 'comp_all_creators',
        label: 'ALL STARS',
        title: '全クリエイター制覇',
        desc: '全個人クリエイターで1曲以上出会う',
        unlocked: st.allCreatorsCleared,
        accent: '#f472b6'
      });

      ALBUM_GROUPS.forEach(function(g) {
        const gs = st.groupStats[g];
        const gCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group[g]) || '#ff4d8d';
        const safeCol = isDarkColor(gCol) ? '#e2e8f0' : gCol;
        [10, 30, 50, 100].forEach(function(n) {
          list.push({
            id: 'grp_' + g + '_' + n,
            label: n + ' TRACKS',
            title: g + ' ' + n + '曲',
            desc: g + 'の曲に' + n + '曲出会う',
            unlocked: gs.discovered >= n,
            accent: safeCol
          });
        });
        list.push({
          id: 'grp_' + g + '_comp',
          label: 'COMPLETE',
          title: g + ' 全曲制覇',
          desc: '収録全曲と出会う',
          unlocked: gs.totalMaster > 0 && gs.discovered >= gs.totalMaster,
          accent: '#ffd000'
        });
      });

      return list;
    }

    function computeUnlockedStampIds() {
      const st = getAlbumStatsSnapshot();
      return buildAllStampDefinitions(st).filter(function(s) { return s.unlocked; });
    }

    function getAlbumPagesList() {
      const pages = [
        { id: 'overall', title: 'P.01 全体ログ＆スタンプ' },
        { id: 'complete', title: 'P.02 コンプリート図鑑' }
      ];
      ALBUM_GROUPS.forEach(function(g, idx) {
        pages.push({ id: 'group:' + g, title: 'P.' + String(idx + 3).padStart(2, '0') + ' ' + g });
      });
      pages.push({ id: 'creators', title: 'P.10 個人クリエイターログ' });
      pages.push({ id: 'albums', title: 'P.11 アルバム収録順' });
      return pages;
    }

    function setCreatorAlbumFilter(val) {
      creatorAlbumFilter = val;
      renderAlbumPage();
    }

    function turnAlbumPage(delta) {
      const pages = getAlbumPagesList();
      const len = pages.length;
      currentAlbumPageIndex = ((currentAlbumPageIndex + delta) % len + len) % len;
      renderAlbumPage();
    }

    function jumpAlbumPage(idxStr) {
      currentAlbumPageIndex = Number(idxStr) || 0;
      renderAlbumPage();
    }

    function togglePinCreator(name) {
      if (pinnedCreators.indexOf(name) !== -1) {
        pinnedCreators = pinnedCreators.filter(function(n) { return n !== name; });
      } else {
        pinnedCreators.unshift(name);
      }
      saveJson(PINNED_CREATORS_KEY, pinnedCreators);
      renderAlbumPage();
    }

    function renderAlbumPage() {
      const pages = getAlbumPagesList();
      if (currentAlbumPageIndex >= pages.length) currentAlbumPageIndex = 0;

      const sel = document.getElementById('albumPageSelect');
      if (sel) {
        sel.innerHTML = '';
        pages.forEach(function(p, idx) {
          const opt = document.createElement('option');
          opt.value = String(idx);
          opt.textContent = p.title;
          if (idx === currentAlbumPageIndex) opt.selected = true;
          sel.appendChild(opt);
        });
      }
      document.getElementById('albumPrevBtn').disabled = false;
      document.getElementById('albumNextBtn').disabled = false;

      const body = document.getElementById('albumPageBody');
      const st = getAlbumStatsSnapshot();
      const allStamps = buildAllStampDefinitions(st);
      const page = pages[currentAlbumPageIndex];

      if (page.id === 'overall') {
        const pageStamps = allStamps.filter(function(s) {
          return s.id.indexOf('disc_') === 0 || s.id.indexOf('orig_') === 0 || s.id.indexOf('cov_') === 0 || s.id.indexOf('att_') === 0 || s.id.indexOf('vip_') === 0;
        });
        const unlocked = pageStamps.filter(function(s) { return s.unlocked; }).length;
        const pct = st.totalMaster > 0 ? Math.round((st.discoveredCount / st.totalMaster) * 100) : 0;

        body.innerHTML = `
          <div class="album-page-card" style="--album-accent:#ff4d8d;">
            <div class="album-page-header">
              <div>
                <div class="album-page-no">PAGE 01 // OVERALL LOG</div>
                <div class="album-page-heading">全体の記録＆スタンプ</div>
              </div>
              <div class="album-stamp-counter">スタンプ ${unlocked} / ${pageStamps.length}</div>
            </div>
            <div class="album-stat-grid">
              <div class="album-stat-box"><div class="album-stat-val">${st.totalDraws}回</div><div class="album-stat-lbl">累計ガチャ回数</div></div>
              <div class="album-stat-box"><div class="album-stat-val">${st.discoveredCount}曲 (${pct}%)</div><div class="album-stat-lbl">出会った曲数</div></div>
              <div class="album-stat-box"><div class="album-stat-val">${st.totalPlaysCount}回</div><div class="album-stat-lbl">累計参戦再生</div></div>
            </div>
            <div class="album-stat-grid">
              <div class="album-stat-box"><div class="album-stat-val">${st.origCount}曲</div><div class="album-stat-lbl">オリジナル発見</div></div>
              <div class="album-stat-box"><div class="album-stat-val">${st.coverCount}曲</div><div class="album-stat-lbl">歌ってみた発見</div></div>
              <div class="album-stat-box"><div class="album-stat-val">${st.vipSongsCount}曲</div><div class="album-stat-lbl">VIPパス(5回↑)</div></div>
            </div>
            ${renderStampGridHtml(pageStamps)}
          </div>
        `;
      } else if (page.id === 'complete') {
        const compStamps = allStamps.filter(function(s) {
          return s.id.indexOf('comp_') === 0 || s.id.indexOf('_comp') !== -1;
        });
        const unlocked = compStamps.filter(function(s) { return s.unlocked; }).length;

        let barsHtml = '';
        ALBUM_GROUPS.forEach(function(g) {
          const gs = st.groupStats[g];
          const gPct = gs.totalMaster > 0 ? Math.min(100, Math.round((gs.discovered / gs.totalMaster) * 100)) : 0;
          const gCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group[g]) || '#ff4d8d';
          const barCol = isDarkColor(gCol) ? '#e2e8f0' : gCol;
          barsHtml += `
            <div class="comp-row">
              <div class="comp-row-top">
                <span>${escapeHtml(g)}</span>
                <span>${gs.discovered} / ${gs.totalMaster}曲 (${gPct}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${gPct}%; background:${barCol};"></div>
              </div>
            </div>
          `;
        });

        body.innerHTML = `
          <div class="album-page-card" style="--album-accent:#a78bfa;">
            <div class="album-page-header">
              <div>
                <div class="album-page-no">PAGE 02 // COMPLETE COLLECTION</div>
                <div class="album-page-heading">コンプリート進捗＆制覇スタンプ</div>
              </div>
              <div class="album-stamp-counter">制覇 ${unlocked} / ${compStamps.length}</div>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">${barsHtml}</div>
            ${renderStampGridHtml(compStamps)}
          </div>
        `;
      } else if (page.id.indexOf('group:') === 0) {
        const gName = page.id.slice(6);
        const gs = st.groupStats[gName];
        const rawCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group[gName]) || '#ff4d8d';
        const accentCol = isDarkColor(rawCol) ? '#e2e8f0' : rawCol;
        const gPct = gs.totalMaster > 0 ? Math.round((gs.discovered / gs.totalMaster) * 100) : 0;
        const pageStamps = allStamps.filter(function(s) { return s.id.indexOf('grp_' + gName + '_') === 0; });
        const unlocked = pageStamps.filter(function(s) { return s.unlocked; }).length;
        const topSongHtml = gs.topSong
          ? `<div class="comp-row"><div class="section-sub">このグループで一番聴いた曲（${gs.topPlays}回参戦）</div><div style="font-size:0.86rem; font-weight:700;">${escapeHtml(gs.topSong.title)}</div></div>`
          : '';

        body.innerHTML = `
          <div class="album-page-card" style="--album-accent:${accentCol};">
            <div class="album-page-header">
              <div>
                <div class="album-page-no">GROUP ARCHIVE LOG</div>
                <div class="album-page-heading">${escapeHtml(gName)}</div>
              </div>
              <div class="album-stamp-counter">スタンプ ${unlocked} / ${pageStamps.length}</div>
            </div>
            <div class="album-stat-grid">
              <div class="album-stat-box"><div class="album-stat-val">${gs.discovered} / ${gs.totalMaster}</div><div class="album-stat-lbl">発見曲数 (${gPct}%)</div></div>
              <div class="album-stat-box"><div class="album-stat-val">${gs.orig}曲</div><div class="album-stat-lbl">オリジナル</div></div>
              <div class="album-stat-box"><div class="album-stat-val">${gs.cover}曲</div><div class="album-stat-lbl">歌ってみた</div></div>
            </div>
            ${topSongHtml}
            ${renderStampGridHtml(pageStamps)}
          </div>
        `;
      } else if (page.id === 'creators') {
        const shortGroupLabels = {
          'すとぷり': 'すとぷり',
          '騎士X - Knight X -': '騎士X',
          'AMPTAKxCOLORS': 'AMPTAK',
          'Meteorites': 'めておら',
          'すにすて': 'すにすて',
          'とぅるりぷ': 'とぅるりぷ',
          'BOYS': 'BOYS'
        };

      

        let chipsHtml = `<button type="button" class="creator-chip ${creatorAlbumFilter === 'ALL' ? 'active' : ''}" onclick="setCreatorAlbumFilter('ALL')">すべて (${st.creatorList.length})</button>`;
        chipsHtml += `<button type="button" class="creator-chip ${creatorAlbumFilter === 'PINNED' ? 'active' : ''}" style="--chip-col:#ffd000;" onclick="setCreatorAlbumFilter('PINNED')">★ ピン留め (${pinnedCreators.length})</button>`;
        ALBUM_GROUPS.forEach(function(g) {
          const gCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.group[g]) || '#38bdf8';
          const chipCol = isDarkColor(gCol) ? '#e2e8f0' : gCol;
          const isAct = creatorAlbumFilter === ('G:' + g);
          chipsHtml += `<button type="button" class="creator-chip ${isAct ? 'active' : ''}" style="--chip-col:${chipCol};" onclick="setCreatorAlbumFilter('G:${escapeHtml(g)}')">${escapeHtml(shortGroupLabels[g] || g)}</button>`;
        });

        const filteredCreators = st.creatorList.filter(function(c) {
          if (creatorAlbumFilter === 'PINNED') return pinnedCreators.indexOf(c.name) !== -1;
          if (creatorAlbumFilter.indexOf('G:') === 0) return matchHistoryGroup(c.group, creatorAlbumFilter.slice(2));
          return true;
        });

        const sortedCreators = filteredCreators.slice().sort(function(a, b) {
          const pinA = pinnedCreators.indexOf(a.name) !== -1 ? 1 : 0;
          const pinB = pinnedCreators.indexOf(b.name) !== -1 ? 1 : 0;
          if (pinA !== pinB) return pinB - pinA;
          const idxA = CREATOR_DISPLAY_ORDER.indexOf(a.name);
          const idxB = CREATOR_DISPLAY_ORDER.indexOf(b.name);
          const orderA = idxA === -1 ? 999 : idxA;
          const orderB = idxB === -1 ? 999 : idxB;
          return orderA - orderB;
        });

        let cardsHtml = '';
        sortedCreators.forEach(function(c) {
          const isPinned = pinnedCreators.indexOf(c.name) !== -1;
          const cPct = c.totalMaster > 0 ? Math.min(100, Math.round((c.discovered / c.totalMaster) * 100)) : 0;
          const cCol = (cachedBundle && cachedBundle.colors && cachedBundle.colors.artist[c.name]) || '#38bdf8';
          const grpShort = shortGroupLabels[c.group] || c.group || '';
          const compMark = (c.totalMaster > 0 && c.discovered >= c.totalMaster) ? ' ★制覇' : '';

          cardsHtml += `
            <div class="creator-card ${isPinned ? 'is-pinned' : ''}" style="--c-accent:${cCol};">
              <div class="creator-card-top">
                <div class="creator-name-wrap">
                  <span class="creator-dot" style="background:${cCol}; box-shadow:0 0 6px ${cCol}, 0 0 0 1px rgba(255,255,255,0.22);"></span>
                  <span class="creator-name-txt">${escapeHtml(c.name)}</span>
                </div>
                <button type="button" class="icon-mini-btn ${isPinned ? 'is-star' : ''}" style="width:24px; height:24px; font-size:0.72rem; flex-shrink:0;" onclick="togglePinCreator('${escapeHtml(c.name)}')" title="上部に固定">${isPinned ? '★' : '☆'}</button>
              </div>
              <div class="creator-card-sub">
                <span class="creator-group-tag">${escapeHtml(grpShort)}</span>
                <span style="font-weight:700; color:#e2e8f0;">${c.discovered}/${c.totalMaster} (${cPct}%)${compMark}</span>
              </div>
              <div class="progress-track" style="height:6px;">
                <div class="progress-fill" style="width:${cPct}%; background:${cCol};"></div>
              </div>
            </div>
          `;
        });

        body.innerHTML = `
          <div class="album-page-card" style="--album-accent:#38bdf8;">
            <div class="album-page-header">
              <div>
                <div class="album-page-no">PAGE 10 // CREATOR LOG</div>
                <div class="album-page-heading">個人クリエイター別記録</div>
              </div>
              <div class="album-stamp-counter">☆で上部に固定</div>
            </div>
            <div class="creator-filter-chips">${chipsHtml}</div>
            <div class="creator-cards-grid">${cardsHtml || '<div class="empty-note" style="grid-column:1/-1;">該当するクリエイターがいません</div>'}</div>
          </div>
        `;
      }

      else if (page.id === 'albums') {
        const allSongs = (cachedBundle && Array.isArray(cachedBundle.songs)) ? cachedBundle.songs : [];
        const albumMap = {};
        const albumOrder = [];
        allSongs.forEach(function(s) {
          if (!isAlbumTrackSong(s)) return;
          const alName = String(s.al || s.mCol || '').trim();
          if (!alName) return;
          if (!albumMap[alName]) {
            albumMap[alName] = [];
            albumOrder.push(alName);
          }
          albumMap[alName].push(s);
        });

        const currentAlbum = (window._selectedAlbumColName && albumMap[window._selectedAlbumColName])
          ? window._selectedAlbumColName
          : (albumOrder[0] || '');
        window._selectedAlbumColName = currentAlbum;

        const tracks = currentAlbum ? (albumMap[currentAlbum] || []) : [];
        const seenSet = getHistoryIdSet();
        const gotCount = tracks.filter(function(s) { return seenSet.has(getSongLogKey(s)); }).length;

        let optionsHtml = '';
        albumOrder.forEach(function(name) {
          const isSel = name === currentAlbum ? ' selected' : '';
          optionsHtml += '<option value="' + escapeHtml(name) + '"' + isSel + '>'
            + escapeHtml(name) + '（全' + albumMap[name].length + '曲）</option>';
        });

        body.innerHTML = `
          <div class="album-page-card" style="--album-accent:#fde047;">
            <div class="album-page-header">
              <div>
                <div class="album-page-no">PAGE 11 // ALBUM TRACKLIST</div>
                <div class="album-page-heading">アルバム収録順コレクション</div>
              </div>
              <div class="album-stamp-counter">入手 ${gotCount} / ${tracks.length}曲</div>
            </div>
            <select id="albumColSelect" class="hist-filter-select" onchange="window._selectedAlbumColName=this.value; renderAlbumPage();">
              ${optionsHtml || '<option value="">アルバムデータがありません</option>'}
            </select>
            <div id="albumColTracksContainer"></div>
          </div>
        `;

        const container = document.getElementById('albumColTracksContainer');
        if (!container) return;

        if (albumOrder.length === 0) {
          container.innerHTML = '<div class="empty-note">アルバム収録曲が見つかりませんでした。</div>';
          return;
        }

        const listDiv = document.createElement('div');
        listDiv.className = 'track-list';

        tracks.forEach(function(s, idx) {
          const sKey = getSongLogKey(s);
          const isDiscovered = seenSet.has(sKey);
          const gColor = (cachedBundle.colors && cachedBundle.colors.group[s.g]) || '#64748b';
          const aColor = (cachedBundle.colors && cachedBundle.colors.artist[s.a]) || gColor;
          const mainHex = (s.t === 'グループ') ? gColor : aColor;

          const item = document.createElement('div');
          item.className = 'track-item album-col-item' + (isDiscovered ? '' : ' is-locked');
          item.style.setProperty('--item-color', isDiscovered ? mainHex : '#475569');

          const num = document.createElement('div');
          num.className = 'track-num';
          num.textContent = 'M' + String(idx + 1).padStart(2, '0');

          const info = document.createElement('div');
          info.className = 'track-info';

          const meta = document.createElement('div');
          meta.className = 'track-meta';
          const singer = (s.t === 'グループ') ? s.g : (s.a + '（' + s.g + '）');
          meta.textContent = isDiscovered ? singer : 'LOCKED（ガチャで解放）';

          const title = document.createElement('div');
          title.className = 'track-title';
          title.textContent = isDiscovered ? s.n : '？？？';

          info.appendChild(meta);
          info.appendChild(title);

          if (isDiscovered) {
            item.onclick = function() {
              const histMatch = historyList.find(function(h) { return getSongLogKey(h) === sKey; });
              const enc = (histMatch && histMatch.encoreCount) || 1;
              openSongResult({
                id: s.id || '',
                postedAt: s.d,
                group: s.g,
                artist: s.a,
                type: s.t,
                title: s.n,
                videoId: s.v,
                subCategory: s.c,
                spotifyUrl: s.sp || '',
                appleMusicUrl: s.am || '',
                youtubeMusicUrl: s.ym || '',
                amazonMusicUrl: s.az || '',
                jacketUrl: s.j || '',
                albumName: s.al || '',
                mCol: s.mCol || '',
                isAlbum: true,
                groupColor: gColor,
                artistColor: aColor
              }, false, false, enc);
            };
          }

          const badge = document.createElement('div');
          badge.className = 'album-col-status ' + (isDiscovered ? 'got' : 'lock');
          badge.textContent = isDiscovered ? '所持' : '未入手';

          item.appendChild(num);
          item.appendChild(info);
          item.appendChild(badge);
          listDiv.appendChild(item);
        });

        container.innerHTML = '';
        container.appendChild(listDiv);
      }
    }

    function renderStampGridHtml(stamps) {
      let html = '<div class="stamp-grid">';
      stamps.forEach(function(s) {
        html += `
          <div class="stamp-badge-card ${s.unlocked ? 'unlocked' : ''}" style="--stamp-accent:${s.accent};">
            <div class="stamp-seal">${s.unlocked ? escapeHtml(s.label) : 'LOCK'}</div>
            <div class="stamp-name">${escapeHtml(s.title)}</div>
            <div class="stamp-desc">${escapeHtml(s.desc)}</div>
          </div>
        `;
      });
      html += '</div>';
      return html;
    }

    function setTopFavorite(song) {
      const key = getSongLogKey(song);
      if (topFavorite && getSongLogKey(topFavorite) === key) {
        topFavorite = null;
        showToast('1番お気に入りを解除しました');
      } else {
        topFavorite = song;
        showToast('トップの1番お気に入りに設定しました');
      }
      saveJson(TOP_FAV_KEY, topFavorite);
      renderTopFavoriteCard();
      updateResultTopFavBtn();
    }

    function toggleCurrentAsTopFavorite() {
      if (!currentSong) return;
      setTopFavorite(currentSong);
    }

    function updateResultTopFavBtn() {
      const btn = document.getElementById('resultTopFavBtn');
      if (!currentSong) return;
      const isTop = topFavorite && getSongLogKey(topFavorite) === getSongLogKey(currentSong);
      btn.classList.toggle('is-active', Boolean(isTop));
      btn.textContent = isTop ? '1番お気に入り中' : '1番お気に入り';
    }

    /* モーダル制御・絞り込み・セトリ・シェア */
    function openModal(id) { document.getElementById(id).classList.add('open'); }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }
    function closeModalOnBackdrop(event, id) { if (event.target.id === id) closeModal(id); }

    function getSelectedModalGroups() {
      const wrap = document.getElementById('modalGroupChips');
      if (!wrap) return [];
      return Array.from(wrap.querySelectorAll('.filter-group-chip.selected'))
        .map(function(btn) { return btn.getAttribute('data-group'); })
        .filter(Boolean);
    }

    function syncModalGroupChips(groups) {
      const wrap = document.getElementById('modalGroupChips');
      if (!wrap) return;
      const list = Array.isArray(groups) ? groups : [];
      wrap.querySelectorAll('.filter-group-chip').forEach(function(btn) {
        const g = btn.getAttribute('data-group');
        const active = list.indexOf(g) !== -1;
        btn.classList.toggle('selected', active);
        const baseLabel = btn.getAttribute('data-label') || btn.textContent.replace(/^✓\s*/, '');
        btn.setAttribute('data-label', baseLabel);
        btn.textContent = (active ? '✓ ' : '') + baseLabel;
      });
    }

    function toggleModalGroupChip(btn) {
      if (!btn) return;
      btn.classList.toggle('selected');
      syncModalGroupChips(getSelectedModalGroups());
      updateFilterPreviewCount();
    }

    function clearModalGroupChips() {
      syncModalGroupChips([]);
      updateFilterPreviewCount();
    }

    function openFilterModal() {
      syncModalGroupChips(filterState.groups || []);
      document.getElementById('modalCategorySelect').value = filterState.category;
      document.getElementById('modalUnexploredCheck').checked = filterState.unexploredOnly;
      updateFilterPreviewCount();
      openModal('filterModal');
    }

    function updateFilterPreviewCount() {
      const preview = document.getElementById('filterPreviewText');
      if (!cachedBundle || !cachedBundle.songs) {
        preview.textContent = '楽曲データを読み込み中...';
        return;
      }
      const tempState = {
        groups: getSelectedModalGroups(),
        category: document.getElementById('modalCategorySelect').value,
        unexploredOnly: document.getElementById('modalUnexploredCheck').checked
      };
      const count = getFilteredCandidates(tempState).length;
      preview.textContent = count > 0
        ? 'この条件の対象楽曲：' + count + '曲'
        : 'この条件に当てはまる曲はすべて出会いました！';
    }

    function applyFilter() {
      filterState.groups = getSelectedModalGroups();
      filterState.category = document.getElementById('modalCategorySelect').value;
      filterState.unexploredOnly = document.getElementById('modalUnexploredCheck').checked;
      closeModal('filterModal');
      renderStage();
    }

    function resetFilterFromModal() {
      syncModalGroupChips([]);
      document.getElementById('modalCategorySelect').value = 'ALL';
      document.getElementById('modalUnexploredCheck').checked = false;
      updateFilterPreviewCount();
    }

    function resetFilter() {
      filterState = { groups: [], category: 'ALL', unexploredOnly: false };
      renderStage();
      showToast('絞り込みを解除しました');
    }

    function openAddToSetlistModal(song) {
      if (!song) return;
      pickerTargetSong = song;
      document.getElementById('pickerSongTitle').textContent = '曲：' + song.title;
      renderSetlistPicker();
      openModal('addToSetlistModal');
    }

    function renderSetlistPicker() {
      const listEl = document.getElementById('setlistPickerList');
      listEl.innerHTML = '';
      const targetKey = getSongLogKey(pickerTargetSong);

      setlists.forEach(function(sl) {
        const exists = sl.songs.some(function(s) { return getSongLogKey(s) === targetKey; });
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'picker-item' + (exists ? ' in-list' : '');
        btn.innerHTML = '<span>' + escapeHtml(sl.name) + '（' + sl.songs.length + '曲）</span><span>' + (exists ? '追加済み' : '+ 追加') + '</span>';
        btn.onclick = function() {
          if (exists) {
            sl.songs = sl.songs.filter(function(s) { return getSongLogKey(s) !== targetKey; });
            showToast('「' + sl.name + '」から外しました');
          } else {
            sl.songs.push(pickerTargetSong);
            showToast('「' + sl.name + '」に追加しました');
          }
          saveJson(SETLISTS_KEY, setlists);
          renderSetlistPicker();
          if (activePage === 'setlist') renderSetlistPage();
        };
        listEl.appendChild(btn);
      });
    }

    function openSetlistEditModal(mode) {
      setlistEditMode = mode;
      const titleEl = document.getElementById('setlistEditModalTitle');
      const nameInput = document.getElementById('setlistNameInput');
      const commentInput = document.getElementById('setlistCommentInput');

      if (mode === 'edit') {
        const sl = getActiveSetlist();
        titleEl.textContent = 'セトリを編集';
        nameInput.value = sl ? sl.name : '';
        commentInput.value = sl ? (sl.comment || '') : '';
      } else {
        titleEl.textContent = '新しいセトリを作成';
        nameInput.value = '';
        commentInput.value = '';
      }
      openModal('setlistEditModal');
    }

    function saveSetlistEdit() {
      const name = (document.getElementById('setlistNameInput').value || '').trim();
      const comment = (document.getElementById('setlistCommentInput').value || '').trim();
      if (!name) {
        showToast('セトリ名を入力してください');
        return;
      }

      if (setlistEditMode === 'edit') {
        const sl = getActiveSetlist();
        if (sl) {
          sl.name = name;
          sl.comment = comment;
          saveJson(SETLISTS_KEY, setlists);
          renderSetlistPage();
          showToast('セトリを更新しました');
        }
      } else {
        const newSl = {
          id: 'sl_' + Date.now(),
          name: name,
          comment: comment,
          songs: (setlistEditMode === 'createFromPicker' && pickerTargetSong) ? [pickerTargetSong] : []
        };
        setlists.push(newSl);
        activeSetlistId = newSl.id;
        saveJson(SETLISTS_KEY, setlists);
        renderSetlistPage();
        if (setlistEditMode === 'createFromPicker') {
          renderSetlistPicker();
          showToast('「' + name + '」を作成して曲を追加しました');
        } else {
          showToast('「' + name + '」を作成しました');
        }
      }
      closeModal('setlistEditModal');
    }

    function openShareModal(mode) {
      shareContext.mode = mode;
      const includeRow = document.getElementById('shareIncludeTracksRow');
      const includeCheck = document.getElementById('shareIncludeTracksCheck');

      if (mode === 'setlist') {
        const sl = getActiveSetlist();
        if (!sl || sl.songs.length === 0) return;
        document.getElementById('shareModalTitle').textContent = 'セトリをシェア';
        includeRow.style.display = 'flex';
        includeCheck.checked = (sl.songs.length <= 5);
      } else {
        if (!currentSong) return;
        document.getElementById('shareModalTitle').textContent = '結果をシェア';
        includeRow.style.display = 'none';
      }

      rebuildShareText();
      openModal('shareModal');
    }

    function rebuildShareText() {
      const NL = String.fromCharCode(10);
      const ta = document.getElementById('shareTextArea');
      if (shareContext.mode === 'song' && currentSong) {
        const singer = (currentSong.type === 'グループ') ? currentSong.group : currentSong.artist;
        const shareUrl = currentSong.videoId
          ? ('https://www.youtube.com/watch?v=' + currentSong.videoId)
          : (currentSong.youtubeMusicUrl || currentSong.spotifyUrl || currentSong.appleMusicUrl || currentSong.amazonMusicUrl || '');
        ta.value = [
          'STPR 楽曲ガチャで出会った1曲！',
          '「' + currentSong.title + '」 / ' + singer,
          shareUrl,
          '#STPR楽曲ガチャ'
        ].filter(Boolean).join(NL);
      } else if (shareContext.mode === 'setlist') {
        const sl = getActiveSetlist();
        if (!sl) return;
        const includeTracks = document.getElementById('shareIncludeTracksCheck').checked;
        const lines = ['MY SETLIST「' + sl.name + '」（' + sl.songs.length + '曲）'];
        if (sl.comment && sl.comment.trim()) lines.push(sl.comment.trim());
        if (includeTracks) {
          lines.push('');
          sl.songs.forEach(function(s, idx) {
            lines.push('M' + String(idx + 1).padStart(2, '0') + ' ' + s.title);
          });
        }
        lines.push('');
        lines.push(buildSetlistYouTubeUrl(sl));
        lines.push('#STPR楽曲ガチャ');
        ta.value = lines.join(NL);
      }
      updateShareCharCount();
    }

    function updateShareCharCount() {
      const len = (document.getElementById('shareTextArea').value || '').length;
      const counter = document.getElementById('shareCharCounter');
      counter.textContent = len + '文字（目安：140文字以内）';
      counter.classList.toggle('over', len > 140);
    }

    function copyShareText() {
      const text = document.getElementById('shareTextArea').value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function() { showToast('投稿文をコピーしました！'); });
      } else {
        const ta = document.getElementById('shareTextArea');
        ta.select();
        document.execCommand('copy');
        showToast('投稿文をコピーしました！');
      }
    }

    function openXShareIntent() {
      const text = document.getElementById('shareTextArea').value;
      const url = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text);
      closeModal('shareModal');
      window.open(url, '_blank', 'noopener');
    }

    /* =========================================================
       新ライブ開幕・特効演出の構築＆実行（鼓動ビート＋大リング内カウントダウン＋アルバムひび割れ）
    ========================================================= */
    function buildArenaElements() {
      const sea = document.getElementById('audienceSea');
      if (!sea) return;
      sea.innerHTML = '';

      const rows = 11;
      const cols = 22;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const orb = document.createElement('div');
          orb.className = 'light-orb';

          const t = (r + Math.random()) / rows;
          const curvedT = Math.pow(t, 1.25);
          const baseY = 55 + curvedT * 44;
          const baseX = ((c + Math.random()) / cols) * 100;
          const yPct = Math.max(55, Math.min(99, baseY + (Math.random() * 2.2 - 1.1)));
          const xPct = Math.max(-2, Math.min(102, baseX + (Math.random() * 2.4 - 1.2)));

          const depth = Math.max(0, Math.min(1, (yPct - 49) / 50));
          const sizePx = Math.round(10 + depth * 16);
          const blurPx = (2.2 - depth * 1.8).toFixed(1);
          const waveDelay = ((1 - depth) * 0.16 + Math.random() * 0.08).toFixed(2);

          orb.style.setProperty('--x', xPct.toFixed(1) + '%');
          orb.style.setProperty('--y', yPct.toFixed(1) + '%');
          orb.style.setProperty('--size', sizePx + 'px');
          orb.style.setProperty('--blur', blurPx + 'px');
          orb.style.setProperty('--dur', (0.75 + Math.random() * 0.45).toFixed(2) + 's');
          orb.style.setProperty('--delay', (Math.random() * 0.45).toFixed(2) + 's');
          orb.style.setProperty('--wave-delay', waveDelay + 's');
          orb.style.setProperty('--op', (0.68 + depth * 0.24).toFixed(2));
          sea.appendChild(orb);
        }
      }
    }

    function drawGacha() {
      const ticketBtn = document.getElementById('ticketDrawBtn');
      const againBtn = document.getElementById('againDrawBtn');

      if (!cachedBundle || !cachedBundle.songs || cachedBundle.songs.length === 0) {
        showError('楽曲データを読み込み中です。数秒後にもう一度お試しください。');
        return;
      }

      if (!arenaBuilt) {
        try {
          buildArenaElements();
          arenaBuilt = true;
        } catch (e) {
          arenaBuilt = true;
        }
      }

      showError('');
      if (ticketBtn) {
        ticketBtn.disabled = true;
        ticketBtn.classList.add('is-tearing');
      }
      if (againBtn) {
        againBtn.disabled = true;
        againBtn.classList.add('is-tearing');
      }

      setTimeout(function() {
        try {
          if (ticketBtn) ticketBtn.classList.remove('is-tearing');
          if (againBtn) againBtn.classList.remove('is-tearing');

          const candidates = getFilteredCandidates(filterState);
          if (!candidates || candidates.length === 0) {
            showError(filterState.unexploredOnly
              ? 'この条件の曲はすべて出会いました！絞り込みを変更してみてください。'
              : '条件に合う曲がまだありませんでした');
            return;
          }

          const picked = candidates[Math.floor(Math.random() * candidates.length)];
          const colorsObj = (cachedBundle && cachedBundle.colors) || {};
          const groupColor = (colorsObj.group && colorsObj.group[picked.g]) || '#64748b';
          const artistColor = (colorsObj.artist && colorsObj.artist[picked.a]) || groupColor;
          const memberColors = (colorsObj.groupMembers && colorsObj.groupMembers[picked.g]) || [groupColor];

          const songObj = {
            id: picked.id || '',
            postedAt: picked.d,
            group: picked.g,
            artist: picked.a,
            type: picked.t,
            title: picked.n,
            videoId: picked.v,
            subCategory: picked.c,
            spotifyUrl: picked.sp || '',
            appleMusicUrl: picked.am || '',
            youtubeMusicUrl: picked.ym || '',
            amazonMusicUrl: picked.az || '',
            jacketUrl: picked.j || '',
            albumName: picked.al || '',
            groupColor: groupColor,
            artistColor: artistColor,
            memberColors: memberColors
          };

          let drawMeta = { encoreCount: 1, newlyUnlocked: [] };
          try {
            drawMeta = recordSongToHistory(songObj) || { encoreCount: 1, newlyUnlocked: [] };
          } catch (histErr) {
            drawMeta = { encoreCount: 1, newlyUnlocked: [] };
          }

          const earnedTicket = advancePityGaugeOnNormalDraw();
          playLiveOpeningReveal(songObj, drawMeta.newlyUnlocked, earnedTicket, drawMeta.encoreCount);
        } catch (err) {
          showError('くじ処理でエラーが発生しました: ' + err.message);
        } finally {
          if (ticketBtn) ticketBtn.disabled = false;
          if (againBtn) againBtn.disabled = false;
        }
      }, 420);
    }

    function triggerHeartbeatCount(text, peakScale) {
      const anchor = document.getElementById('ringAnchor');
      const ringOuter = anchor ? anchor.querySelector('.ring-outer-spin') : null;
      if (!anchor) return;

      const oldEl = document.getElementById('metallicCountNum');
      if (oldEl) oldEl.remove();

      const freshEl = document.createElement('div');
      freshEl.id = 'metallicCountNum';
      freshEl.className = 'metallic-count-num';
      freshEl.textContent = text;
      anchor.appendChild(freshEl);

      if (freshEl.animate) {
        freshEl.animate([
          { opacity: 0.2, transform: 'scale(0.55)', offset: 0 },
          { opacity: 1,   transform: 'scale(' + peakScale + ')', offset: 0.2 },
          { opacity: 1,   transform: 'scale(' + (peakScale * 0.94).toFixed(2) + ')', offset: 0.4 },
          { opacity: 1,   transform: 'scale(' + (peakScale * 0.96).toFixed(2) + ')', offset: 1 }
        ], {
          duration: 940,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'forwards'
        });
      }

      if (ringOuter && ringOuter.animate) {
        ringOuter.animate([
          { transform: 'scale(1)' },
          { transform: 'scale(1.13)' },
          { transform: 'scale(1)' }
        ], {
          duration: 360,
          easing: 'ease-out'
        });
      }

      triggerCountdownPulse();
    }

    function triggerCountdownPulse() {
      const monitor = document.querySelector('.stage-wide-monitor');
      if (!monitor) return;
      monitor.classList.remove('beat-pulse');
      void monitor.offsetWidth;
      monitor.classList.add('beat-pulse');
    }

    let shatterSvgBuilt = false;

    function buildShatterSvg() {
      const shatterSvg = document.getElementById('shatterSvg');
      if (!shatterSvg || shatterSvgBuilt) return;
      shatterSvgBuilt = true;

      const P = {
        C:  [50, 48],
        I0: [48, 34], I1: [60, 39], I2: [61, 53],
        I3: [52, 61], I4: [40, 56], I5: [39, 41],
        O0: [46, 16], O1: [69, 22], O2: [79, 46],
        O3: [74, 71], O4: [45, 83], O5: [23, 70],
        O6: [20, 44], O7: [29, 23],
        E_T: [44, 0],   E_TR: [100, 26], E_R: [100, 74],
        E_B: [38, 100], E_BL: [0, 74],   E_L: [0, 28],
        TL: [0, 0], TR: [100, 0], BR: [100, 100], BL: [0, 100]
      };
      const pt = function(k) { return P[k].join(','); };
      const pts = function(arr) { return arr.map(pt).join(' '); };
      const lineD = function(arr) { return 'M' + arr.map(pt).join(' L'); };

      const ns = 'http://www.w3.org/2000/svg';
      const el = function(tag, attrs) {
        const node = document.createElementNS(ns, tag);
        Object.keys(attrs).forEach(function(k) { node.setAttribute(k, attrs[k]); });
        return node;
      };

      const outerShards = [
        { cls: 's-tl', fill: 'url(#gDark1)', p: ['TL', 'E_T', 'O0', 'O7', 'E_L'] },
        { cls: 's-tr', fill: 'url(#gDark2)', p: ['E_T', 'TR', 'E_TR', 'O1', 'O0'] },
        { cls: 's-mr', fill: 'url(#gDark1)', p: ['E_TR', 'E_R', 'O3', 'O2', 'O1'] },
        { cls: 's-br', fill: 'url(#gDark2)', p: ['E_R', 'BR', 'E_B', 'O4', 'O3'] },
        { cls: 's-bl', fill: 'url(#gDark1)', p: ['E_B', 'BL', 'E_BL', 'O5', 'O4'] },
        { cls: 's-ml', fill: 'url(#gDark2)', p: ['E_L', 'O7', 'O6', 'O5', 'E_BL'] }
      ];
      outerShards.forEach(function(s) {
        shatterSvg.appendChild(el('polygon', {
          class: 'shard shard-outer ' + s.cls,
          points: pts(s.p),
          fill: s.fill,
          stroke: 'rgba(255,255,255,0.8)',
          'stroke-width': '0.4'
        }));
      });

      const flyShards = [
        { fill: '#182038', p: ['C', 'I0', 'I1'], tx: '6%',   ty: '-18%', rot: '48deg',  sc: '1.65' },
        { fill: '#0d1222', p: ['C', 'I1', 'I2'], tx: '22%',  ty: '-4%',  rot: '62deg',  sc: '1.7'  },
        { fill: '#141b30', p: ['C', 'I2', 'I3'], tx: '12%',  ty: '20%',  rot: '50deg',  sc: '1.65' },
        { fill: '#10172b', p: ['C', 'I3', 'I4'], tx: '-14%', ty: '22%',  rot: '-54deg', sc: '1.65' },
        { fill: '#182038', p: ['C', 'I4', 'I5'], tx: '-24%', ty: '2%',   rot: '-60deg', sc: '1.7'  },
        { fill: '#0d1222', p: ['C', 'I5', 'I0'], tx: '-10%', ty: '-20%', rot: '-46deg', sc: '1.65' },
        { fill: 'url(#gMid)',   p: ['I0', 'O0', 'O1', 'I1'], tx: '14%',  ty: '-34%', rot: '30deg',  sc: '1.35' },
        { fill: 'url(#gDark2)', p: ['I1', 'O1', 'O2', 'I2'], tx: '34%',  ty: '-8%',  rot: '36deg',  sc: '1.35' },
        { fill: 'url(#gMid)',   p: ['I2', 'O2', 'O3', 'O4', 'I3'], tx: '26%', ty: '34%', rot: '32deg', sc: '1.3' },
        { fill: 'url(#gDark1)', p: ['I3', 'O4', 'O5', 'I4'], tx: '-22%', ty: '36%',  rot: '-28deg', sc: '1.35' },
        { fill: 'url(#gDark2)', p: ['I4', 'O5', 'O6', 'I5'], tx: '-36%', ty: '6%',   rot: '-34deg', sc: '1.35' },
        { fill: 'url(#gMid)',   p: ['I5', 'O6', 'O7', 'O0', 'I0'], tx: '-26%', ty: '-30%', rot: '-32deg', sc: '1.3' }
      ];
      flyShards.forEach(function(s) {
        const poly = el('polygon', {
          class: 'shard shard-fly',
          points: pts(s.p),
          fill: s.fill,
          stroke: 'rgba(255,255,255,0.88)',
          'stroke-width': '0.35'
        });
        poly.style.setProperty('--tx', s.tx);
        poly.style.setProperty('--ty', s.ty);
        poly.style.setProperty('--rot', s.rot);
        poly.style.setProperty('--sc', s.sc);
        shatterSvg.appendChild(poly);
      });

      const crackGroup = el('g', { class: 'crack-layer-group' });
      shatterSvg.appendChild(crackGroup);

      const addCrack = function(arr, w, stepCls, glintIdx, dur, delay) {
        const path = el('path', {
          d: lineD(arr),
          class: 'crack-path crack-base ' + stepCls + '-line',
          'stroke-width': w
        });
        crackGroup.appendChild(path);
        const len = Math.ceil(path.getTotalLength());
        path.style.setProperty('--len', len);
        path.style.setProperty('--draw-dur', dur);
        path.style.setProperty('--draw-delay', delay);

        if (glintIdx !== null && arr[glintIdx + 1]) {
          const gPath = el('path', {
            d: lineD([arr[glintIdx], arr[glintIdx + 1]]),
            class: 'crack-glint ' + stepCls + '-glint',
            'stroke-width': (parseFloat(w) * 1.15).toFixed(2),
            'stroke-linecap': 'round'
          });
          gPath.style.setProperty('--draw-delay', delay);
          crackGroup.appendChild(gPath);
        }
      };

      addCrack(['C', 'I0'], '0.55', 'step1', 0, '0.11s', '0s');
      addCrack(['C', 'I1'], '0.48', 'step1', null, '0.12s', '0.02s');
      addCrack(['C', 'I3'], '0.52', 'step1', 0, '0.13s', '0.01s');
      addCrack(['C', 'I4'], '0.46', 'step1', null, '0.12s', '0.03s');
      addCrack(['C', 'I5'], '0.42', 'step1', 0, '0.11s', '0.02s');

      addCrack(['I0', 'O0', 'E_T'], '0.52', 'step2', 0, '0.16s', '0s');
      addCrack(['I1', 'O1', 'E_TR'], '0.46', 'step2', 1, '0.17s', '0.02s');
      addCrack(['C', 'I2', 'O2'], '0.5', 'step2', 0, '0.14s', '0s');
      addCrack(['I2', 'O3', 'E_R'], '0.44', 'step2', null, '0.16s', '0.04s');
      addCrack(['I3', 'O4', 'E_B'], '0.52', 'step2', 0, '0.16s', '0.01s');
      addCrack(['I4', 'O5', 'E_BL'], '0.45', 'step2', null, '0.16s', '0.03s');
      addCrack(['I5', 'O6'], '0.42', 'step2', null, '0.12s', '0.02s');
      addCrack(['I5', 'O7', 'E_L'], '0.44', 'step2', 0, '0.17s', '0.03s');

      addCrack(['I0', 'I1', 'I2'], '0.34', 'step2', 0, '0.12s', '0.05s');
      addCrack(['I2', 'I3', 'I4'], '0.34', 'step2', null, '0.12s', '0.07s');
      addCrack(['I4', 'I5', 'I0'], '0.34', 'step2', 1, '0.12s', '0.06s');
      addCrack(['O0', 'O1', 'O2', 'O3'], '0.28', 'step2', 1, '0.16s', '0.09s');
      addCrack(['O3', 'O4', 'O5'], '0.28', 'step2', null, '0.14s', '0.1s');
      addCrack(['O5', 'O6', 'O7', 'O0'], '0.28', 'step2', 0, '0.16s', '0.08s');
    }

    function spawnGlassDust() {
      const dustLayer = document.getElementById('dustLayer');
      if (!dustLayer) return;
      dustLayer.innerHTML = '';
      for (let i = 0; i < 28; i++) {
        const chip = document.createElement('div');
        chip.className = 'glass-chip';
        const angle = Math.random() * Math.PI * 2;
        const dist = 45 + Math.random() * 145;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist;
        const size = 3 + Math.random() * 8;
        chip.style.width = size + 'px';
        chip.style.height = (size * (0.6 + Math.random() * 0.7)) + 'px';
        chip.style.setProperty('--dx', dx.toFixed(0) + 'px');
        chip.style.setProperty('--dy', dy.toFixed(0) + 'px');
        chip.style.setProperty('--dr', (Math.random() * 540 - 270).toFixed(0) + 'deg');
        chip.style.setProperty('--dur', (0.35 + Math.random() * 0.35).toFixed(2) + 's');
        dustLayer.appendChild(chip);
        requestAnimationFrame(function() { chip.classList.add('burst'); });
      }
    }

    function resetAlbumCrackState(overlay) {
      if (!overlay) return;
      overlay.classList.remove(
        'is-album-mode',
        'crack-step-1',
        'crack-step-2',
        'crack-step-3',
        'jacket-revealed'
      );
      const jacketEl = document.getElementById('albumJacketReveal');
      if (jacketEl) {
        jacketEl.innerHTML = '';
      }
      const dustLayer = document.getElementById('dustLayer');
      if (dustLayer) {
        dustLayer.innerHTML = '';
      }
    }

    function renderAlbumJacketIntoReveal(song, accentHex) {
      const jacketEl = document.getElementById('albumJacketReveal');
      if (!jacketEl) return;

      const jacketUrl = toDisplayableJacketUrl(song && (song.jacketUrl || song.j || song.jacket_url));
      const labelText = (song && song.albumName) ? String(song.albumName) : 'ALBUM TRACK';
      const titleText = (song && song.title) ? String(song.title) : 'ALBUM JACKET';

      jacketEl.style.setProperty('--jacket-accent', hexToRgba(accentHex || '#ff4d8d', 0.42));

      if (jacketUrl) {
        jacketEl.innerHTML =
          '<img class="album-jacket-img" src="' + escapeHtml(jacketUrl) + '" alt="' + escapeHtml(titleText) + '" ' +
          'onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">' +
          '<div class="album-jacket-fallback" style="display:none;">' +
            '<span class="album-jacket-fallback-label">' + escapeHtml(labelText) + '</span>' +
            '<span class="album-jacket-fallback-title">' + escapeHtml(titleText) + '</span>' +
          '</div>';
      } else {
        jacketEl.innerHTML =
          '<div class="album-jacket-fallback">' +
            '<span class="album-jacket-fallback-label">' + escapeHtml(labelText) + '</span>' +
            '<span class="album-jacket-fallback-title">' + escapeHtml(titleText) + '</span>' +
          '</div>';
      }
    }

    function playLiveOpeningReveal(song, newlyUnlockedStamps, earnedTicket, encoreCount) {
          updateStatusBarColor('#010205');
      const overlay = document.getElementById('liveOverlay');
      resetAlbumCrackState(overlay);

      const isAlbumSong = isAlbumTrackSong(song);
      const isKX = isKnightXGroup(song.group);
      const groupHex = song.groupColor || '#FF6B95';
      const stageHex = isKX ? '#f1f5f9' : groupHex;
      const isOrig = song.subCategory === 'オリ曲';

      const frameHex = stageHex;
      const accentHex = isOrig ? '#ffd000' : stageHex;
      const strokeHex = isKX ? '#cbd5e1' : groupHex;
      const depthHex = isKX ? '#1e293b' : shadeHex(groupHex, -48);

      const penlightHex = (song.type === '個人')
        ? (song.artistColor || groupHex)
        : (isKX ? '#e2e8f0' : groupHex);

      overlay.style.setProperty('--monitor-border', frameHex);
      overlay.style.setProperty('--monitor-glow', hexToRgba(frameHex, 0.78));
      overlay.style.setProperty('--ring-main', accentHex);
      overlay.style.setProperty('--ring-glow', hexToRgba(accentHex, 0.85));

      overlay.style.setProperty('--count-stroke', strokeHex);
      overlay.style.setProperty('--count-depth', depthHex);
      overlay.style.setProperty('--count-glow', hexToRgba(strokeHex, 0.92));

      overlay.style.setProperty('--stage-ambient', hexToRgba(accentHex, 0.28));
      overlay.style.setProperty('--spot-mid', hexToRgba(accentHex, 0.22));
      overlay.style.setProperty('--spot-core', hexToRgba(accentHex, 0.9));

      overlay.style.setProperty('--crack-glow', penlightHex);
      overlay.style.setProperty('--leak-color', hexToRgba(penlightHex, 0.62));

      const rawArtistStr = String((song && song.artist) || '').trim();
      const splitCreators = rawArtistStr
        .split(/\s*(?:&|＆|、|,|×)\s*/)
        .map(function(s) { return s.trim(); })
        .filter(Boolean);

      const artistColorMap = (cachedBundle && cachedBundle.colors && cachedBundle.colors.artist) || {};
      const unitColors = splitCreators
        .map(function(name) { return artistColorMap[name]; })
        .filter(Boolean);

      const palette = isAlbumSong
        ? [penlightHex]
        : ((song.type === '個人')
            ? (unitColors.length > 0 ? unitColors : [song.artistColor || groupHex])
            : ((song.memberColors && song.memberColors.length > 0) ? song.memberColors : [groupHex]));

      document.querySelectorAll('#audienceSea .light-orb').forEach(function(orb) {
        const chosenHex = palette[Math.floor(Math.random() * palette.length)];
        orb.style.setProperty('--orb-color', chosenHex);
        orb.style.setProperty('--orb-glow', hexToRgba(chosenHex, 0));
      });

      if (isAlbumSong) {
        overlay.classList.add('is-album-mode');
        buildShatterSvg();
        renderAlbumJacketIntoReveal(song, penlightHex);

        // 0.00s: 真っ暗・ペンライト消灯のままスタート（タメ）
        overlay.classList.add('show');

        // 1.50s: ペンライト一斉点灯 ＋ 1発目のヒビ
        setTimeout(function() {
          overlay.classList.add('lit', 'crack-step-1');
          triggerCountdownPulse();
        }, 1500);

        // 2.60s: タメのあと、2発目のヒビ
        setTimeout(function() {
          overlay.classList.add('crack-step-2');
          triggerCountdownPulse();
        }, 2600);

        // 3.80s: 「バン！」で破砕 ＋ ジャケット出現 ＋ ガラス粉飛散
        setTimeout(function() {
          overlay.classList.add('crack-step-3', 'jacket-revealed');
          spawnGlassDust();
          triggerCountdownPulse();
        }, 3800);

        // 4.75s: スクリーンとジャケットが一体でズームイン
        setTimeout(function() {
          overlay.classList.add('zoom-in');
        }, 4750);

        // 5.30s: ホワイトフラッシュ
        setTimeout(function() {
          overlay.classList.add('phase-flash');
        }, 5300);

        // 5.60s: 結果画面へ切り替え
        setTimeout(function() {
          const finalEncore = encoreCount || 1;
          overlay.className = 'live-overlay';
          resetAlbumCrackState(overlay);
          openSongResult(song, true, false, finalEncore);
              updateStatusBarColor();

          if (earnedTicket) {
            setTimeout(function() {
              showToast('★ ' + SPECIAL_TICKET_NAME + 'を手に入れました！（ホームから使用可能）', true);
            }, 320);
          } else if (newlyUnlockedStamps && newlyUnlockedStamps.length > 0) {
            const firstSt = newlyUnlockedStamps[0];
            const extra = newlyUnlockedStamps.length > 1 ? (' ほか' + (newlyUnlockedStamps.length - 1) + '件') : '';
            setTimeout(function() {
              showToast('スタンプ獲得：「' + firstSt.title + '」' + extra, true);
            }, 350);
          }
        }, 5600);

        return;
      }

      // 通常曲（今までと同じテンポ）
      overlay.classList.add('show', 'lit');
      triggerHeartbeatCount('3', 0.98);

      setTimeout(function() {
        triggerHeartbeatCount('2', 1.03);
      }, 950);

      setTimeout(function() {
        triggerHeartbeatCount('1', 1.08);
        overlay.classList.add('zoom-in');
      }, 1900);

      setTimeout(function() {
        overlay.classList.add('phase-flash');
      }, 2620);

      setTimeout(function() {
        const finalEncore = encoreCount || 1;
        overlay.className = 'live-overlay';
        resetAlbumCrackState(overlay);
        openSongResult(song, true, false, finalEncore);
            updateStatusBarColor();

        if (earnedTicket) {
          setTimeout(function() {
            showToast('★ ' + SPECIAL_TICKET_NAME + 'を手に入れました！（ホームから使用可能）', true);
          }, 320);
        } else if (newlyUnlockedStamps && newlyUnlockedStamps.length > 0) {
          const firstSt = newlyUnlockedStamps[0];
          const extra = newlyUnlockedStamps.length > 1 ? (' ほか' + (newlyUnlockedStamps.length - 1) + '件') : '';
          setTimeout(function() {
            showToast('スタンプ獲得：「' + firstSt.title + '」' + extra, true);
          }, 350);
        }
      }, 2850);
    }

    function playResultAfterglow(hex) {
      const layer = document.getElementById('resultAfterglowLayer');
      if (!layer) return;
      layer.innerHTML = '';
      const cols = [hex, '#ffffff', '#ffd000'];
      for (let i = 0; i < 18; i++) {
        const mote = document.createElement('div');
        mote.className = 'afterglow-mote';
        mote.style.left = (Math.random() * 94 + 3).toFixed(1) + '%';
        mote.style.setProperty('--sz', (4 + Math.random() * 4).toFixed(1) + 'px');
        mote.style.setProperty('--mote-col', cols[i % cols.length]);
        mote.style.setProperty('--dur', (1.6 + Math.random() * 1.1).toFixed(2) + 's');
        mote.style.setProperty('--delay', (Math.random() * 0.35).toFixed(2) + 's');
        layer.appendChild(mote);
      }
    }

    function openSongResult(song, withAfterglow, isDailyPick, encoreCount) {
      const displaySong = Object.assign({}, song, resolveSongColors(song));
      currentSong = displaySong;
      isCurrentSongDailyPick = Boolean(isDailyPick);
      const card = document.getElementById('resultCard');
      const isKX = isKnightXGroup(displaySong.group);
      const mainHex = getSongMainColor(displaySong);

      card.style.setProperty('--theme-color', mainHex);
      card.style.setProperty('--theme-glow', hexToRgba(mainHex, 0.45));
      card.classList.toggle('is-original', isOriginalStyleSong(displaySong));

      const badgesArea = document.getElementById('badgesArea');
      badgesArea.innerHTML = '';

      const catBadge = document.createElement('span');
      catBadge.className = 'badge ' + (displaySong.subCategory === 'オリ曲' ? 'badge-original' : 'badge-cover');
      catBadge.textContent = displaySong.subCategory === 'オリ曲' ? 'ORIGINAL MV' : displaySong.subCategory;
      badgesArea.appendChild(catBadge);

      const groupBadge = document.createElement('span');
      groupBadge.className = 'badge';
      groupBadge.style.backgroundColor = displaySong.groupColor;
      groupBadge.style.color = getContrastTextColor(displaySong.groupColor);
      if (isKX) groupBadge.style.border = '1px solid rgba(248, 250, 252, 0.55)';
      groupBadge.textContent = displaySong.group;
      badgesArea.appendChild(groupBadge);

      if (displaySong.type === '個人') {
        const artistBadge = document.createElement('span');
        artistBadge.className = 'badge';
        artistBadge.style.backgroundColor = displaySong.artistColor;
        artistBadge.style.color = getContrastTextColor(displaySong.artistColor);
        artistBadge.textContent = displaySong.artist;
        badgesArea.appendChild(artistBadge);
      }

      const resolvedEncore = Number(encoreCount) || Number(displaySong.encoreCount) || 1;
      if (!isDailyPick && resolvedEncore >= 2) {
        const encoreBadge = document.createElement('span');
        encoreBadge.className = 'badge badge-encore';
        encoreBadge.textContent = resolvedEncore + '回目のアンコール';
        badgesArea.appendChild(encoreBadge);
      }

      document.getElementById('songTitle').textContent = displaySong.title;
      document.getElementById('songMeta').textContent = '投稿日：' + displaySong.postedAt;
      const isAlbumTrack = isAlbumTrackSong(displaySong);

      card.classList.toggle('is-album-track', isAlbumTrack);

      if (isAlbumTrack) {
        document.getElementById('ytPlayer').src = '';
        document.getElementById('ytExternalLink').removeAttribute('href');
        renderAlbumResultSection(displaySong, mainHex);
      } else {
        document.getElementById('ytPlayer').src = 'https://www.youtube.com/embed/' + displaySong.videoId;
        document.getElementById('ytExternalLink').href = 'https://www.youtube.com/watch?v=' + displaySong.videoId;
      }
      updateResultTopFavBtn();
      updateResultVisitStatus();
      updateReportBtnState();
      navigateTo('result');

      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';

      if (withAfterglow) {
        playResultAfterglow(mainHex);
      } else {
        const layer = document.getElementById('resultAfterglowLayer');
        if (layer) layer.innerHTML = '';
      }
    }

    function toDisplayableJacketUrl(rawUrl) {
      const url = String(rawUrl || '').trim();
      if (!url) return '';
      const m = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (m && m[1]) {
        return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';
      }
      return url;
    }

    function renderAlbumResultSection(song) {
      const coverWrap = document.getElementById('albumResultCoverWrap');
      const albumNameEl = document.getElementById('albumResultName');
      const stackEl = document.getElementById('streamingButtonsStack');
      if (!coverWrap || !stackEl) return;

      const jacketUrl = toDisplayableJacketUrl(song && (song.jacketUrl || song.j));
      const albumTitle = String((song && (song.albumName || song.al)) || '').trim();
      const songTitle = String((song && song.title) || 'ALBUM TRACK');

      if (jacketUrl) {
        coverWrap.innerHTML =
          '<img class="album-result-cover-img" src="' + escapeHtml(jacketUrl) + '" alt="' + escapeHtml(songTitle) + '" ' +
          'onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">' +
          '<div class="album-result-cover-fallback" style="display:none;">' +
            '<span style="font-size:0.7rem; font-weight:800; color:#fde047;">ALBUM JACKET</span>' +
            '<span style="font-size:0.92rem; font-weight:800; color:#fff;">' + escapeHtml(songTitle) + '</span>' +
          '</div>';
      } else {
        coverWrap.innerHTML =
          '<div class="album-result-cover-fallback">' +
            '<span style="font-size:0.7rem; font-weight:800; color:#fde047;">ALBUM JACKET</span>' +
            '<span style="font-size:0.92rem; font-weight:800; color:#fff;">' + escapeHtml(songTitle) + '</span>' +
          '</div>';
      }

      if (albumNameEl) {
        if (albumTitle) {
          albumNameEl.textContent = '収録アルバム：' + albumTitle;
          albumNameEl.style.display = 'block';
        } else {
          albumNameEl.textContent = '';
          albumNameEl.style.display = 'none';
        }
      }

      const services = [
        { label: 'Spotify で聴く', url: String((song && (song.spotifyUrl || song.sp)) || '').trim() },
        { label: 'Apple Music で聴く', url: String((song && (song.appleMusicUrl || song.am)) || '').trim() },
        { label: 'YouTube Music で聴く', url: String((song && (song.youtubeMusicUrl || song.ym)) || '').trim() },
        { label: 'Amazon Music で聴く', url: String((song && (song.amazonMusicUrl || song.az)) || '').trim() }
      ];

      stackEl.innerHTML = '';
      services.forEach(function(svc) {
        const a = document.createElement('a');
        a.className = 'streaming-bar-btn' + (svc.url ? '' : ' is-disabled');
        a.innerHTML = '<span>' + escapeHtml(svc.label) + '</span><span>' + (svc.url ? '↗' : '—') + '</span>';
        if (svc.url) {
          a.href = svc.url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.onclick = function() {
            recordSongVisit(song);
          };
        } else {
          a.href = 'javascript:void(0)';
          a.setAttribute('aria-disabled', 'true');
        }
        stackEl.appendChild(a);
      });
    }

    /* 報告＆収録確認 */
    function updateReportBtnState() {
      const btn = document.getElementById('reportVideoBtn');
      if (!btn || !currentSong) return;
      const key = getSongLogKey(currentSong);
      const already = reportedVideoSet.has(key);
      btn.disabled = already;
      btn.textContent = already ? '報告済み' : '動画を報告';
    }

    function openReportModal() {
      if (!currentSong) return;
      const key = getSongLogKey(currentSong);
      if (reportedVideoSet.has(key)) {
        showToast('この動画はすでに報告済みです');
        return;
      }
      document.getElementById('reportTargetSongTitle').textContent = '対象：' + currentSong.title;
      document.getElementById('reportDetailInput').value = '';
      const firstRadio = document.querySelector('input[name="reportReason"]');
      if (firstRadio) firstRadio.checked = true;
      openModal('reportModal');
    }

    async function submitVideoReport() {
      if (!currentSong) return;
      const checkedRadio = document.querySelector('input[name="reportReason"]:checked');
      const reason = checkedRadio ? checkedRadio.value : 'ショート動画・予告';
      const detail = (document.getElementById('reportDetailInput').value || '').trim();
      const submitBtn = document.getElementById('submitReportBtn');

      submitBtn.disabled = true;
      submitBtn.textContent = '送信中...';

      const payload = {
        action: 'report_video',
        video_id: currentSong.videoId || getSongLogKey(currentSong),
        group: currentSong.group,
        artist: currentSong.artist,
        title: currentSong.title,
        reason: reason,
        detail: detail
      };

      try {
        const res = await postToGasApi(payload);
        if (res && res.ok) {
          reportedVideoSet.add(getSongLogKey(currentSong));
          saveJson(REPORTED_VIDEOS_KEY, Array.from(reportedVideoSet));
          updateReportBtnState();
          closeModal('reportModal');
          showToast('報告を送信しました！ありがとうございます');
        } else {
          showToast('送信に失敗しました: ' + ((res && res.error) || '不明なエラー'));
        }
      } catch (err) {
        showToast('通信エラー: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '報告を送信';
      }
    }

    function openCatalogModal() {
      document.getElementById('catalogWhoSelect').value = 'ALL';
      document.getElementById('catalogSearchInput').value = '';
      document.getElementById('requestFormSection').style.display = 'none';
      searchCatalogSongs();
      openModal('catalogModal');
    }

    function toggleRequestSection(forceOpen) {
      const sec = document.getElementById('requestFormSection');
      const listEl = document.getElementById('catalogResultList');
      const toggleBtn = document.getElementById('toggleRequestFormBtn');
      const nextShow = (typeof forceOpen === 'boolean') ? forceOpen : (sec.style.display === 'none');

      sec.style.display = nextShow ? 'flex' : 'none';
      listEl.style.display = nextShow ? 'none' : 'flex';
      if (toggleBtn) {
        toggleBtn.textContent = nextShow ? '検索結果に戻る' : '未収録曲をリクエスト';
      }

      if (nextShow) {
        const kw = (document.getElementById('catalogSearchInput').value || '').trim();
        const titleInput = document.getElementById('reqSongTitleInput');
        if (kw && !titleInput.value) titleInput.value = kw;
      }
    }

    function searchCatalogSongs() {
      const summaryEl = document.getElementById('catalogMatchSummary');
      const listEl = document.getElementById('catalogResultList');
      const sec = document.getElementById('requestFormSection');
      const toggleBtn = document.getElementById('toggleRequestFormBtn');

      if (sec) sec.style.display = 'none';
      if (listEl) listEl.style.display = 'flex';
      if (toggleBtn) toggleBtn.textContent = '未収録曲をリクエスト';

      if (!cachedBundle || !cachedBundle.songs) {
        summaryEl.textContent = '楽曲データを読み込み中...';
        listEl.innerHTML = '';
        return;
      }

      const whoVal = document.getElementById('catalogWhoSelect').value;
      const kw = (document.getElementById('catalogSearchInput').value || '').trim().toLowerCase();

      const matched = cachedBundle.songs.filter(function(s) {
        if (whoVal.indexOf('G:') === 0 && !matchHistoryGroup(s.g, whoVal.slice(2))) return false;
        if (whoVal.indexOf('A:') === 0 && !(s.t === '個人' && s.a === whoVal.slice(2))) return false;
        if (!kw) return true;
        const hay = (s.n + ' ' + s.a + ' ' + s.g).toLowerCase();
        return hay.indexOf(kw) !== -1;
      });

      if (!kw && whoVal === 'ALL') {
        summaryEl.textContent = '現在の収録数：全 ' + cachedBundle.songs.length + ' 曲（検索すると一覧が出ます）';
        listEl.innerHTML = '';
        return;
      }

      if (matched.length === 0) {
        summaryEl.textContent = '該当する収録曲は見つかりませんでした（0件）';
        listEl.innerHTML = '<div class="empty-note" style="padding:14px 8px;">ガチャにまだ入っていない可能性があります。<br>右上の「未収録曲をリクエスト」から追加依頼を送れます！</div>';
        return;
      }

      const seenSet = getHistoryIdSet();
      summaryEl.textContent = '収録済み：' + matched.length + ' 件見つかりました' + (matched.length > 30 ? '（上位30件を表示）' : '');
      listEl.innerHTML = '';

      matched.slice(0, 30).forEach(function(s) {
        const isDiscovered = seenSet.has(getSongLogKey(s));
        const gColor = (cachedBundle.colors && cachedBundle.colors.group[s.g]) || '#64748b';
        const aColor = (cachedBundle.colors && cachedBundle.colors.artist[s.a]) || gColor;
        const hitColor = (s.t === 'グループ') ? gColor : aColor;

        const item = document.createElement('div');
        item.className = 'catalog-hit-item' + (isDiscovered ? '' : ' is-unexplored');
        item.style.setProperty('--hit-color', hitColor);

        if (isDiscovered) {
          item.onclick = function() {
            closeModal('catalogModal');
            openSongResult({
              id: s.id || '',
              postedAt: s.d,
              group: s.g,
              artist: s.a,
              type: s.t,
              title: s.n,
              videoId: s.v,
              subCategory: s.c,
              spotifyUrl: s.sp || '',
              appleMusicUrl: s.am || '',
              youtubeMusicUrl: s.ym || '',
              amazonMusicUrl: s.az || '',
              jacketUrl: s.j || '',
              albumName: s.al || '',
              groupColor: gColor,
              artistColor: aColor
            });
          };
        }

        const meta = document.createElement('div');
        meta.className = 'catalog-hit-meta';
        const singer = (s.t === 'グループ') ? s.g : (s.a + '（' + s.g + '）');
        meta.textContent = s.c + ' / ' + singer + (s.d ? ' / ' + s.d : '');

        const statusBadge = document.createElement('span');
        statusBadge.className = 'catalog-status-badge ' + (isDiscovered ? 'discovered' : 'unexplored');
        statusBadge.textContent = isDiscovered ? '出会い済み（タップで再生）' : '収録済み（未遭遇）';
        meta.appendChild(statusBadge);

        const title = document.createElement('div');
        title.className = 'catalog-hit-title';
        title.textContent = s.n;

        item.appendChild(meta);
        item.appendChild(title);
        listEl.appendChild(item);
      });
    }

    async function submitSongRequest() {
      const now = Date.now();
      if (now - lastRequestSentAt < 15000) {
        showToast('連続送信を防ぐため、少し時間を空けてから送信してください');
        return;
      }

      const youtubeUrl = (document.getElementById('reqYoutubeUrlInput').value || '').trim();
      const songTitle = (document.getElementById('reqSongTitleInput').value || '').trim();

      if (!youtubeUrl && !songTitle) {
        showToast('YouTubeリンクか曲名のどちらかを入力してください');
        return;
      }

      const btn = document.getElementById('submitRequestBtn');
      btn.disabled = true;
      btn.textContent = '送信中...';

      const payload = {
        action: 'request_song',
        group: '',
        creator: 'リンク指定',
        song_title: songTitle || youtubeUrl,
        category: '',
        youtube_url: youtubeUrl
      };

      try {
        const res = await postToGasApi(payload);
        if (res && res.ok) {
          lastRequestSentAt = Date.now();
          document.getElementById('reqYoutubeUrlInput').value = '';
          document.getElementById('reqSongTitleInput').value = '';
          closeModal('catalogModal');
          showToast('リクエストを送信しました！ありがとうございます');
        } else {
          showToast('送信に失敗しました: ' + ((res && res.error) || '不明なエラー'));
        }
      } catch (err) {
        showToast('通信エラー: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'リクエスト送信';
      }
    }

    /* ユーティリティ */
    function isKnightXGroup(groupName) {
      return String(groupName || '').indexOf('騎士X') !== -1 || String(groupName || '').indexOf('Knight X') !== -1;
    }

    function getSongMainColor(song) {
      return (song.type === 'グループ') ? (song.groupColor || '#64748b') : (song.artistColor || song.groupColor || '#64748b');
    }

    function isDarkColor(hex) {
      const clean = String(hex || '').replace('#', '');
      if (clean.length !== 6) return false;
      const r = parseInt(clean.substr(0, 2), 16);
      const g = parseInt(clean.substr(2, 2), 16);
      const b = parseInt(clean.substr(4, 2), 16);
      return ((r * 299 + g * 587 + b * 114) / 1000) < 95;
    }

    function getContrastTextColor(hex) {
      const clean = String(hex || '').replace('#', '');
      if (clean.length !== 6) return '#ffffff';
      const r = parseInt(clean.substr(0, 2), 16);
      const g = parseInt(clean.substr(2, 2), 16);
      const b = parseInt(clean.substr(4, 2), 16);
      return ((r * 299 + g * 587 + b * 114) / 1000) > 155 ? '#111827' : '#ffffff';
    }

    function hexToRgba(hex, alpha) {
      const clean = String(hex || '').replace('#', '');
      if (clean.length !== 6) return 'rgba(255,255,255,' + alpha + ')';
      const r = parseInt(clean.substr(0, 2), 16);
      const g = parseInt(clean.substr(2, 2), 16);
      const b = parseInt(clean.substr(4, 2), 16);
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
    }

    function shadeHex(hex, percent) {
      const clean = String(hex || '').replace('#', '');
      if (clean.length !== 6) return '#1e293b';
      let r = parseInt(clean.substr(0, 2), 16);
      let g = parseInt(clean.substr(2, 2), 16);
      let b = parseInt(clean.substr(4, 2), 16);
      r = Math.max(0, Math.min(255, Math.round(r * (100 + percent) / 100)));
      g = Math.max(0, Math.min(255, Math.round(g * (100 + percent) / 100)));
      b = Math.max(0, Math.min(255, Math.round(b * (100 + percent) / 100)));
      return '#' + [r, g, b].map(function(x) { return x.toString(16).padStart(2, '0'); }).join('');
    }

    function escapeHtml(str) {
      return String(str || '').replace(/[&<>"']/g, function(m) {
        return {
          '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[m];
      });
    }
 
