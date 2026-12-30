// ============================================================================
// game.js — APA Raise the Standard (Full-Screen Vertical 1-Hand Arcade Engine)
// ============================================================================

(function () {
window.APA = window.APA || {};
const {
  GAME_W,
  GAME_H,
  AIM_BOUNDS,
  createSpriteBank,
  drawPixelText,
  ArcadeAudio,
  LANES,
  TRAVELER_TYPES,
  Character,
  LanyardProjectile,
  FloorProp,
  FloatingPopup,
  Particle,
  PottedPlant,
  JetCoffeeSign,
  AirportTrashCan,
  TerminalWindowPane,
  DepartSign,
  ApaLogoSign,
  IntroScreen,
  ExplainerVideo,
} = window.APA;

const ROUND_DURATION = 30.0;
const STREAK_TARGET = 7;
const TARGET_FPS = 60;
const MIN_FRAME_MS = 1000 / TARGET_FPS - 0.5;
const MAX_PARTICLES = 110;

class APARaiseTheStandardGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false }) || this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.cabinetEl = document.getElementById('arcadeCabinet');
    this._canvasRect = null;
    this._activePointerId = null;
    this._rafId = null;
    this._pausedForVisibility = false;
    this._boundLoop = (ts) => this._loop(ts);

    this.sprites = createSpriteBank();
    this.audio = new ArcadeAudio();
    this.intro = new IntroScreen(this.sprites);
    this.explainer = new ExplainerVideo(this.sprites, this.audio);

    // Global Shared Firebase Firestore Leaderboard (zero localStorage!)
    this.leaderboard = window.APA.Leaderboard || null;
    this.globalScores = [];
    this.globalScoresLoading = false;
    this.globalScoresLoaded = false;
    this.globalScoresError = null;
    this.firebaseReachable = null; // null = loading, true = reachable, false = unreachable
    this.resultsView = 'leaderboard'; // 'leaderboard' | 'stats'
    this.userChoseStatsView = false;
    this.hiScore = 0;
    this.submittedScoreId = null;
    this.scoreSubmitted = false;
    this.isSubmittingScore = false;
    this.hasSeenExplainer = false;
    this.introGateDismissed = false;

    // Game State: 'INTRO' | 'EXPLAINER' | 'READY' | 'PLAYING' | 'TIMEUP' | 'RESULTS'
    this.state = 'INTRO';
    this.stateTimer = 0;
    this.nowSec = 0;

    // Round stats
    this.score = 0;
    this.timeLeft = ROUND_DURATION;
    this.streak = 0;
    this.streakPips = 0;
    this.streakFullFlashTimer = 0;
    this._lastRtsVoiceTime = -10;
    this.bestStreak = 0;
    this.pilotsHit = 0;
    this.pilotPoints = 0;
    this.pilotHitsByTier = { far175: 0, far125: 0, mid100: 0, near50: 0 };
    this.travelersHit = 0;
    this.itemsDamaged = 0;
    this.rtsBonuses = 0;
    this.throwsTotal = 0;
    this.newHiScore = false;

    // Aiming (Full-Screen 1-Hand Tap & Aim — No Foreground Arm Blocking View!)
    this.handX = GAME_W / 2;
    this.targetHandX = GAME_W / 2;
    this.aimY = AIM_BOUNDS.defaultY;
    this.targetAimY = AIM_BOUNDS.defaultY;
    this.throwCooldown = 0;
    this.keys = { left: false, right: false, up: false, down: false };

    // Entities & Destructible Background Props / Individual Breakable Windows
    this.characters = [];
    this.projectiles = [];
    this.floorProps = [];
    this.popups = [];
    this.particles = [];
    this.plants = [new PottedPlant(88), new PottedPlant(244)];
    this.coffeeSign = new JetCoffeeSign();
    this.departSign = new DepartSign();
    this.apaSign = new ApaLogoSign();
    this.trashCans = [new AirportTrashCan(135)];
    this.windowPanes = this._createWindowPanes();
    this.spawnTimer = 0;
    this.spawnCount = 0;

    // Arcade Juice / Feedback Timers
    this.screenShake = 0;
    this.redFlash = 0;
    this.goldFlash = 0;
    this.rtsBannerTimer = 0;
    this.finalCallBannerTimer = 0;
    this.finalCallTriggered = false;
    this.lastBeepSecond = 6;
    this.tallyRevealStep = 0;
    this.tallyStepTimer = 0;

    // Dynamic Tarmac / Terminal Details
    this.clouds = [
      { x: 18, y: 82, w: 30, speed: 3.8 },
      { x: 174, y: 100, w: 34, speed: 3.0 },
      { x: 90, y: 122, w: 26, speed: 4.2 },
    ];
    this.tugX = 188;
    this.tugDir = 1;
    this.takeoffJet = { active: false, x: -24, y: 132, timer: 4.2 };
    this.fidsScroll = 0;
    this.fidsRows = [
      { flt: 'AA1987', dst: 'DFW', st: 'ON TIME' },
      { flt: 'AA0412', dst: 'ORD', st: 'BOARD' },
      { flt: 'AA0808', dst: 'LAX', st: 'GATE B7' },
      { flt: 'AA1776', dst: 'JFK', st: 'ON TIME' },
      { flt: 'AA0224', dst: 'MIA', st: 'BOARD' },
      { flt: 'AA0915', dst: 'CLT', st: 'GATE A1' },
    ];

    this._bindControls();
    this._bindViewportAndLifecycle();
    this.audio.onStateChange = () => this._syncSoundButton();
    this._syncMenus();
    this.audio.startMenuMusic();
    this._syncSoundButton();
    this._refreshGlobalLeaderboard();
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._boundLoop);
  }

  _createWindowPanes() {
    // 8 individual breakable terminal glass panes (4 upper, 4 lower) framed by mullions & central pillar
    return [
      // Upper Row (y: 60..109)
      new TerminalWindowPane(3, 60, 50, 49),
      new TerminalWindowPane(56, 60, 50, 49),
      new TerminalWindowPane(165, 60, 50, 49),
      new TerminalWindowPane(218, 60, 49, 49),
      // Lower Row (y: 112..180; left-outer stops cleanly above raised Jet Coffee fascia at y=158)
      new TerminalWindowPane(3, 112, 50, 46),
      new TerminalWindowPane(56, 112, 50, 68),
      new TerminalWindowPane(165, 112, 50, 68),
      new TerminalWindowPane(218, 112, 49, 68),
    ];
  }

  // ==========================================================================
  // GLOBAL FIREBASE FIRESTORE TOP 20 LEADERBOARD (WITH OFFLINE RANK/STATS FALLBACK)
  // ==========================================================================

  _isUsingAltStatsView() {
    return this.resultsView === 'stats' || this.firebaseReachable === false;
  }

  async _refreshGlobalLeaderboard() {
    if (!this.leaderboard) {
      this.globalScoresLoading = false;
      this.globalScoresLoaded = false;
      this.firebaseReachable = false;
      this.globalScoresError = 'Leaderboard unavailable right now.';
      if (this.state === 'RESULTS') {
        this.resultsView = 'stats';
        this._syncMenus();
      } else {
        this._renderLeaderboardList();
      }
      return;
    }

    this.globalScoresLoading = true;
    this.globalScoresError = null;
    this._renderLeaderboardList();

    const res = await this.leaderboard.fetchTopScores(20);
    this.globalScoresLoading = false;
    if (res.ok) {
      this.globalScores = res.scores;
      this.globalScoresLoaded = true;
      this.firebaseReachable = true;
      this.globalScoresError = null;
      this.hiScore = res.scores.length > 0 ? res.scores[0].score : 0;
      if ((this.state === 'TIMEUP' || this.state === 'RESULTS') && !this.scoreSubmitted) {
        this.newHiScore = this.score > 0 && this.score > this.hiScore;
      }
      if (this.state === 'RESULTS' && !this.userChoseStatsView) {
        this.resultsView = 'leaderboard';
      }
    } else {
      this.globalScoresLoaded = false;
      this.firebaseReachable = false;
      this.globalScoresError = res.error || 'Leaderboard unavailable right now.';
      if (this.state === 'RESULTS') {
        this.resultsView = 'stats';
      }
    }

    this._updateMenuBestDisplay();
    if (this.state === 'RESULTS') {
      this._syncMenus();
    } else {
      this._renderLeaderboardList();
    }
  }

  _updateMenuBestDisplay() {
    const hiScoreEl = document.getElementById('menuHiScore');
    if (!hiScoreEl) return;
    if (this.hiScore > 0) {
      hiScoreEl.textContent = `HIGH SCORE ${this.hiScore}`;
    } else {
      hiScoreEl.textContent = '';
    }
  }

  _setSubmitMessage(text, kind = '') {
    const msgEl = document.getElementById('scoreSubmitMsg');
    if (!msgEl) return;
    msgEl.textContent = text || '';
    msgEl.classList.remove('is-error', 'is-success');
    if (kind === 'error') msgEl.classList.add('is-error');
    if (kind === 'success') msgEl.classList.add('is-success');
  }

  _syncScoreSubmissionUI() {
    const form = document.getElementById('scoreSubmitForm');
    const hiBanner = document.getElementById('highScoreBanner');
    const row = document.getElementById('scoreSubmitRow');
    const input = document.getElementById('playerNameInput');
    const submitBtn = document.getElementById('btnSubmitScore');
    if (!form || !row) return;

    if (this._isUsingAltStatsView()) {
      form.classList.add('hidden');
      if (hiBanner) hiBanner.classList.add('hidden');
      return;
    }

    const canSubmit = this.score > 0;
    const showHighScore = Boolean(this.newHiScore && this.score > 0);
    if (hiBanner) {
      hiBanner.classList.toggle('hidden', !showHighScore);
    }
    form.classList.toggle('hidden', !canSubmit && !this.scoreSubmitted && !showHighScore);
    row.classList.toggle('hidden', !canSubmit || this.scoreSubmitted);

    if (input) {
      input.disabled = this.isSubmittingScore || this.scoreSubmitted;
    }
    if (submitBtn) {
      submitBtn.disabled = this.isSubmittingScore || this.scoreSubmitted;
      submitBtn.textContent = this.isSubmittingScore ? '...' : 'SUBMIT';
    }
  }

  async _handleScoreSubmit(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (this.state !== 'RESULTS' || this.scoreSubmitted || this.isSubmittingScore) return;
    if (this.score <= 0) {
      this._setSubmitMessage('Score points to submit to the board.', 'error');
      return;
    }

    const input = document.getElementById('playerNameInput');
    const rawName = input ? input.value : '';

    if (!this.leaderboard) {
      this._setSubmitMessage('Leaderboard unavailable right now.', 'error');
      return;
    }

    const check = this.leaderboard.validateName(rawName);
    if (!check.ok) {
      this._setSubmitMessage(check.error, 'error');
      if (input) input.focus();
      return;
    }

    this.isSubmittingScore = true;
    this._syncScoreSubmissionUI();
    this._setSubmitMessage('SAVING SCORE...', '');

    const res = await this.leaderboard.submitScore(check.name, this.score);
    this.isSubmittingScore = false;

    if (!res.ok) {
      this._syncScoreSubmissionUI();
      this._setSubmitMessage(res.error || 'Could not save score.', 'error');
      return;
    }

    this.scoreSubmitted = true;
    this.submittedScoreId = res.id;
    if (input) input.blur();
    this._syncScoreSubmissionUI();
    this._setSubmitMessage(`POSTED AS ${res.name}!`, 'success');
    this.audio.playStartCoin();

    await this._refreshGlobalLeaderboard();
  }

  _renderLeaderboardList() {
    const listEl = document.getElementById('leaderboardList');
    if (!listEl) return;
    listEl.textContent = '';

    if (this.globalScoresLoading && this.globalScores.length === 0) {
      const status = document.createElement('div');
      status.className = 'leaderboard-status';
      status.textContent = 'LOADING LEADERBOARD...';
      listEl.appendChild(status);
      return;
    }

    if (this.globalScoresError && this.globalScores.length === 0) {
      const status = document.createElement('div');
      status.className = 'leaderboard-status is-error';
      status.textContent = this.globalScoresError;
      listEl.appendChild(status);
      return;
    }

    // 2-Column Top 20 Layout: Ranks 1-10 on left, Ranks 11-20 on right
    const colsWrap = document.createElement('div');
    colsWrap.className = 'leaderboard-columns';

    const buildColumn = (startIdx, endIdx) => {
      const col = document.createElement('div');
      col.className = 'leaderboard-col';

      for (let i = startIdx; i < endIdx; i++) {
        const entry = this.globalScores[i];
        const row = document.createElement('div');
        row.className = 'leaderboard-row';
        row.setAttribute('role', 'listitem');
        if (!entry) {
          row.classList.add('is-empty');
        } else {
          if (i === 0) row.classList.add('is-top1');
          else if (i === 1) row.classList.add('is-top2');
          else if (i === 2) row.classList.add('is-top3');
          if (this.submittedScoreId && entry.id === this.submittedScoreId) {
            row.classList.add('is-mine');
          }
        }

        const rankSpan = document.createElement('span');
        rankSpan.className = 'lb-rank';
        rankSpan.textContent = `${i + 1}.`;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'lb-name';
        nameSpan.textContent = entry ? entry.name : '---';

        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'lb-score';
        scoreSpan.textContent = entry ? String(entry.score) : '-';

        row.appendChild(rankSpan);
        row.appendChild(nameSpan);
        row.appendChild(scoreSpan);
        col.appendChild(row);
      }
      return col;
    };

    colsWrap.appendChild(buildColumn(0, 10));
    colsWrap.appendChild(buildColumn(10, 20));
    listEl.appendChild(colsWrap);
  }

  // ==========================================================================
  // INPUT, VIEWPORT & 1-HAND DIRECT TAP CONTROLS
  // ==========================================================================

  _refreshCanvasRect() {
    this._canvasRect = this.canvas.getBoundingClientRect();
    return this._canvasRect;
  }

  _canvasCoords(clientX, clientY, forceRefresh = false) {
    const rect = (!forceRefresh && this._canvasRect && this._canvasRect.width > 0)
      ? this._canvasRect
      : this._refreshCanvasRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { x: GAME_W / 2, y: AIM_BOUNDS.defaultY };
    }
    const x = ((clientX - rect.left) / rect.width) * GAME_W;
    const y = ((clientY - rect.top) / rect.height) * GAME_H;
    return { x: Math.max(0, Math.min(GAME_W, x)), y: Math.max(0, Math.min(GAME_H, y)) };
  }

  _clampHandX(x) {
    return Math.max(12, Math.min(GAME_W - 12, x));
  }

  _clampAimY(y) {
    return Math.max(AIM_BOUNDS.minY, Math.min(AIM_BOUNDS.maxY, y));
  }

  _bindViewportAndLifecycle() {
    const syncViewport = () => {
      this._canvasRect = null;
      if (typeof window !== 'undefined' && (window.scrollX !== 0 || window.scrollY !== 0)) {
        window.scrollTo(0, 0);
      }
      if (this.cabinetEl) {
        const isLandscape = window.innerWidth > window.innerHeight;
        this.cabinetEl.classList.toggle('is-landscape', isLandscape);
        this.cabinetEl.classList.toggle('is-portrait', !isLandscape);
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', () => {
      syncViewport();
      setTimeout(syncViewport, 120);
      setTimeout(syncViewport, 320);
    }, { passive: true });

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewport, { passive: true });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._pausedForVisibility = true;
        this.keys.left = false;
        this.keys.right = false;
        this.keys.up = false;
        this.keys.down = false;
        this._activePointerId = null;
        if (this._rafId !== null) {
          cancelAnimationFrame(this._rafId);
          this._rafId = null;
        }
        this.audio.suspendForBackground();
      } else if (this._pausedForVisibility) {
        this._pausedForVisibility = false;
        this._canvasRect = null;
        this.audio.resumeFromBackground();
        this._lastTime = performance.now();
        if (this._rafId === null) {
          this._rafId = requestAnimationFrame(this._boundLoop);
        }
      }
    });

    window.addEventListener('blur', () => {
      this.keys.left = false;
      this.keys.right = false;
      this.keys.up = false;
      this.keys.down = false;
      this._activePointerId = null;
    });
  }

  _bindControls() {
    // Direct 1-Hand Tap / Click on Full-Screen Playfield Canvas
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.audio.unlock();
      this._activePointerId = e.pointerId;
      if (typeof this.canvas.setPointerCapture === 'function') {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const pt = this._canvasCoords(e.clientX, e.clientY, true);
      this.targetHandX = this._clampHandX(pt.x);
      this.handX = this.targetHandX;
      this.targetAimY = this._clampAimY(pt.y);
      this.aimY = this.targetAimY;
      this._handlePrimaryAction(pt);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerId !== this._activePointerId) return;
      const pt = this._canvasCoords(e.clientX, e.clientY);
      this.targetHandX = this._clampHandX(pt.x);
      this.targetAimY = this._clampAimY(pt.y);
    });

    const releaseCanvasPointer = (e) => {
      if (e.pointerId === this._activePointerId) {
        this._activePointerId = null;
      }
    };
    this.canvas.addEventListener('pointerup', releaseCanvasPointer);
    this.canvas.addEventListener('pointercancel', releaseCanvasPointer);
    this.canvas.addEventListener('lostpointercapture', releaseCanvasPointer);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Keyboard Controls (Desktop Support — ignored while typing a leaderboard name!)
    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.keys.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.keys.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.keys.up = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.keys.down = true;
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this._handlePrimaryAction(null);
      } else if (e.code === 'KeyM') {
        this._toggleMute();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = false;
    });

    // Header Menu & Sound Buttons (Hidden during Gameplay States!)
    const menuBtn = document.getElementById('menuToggle');
    const muteBtn = document.getElementById('muteToggle');

    if (menuBtn) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.returnToMenu();
      });
    }
    if (muteBtn) {
      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this._toggleMute();
      });
    }

    // Start Menu, Explainer Back/Next, Score Submit & Results Overlay Controls
    const btnStartGame = document.getElementById('btnStartGame');
    const btnHowToPlay = document.getElementById('btnHowToPlay');
    const btnBackExplainer = document.getElementById('btnBackExplainer');
    const btnSkipExplainer = document.getElementById('btnSkipExplainer');
    const btnPlayAgain = document.getElementById('btnPlayAgain');
    const btnMainMenu = document.getElementById('btnMainMenu');
    const scoreSubmitForm = document.getElementById('scoreSubmitForm');
    const playerNameInput = document.getElementById('playerNameInput');

    if (scoreSubmitForm) {
      scoreSubmitForm.addEventListener('submit', (e) => {
        this._handleScoreSubmit(e);
      });
    }
    if (playerNameInput) {
      playerNameInput.addEventListener('input', () => {
        if (playerNameInput.value.length > 15) {
          playerNameInput.value = playerNameInput.value.slice(0, 15);
        }
        this._setSubmitMessage('', '');
      });
    }

    const tapToPlayOverlay = document.getElementById('tapToPlayOverlay');
    if (tapToPlayOverlay) {
      const dismissFromEvent = (e) => {
        if (e.type === 'pointerdown' && e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        this._dismissIntroGate();
      };
      tapToPlayOverlay.addEventListener('touchstart', dismissFromEvent, { passive: false });
      tapToPlayOverlay.addEventListener('pointerdown', dismissFromEvent);
      tapToPlayOverlay.addEventListener('click', dismissFromEvent);
      tapToPlayOverlay.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          this._dismissIntroGate();
        }
      });
    }

    if (btnStartGame) {
      btnStartGame.addEventListener('click', (e) => {
        e.stopPropagation();
        this.playFromMenu();
      });
    }
    if (btnHowToPlay) {
      btnHowToPlay.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startExplainer();
      });
    }
    if (btnBackExplainer) {
      btnBackExplainer.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        if (this.state !== 'EXPLAINER') return;
        const exitToMenu = this.explainer.previousSlide();
        if (exitToMenu) {
          this.returnToMenu();
        } else {
          this._syncExplainerButton();
          this.audio.playStartCoin();
        }
      });
    }
    if (btnSkipExplainer) {
      btnSkipExplainer.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        if (this.state !== 'EXPLAINER') return;
        const done = this.explainer.advanceSlide();
        if (done) {
          this.startRound();
        } else {
          this._syncExplainerButton();
          this.audio.playStartCoin();
        }
      });
    }
    if (btnPlayAgain) {
      btnPlayAgain.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startRound();
      });
    }
    if (btnMainMenu) {
      btnMainMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.returnToMenu();
      });
    }
    const btnResultsStats = document.getElementById('btnResultsStats');
    if (btnResultsStats) {
      btnResultsStats.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        if (this.state !== 'RESULTS' || this.firebaseReachable === false) return;
        const switchingToStats = !this._isUsingAltStatsView();
        this.resultsView = switchingToStats ? 'stats' : 'leaderboard';
        this.userChoseStatsView = switchingToStats;
        this.audio.playTallyTick();
        this._syncMenus();
      });
    }
  }

  _dismissIntroGate() {
    if (this.introGateDismissed) return;
    this.introGateDismissed = true;
    this.audio.unlock();
    this.audio.startMenuMusic();
    this._syncMenus();
    this._syncSoundButton();
  }

  _syncExplainerButton() {
    const btn = document.getElementById('btnSkipExplainer');
    const footerLabel = document.getElementById('explainerFooterLabel');
    const slide = this.explainer.slideIndex;
    const isStart = this.state === 'EXPLAINER' && slide === 3;

    if (btn) {
      btn.classList.toggle('is-arrow-next', !isStart);
      btn.setAttribute('aria-label', isStart ? 'Start Game' : 'Next How To Play Screen');
    }
    if (footerLabel) {
      const showFooter = this.state === 'EXPLAINER' && (slide === 1 || slide === 2);
      footerLabel.classList.toggle('hidden', !showFooter);
    }
  }

  _syncMenus() {
    const startMenu = document.getElementById('startMenuOverlay');
    const tapToPlayOverlay = document.getElementById('tapToPlayOverlay');
    const explainerOverlay = document.getElementById('explainerOverlay');
    const resultsMenu = document.getElementById('resultsMenuOverlay');
    const leaderboardPanel = document.getElementById('leaderboardPanel');
    const resultsStatsBtn = document.getElementById('btnResultsStats');
    const menuBtn = document.getElementById('menuToggle');
    const muteBtn = document.getElementById('muteToggle');
    const isResults = this.state === 'RESULTS';
    const isAltStats = isResults && this._isUsingAltStatsView();

    if (this.cabinetEl) {
      this.cabinetEl.dataset.state = this.state;
    }
    this._updateMenuBestDisplay();
    if (startMenu) {
      startMenu.classList.toggle('hidden', this.state !== 'INTRO');
    }
    if (tapToPlayOverlay) {
      tapToPlayOverlay.classList.toggle('hidden', this.introGateDismissed || this.state !== 'INTRO');
    }
    if (explainerOverlay) {
      explainerOverlay.classList.toggle('hidden', this.state !== 'EXPLAINER');
    }
    if (resultsMenu) {
      resultsMenu.classList.toggle('hidden', !isResults);
      resultsMenu.classList.toggle('is-alt-stats', isAltStats);
    }
    if (leaderboardPanel) {
      leaderboardPanel.classList.toggle('hidden', !isResults || isAltStats);
    }
    if (resultsStatsBtn) {
      const showStatsToggle = isResults && this.firebaseReachable !== false;
      resultsStatsBtn.classList.toggle('hidden', !showStatsToggle);
      resultsStatsBtn.textContent = isAltStats ? 'BACK' : 'STATS';
      resultsStatsBtn.setAttribute(
        'aria-label',
        isAltStats ? 'Back to Global Leaderboard' : 'View Detailed Stats and Rank'
      );
    }
    if (menuBtn) {
      const inGameplay = this.state === 'READY' || this.state === 'PLAYING';
      menuBtn.classList.toggle('hidden', !inGameplay);
    }
    if (muteBtn) {
      muteBtn.classList.toggle('hidden', this.state !== 'INTRO');
    }
    if (isResults) {
      this._syncScoreSubmissionUI();
      if (!isAltStats) {
        this._renderLeaderboardList();
      }
    }
    this._syncExplainerButton();
    this._canvasRect = null;
  }

  playFromMenu() {
    this.introGateDismissed = true;
    this.audio.unlock();
    if (!this.hasSeenExplainer) {
      this.startExplainer();
    } else {
      this.startRound();
    }
  }

  startExplainer() {
    this.introGateDismissed = true;
    this.audio.unlock();
    this.audio.stopBGM();
    this.audio.stopMenuMusic();
    this.audio.stopAirportAmbience();
    this.hasSeenExplainer = true;
    this.explainer.reset();
    this.state = 'EXPLAINER';
    this.stateTimer = 0;
    this._syncMenus();
  }

  returnToMenu() {
    this.audio.stopBGM();
    this.audio.stopAirportAmbience();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    this.state = 'INTRO';
    this.stateTimer = 0;
    this._syncMenus();
    this.audio.startMenuMusic();
  }

  _syncSoundButton() {
    const btn = document.getElementById('muteToggle');
    if (!btn) return;
    const blocked = this.state === 'INTRO' && this.audio.isAutoplayBlocked();
    btn.classList.toggle('needs-unlock', blocked);
  }

  _toggleMute(forceState) {
    // If browser blocked autoplay and user taps SOUND on Main Menu, start the music without muting it!
    if (typeof forceState !== 'boolean' && !this.audio.muted && this.audio.isAutoplayBlocked()) {
      this.audio.unlock();
      this._syncSoundButton();
      return;
    }
    const next = typeof forceState === 'boolean' ? forceState : !this.audio.muted;
    this.audio.setMuted(next);
    const btn = document.getElementById('muteToggle');
    if (btn) {
      btn.classList.toggle('muted', next);
      btn.textContent = next ? 'MUTED' : 'SOUND';
      btn.setAttribute('aria-pressed', String(next));
    }
    this._syncSoundButton();
  }

  _handlePrimaryAction(pt) {
    if (this.state === 'INTRO' && !this.introGateDismissed) {
      this._dismissIntroGate();
      return;
    }

    const wasBlocked = this.state === 'INTRO' && this.audio.isAutoplayBlocked();
    this.audio.unlock();
    this._syncSoundButton();

    if (this.state === 'INTRO') {
      // On mobile browsers that block autoplay, a tap on the Main Menu canvas starts the music cleanly
      // without hijacking the tap away from the Main Menu (PLAY / HOW TO PLAY buttons still work immediately)
      if (pt && wasBlocked) return;
      this.playFromMenu();
      return;
    }

    if (this.state === 'EXPLAINER') {
      if (pt) {
        this.explainer.handleTap(pt.x, pt.y);
      }
      return;
    }

    if (this.state === 'PLAYING') {
      this._throwLanyard();
      return;
    }

    if (this.state === 'RESULTS' && this.stateTimer > 0.7 && !pt) {
      this.startRound();
    }
  }

  // ==========================================================================
  // ROUND LIFECYCLE
  // ==========================================================================

  startRound() {
    this.audio.ensureInit();
    this.audio.stopMenuMusic();
    this.audio.playStartCoin();

    this.hasSeenExplainer = true;
    this.state = 'READY';
    this.stateTimer = 0;
    this.resultsView = 'leaderboard';
    this.userChoseStatsView = false;
    this._syncMenus();

    this.score = 0;
    this.timeLeft = ROUND_DURATION;
    this.streak = 0;
    this.streakPips = 0;
    this.streakFullFlashTimer = 0;
    this._lastRtsVoiceTime = -10;
    this.bestStreak = 0;
    this.pilotsHit = 0;
    this.pilotPoints = 0;
    this.pilotHitsByTier = { far175: 0, far125: 0, mid100: 0, near50: 0 };
    this.travelersHit = 0;
    this.itemsDamaged = 0;
    this.rtsBonuses = 0;
    this.throwsTotal = 0;
    this.newHiScore = false;
    this.scoreSubmitted = false;
    this.submittedScoreId = null;
    this.isSubmittingScore = false;
    this._setSubmitMessage('', '');
    const nameInput = document.getElementById('playerNameInput');
    if (nameInput) nameInput.value = '';

    this.handX = GAME_W / 2;
    this.targetHandX = GAME_W / 2;
    this.aimY = AIM_BOUNDS.defaultY;
    this.targetAimY = AIM_BOUNDS.defaultY;
    this.throwCooldown = 0;

    this.characters = [];
    this.projectiles = [];
    this.floorProps = [];
    this.popups = [];
    this.particles = [];
    this.plants = [new PottedPlant(88), new PottedPlant(244)];
    this.coffeeSign = new JetCoffeeSign();
    this.departSign = new DepartSign();
    this.apaSign = new ApaLogoSign();
    this.trashCans = [new AirportTrashCan(135)];
    this.windowPanes = this._createWindowPanes();
    this.spawnTimer = 0;
    this.spawnCount = 0;

    this.screenShake = 0;
    this.redFlash = 0;
    this.goldFlash = 0;
    this.rtsBannerTimer = 0;
    this.finalCallBannerTimer = 0;
    this.finalCallTriggered = false;
    this.lastBeepSecond = 6;
    this.readyCountdownStep = 4;

    this.audio.startAirportAmbience();
    this.audio.playPAChime(false);
    this.audio.speak('Prepare to Launch!', { rate: 1.12, pitch: 1.10, priority: true });
  }

  _finishRound() {
    this.state = 'TIMEUP';
    this.stateTimer = 0;
    this.audio.stopBGM();
    this.audio.playTimeUp();
    this.audio.speak('Time up!', { rate: 1.15, pitch: 1.05, priority: true });

    this.scoreSubmitted = false;
    this.submittedScoreId = null;
    this.isSubmittingScore = false;
    this._setSubmitMessage('', '');
    this.newHiScore = this.score > 0 && this.globalScoresLoaded && this.score > this.hiScore;
    this._refreshGlobalLeaderboard();
  }

  _throwLanyard() {
    if (this.throwCooldown > 0 || this.projectiles.length >= 4) return;
    this.throwCooldown = 0.16;
    this.throwsTotal++;

    const proj = new LanyardProjectile(this.handX, this.handX, this.aimY);
    this.projectiles.push(proj);
    this.audio.playThrow();
  }

  // ==========================================================================
  // SPAWNER & COLLISION ENGINE (5 Enlarged Rows + Varied Speeds + Breakable Windows!)
  // ==========================================================================

  _spawnCharacter() {
    this.spawnCount++;
    const dir = Math.random() > 0.5 ? 1 : -1;

    // Keep at least 3 unhit pilots active across the concourse while filling rows with varied travelers!
    const currentPilots = this.characters.filter((c) => c.isPilot && !c.hasLanyard).length;
    const isPilot = currentPilots < 3 ? true : Math.random() < 0.36;

    // Count active occupants per lane
    const laneCounts = LANES.map(() => 0);
    for (const c of this.characters) {
      if (c.alive && c.laneIndex >= 0 && c.laneIndex < laneCounts.length) {
        laneCounts[c.laneIndex]++;
      }
    }

    let laneIndex;
    if (isPilot) {
      // Favor upper/mid rows (Lanes 0..2) with slightly more pilots along the bottom rows (Lanes 3 & 4)
      const pilotLaneWeights = [1.0, 1.0, 0.9, 0.42, 0.30];
      const weighted = laneCounts.map((cnt, i) => pilotLaneWeights[i] / (1 + cnt * 0.85));
      const totalW = weighted.reduce((sum, w) => sum + w, 0);
      let r = Math.random() * totalW;
      laneIndex = 0;
      for (let i = 0; i < weighted.length; i++) {
        r -= weighted[i];
        if (r <= 0) {
          laneIndex = i;
          break;
        }
      }
    } else {
      // Spread travelers evenly across all 5 rows (window edge to foreground)
      const minCount = Math.min(...laneCounts);
      const openLanes = [];
      for (let i = 0; i < laneCounts.length; i++) {
        if (laneCounts[i] <= minCount) openLanes.push(i);
      }
      laneIndex = openLanes[Math.floor(Math.random() * openLanes.length)];
    }

    let speed;
    const REGULAR_TRAVELERS = ['stroller', 'coffee', 'suitcase', 'phone', 'tourist'];
    let travelerType = REGULAR_TRAVELERS[this.spawnCount % REGULAR_TRAVELERS.length];
    if (isPilot) {
      // Doubled pilot speeds (2x): leisurely -> brisk -> late-for-gate sprint!
      const tier = Math.random();
      if (tier < 0.28) speed = 68 + Math.random() * 38;        // Leisurely captain (68..106)
      else if (tier < 0.72) speed = 124 + Math.random() * 60;  // Brisk walk (124..184)
      else speed = 200 + Math.random() * 84;                   // Late-for-gate hustle (200..284)!
    } else {
      const activeWheelchairs = this.characters.filter(
        (c) => c.alive && !c.isPilot && c.travelerType === 'wheelchair'
      ).length;
      if (activeWheelchairs === 0 && Math.random() < 0.055) {
        travelerType = 'wheelchair';
      } else if (Math.random() < 0.50) {
        travelerType = REGULAR_TRAVELERS[Math.floor(Math.random() * REGULAR_TRAVELERS.length)];
      }
      // Consistent fixed speed per traveler type (2x faster overall; wheelchair moves slowly!)
      const TRAVELER_SPEEDS = {
        wheelchair: 24,  // Woman in wheelchair moves slowly
        tourist:    76,  // Leisurely tourist
        stroller:   80,  // Parent pushing stroller
        phone:      112, // Distracted phone walker
        coffee:     180, // Brisk coffee commuter
        suitcase:   245, // Sprinting suitcase runner
      };
      speed = TRAVELER_SPEEDS[travelerType] || 112;
    }

    const scaleEst = isPilot ? LANES[laneIndex].scale * 1.05 : LANES[laneIndex].scale * 1.18;
    const spawnX = dir === 1 ? -38 * scaleEst : GAME_W + 38 * scaleEst;
    const tooClose = this.characters.some(
      (c) => c.laneIndex === laneIndex && Math.abs(c.x - spawnX) < 64 * scaleEst
    );
    if (tooClose) return;

    const ch = new Character({
      isPilot,
      variantIndex: Math.floor(Math.random() * 4),
      travelerType,
      laneIndex,
      dir,
      speed,
    });
    this.characters.push(ch);
  }

  _checkProjectileHits(proj) {
    // 1. Check all 5 character lanes Front-to-Back (Lane 4 Foreground -> Lane 0 Furthest)
    for (let li = LANES.length - 1; li >= 0; li--) {
      if (proj.checkedLanes.has(li)) continue;
      const lane = LANES[li];

      if (proj.z >= lane.zMin && proj.prevZ <= lane.zMax) {
        const candidates = this.characters.filter(
          (c) =>
            c.laneIndex === li &&
            c.alive &&
            !c.hasLanyard &&
            (!c.wasHit || (c.travelerType === 'wheelchair' && c.wheelchairStage === 1 && c.hitTimer >= 1.0))
        );

        let bestMatch = null;
        let bestDist = Infinity;
        for (const ch of candidates) {
          const dx = Math.abs(proj.x - ch.x);
          const hitW = ch.getHitWidth() + 5 * ch.getScale();
          const yBounds = ch.getHitYBounds();
          if (dx <= hitW && proj.y >= yBounds.top && proj.y <= yBounds.bottom && dx < bestDist) {
            bestDist = dx;
            bestMatch = ch;
          }
        }

        if (bestMatch) {
          proj.alive = false;
          if (bestMatch.isPilot) {
            this._onPilotLanyarded(bestMatch, proj.x, bestMatch.getChestY());
          } else {
            this._onTravelerAccident(bestMatch, proj.x, bestMatch.getChestY());
          }
          return;
        }

        if (proj.z >= lane.zMax) {
          proj.checkedLanes.add(li);
        }
      }
    }

    // 2. Destructible Back-Wall Props & Individual Breakable Windows (0 pts given or lost!)
    if (proj.alive && proj.z >= 0.84) {
      // A0. Illuminated "APA" Logo Lightbox Sign above DEPART pillar (lights up & glows inside when hit!)
      if (
        this.apaSign &&
        Math.abs(proj.x - this.apaSign.cx) <= 27 &&
        Math.abs(proj.y - this.apaSign.cy) <= 19
      ) {
        proj.alive = false;
        this._onApaSignHit(proj.x, proj.y);
        return;
      }

      // A. "DEPART" Central Pillar Sign (1st hit: falls crooked; 2nd hit: falls on the ground!)
      if (
        this.departSign &&
        this.departSign.canHit() &&
        Math.abs(proj.x - this.departSign.cx) <= 27 &&
        Math.abs(proj.y - this.departSign.cy) <= 23
      ) {
        proj.alive = false;
        this._onDepartSignHit(proj.x, proj.y);
        return;
      }

      // B. "JET COFFEE" Kiosk Sign
      if (
        this.coffeeSign &&
        !this.coffeeSign.fallen &&
        proj.x >= 6 &&
        proj.x <= 84 &&
        proj.y >= 156 &&
        proj.y <= 176
      ) {
        proj.alive = false;
        this._onCoffeeSignHit(proj.x);
        return;
      }

      // C. Central Airport Trash Can under DEPART pillar
      for (const can of this.trashCans) {
        if (can.hitState) continue;
        if (Math.abs(proj.x - can.cx) <= 13 && proj.y >= 178 && proj.y <= 204) {
          proj.alive = false;
          this._onTrashCanHit(can, proj.x);
          return;
        }
      }

      // D. Potted Palm Plants
      for (const plant of this.plants) {
        if (plant.broken) continue;
        if (Math.abs(proj.x - plant.cx) <= 13 && proj.y >= 164 && proj.y <= 204) {
          proj.alive = false;
          this._onPlantHit(plant, proj.x, proj.y);
          return;
        }
      }

      // E. Individual Breakable Terminal Windows (0 points, streak untouched!)
      for (const pane of this.windowPanes) {
        if (pane.broken) continue;
        if (pane.contains(proj.x, proj.y)) {
          proj.alive = false;
          this._onWindowHit(pane, proj.x, proj.y);
          return;
        }
      }
    }
  }

  _onApaSignHit(hx, hy) {
    if (!this.apaSign) return;
    const hitKind = this.apaSign.hit();
    if (hitKind === 'on') this.itemsDamaged++;
    // APA lightbox illuminates with bright glow — 0 pts, streak untouched!
    this.audio.playSignLightOn();

    const cols = ['#ffffff', '#a8e4ff', '#ffd447', '#ec1c24'];
    for (let i = 0; i < 14; i++) {
      this.particles.push(
        new Particle(
          this.apaSign.cx + (Math.random() - 0.5) * 40,
          this.apaSign.cy + (Math.random() - 0.5) * 24,
          (Math.random() - 0.5) * 90,
          -20 - Math.random() * 48,
          cols[i % cols.length],
          2,
          0.48 + Math.random() * 0.18
        )
      );
    }
  }

  _onDepartSignHit(hx, hy) {
    const newStage = this.departSign.hit(hx);
    if (!newStage) return;
    if (newStage === 1) this.itemsDamaged++;
    // 1st hit: falls crooked; 2nd hit: falls onto the concourse floor — 0 pts, streak untouched!
    this.audio.playSignFall();
    if (newStage === 2) {
      this.screenShake = Math.max(this.screenShake, 0.12);
    }

    // Electrical monitor sparks & metallic mounting bracket flecks!
    const cols = ['#ffd84d', '#7cd4ff', '#ffffff', '#8c9eb5'];
    const count = newStage === 2 ? 16 : 10;
    for (let i = 0; i < count; i++) {
      this.particles.push(
        new Particle(
          hx + (Math.random() - 0.5) * 26,
          hy + (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 95,
          -28 - Math.random() * 52,
          cols[i % cols.length],
          2,
          0.48 + Math.random() * 0.15
        )
      );
    }
  }

  _onWindowHit(pane, hx, hy) {
    if (!pane.hit(hx, hy)) return;
    this.itemsDamaged++;
    // Individual window shatters — NO points given or lost, streak untouched!
    this.audio.playGlassBreak();
    this.screenShake = Math.max(this.screenShake, 0.08);

    // Sparkling icy-white & sky-blue falling glass shards!
    const shardCols = ['#ffffff', '#e0f6ff', '#a8e4ff', '#6cc5f7', '#cceeff'];
    for (let i = 0; i < 18; i++) {
      this.particles.push(
        new Particle(
          hx + (Math.random() - 0.5) * 18,
          hy + (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 95,
          -20 - Math.random() * 45,
          shardCols[i % shardCols.length],
          i % 3 === 0 ? 3 : 2,
          0.55 + Math.random() * 0.25
        )
      );
    }
  }

  _onCoffeeSignHit(hx) {
    if (!this.coffeeSign.hit(hx)) return;
    this.itemsDamaged++;
    this.audio.playSignFall();

    const cols = ['#5c3a2b', '#e39c39', '#ffe082', '#8c9eb5'];
    for (let i = 0; i < 12; i++) {
      this.particles.push(
        new Particle(
          45 + (Math.random() - 0.5) * 56,
          166 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 85,
          -30 - Math.random() * 45,
          cols[i % cols.length],
          2,
          0.52
        )
      );
    }
  }

  _onTrashCanHit(can, hx) {
    if (!can.hit(hx)) return;
    this.itemsDamaged++;
    this.audio.playTrashHit();

    const cols = ['#e8eef5', '#ffd447', '#e32e24', '#52b8ff', '#a9bad1'];
    for (let i = 0; i < 10; i++) {
      this.particles.push(
        new Particle(
          can.cx + (Math.random() - 0.5) * 10,
          can.baseY - 14 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 90,
          -35 - Math.random() * 55,
          cols[i % cols.length],
          2,
          0.50
        )
      );
    }
  }

  _onPlantHit(plant, hx, hy) {
    if (!plant.hit(hx)) return;
    this.itemsDamaged++;
    this.audio.playPlantBreak();

    const shardCols = ['#58667a', '#8c9eb5', '#c2d2e6'];
    const dirtCols = ['#3d2415', '#5e3922', '#7a4d30'];
    const leafCols = ['#1f6e3c', '#2da155', '#6be08f'];
    for (let i = 0; i < 6; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 10,
          plant.baseY - 8 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 95,
          -35 - Math.random() * 55,
          shardCols[i % shardCols.length],
          3,
          0.55
        )
      );
    }
    for (let i = 0; i < 6; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 10,
          plant.baseY - 10 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 75,
          -25 - Math.random() * 45,
          dirtCols[i % dirtCols.length],
          2,
          0.52
        )
      );
    }
    for (let i = 0; i < 5; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 12,
          plant.baseY - 23 + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 80,
          -35 - Math.random() * 50,
          leafCols[i % leafCols.length],
          3,
          0.62
        )
      );
    }
  }

  _onPilotLanyarded(pilot, hx, hy) {
    pilot.onPilotHit();
    this.pilotsHit++;
    this.streak++;
    this.streakPips++;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;

    // Distance-based pilot scoring across 5 rows (furthest top row = +175 in bright green!)
    let pts = 100;
    let popLabel = '+100';
    let popColor = '#a8f0ff';
    let popScale = 1;
    const isTopFarPilot = pilot.laneIndex === 0;
    if (pilot.laneIndex >= 3) {
      pts = 50;
      popLabel = '+50';
      popColor = '#80f4ff';
      this.pilotHitsByTier.near50++;
    } else if (pilot.laneIndex === 1) {
      pts = 125;
      popLabel = '+125';
      popColor = '#ffe552';
      this.pilotHitsByTier.far125++;
    } else if (isTopFarPilot) {
      pts = 175;
      popLabel = '+175 !';
      popColor = '#3dff7c';
      popScale = 2;
      this.pilotHitsByTier.far175++;
    } else {
      this.pilotHitsByTier.mid100++;
    }

    this.pilotPoints += pts;
    this.score += pts;

    const colors = isTopFarPilot
      ? ['#3dff7c', '#ffffff', '#ffd447', '#3388ff']
      : ['#ffd447', '#ffffff', '#e32e24', '#3388ff'];
    for (let i = 0; i < (isTopFarPilot ? 20 : 16); i++) {
      const ang = (i / (isTopFarPilot ? 20 : 16)) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 45 + Math.random() * 75;
      this.particles.push(
        new Particle(hx, hy, Math.cos(ang) * spd, Math.sin(ang) * spd - 25, colors[i % colors.length], 3, 0.48)
      );
    }

    // 7-IN-A-ROW "RAISE THE STANDARD!" STREAK BONUS (+250!)
    // Reset streakPips synchronously so rapid double pilot hits can NEVER trigger Raise the Standard twice!
    if (this.streakPips >= STREAK_TARGET) {
      this.streakPips = 0;
      this.streakFullFlashTimer = 0.65;
      this.rtsBonuses++;
      const streakBonus = 250;
      this.score += streakBonus;
      this.rtsBannerTimer = 2.05;
      this.goldFlash = 0.28;
      this.screenShake = 0.16;

      // Show ONLY the single combined score (pilot hit + Raise the Standard bonus) above the hit pilot!
      const combinedPts = pts + streakBonus;
      this.popups.push(
        new FloatingPopup(`+${combinedPts}`, pilot.x, pilot.y - 56 * pilot.getScale(), '#3dff7c', 2)
      );

      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 55 + Math.random() * 105;
        this.particles.push(
          new Particle(
            GAME_W / 2 + (Math.random() - 0.5) * 140,
            96 + (Math.random() - 0.5) * 28,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd - 35,
            colors[i % colors.length],
            3,
            0.75
          )
        );
      }

      if (isTopFarPilot) {
        this.audio.playFarShotExclamation();
      } else {
        this.audio.playPilotHit(this.streak);
      }
      this.audio.playRaiseTheStandardFanfare();
      if (this.nowSec - this._lastRtsVoiceTime >= 1.2) {
        this._lastRtsVoiceTime = this.nowSec;
        this.audio.speak('Raise the Standard!', { rate: 1.2, pitch: 1.15, volume: 1.0, priority: true });
      }
      return;
    }

    this.popups.push(new FloatingPopup(popLabel, pilot.x, pilot.y - 54 * pilot.getScale(), popColor, popScale));
    if (isTopFarPilot) {
      this.audio.playFarShotExclamation();
    } else {
      this.audio.playPilotHit(this.streak);
    }
  }

  _onTravelerAccident(traveler, hx, hy) {
    const isWheelchairSecondHit =
      traveler.travelerType === 'wheelchair' && traveler.wheelchairStage === 1;

    if (isWheelchairSecondHit) {
      traveler.onWheelchairSecondHit();
    } else {
      traveler.onTravelerHit();
    }

    this.travelersHit++;
    this.streak = 0;
    this.streakPips = 0;
    this.streakFullFlashTimer = 0;
    this.score = Math.max(0, this.score - 150);

    this.redFlash = 0.34;
    this.screenShake = isWheelchairSecondHit ? 0.28 : 0.22;

    const ts = traveler.getScale();
    this.popups.push(new FloatingPopup('-150', traveler.x, traveler.y - 54 * ts, '#ff5952', 1));

    if (isWheelchairSecondHit) {
      this.audio.playWheelchairSecondHit();
      // Leave the tipped empty wheelchair behind on the concourse floor!
      this.floorProps.push(
        new FloorProp({
          type: 'tipped_wheelchair',
          x: traveler.x + traveler.dir * 6 * ts,
          y: traveler.y,
          laneIndex: traveler.laneIndex,
          scale: ts,
          dir: traveler.dir,
        })
      );
      for (let i = 0; i < 14; i++) {
        this.particles.push(
          new Particle(
            hx, hy,
            (Math.random() - 0.5) * 105,
            -40 - Math.random() * 65,
            i % 2 === 0 ? '#ffd447' : '#ff5952',
            3, 0.52
          )
        );
      }
      return;
    }

    this.audio.playTravelerHit(traveler.travelerType);

    if (traveler.travelerType === 'coffee') {
      this.floorProps.push(
        new FloorProp({
          type: 'coffee_spill',
          x: traveler.x + traveler.dir * 8 * ts,
          y: traveler.y,
          laneIndex: traveler.laneIndex,
          scale: ts,
          dir: traveler.dir,
        })
      );
      for (let i = 0; i < 12; i++) {
        this.particles.push(
          new Particle(
            hx, hy,
            (Math.random() - 0.5) * 90,
            -35 - Math.random() * 65,
            i % 3 === 0 ? '#8c5228' : '#522c10',
            3, 0.55
          )
        );
      }
    } else if (traveler.travelerType === 'suitcase') {
      for (let i = 0; i < 3; i++) {
        this.floorProps.push(
          new FloorProp({
            type: 'flying_sock',
            x: traveler.x - traveler.dir * 8 * ts,
            y: traveler.y,
            laneIndex: traveler.laneIndex,
            scale: ts,
            dir: -traveler.dir,
          })
        );
      }
    } else if (traveler.travelerType === 'stroller') {
      for (let i = 0; i < 10; i++) {
        this.particles.push(
          new Particle(
            traveler.x + traveler.dir * 12 * ts,
            hy,
            (Math.random() - 0.5) * 85,
            -45 - Math.random() * 45,
            '#6ce3ff',
            2, 0.55
          )
        );
      }
    } else {
      for (let i = 0; i < 10; i++) {
        this.particles.push(
          new Particle(hx, hy, (Math.random() - 0.5) * 90, -30 - Math.random() * 55, '#ff7369', 2, 0.42)
        );
      }
    }
  }

  // ==========================================================================
  // MAIN LOOP (60 FPS DELTA-TIME PACED UPDATE + RENDER)
  // ==========================================================================

  _compactAlive(arr) {
    let write = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].alive) {
        arr[write++] = arr[i];
      }
    }
    arr.length = write;
  }

  _loop(ts) {
    if (this._pausedForVisibility) {
      this._rafId = null;
      return;
    }

    this._rafId = requestAnimationFrame(this._boundLoop);

    const elapsedMs = ts - this._lastTime;
    if (elapsedMs < MIN_FRAME_MS) return;

    this._lastTime = ts;
    const dt = Math.min(0.05, Math.max(0, elapsedMs / 1000));
    this.nowSec += dt;

    this._update(dt);
    this._render();
  }

  _update(dt) {
    this.stateTimer += dt;

    if (this.state === 'INTRO') {
      this.intro.update(dt);
      return;
    }

    if (this.state === 'EXPLAINER') {
      const done = this.explainer.update(dt);
      this._syncExplainerButton();
      if (done) {
        this.startRound();
      }
      return;
    }

    this._updateTerminalAmbience(dt);

    if (this.state === 'READY' || this.state === 'PLAYING') {
      const moveSpeed = 250;
      const aimSpeedY = 230;
      if (this.keys.left) this.targetHandX = this._clampHandX(this.targetHandX - moveSpeed * dt);
      if (this.keys.right) this.targetHandX = this._clampHandX(this.targetHandX + moveSpeed * dt);
      if (this.keys.up) this.targetAimY = this._clampAimY(this.targetAimY - aimSpeedY * dt);
      if (this.keys.down) this.targetAimY = this._clampAimY(this.targetAimY + aimSpeedY * dt);
      const lerpFactor = Math.min(1, dt * 26);
      this.handX += (this.targetHandX - this.handX) * lerpFactor;
      this.aimY += (this.targetAimY - this.aimY) * lerpFactor;
    }

    if (this.throwCooldown > 0) this.throwCooldown = Math.max(0, this.throwCooldown - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt);
    if (this.redFlash > 0) this.redFlash = Math.max(0, this.redFlash - dt);
    if (this.goldFlash > 0) this.goldFlash = Math.max(0, this.goldFlash - dt);
    if (this.rtsBannerTimer > 0) this.rtsBannerTimer = Math.max(0, this.rtsBannerTimer - dt);
    if (this.streakFullFlashTimer > 0) this.streakFullFlashTimer = Math.max(0, this.streakFullFlashTimer - dt);
    if (this.finalCallBannerTimer > 0) this.finalCallBannerTimer = Math.max(0, this.finalCallBannerTimer - dt);

    if (this.state === 'READY') {
      const stepDur = 0.75;
      const totalDur = stepDur * 3;
      const num = Math.max(1, 3 - Math.floor(this.stateTimer / stepDur));
      if (num < this.readyCountdownStep) {
        this.readyCountdownStep = num;
        this.audio.playCountdownBeep(num === 1);
      }
      if (this.stateTimer >= totalDur) {
        this.state = 'PLAYING';
        this.stateTimer = 0;
        this.audio.startBGM();
        // Immediately populate multiple rows when round starts!
        for (let i = 0; i < 4; i++) this._spawnCharacter();
        this.spawnTimer = 0.22;
      }
      return;
    }

    if (this.state === 'PLAYING') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);

      if (!this.finalCallTriggered && this.timeLeft <= 10.0) {
        this.finalCallTriggered = true;
        this.finalCallBannerTimer = 2.0;
        this.audio.setHurryMode(true);
        this.audio.playPAChime(true);
        this.audio.speak('Final boarding call!', { rate: 1.2, pitch: 1.12, priority: true });
      }

      const secCeil = Math.ceil(this.timeLeft);
      if (secCeil <= 5 && secCeil >= 1 && secCeil < this.lastBeepSecond) {
        this.lastBeepSecond = secCeil;
        this.audio.playCountdownBeep(secCeil === 1);
      }

      // Dynamic Spawning across 5 lively rows (up to 18 active characters!)
      const rushMul = this.finalCallTriggered ? 1.22 : 1.0;
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.characters.length < 20) {
        this._spawnCharacter();
        this.spawnTimer = (this.finalCallTriggered ? 0.11 : 0.15) + Math.random() * 0.08;
      }

      for (const ch of this.characters) {
        ch.update(dt, rushMul);
      }
      this._compactAlive(this.characters);

      for (const p of this.projectiles) {
        p.update(dt);
        if (p.alive) {
          this._checkProjectileHits(p);
        } else {
          this.audio.playMiss();
        }
      }
      this._compactAlive(this.projectiles);

      for (const wp of this.windowPanes) wp.update(dt);
      for (const pl of this.plants) pl.update(dt);
      if (this.coffeeSign) this.coffeeSign.update(dt);
      if (this.apaSign) this.apaSign.update(dt);
      if (this.departSign) this.departSign.update(dt);
      for (const tc of this.trashCans) tc.update(dt);
      for (const fp of this.floorProps) fp.update(dt);
      this._compactAlive(this.floorProps);

      for (const pop of this.popups) pop.update(dt);
      this._compactAlive(this.popups);

      if (this.particles.length > MAX_PARTICLES) {
        this.particles.splice(0, this.particles.length - MAX_PARTICLES);
      }
      for (const pt of this.particles) pt.update(dt);
      this._compactAlive(this.particles);

      if (this.timeLeft <= 0) {
        this._finishRound();
      }
      return;
    }

    if (this.state === 'TIMEUP') {
      for (const wp of this.windowPanes) wp.update(dt);
      for (const pl of this.plants) pl.update(dt);
      if (this.coffeeSign) this.coffeeSign.update(dt);
      if (this.apaSign) this.apaSign.update(dt);
      if (this.departSign) this.departSign.update(dt);
      for (const tc of this.trashCans) tc.update(dt);
      for (const pop of this.popups) pop.update(dt);
      for (const pt of this.particles) pt.update(dt);
      if (this.stateTimer >= 1.2) {
        this.state = 'RESULTS';
        this.stateTimer = 0;
        this.tallyRevealStep = 0;
        this.tallyStepTimer = 0;
        this.userChoseStatsView = false;
        this.resultsView = this.firebaseReachable === false ? 'stats' : 'leaderboard';
        this.audio.stopAirportAmbience();
        this._syncMenus();
        this.audio.startMenuMusic();
      }
      return;
    }

    if (this.state === 'RESULTS') {
      if (this.tallyRevealStep < 5) {
        this.tallyStepTimer += dt;
        if (this.tallyStepTimer >= 0.22) {
          this.tallyStepTimer = 0;
          this.tallyRevealStep++;
          this.audio.playTallyTick();
          if (this.tallyRevealStep === 5) {
            this.audio.playRaiseTheStandardFanfare();
          }
        }
      }
    }
  }

  _updateTerminalAmbience(dt) {
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > GAME_W + 30) c.x = -c.w - 10;
    }

    this.tugX += this.tugDir * 16 * dt;
    if (this.tugX > 250) this.tugDir = -1;
    if (this.tugX < 168) this.tugDir = 1;

    if (!this.takeoffJet.active) {
      this.takeoffJet.timer -= dt;
      if (this.takeoffJet.timer <= 0) {
        this.takeoffJet.active = true;
        this.takeoffJet.x = -24;
        this.takeoffJet.y = 132;
      }
    } else {
      this.takeoffJet.x += 48 * dt;
      this.takeoffJet.y -= 11 * dt;
      if (this.takeoffJet.x > GAME_W + 24 || this.takeoffJet.y < 72) {
        this.takeoffJet.active = false;
        this.takeoffJet.timer = 6.5 + Math.random() * 5;
      }
    }

    this.fidsScroll += dt * 0.45;
  }

  // ==========================================================================
  // RENDERING PIPELINE (Crisp Pixel-Aligned Vertical 270x540 — Full Playfield!)
  // ==========================================================================

  _render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    if (this.state === 'INTRO') {
      this.intro.draw(ctx, this.hiScore);
      return;
    }

    if (this.state === 'EXPLAINER') {
      this.explainer.draw(ctx);
      return;
    }

    ctx.save();

    if (this.screenShake > 0) {
      const mag = Math.ceil(this.screenShake * 16);
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag),
        Math.round((Math.random() - 0.5) * mag)
      );
    }

    // 1. Pre-baked Vertical Airport Terminal Background
    ctx.drawImage(this.sprites.terminalBg, 0, 0);

    // 2. Dynamic Window & Terminal Details (Clouds, Takeoff Jet, Beacons, Tug, Live FIDs)
    this._renderDynamicTerminalDetails(ctx);

    // 2b. Individual Breakable Terminal Window Panes (glass glint / shattered cracks & shards!)
    for (const wp of this.windowPanes) wp.draw(ctx);

    // 2c. Interactive Back-Wall Props (Potted Palms, JET COFFEE Sign, Trash Can, APA Lightbox & 2-Hit DEPART Sign)
    for (const pl of this.plants) pl.draw(ctx);
    if (this.coffeeSign) this.coffeeSign.draw(ctx);
    for (const tc of this.trashCans) tc.draw(ctx);
    if (this.apaSign) {
      this.apaSign.draw(ctx, this.nowSec);
    }
    if (this.departSign) {
      this.departSign.draw(ctx, this.fidsRows, this.fidsScroll, this.finalCallTriggered, this.nowSec);
    }

    // 3. Depth-Sorted 5-Lane World (Back -> Front: Spills, Enlarged Characters, Projectiles!)
    const numLanes = LANES.length;
    for (let li = 0; li < numLanes; li++) {
      for (const fp of this.floorProps) {
        if (fp.laneIndex === li) fp.draw(ctx, this.sprites);
      }
      for (const ch of this.characters) {
        if (ch.laneIndex === li) ch.draw(ctx, this.sprites, this.nowSec);
      }

      const zLow = li === numLanes - 1 ? 0.0 : LANES[li + 1].zCenter;
      const zHigh = li === 0 ? 1.2 : LANES[li].zCenter;
      for (const p of this.projectiles) {
        if (p.z >= zLow && p.z < zHigh) {
          p.draw(ctx, this.sprites);
        }
      }
    }

    // 4. Particles & Floating Score Popups
    for (const pt of this.particles) pt.draw(ctx);
    for (const pop of this.popups) pop.draw(ctx);

    // 5. Crisp Aiming Reticle (No player arm blocking the bottom rows!)
    if (this.state === 'READY' || this.state === 'PLAYING') {
      this._renderAimReticle(ctx);
    }

    // 6. Arcade Screen Edge Flashes
    if (this.redFlash > 0) {
      const a = (this.redFlash / 0.34) * 0.45;
      ctx.strokeStyle = `rgba(255, 38, 30, ${a})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, GAME_W, GAME_H);
    }
    if (this.goldFlash > 0) {
      const a = (this.goldFlash / 0.28) * 0.28;
      ctx.fillStyle = `rgba(255, 224, 102, ${a})`;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    // 7. Minimal Top Arcade HUD (Large TIME + 7-Wing STREAK only — no Score / Best clutter!)
    this._renderHUD(ctx);

    // 8. Mid-Screen Banners
    this._renderBanners(ctx);

    // 9. Vertical Mission Results Screen
    if (this.state === 'RESULTS') {
      this._renderResultsScreen(ctx);
    }

    ctx.restore();
  }

  _renderDynamicTerminalDetails(ctx) {
    // Drifting clouds & distant takeoff jet clipped strictly to Left & Right window bays
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 74, 106, 70);
    ctx.rect(164, 74, GAME_W - 164, 70);
    ctx.clip();

    for (const c of this.clouds) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(Math.round(c.x), c.y, c.w, 5);
      ctx.fillRect(Math.round(c.x + 6), c.y - 3, c.w - 14, 4);
    }

    if (this.takeoffJet.active) {
      const jx = Math.round(this.takeoffJet.x);
      const jy = Math.round(this.takeoffJet.y);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(jx, jy, 12, 2);
      ctx.fillRect(jx + 4, jy - 2, 5, 2);
      ctx.fillStyle = '#e32e24';
      ctx.fillRect(jx, jy - 2, 3, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(jx - 14, jy + 1, 13, 1);
    }
    ctx.restore();

    // Blinking Red Anti-Collision Aviation Beacons on Parked Airliners
    if (Math.floor(this.nowSec * 3.2) % 2 === 0) {
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(12, 132, 2, 2);
      ctx.fillRect(256, 131, 2, 2);
      ctx.fillStyle = 'rgba(255, 60, 60, 0.45)';
      ctx.fillRect(11, 131, 4, 4);
      ctx.fillRect(255, 130, 4, 4);
    }

    // Moving Yellow Tarmac Baggage Tug outside right window bay
    ctx.save();
    ctx.beginPath();
    ctx.rect(164, 154, GAME_W - 164, 26);
    ctx.clip();
    const tx = Math.round(this.tugX);
    ctx.fillStyle = '#e8b624';
    ctx.fillRect(tx, 164, 11, 5);
    ctx.fillStyle = '#1f2e47';
    ctx.fillRect(tx + (this.tugDir === 1 ? 7 : 1), 162, 3, 3);
    ctx.fillStyle = '#111';
    ctx.fillRect(tx + 1, 168, 3, 2);
    ctx.fillRect(tx + 7, 168, 3, 2);
    ctx.restore();
  }

  _renderAimReticle(ctx) {
    const rx = Math.round(this.handX);
    const ry = Math.round(this.aimY);

    const elev = Math.max(0, Math.min(1, (AIM_BOUNDS.lowY - this.aimY) / (AIM_BOUNDS.lowY - AIM_BOUNDS.highY)));
    const rad = elev >= 0.72 ? 7 : elev >= 0.35 ? 9 : 11;

    const lockedPilot = this.characters.some((c) => {
      if (!c.isPilot || c.hasLanyard) return false;
      const yb = c.getHitYBounds();
      return Math.abs(c.x - rx) <= c.getHitWidth() + 5 && ry >= yb.top && ry <= yb.bottom;
    });

    // Crisp arcade corner-bracket crosshair
    ctx.strokeStyle = lockedPilot ? 'rgba(255, 218, 71, 0.98)' : 'rgba(130, 212, 255, 0.85)';
    ctx.lineWidth = lockedPilot ? 1.5 : 1;
    const arm = Math.max(3, Math.round(rad * 0.45));
    ctx.beginPath();
    ctx.moveTo(rx - rad, ry - arm); ctx.lineTo(rx - rad, ry - rad); ctx.lineTo(rx - arm, ry - rad);
    ctx.moveTo(rx + arm, ry - rad); ctx.lineTo(rx + rad, ry - rad); ctx.lineTo(rx + rad, ry - arm);
    ctx.moveTo(rx - rad, ry + arm); ctx.lineTo(rx - rad, ry + rad); ctx.lineTo(rx - arm, ry + rad);
    ctx.moveTo(rx + arm, ry + rad); ctx.lineTo(rx + rad, ry + rad); ctx.lineTo(rx + rad, ry + arm);
    ctx.stroke();

    ctx.fillStyle = lockedPilot ? '#ff4438' : '#ffffff';
    ctx.fillRect(rx - 1, ry - 1, 2, 2);
  }

  _renderHUD(ctx) {
    // Minimal High-Contrast Gameplay HUD (y: 0..45) — LARGE TIME + 7-Wing Streak ONLY!
    ctx.fillStyle = '#070f24';
    ctx.fillRect(0, 0, GAME_W, 45);
    ctx.fillStyle = '#1c55b8';
    ctx.fillRect(0, 44, GAME_W, 1);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(0, 45, GAME_W, 1);

    // 1. LARGE PROMINENT COUNTDOWN TIMER (Centered, Scale-3 Digits!)
    const isUrgent = this.timeLeft <= 5.0 && this.state === 'PLAYING';
    const pulseRed = isUrgent && Math.floor(this.nowSec * 10) % 2 === 0;

    ctx.fillStyle = pulseRed ? '#7a1010' : '#0f1f45';
    ctx.fillRect(82, 2, 106, 27);
    ctx.strokeStyle = pulseRed ? '#ff5952' : '#4379db';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(82.5, 2.5, 105, 26);

    drawPixelText(ctx, this.timeLeft.toFixed(1).padStart(4, '0'), GAME_W / 2, 5, {
      scale: 3,
      color: isUrgent ? (pulseRed ? '#ffffff' : '#ff4d45') : '#ffe866',
      outline: '#060c1c',
      align: 'center',
    });

    // 2. Centered 7 Silver Pilot Wings Streak Meter right below the big timer
    const wingsStartX = 61;
    for (let i = 0; i < STREAK_TARGET; i++) {
      const lit = this.streakFullFlashTimer > 0 || i < this.streakPips;
      const icon = lit ? this.sprites.streakIcons.on : this.sprites.streakIcons.off;
      ctx.drawImage(icon, wingsStartX + i * 22, 32, 18, 10);
    }
    if (this.streak >= STREAK_TARGET) {
      drawPixelText(ctx, `X${this.streak}`, GAME_W - 10, 34, { scale: 1, color: '#6eff8e', align: 'right' });
    }
  }

  _renderBanners(ctx) {
    // 1. "GET READY!" + 3, 2, 1 Countdown Banner
    if (this.state === 'READY') {
      const stepDur = 0.75;
      const num = Math.max(1, 3 - Math.floor(this.stateTimer / stepDur));
      const beatFrac = (this.stateTimer % stepDur) / stepDur;
      const popScale = 1 + Math.max(0, 1 - beatFrac * 4.5) * 0.28;

      const bw = 224;
      const bh = 76;
      const bx = Math.round(GAME_W / 2 - bw / 2);
      const by = 188;

      ctx.fillStyle = 'rgba(7, 15, 36, 0.90)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = num === 1 ? '#e32e24' : '#1c55b8';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = num === 1 ? '#ffd447' : '#e32e24';
      ctx.fillRect(bx, by + bh - 3, bw, 3);

      drawPixelText(ctx, 'GET READY!', GAME_W / 2, by + 11, {
        scale: 2,
        color: '#80d4ff',
        outline: '#060c1c',
        align: 'center',
      });

      const numColor = num === 3 ? '#ffffff' : num === 2 ? '#ffe552' : '#ff5952';
      ctx.save();
      ctx.translate(GAME_W / 2, by + 48);
      ctx.scale(popScale, popScale);
      drawPixelText(ctx, String(num), 0, -14, {
        scale: 4,
        color: numColor,
        outline: '#070f24',
        align: 'center',
      });
      ctx.restore();
    }

    // 2. 7-IN-A-ROW "RAISE THE STANDARD!" CELEBRATION BANNER (+250 BONUS!)
    if (this.rtsBannerTimer > 0) {
      const t = this.nowSec;
      const flash = Math.floor(t * 14) % 2 === 0;
      const slideIn = Math.min(1, (2.05 - this.rtsBannerTimer) * 7);
      const y = Math.round(52 + (1 - slideIn) * -36);

      ctx.fillStyle = 'rgba(7, 16, 40, 0.94)';
      ctx.fillRect(10, y, GAME_W - 20, 54);
      ctx.fillStyle = flash ? '#e32e24' : '#1c55b8';
      ctx.fillRect(10, y, GAME_W - 20, 3);
      ctx.fillStyle = flash ? '#1c55b8' : '#e32e24';
      ctx.fillRect(10, y + 51, GAME_W - 20, 3);

      drawPixelText(ctx, 'RAISE THE STANDARD!', GAME_W / 2, y + 9, {
        scale: 2,
        color: flash ? '#ffe659' : '#ffffff',
        outline: '#0a1430',
        align: 'center',
      });
      drawPixelText(ctx, '+250 BONUS!', GAME_W / 2, y + 31, {
        scale: 2,
        color: '#3dff7c',
        outline: '#0a1430',
        align: 'center',
      });
    }

    // 3. 10-Second "FINAL CALL!" Flash Banner
    if (this.finalCallBannerTimer > 0 && this.rtsBannerTimer <= 0) {
      const flash = Math.floor(this.nowSec * 12) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(180, 24, 18, 0.92)' : 'rgba(12, 24, 56, 0.92)';
      ctx.fillRect(22, 56, GAME_W - 44, 38);
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(22, 56, GAME_W - 44, 2);
      ctx.fillRect(22, 92, GAME_W - 44, 2);
      drawPixelText(ctx, 'FINAL CALL!', GAME_W / 2, 62, {
        scale: 2,
        color: flash ? '#fff699' : '#ff7066',
        outline: '#070c1a',
        align: 'center',
      });
      drawPixelText(ctx, '10 SECONDS LEFT', GAME_W / 2, 81, {
        scale: 1,
        color: '#ffffff',
        align: 'center',
      });
    }

    // 4. TIME UP! Banner
    if (this.state === 'TIMEUP') {
      ctx.fillStyle = 'rgba(8, 14, 32, 0.92)';
      ctx.fillRect(35, 206, 200, 48);
      ctx.fillStyle = '#e32e24';
      ctx.fillRect(35, 206, 200, 3);
      ctx.fillRect(35, 251, 200, 3);
      drawPixelText(ctx, 'TIME UP!', GAME_W / 2, 220, {
        scale: 3,
        color: '#ffe552',
        outline: '#080e20',
        align: 'center',
      });
    }
  }

  // ==========================================================================
  // VERTICAL SINGLE-COLUMN MISSION RESULTS SCREEN (270x540)
  // ==========================================================================

  _getAviationRank() {
    if (this.score >= 3900) return { id: 'captain',           title: 'CAPTAIN',           color: '#ffd447' };
    if (this.score >= 3600) return { id: 'check_airman',      title: 'CHECK AIRMAN',      color: '#52e5ff' };
    if (this.score >= 3200) return { id: 'first_officer',     title: 'FIRST OFFICER',     color: '#6eff8e' };
    if (this.score >= 2400) return { id: 'turbulence_dodger', title: 'TURBULENCE DODGER', color: '#c29eff' };
    if (this.score >= 1600) return { id: 'sim_trainee',       title: 'SIM TRAINEE',       color: '#78d4ff' };
    if (this.score >= 1000) return { id: 'tarmac_wand',       title: 'WAND WIGGLER',      color: '#ff9e59' };
    return                         { id: 'lost_carry_on',     title: 'LOST CARRY-ON',     color: '#d0dced' };
  }

  _renderResultsScreen(ctx) {
    if (this._isUsingAltStatsView()) {
      this._renderAlternateResultsScreen(ctx);
      return;
    }

    ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Outer vertical arcade panel frame
    ctx.fillStyle = '#0c1836';
    ctx.fillRect(8, 10, GAME_W - 16, GAME_H - 20);
    ctx.strokeStyle = '#336bd6';
    ctx.lineWidth = 2;
    ctx.strokeRect(9, 11, GAME_W - 18, GAME_H - 22);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(10, 12, GAME_W - 20, 3);

    const cx = GAME_W / 2;
    const rank = this._getAviationRank();

    // 1. RANK HEADER -> RANK PORTRAIT IMAGE -> RANK TITLE (Uses upper zone cleanly with zero wasted space!)
    drawPixelText(ctx, 'RANK', cx, 18, {
      scale: 1,
      color: '#8ab8ff',
      align: 'center',
    });

    // Crisp pixel-art rank portrait directly between "RANK" and the rank title (clear of top-left STATS button!)
    const portrait =
      (this.sprites.rankPortraits && this.sprites.rankPortraits[rank.id]) ||
      (this.sprites.rankIcons && this.sprites.rankIcons[rank.id]);
    const imgW = 92;
    const imgH = 60;
    const imgX = Math.round(cx - imgW / 2);
    const imgY = 29;

    ctx.fillStyle = '#050b1c';
    ctx.fillRect(imgX - 2, imgY - 2, imgW + 4, imgH + 4);
    if (portrait) {
      ctx.drawImage(portrait, imgX, imgY, imgW, imgH);
    }
    ctx.strokeStyle = rank.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(imgX - 1.5, imgY - 1.5, imgW + 3, imgH + 3);

    drawPixelText(ctx, rank.title, cx, 95, {
      scale: 2,
      color: rank.color,
      outline: '#060c1c',
      align: 'center',
    });

    // 2. FINAL SCORE HERO BOX (y: 114..156 — no leading zeros, no High Score line underneath)
    const boxX = 16;
    const boxY = 114;
    const boxW = GAME_W - 32;
    const boxH = 42;
    ctx.fillStyle = '#112759';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(boxX, boxY, boxW, 2);
    ctx.fillRect(boxX, boxY + boxH - 2, boxW, 2);

    drawPixelText(ctx, 'FINAL SCORE', cx, boxY + 5, {
      scale: 1,
      color: '#8cc4ff',
      align: 'center',
    });

    drawPixelText(ctx, String(this.score), cx, boxY + 16, {
      scale: 3,
      color: '#ffffff',
      outline: '#070e21',
      shadow: '#040814',
      align: 'center',
    });

    // 3. 4-ROW MISSION STATS (y: 161..220 — PILOTS HIT, TRAVELERS HIT, STREAKS, green ACCURACY)
    const acc = this.throwsTotal > 0 ? Math.round((this.pilotsHit / this.throwsTotal) * 100) : 0;
    const statRows = [
      { label: 'PILOTS HIT',    labelCol: '#cfe0fa', val: `x ${this.pilotsHit}`,    valCol: '#6eff8e' },
      { label: 'TRAVELERS HIT', labelCol: '#cfe0fa', val: `x ${this.travelersHit}`, valCol: this.travelersHit > 0 ? '#ff6961' : '#8ab8ff' },
      { label: 'STREAKS',       labelCol: '#cfe0fa', val: `x ${this.rtsBonuses}`,   valCol: '#ffd447' },
      { label: 'ACCURACY',      labelCol: '#3dff7c', val: `${acc}%`,                valCol: '#3dff7c' },
    ];

    for (let i = 0; i < statRows.length; i++) {
      const ry = 164 + i * 15;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 44, 96, 0.52)' : 'rgba(12, 26, 58, 0.52)';
      ctx.fillRect(16, ry - 3, GAME_W - 32, 13);
      drawPixelText(ctx, statRows[i].label, 22, ry, { scale: 1, color: statRows[i].labelCol });
      drawPixelText(ctx, statRows[i].val, GAME_W - 22, ry, { scale: 1, color: statRows[i].valCol, align: 'right' });
    }

    // Lower zone (y: 226..527) tightly hosts red HIGH SCORE! banner (if earned), Name Submission Form, Top 20 LEADERBOARD & PLAY AGAIN / MENU buttons!
  }

  _renderAlternateResultsScreen(ctx) {
    ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Outer vertical arcade panel frame
    ctx.fillStyle = '#0c1836';
    ctx.fillRect(8, 10, GAME_W - 16, GAME_H - 20);
    ctx.strokeStyle = '#336bd6';
    ctx.lineWidth = 2;
    ctx.strokeRect(9, 11, GAME_W - 18, GAME_H - 22);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(10, 12, GAME_W - 20, 3);

    const cx = GAME_W / 2;
    const rank = this._getAviationRank();

    // Subtle top subtitle centered cleanly (clear of top-left BACK button when online)
    drawPixelText(ctx, 'MISSION STATS', cx, 19, {
      scale: 1,
      color: '#8ab8ff',
      align: 'center',
    });

    // 1. FINAL SCORE HERO BOX (y: 31..75 — no High Score line underneath)
    const boxX = 16;
    const boxY = 31;
    const boxW = GAME_W - 32;
    const boxH = 44;
    ctx.fillStyle = '#112759';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(boxX, boxY, boxW, 2);
    ctx.fillRect(boxX, boxY + boxH - 2, boxW, 2);

    drawPixelText(ctx, 'FINAL SCORE', cx, boxY + 6, {
      scale: 1,
      color: '#8cc4ff',
      align: 'center',
    });

    drawPixelText(ctx, String(this.score), cx, boxY + 17, {
      scale: 3,
      color: '#ffffff',
      outline: '#070e21',
      shadow: '#040814',
      align: 'center',
    });

    // 2. FRAMED RANK SHOWCASE CARD (Replaces Leaderboard & Name Submission when offline or on STATS view!)
    //    Header: "RANK" -> Large Rank Portrait Image -> Rank Name directly below
    const cardX = 16;
    const cardY = 81;
    const cardW = GAME_W - 32;
    const cardH = 152;

    ctx.fillStyle = '#081229';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.fillStyle = '#10214a';
    ctx.fillRect(cardX, cardY, cardW, 22);
    ctx.fillStyle = '#264a91';
    ctx.fillRect(cardX, cardY + 22, cardW, 1);
    ctx.strokeStyle = '#2d57a8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cardX + 0.5, cardY + 0.5, cardW - 1, cardH - 1);

    drawPixelText(ctx, 'RANK', cx, cardY + 4, {
      scale: 2,
      color: '#ffd447',
      outline: '#060c1c',
      align: 'center',
    });

    // Rank Illustration Image (104x68 pixel-art portrait drawn crisply at 132x86)
    const portrait =
      (this.sprites.rankPortraits && this.sprites.rankPortraits[rank.id]) ||
      (this.sprites.rankIcons && this.sprites.rankIcons[rank.id]);
    const imgW = 132;
    const imgH = 86;
    const imgX = Math.round(cx - imgW / 2);
    const imgY = cardY + 28;

    ctx.fillStyle = '#050b1c';
    ctx.fillRect(imgX - 2, imgY - 2, imgW + 4, imgH + 4);
    if (portrait) {
      ctx.drawImage(portrait, imgX, imgY, imgW, imgH);
    }
    ctx.strokeStyle = rank.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(imgX - 1.5, imgY - 1.5, imgW + 3, imgH + 3);

    // Rank Name directly under the rank image (full scale-2 for every rank including TURBULENCE DODGER!)
    drawPixelText(ctx, rank.title, cx, cardY + 124, {
      scale: 2,
      color: rank.color,
      outline: '#060c1c',
      align: 'center',
    });

    // 3. DETAILED MISSION STATS (Core Stats + Items Damaged + Pilots Hit by Distance!)
    const acc = this.throwsTotal > 0 ? Math.round((this.pilotsHit / this.throwsTotal) * 100) : 0;
    const coreRows = [
      { label: 'PILOTS HIT',    labelCol: '#cfe0fa', val: `x ${this.pilotsHit}`,    valCol: '#6eff8e' },
      { label: 'TRAVELERS HIT', labelCol: '#cfe0fa', val: `x ${this.travelersHit}`, valCol: this.travelersHit > 0 ? '#ff6961' : '#8ab8ff' },
      { label: 'STREAKS',       labelCol: '#cfe0fa', val: `x ${this.rtsBonuses}`,   valCol: '#ffd447' },
      { label: 'ACCURACY',      labelCol: '#3dff7c', val: `${acc}%`,                valCol: '#3dff7c' },
      { label: 'ITEMS DAMAGED', labelCol: '#cfe0fa', val: `x ${this.itemsDamaged}`, valCol: '#ffad66' },
    ];

    for (let i = 0; i < coreRows.length; i++) {
      const ry = 244 + i * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 44, 96, 0.54)' : 'rgba(12, 26, 58, 0.54)';
      ctx.fillRect(16, ry - 3, GAME_W - 32, 16);
      drawPixelText(ctx, coreRows[i].label, 22, ry + 1, { scale: 1, color: coreRows[i].labelCol });
      drawPixelText(ctx, coreRows[i].val, GAME_W - 22, ry + 1, { scale: 1, color: coreRows[i].valCol, align: 'right' });
    }

    // Sub-header for Pilot Distance Breakdown
    ctx.fillStyle = '#1d3b7a';
    ctx.fillRect(16, 340, 44, 1);
    ctx.fillRect(GAME_W - 60, 340, 44, 1);
    drawPixelText(ctx, 'PILOT DISTANCES', cx, 337, {
      scale: 1,
      color: '#ffd447',
      align: 'center',
    });

    const tiers = this.pilotHitsByTier || { far175: 0, far125: 0, mid100: 0, near50: 0 };
    const distRows = [
      { label: 'FURTHEST (+175)', labelCol: '#3dff7c', val: `x ${tiers.far175}`, valCol: '#3dff7c' },
      { label: 'FAR (+125)',      labelCol: '#ffe552', val: `x ${tiers.far125}`, valCol: '#ffe552' },
      { label: 'MID (+100)',      labelCol: '#a8f0ff', val: `x ${tiers.mid100}`, valCol: '#a8f0ff' },
      { label: 'CLOSE (+50)',     labelCol: '#80f4ff', val: `x ${tiers.near50}`, valCol: '#80f4ff' },
    ];

    for (let i = 0; i < distRows.length; i++) {
      const ry = 353 + i * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 44, 96, 0.54)' : 'rgba(12, 26, 58, 0.54)';
      ctx.fillRect(16, ry - 3, GAME_W - 32, 16);
      drawPixelText(ctx, distRows[i].label, 22, ry + 1, { scale: 1, color: distRows[i].labelCol });
      drawPixelText(ctx, distRows[i].val, GAME_W - 22, ry + 1, { scale: 1, color: distRows[i].valCol, align: 'right' });
    }

    // Bottom zone (y: 446..527) hosts PLAY AGAIN and MENU buttons cleanly with zero overlap!
  }
}

function bootGame() {
  if (!window.__apaGame) {
    window.__apaGame = new APARaiseTheStandardGame();
  }
}
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
})();
