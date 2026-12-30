// ============================================================================
// leaderboard.js — Global Shared Firebase Firestore Leaderboard & Profanity Filter
// Uses Firebase Modular SDK via official CDN (zero localStorage usage)
// ============================================================================

(function () {
window.APA = window.APA || {};

const firebaseConfig = {
  apiKey: "AIzaSyAd2saNI00VLGHQbZMKEm7f7Wx9JQIhjQM",
  authDomain: "raise-the-standard-scoreboard.firebaseapp.com",
  projectId: "raise-the-standard-scoreboard",
  storageBucket: "raise-the-standard-scoreboard.firebasestorage.app",
  messagingSenderId: "843550030518",
  appId: "1:843550030518:web:7cb557451d279400178417",
  measurementId: "G-X39R6QPYGT"
};

const FIREBASE_VERSION = '10.14.1';
const COLLECTION_NAME = 'highScores';
const MAX_NAME_LENGTH = 15;
const TOP_LIMIT = 20;

// Benign aviation & common words masked before substring checks so legitimate callsigns pass
const SAFE_WORDS = new Set([
  'cockpit', 'classic', 'class', 'classy', 'pass', 'passing', 'passenger', 'compass',
  'bypass', 'surpass', 'trespass', 'bass', 'brass', 'glass', 'grass', 'mass', 'sass',
  'sassy', 'assassin', 'scrap', 'scrape', 'grape', 'drape', 'title', 'button', 'butter',
  'butterfly', 'hello', 'shell', 'dwell', 'night', 'knight', 'spice', 'spicy', 'spiced',
  'analysis', 'analyst', 'canal', 'banal', 'arsenal', 'basement', 'document', 'hitch',
  'pitch', 'witch', 'switch', 'stitch', 'ditch', 'kitchen', 'snitch', 'twitch', 'peacock',
  'hancock', 'hitchcock', 'babcock', 'woodcock', 'stopcock', 'shuttlecock', 'weathercock',
  'dickens', 'sexton', 'sussex', 'essex', 'middlesex', 'wessex', 'therapist', 'scunthorpe',
]);

// Tier 1: Strong profanity, explicit terms, and hate slurs blocked anywhere (including obfuscated/spaced)
const SUBSTRING_BLOCKLIST = [
  'fuck', 'fuk', 'fck', 'phuck', 'phuk', 'fuxk', 'fvck', 'motherfucker', 'mofo',
  'shit', 'shyt', 'sh1t', 'bullshit', 'dipshit', 'horseshit', 'apeshit', 'batshit', 'chickenshit',
  'bitch', 'biatch', 'beotch', 'btch', 'sonofabitch',
  'cunt', 'kunt', 'cnt',
  'asshole', 'arsehole', 'asswipe', 'asshat', 'asslick', 'assmunch', 'jackass', 'dumbass', 'fatass', 'smartass', 'badass', 'lardass',
  'bastard', 'bstrd',
  'dick', 'd1ck', 'dickhead', 'dickwad', 'dickweed', 'cock', 'cocksucker', 'cocks', 'c0ck',
  'pussy', 'pussies', 'pu55y', 'twat', 'wanker', 'wank', 'bollocks', 'prick', 'bellend', 'tosser',
  'whore', 'wh0re', 'slut', 'skank', 'sket', 'slag', 'douche', 'douchebag', 'scumbag',
  'dildo', 'blowjob', 'handjob', 'rimjob', 'footjob', 'jizz', 'cumshot', 'creampie', 'splooge', 'bukkake',
  'porn', 'porno', 'hentai', 'xxx', 'boobs', 'boobies', 'titties', 'titty', 'penis', 'vagina', 'vulva',
  'clit', 'clitoris', 'scrotum', 'testicle', 'masturbat', 'jerkoff', 'jackoff', 'orgasm', 'fetish', 'bdsm',
  'rape', 'rapist', 'molest', 'pedophile', 'pedo', 'paedo', 'incest', 'bestiality', 'zoophil',
  'nigger', 'nigga', 'nigg', 'n1gger', 'n1gga', 'negro', 'coon', 'darkie', 'darky', 'porchmonkey', 'jigaboo', 'sambo',
  'chink', 'gook', 'zipperhead', 'slopehead', 'chingchong',
  'kike', 'hymie', 'sheeny',
  'spic', 'spick', 'wetback', 'beaner',
  'raghead', 'towelhead', 'sandnigger', 'cameljockey', 'paki',
  'faggot', 'fagot', 'fag', 'f4g', 'dyke', 'tranny', 'shemale', 'ladyboy',
  'retard', 'retarded', 'spastic', 'mongoloid',
  'nazi', 'hitler', 'swastika', 'kkk', 'klux', 'whitepower', 'heilhitler',
  'killyourself', 'killurself', 'suckmy', 'eatshit', 'eatadick', 'gofuck', 'stfu', 'gtfo',
];

// Tier 2: Short or context-sensitive terms blocked as standalone words or full squashed names
const WORD_BLOCKLIST = new Set([
  'ass', 'arse', 'azz', 'cum', 'fap', 'tit', 'tits', 'boob', 'hoe', 'ho', 'hoes',
  'piss', 'crap', 'damn', 'hell', 'anus', 'anal', 'sex', 'sexy', 'horny', 'boner',
  'chode', 'jiz', 'kys', 'wtf', 'milf', 'thot', 'turd', 'pube', 'pubes', 'nude', 'nudes',
  'pimp', 'knob', 'wop', 'dago', 'kraut', 'jap', 'yid', 'injun', 'spaz', 'tard', 'mong',
  'suck', 'sucks', 'sucker', 'ballsack', 'nutsack', 'scrote', 'queef', 'felch', 'smegma',
  'fag', 'fags', 'fuk', 'fck', 'sht', 'btch', 'cnt', 'dck', 'pns', 'vgn', 'kkk',
]);

function mapLeetspeak(str, oneAs = 'i') {
  return str
    .toLowerCase()
    .replace(/\(\)/g, 'o')
    .replace(/0/g, 'o')
    .replace(/1/g, oneAs)
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/6/g, 'g')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/9/g, 'g')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i')
    .replace(/\|/g, 'i')
    .replace(/\+/g, 't')
    .replace(/€/g, 'e')
    .replace(/£/g, 'l')
    .replace(/¥/g, 'y');
}

function checkVariantForProfanity(mapped) {
  // Split into word tokens (keeping only letters per token) and mask benign allowlist words
  const rawTokens = mapped
    .split(/[^a-z]+/)
    .filter(Boolean);

  const filteredTokens = rawTokens.filter((tok) => !SAFE_WORDS.has(tok));
  if (filteredTokens.length === 0) return false;

  // Check exact word matches (and repeat-collapsed word matches like "assss" -> "as" / "ass")
  for (const tok of filteredTokens) {
    const dedup1 = tok.replace(/(.)\1+/g, '$1');
    const dedup2 = tok.replace(/(.)\1{2,}/g, '$1$1');
    if (WORD_BLOCKLIST.has(tok) || WORD_BLOCKLIST.has(dedup2) || WORD_BLOCKLIST.has(dedup1)) {
      return true;
    }
  }

  // Recombine remaining non-safe tokens (catches spaced-out evasions like "f u c k" or "a s s h o l e")
  const squashed = filteredTokens.join('');
  const collapsed2 = squashed.replace(/(.)\1{2,}/g, '$1$1');
  const collapsed1 = squashed.replace(/(.)\1+/g, '$1');

  if (WORD_BLOCKLIST.has(squashed) || WORD_BLOCKLIST.has(collapsed2)) {
    return true;
  }

  for (const bad of SUBSTRING_BLOCKLIST) {
    if (
      squashed.includes(bad) ||
      collapsed2.includes(bad) ||
      (bad.length >= 4 && collapsed1.includes(bad))
    ) {
      return true;
    }
  }

  return false;
}

function containsProfanity(rawInput) {
  if (!rawInput) return false;
  const variantI = mapLeetspeak(rawInput, 'i');
  const variantL = mapLeetspeak(rawInput, 'l');
  return checkVariantForProfanity(variantI) || checkVariantForProfanity(variantL);
}

function validatePlayerName(rawInput) {
  const str = typeof rawInput === 'string' ? rawInput : '';
  const trimmed = str.trim().replace(/\s+/g, ' ');

  if (!trimmed) {
    return { ok: false, error: 'Please enter your name.' };
  }

  // Enforce 15-character limit
  if (trimmed.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Max ${MAX_NAME_LENGTH} characters allowed.` };
  }

  // Check profanity BEFORE rejecting symbols so leetspeak like "@ss" or "$hit" triggers profanity message
  if (containsProfanity(trimmed)) {
    return { ok: false, error: 'Please choose a different name.' };
  }

  // Final saved name must contain alphanumeric characters and spaces only
  if (!/^[A-Za-z0-9 ]+$/.test(trimmed)) {
    return { ok: false, error: 'Letters, numbers & spaces only.' };
  }

  return { ok: true, name: trimmed };
}

const FIREBASE_TIMEOUT_MS = 5000;

function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

class GlobalLeaderboard {
  constructor() {
    this._sdkPromise = null;
    this._db = null;
    this._firestore = null;
    this._available = false;
    this._lastError = null;
  }

  async _ensureReady() {
    if (this._db && this._firestore) {
      return { db: this._db, fs: this._firestore };
    }
    if (!this._sdkPromise) {
      this._sdkPromise = withTimeout(
        (async () => {
          const [appMod, fsMod] = await Promise.all([
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`),
          ]);
          const app = appMod.initializeApp(firebaseConfig);
          const db = fsMod.getFirestore(app);
          this._db = db;
          this._firestore = fsMod;
          this._available = true;
          this._lastError = null;
          return { db, fs: fsMod };
        })(),
        FIREBASE_TIMEOUT_MS,
        'Firebase SDK load'
      ).catch((err) => {
        this._sdkPromise = null;
        this._available = false;
        this._lastError = err;
        throw err;
      });
    }
    return this._sdkPromise;
  }

  validateName(rawInput) {
    return validatePlayerName(rawInput);
  }

  containsProfanity(rawInput) {
    return containsProfanity(rawInput);
  }

  async fetchTopScores(maxCount = TOP_LIMIT) {
    try {
      const { db, fs } = await this._ensureReady();
      const q = fs.query(
        fs.collection(db, COLLECTION_NAME),
        fs.orderBy('score', 'desc'),
        fs.limit(maxCount)
      );
      const snap = await withTimeout(fs.getDocs(q), FIREBASE_TIMEOUT_MS, 'Firestore fetch');
      const scores = [];
      snap.forEach((doc) => {
        const data = doc.data() || {};
        const numericScore = Number(data.score);
        if (!Number.isFinite(numericScore) || numericScore <= 0) return;
        const safeName = typeof data.name === 'string'
          ? data.name.trim().replace(/[^A-Za-z0-9 ]/g, '').slice(0, MAX_NAME_LENGTH) || 'PILOT'
          : 'PILOT';
        scores.push({
          id: doc.id,
          name: safeName,
          score: Math.floor(numericScore),
          timestamp: data.timestamp || null,
        });
      });
      scores.sort((a, b) => b.score - a.score);
      return { ok: true, scores: scores.slice(0, maxCount) };
    } catch (err) {
      this._lastError = err;
      return {
        ok: false,
        scores: [],
        error: 'Leaderboard unavailable right now.',
      };
    }
  }

  async submitScore(rawName, rawScore) {
    const numericScore = Math.floor(Number(rawScore));
    if (!Number.isFinite(numericScore) || numericScore <= 0) {
      return { ok: false, error: 'Score must be greater than 0.' };
    }

    const check = validatePlayerName(rawName);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    try {
      const { db, fs } = await this._ensureReady();
      const docRef = await fs.addDoc(fs.collection(db, COLLECTION_NAME), {
        name: check.name,
        score: numericScore,
        timestamp: fs.serverTimestamp(),
      });
      return { ok: true, id: docRef.id, name: check.name, score: numericScore };
    } catch (err) {
      this._lastError = err;
      return {
        ok: false,
        error: 'Could not save score. Check connection.',
      };
    }
  }
}

window.APA.Leaderboard = new GlobalLeaderboard();
window.APA.validatePlayerName = validatePlayerName;
window.APA.containsProfanity = containsProfanity;
})();
