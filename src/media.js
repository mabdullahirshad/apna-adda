import { apiSearch, hasApiKey } from './youtubeApi';
// Real media catalog + helpers for Reels / YouTube.
//
// CH final (2026-12-23): Reels = ONLY YouTube Shorts + user-pasted links.
// No mp4 / Pexels / Pixabay / NASA stock in the reel catalog anymore
// (those were the black-screen / emoji-placeholder reels on CH's phone).
// Every videoId below is a real YouTube Short (youtube.com/shorts/<id>)
// and answered YouTube oEmbed with HTTP 200 on 2026-12-23 (embeddable),
// verified by script: 90/90 reel ids + all YT_ITEMS ids.
// Mix is handled in App.js (whole catalog); every other category chip
// has >= 3 proper Shorts in its pool (see counts in the build report).

// [videoId, title, channel, cats] - cats = every category chip this
// Short belongs to. Emoji/color/likes are derived from the first cat.
const REEL_RAW = [
  ["Ql7GAtt9nwE", "Billi raat 3 bajay pagal", "Edits by chuii", ["Funny", "Animals", "Pets", "Family"]],
  ["LbRzIxnCCBI", "Monster samjha, billi nikli", "Mac & Mr. Floof", ["Funny", "Pets", "Animals", "Kids"]],
  ["2qhnAcfNgmQ", "Pakistan ke tez bowler ka jawab", "Versatile Sports 22", ["Cricket", "Sports", "Funny", "Urdu"]],
  ["pe4QmSICCQw", "Ball helmet mein phans gayi", "Dalip gupta Gupta", ["Cricket", "Sports", "News"]],
  ["XN6n4cGj6tk", "Mera Mobile Kisne Churaya?", "Soch AI", ["Urdu", "Funny", "Drama", "Family"]],
  ["ZhWWQyasH8o", "4 Roti Ka Hisab", "MM Cartoon Land", ["Urdu", "Kids", "Family", "Funny", "Khana", "Punjabi"]],
  ["WAuwU1IkhTk", "Dry Fruit Sheer Chai", "Afnan siddique", ["Khana", "Pashto", "Travel"]],
  ["iAa-2I1I6To", "Chai + Anda Paratha", "Irsa Tahir", ["Khana", "Family", "Urdu"]],
  ["APMVhaurdhU", "Punjab gaon group ride", "Socratic Jedi", ["Bikes", "Punjabi", "Travel"]],
  ["0Vug5omhvYw", "Kumrat Valley bike ride", "Moto Tales By Atiq", ["Bikes", "Pashto", "Travel", "Nature"]],
  ["ca_7Rgly8JI", "Mayoos mat ho, sahara Allah hai", "Deen Ki Roshni 786", ["Islamic", "Motivational", "Urdu"]],
  ["tAuRmS9j-p0", "PUBG 1v3 clutch", "SharpHitter Gaming YT", ["Gaming", "English"]],
  ["ymoVkXD9gsY", "Dogs vs Cats funny ranking", "Chuckle Critters", ["Funny", "Animals", "Pets"]],
  ["N8kKlFK4PJU", "Shaheen Afridi winning six", "Guidance Hub", ["Cricket", "Sports", "Urdu", "News"]],
  ["XmqpoOKOngc", "Saim Ayub ka HUGE six", "Pakistan Cricket", ["Cricket", "Sports"]],
  ["jtcWxV1I2xA", "Isak ka zabardast goal", "EHSANZELL", ["Football", "Sports", "English"]],
  ["wuj98XFhS5s", "1 vs 4, phir bhi goal", "Tangga Nada", ["Football", "Sports"]],
  ["MmZR6iuYhL0", "Rockstar ka lob goal", "SoccerMovies TV", ["Football", "Sports", "Funny"]],
  ["iDhM0FiAJiw", "Federer vs Djokovic 35 shots", "FootRallyTV", ["Sports", "English"]],
  ["lNBpJ_QkHZk", "NBA ke impossible shots", "Street G.O.A.T. Hoops", ["Sports", "English"]],
  ["31wZJEscC_4", "Dilruba Dilnasheen dance", "MC Couple", ["Music", "Dance"]],
  ["Gpz6ZU7NX-A", "Viral dance trend", "SweetHikari", ["Dance", "Music", "English"]],
  ["6HLKdLQY4nw", "90s English music hit", "Bhrugu Bhatt", ["Music", "Dance", "English"]],
  ["WjHnpy7mLqg", "Funny dance court drama", "RETRO RAKESH", ["Music", "Dance", "Funny", "Drama"]],
  ["55HfGpF24GU", "Peshawari Chapli Kabab", "Mini-Bites-Planet", ["Khana", "Pashto", "Urdu"]],
  ["HqA1ntyeMds", "Pakistani Chicken Karahi", "The Inner Spice", ["Khana", "Urdu", "Family"]],
  ["btZlwtY4KdQ", "Chicken Cheese Roll", "unique shorts", ["Khana", "Urdu"]],
  ["7cGY0lWZUY4", "Gilgit Baltistan ki khoobsurti", "Himalaya Express", ["Nature", "Travel", "Geography", "Photography"]],
  ["-C2zaAiy1mQ", "Himalaya ke pahar", "Himalaya Express", ["Nature", "Travel", "Geography", "Photography"]],
  ["P8lBHnvZ6Hk", "Northern Pakistan jannat", "Travel & Nosh", ["Nature", "Travel", "Photography"]],
  ["zQbSP6HwjAU", "GT-R vs Hayabusa race", "Moparcrazyexotic", ["Cars", "Bikes", "English"]],
  ["JlVo8UaYr9o", "Bike companies ki cars", "TopTup Cars", ["Cars", "Bikes", "Technology"]],
  ["rffKicX6MXE", "Shopping cart vs Ferrari", "Go Automotive", ["Cars", "Funny", "DIY", "Technology"]],
  ["2F3B8g7pZ6M", "Meherma rocked, Dadi shocked", "Hamxa Writes", ["Drama", "Urdu", "Funny", "Family"]],
  ["7fYJKN7XLf8", "Ishq Murshid funny scene", "GlobeUnpack", ["Drama", "Urdu", "Funny"]],
  ["pWctzNvpSnQ", "Baahubali archery scene", "Reaction Replay", ["Films", "Drama", "Music"]],
  ["cLGiBCYgim4", "Ajith bike fight scene", "Sathya Jyothi Films", ["Films", "Bikes", "Drama"]],
  ["Pu4lby4f10A", "Harry Potter ka kata scene", "Storywhere", ["Films", "English", "Education"]],
  ["6GCZCfj41dM", "Nayi films ki updates", "Madi Vedi Reviews", ["Films", "News", "English"]],
  ["X6cfwsjVV9g", "Duniya ki top 10 games", "Satishh GO VIRAL", ["Gaming", "English", "Education"]],
  ["Lm9oc88irpk", "Free Fire vs PUBG battle", "Shiva Tries", ["Gaming", "Funny"]],
  ["lPKzB8EeOss", "PUBG vs Free Fire ramp", "DONGAMER-3D", ["Gaming", "Funny"]],
  ["u5S0rbFjS8s", "3 Android tricks", "Smart Tech Daily", ["Technology", "Education", "English"]],
  ["QuTMGtnajPI", "Phone ke 5 secret codes", "VoltDecode", ["Technology", "Urdu", "Education"]],
  ["mhterTCQq8g", "3 hidden iPhone tricks", "TechFlames", ["Technology", "English"]],
  ["hadzs0s2j_w", "Battery hamesha chal sakti hai?", "FFC FACTO", ["Science", "Technology", "Education"]],
  ["pCpCFwMYtSU", "Science experiments jadoo jaise", "JustHackify", ["Science", "Education", "Kids", "DIY"]],
  ["EBiJZbRvEn0", "10 mind-blowing experiments", "JustHackify", ["Science", "Education"]],
  ["PojhUsshzrk", "Saare planets Chand tak?", "The Tiny Astronaut", ["Space", "Science", "Education", "English"]],
  ["2-G6WIsRuHc", "Har planet ke kitne chand", "Explainx-1.0", ["Space", "Science"]],
  ["HdxQ-JDKNEg", "Ye chand Mercury se bara hai", "Timeless Stick", ["Space", "Science", "Education"]],
  ["_ReNsRvcvdo", "Korea 30 minute mein taqseem", "Borders That Made History", ["History", "Geography", "Education", "English"]],
  ["NAPVZyvdtos", "Duniya ke 7 ajoobay", "ACE IAS", ["History", "Geography", "Education"]],
  ["5qz0fzSqaew", "China ke 10 facts", "HSExplores", ["Geography", "Education", "English"]],
  ["yOoUvwNOP8k", "Duniya ka ZERO kahan hai", "Ahmad Malik Podcast", ["Geography", "History", "Education", "Urdu"]],
  ["Rd8N5WxVWYM", "BOL News short khabar", "BOL News", ["News", "Urdu"]],
  ["3w8MHy0dGv0", "Pakistan mein shadeed sardi", "SAMAA TV", ["News", "Urdu", "Nature"]],
  ["43lXzSQ_WKQ", "20 saal ki record barf", "BOL News", ["News", "Urdu", "Nature"]],
  ["R3fgoS2n_aU", "Atta crisis aur IMF khabar", "SAMAA TV", ["News", "Urdu", "Business"]],
  ["UaONKThON0k", "Zindagi kaise banti hai", "Sabeel-ul-Islaah", ["Islamic", "Motivational", "Urdu"]],
  ["fldyt-_kMI4", "Duniya aur aakhirat ki bhalai", "Abdul Wahid", ["Islamic", "Motivational", "Urdu", "Family"]],
  ["YB16f-JeEGQ", "Hidayat ka raasta", "Noor e Iman", ["Islamic", "Motivational", "Urdu"]],
  ["j28BJV-ftGg", "Success ka asli secret", "Digitalpradeep", ["Motivational", "English", "Education"]],
  ["98fW5PtvapA", "Khud par bharosa rakho", "Bihar Mathematics", ["Motivational", "Urdu"]],
  ["8DYjFSDTTkw", "Cheeni De Rate funny song", "pb51 studio", ["Punjabi", "Music", "Funny"]],
  ["oLZgG2ueeug", "Diljit Dosanjh 5 Taara", "Speed Records", ["Punjabi", "Music", "Funny"]],
  ["V6hwVtR6s7E", "Sas Nu Zukam Hogya", "Reena Kalra", ["Punjabi", "Music", "Family", "Funny"]],
  ["IdCI4KoB1x0", "Pashto Bebo dance song", "AFG Gaming", ["Pashto", "Dance", "Music"]],
  ["r703l1WIli0", "Ham Jaen Ga Pator Jana", "Mano_55", ["Pashto", "Music", "Dance", "Funny"]],
  ["dDrcaVFl7HE", "Tuti Gul funny Pashto", "Waleed Vines", ["Pashto", "Funny", "Drama"]],
  ["VGhJzjAGRIo", "DIY makeup beauty hacks", "FACT Hindi", ["Beauty", "Fashion", "DIY"]],
  ["HM2zthop7ew", "Outfit aur eyeshadow combo", "Style Sakhi", ["Fashion", "Beauty", "Urdu"]],
  ["0c0lGbfD_L4", "Makeup mistakes fix", "EK VIBES", ["Beauty", "Fashion", "Urdu"]],
  ["MFnEMiK-dxA", "Muscle growth ke 3 tips", "Fit with Pritam", ["Fitness", "Health", "Education"]],
  ["I_jHcaxmZBI", "Full body fat burn workout", "USA CARES", ["Fitness", "Health"]],
  ["2DUGqNEjbjs", "Exercise sahi tareeqay se", "HealthyLifestyle", ["Fitness", "Health", "Education"]],
  ["CNttTsPdfHg", "Sehat ki 10 aadatein", "The Fitness Code", ["Health", "Fitness", "Motivational"]],
  ["epjjKyNd1ww", "English words Urdu meaning ke sath", "English wali Baji", ["Education", "English", "Urdu"]],
  ["M-UiuUtUuGQ", "English vocabulary test", "Ritu Pathak's English classes", ["Education", "English"]],
  ["PidyhlJ_S9A", "15 powerful English words", "Pinank sir, the English Guru", ["Education", "English"]],
  ["IPyQOtb6vho", "Small business money rules", "Dr Lewis Haydon", ["Business", "Education", "English", "Motivational"]],
  ["SO5-gqLHO3g", "Business tips entrepreneurs ke liye", "Kabir Chugh", ["Business", "Education"]],
  ["ASMzlQM-KIo", "Business shuru karne se pehle 5 baatein", "wedo.360", ["Business", "Education", "English"]],
  ["ZQ_M8NefuxY", "Easy drawing 3D art tricks", "Shilpa Smiley Girl", ["Art", "DIY", "Kids", "Education"]],
  ["FilrX8leYY4", "Letter art drawing tricks", "Shilpa Smiley Girl", ["Art", "DIY", "Kids"]],
  ["2lwZr8E7Qro", "Photo composition ka secret", "Roaring Film School Shorts", ["Photography", "Education", "English", "Nature"]],
  ["hcO5YaNoATo", "5 genius home hacks", "facto__mahiyo", ["DIY", "Family"]],
  ["jJSSHbICpmQ", "Teddy bear ki kahani cartoon", "TEDDY TUNES", ["Kids", "Family", "Funny", "Animals", "Art"]],
  ["9ebDZhR_dv8", "Homework ka bahana cartoon", "KaturKids", ["Kids", "Family", "Urdu", "Funny", "Education"]],
  ["eUPgPYcbsPw", "Baby loves Daddy story", "KOKILO KIDS", ["Kids", "Family", "Funny"]],
];

const CAT_STYLE = {
  Funny: ['😂', '#3B0A3B'], Cricket: ['🏏', '#063B2A'], Football: ['⚽', '#0B3D2E'],
  Sports: ['🏆', '#123B5C'], Music: ['🎵', '#4A1030'], Dance: ['💃', '#5C1040'],
  Khana: ['🍗', '#6D3B00'], Animals: ['🐶', '#37474F'], Pets: ['🐱', '#4A1500'],
  Nature: ['🌿', '#1B4332'], Travel: ['🏔️', '#062A4A'], Cars: ['🚗', '#263238'],
  Bikes: ['🏍️', '#263238'], Films: ['🎬', '#2B1055'], Drama: ['🎭', '#3B0A3B'],
  Gaming: ['🎮', '#311B92'], Technology: ['📱', '#123B5C'], Science: ['🔬', '#123B5C'],
  Space: ['🚀', '#111133'], History: ['🏛️', '#4A2C00'], Geography: ['🌍', '#063B2A'],
  News: ['📰', '#7A1010'], Islamic: ['🤲', '#0B3D2E'], Motivational: ['🔥', '#7A2C00'],
  Urdu: ['💬', '#3B0A3B'], English: ['🔤', '#123B5C'], Punjabi: ['🎤', '#6D3B00'],
  Pashto: ['🎶', '#4A1500'], Fashion: ['👗', '#5C1040'], Beauty: ['💄', '#5C1040'],
  Fitness: ['💪', '#7A1010'], Health: ['❤️', '#5C1020'], Education: ['📚', '#123B5C'],
  Business: ['💼', '#263238'], DIY: ['🔧', '#3B2C00'], Art: ['🎨', '#4A1030'],
  Photography: ['📸', '#263238'], Kids: ['🧸', '#7A4A00'], Family: ['👨‍👩‍👧', '#3B2C5C'],
};

const reelItem = ([videoId, title, by, cats], i) => {
  const [emoji, color] = CAT_STYLE[cats[0]] || ['▶️', '#2B1055'];
  return {
    id: `yt-${videoId}`, kind: 'youtube', videoId, durSec: 60,
    title, by, cats, emoji, color, likes: 400 + ((i * 137) % 1600),
  };
};

// Interleave (stride 3) so the Mix feed jumps between topics instead of
// showing one category block after another. Category pools keep this
// order too, which is fine - ids are looked up directly for team sync.
const mapped = REEL_RAW.map(reelItem);
export const REEL_ITEMS = [0, 1, 2].flatMap((m) => mapped.filter((_, i) => i % 3 === m));

// YouTube section catalog (long videos + Shorts). cats match the
// existing chips: Sab / Funny / Cricket / Music / Shorts / Khana /
// Urdu / English. Every id oEmbed-verified 200 on 2026-12-23.
export const YT_ITEMS = [
  { videoId: 'guuekXtW-U4', title: 'Karachi Kharadar street food tour', channel: 'Rawaha', cats: ['Khana', 'Urdu'], emoji: '🍢', color: '#E65100', dur: 'Video' },
  { videoId: '2qhnAcfNgmQ', title: 'Pakistan ke tez bowler ka funny jawab', channel: 'Versatile Sports 22', cats: ['Cricket', 'Funny', 'Shorts', 'Urdu'], emoji: '🏏', color: '#2E7D32', dur: 'Short' },
  { videoId: 'N8kKlFK4PJU', title: 'Shaheen Afridi winning six', channel: 'Guidance Hub', cats: ['Cricket', 'Shorts', 'Urdu'], emoji: '🏏', color: '#1B5E20', dur: 'Short' },
  { videoId: 'XmqpoOKOngc', title: 'Saim Ayub ka HUGE six', channel: 'Pakistan Cricket', cats: ['Cricket', 'Shorts'], emoji: '🏏', color: '#2E7D32', dur: 'Short' },
  { videoId: 'pe4QmSICCQw', title: 'Ball batter ke helmet mein phans gayi', channel: 'Dalip gupta Gupta', cats: ['Cricket', 'Shorts'], emoji: '🏏', color: '#1B5E20', dur: 'Short' },
  { videoId: 'Ql7GAtt9nwE', title: 'Billi raat 3 bajay pagal ho jati hai', channel: 'Edits by chuii', cats: ['Funny', 'Shorts', 'Urdu'], emoji: '🐱', color: '#FF4D8D', dur: 'Short' },
  { videoId: 'XN6n4cGj6tk', title: 'Mera Mobile Kisne Churaya? Parcel twist', channel: 'Soch AI', cats: ['Urdu', 'Funny', 'Shorts'], emoji: '📱', color: '#7B4DFF', dur: 'Short' },
  { videoId: 'ZhWWQyasH8o', title: '4 Roti Ka Hisab - Sheru cartoon', channel: 'MM Cartoon Land', cats: ['Urdu', 'Funny', 'Shorts', 'Khana'], emoji: '🫓', color: '#FF9500', dur: 'Short' },
  { videoId: 'WAuwU1IkhTk', title: 'Special Dry Fruit Sheer Chai', channel: 'Afnan siddique', cats: ['Khana', 'Shorts'], emoji: '☕', color: '#6D3B00', dur: 'Short' },
  { videoId: 'HqA1ntyeMds', title: 'Pakistani Chicken Karahi recipe', channel: 'The Inner Spice', cats: ['Khana', 'Shorts', 'Urdu'], emoji: '🍗', color: '#E65100', dur: 'Short' },
  { videoId: 'iAa-2I1I6To', title: 'Subah ki chai + anda paratha', channel: 'Irsa Tahir', cats: ['Khana', 'Shorts'], emoji: '🍳', color: '#E53935', dur: 'Short' },
  { videoId: 'ca_7Rgly8JI', title: 'Mayoos mat ho - Islamic reminder', channel: 'Deen Ki Roshni 786', cats: ['Urdu', 'Shorts'], emoji: '🤲', color: '#0B3D2E', dur: 'Short' },
  { videoId: 'APMVhaurdhU', title: 'Punjab gaon group bike ride', channel: 'Socratic Jedi', cats: ['Shorts', 'Urdu'], emoji: '🏍️', color: '#37474F', dur: 'Short' },
  { videoId: 'tAuRmS9j-p0', title: 'PUBG Mobile 1v3 clutch', channel: 'SharpHitter Gaming YT', cats: ['Shorts', 'English'], emoji: '🎮', color: '#311B92', dur: 'Short' },
  { videoId: 'oLZgG2ueeug', title: 'Diljit Dosanjh - 5 Taara', channel: 'Speed Records', cats: ['Music', 'Funny', 'Shorts'], emoji: '🎤', color: '#FF9500', dur: 'Short' },
  { videoId: '6HLKdLQY4nw', title: 'Beautiful Life - 90s English hit', channel: 'Bhrugu Bhatt', cats: ['Music', 'English', 'Shorts'], emoji: '🎵', color: '#00838F', dur: 'Short' },
  { videoId: 'dQw4w9WgXcQ', title: 'Rick Astley - Never Gonna Give You Up', channel: 'Rick Astley', cats: ['Music', 'English', 'Funny'], emoji: '🎵', color: '#7B4DFF', dur: '3:33' },
  { videoId: 'aqz-KE-bpKQ', title: 'Big Buck Bunny - Blender short film', channel: 'Blender', cats: ['Funny', 'English'], emoji: '🐰', color: '#35C759', dur: '10:34' },
  { videoId: 'WhWc3b3KhnY', title: 'Spring - Blender open movie', channel: 'Blender Studio', cats: ['English'], emoji: '🦌', color: '#1B4332', dur: 'Video' },
  { videoId: 'LXb3EKWsInQ', title: 'Costa Rica nature 4K', channel: 'Jacob + Katie Schwarz', cats: ['English'], emoji: '🌴', color: '#00838F', dur: 'Video' },
  { videoId: '1La4QzGeaaQ', title: 'Peru pahar 8K', channel: 'Jacob + Katie Schwarz', cats: ['English'], emoji: '⛰️', color: '#4A2C00', dur: 'Video' },
  { videoId: 'jNQXAC9IVRw', title: 'Me at the zoo - YouTube ki pehli video', channel: 'jawed', cats: ['Funny', 'English'], emoji: '🐘', color: '#5D4037', dur: '0:19' },
];

export function parseYouTubeId(text) {
  const t = String(text || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  const m = t.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

// Timestamp from a pasted link: ?t=90, ?t=1m30s, &start=45, #t=1h2m3s.
export function parseYouTubeTimestamp(text) {
  const m = String(text || '').match(/[?&#](?:t|start)=([0-9hms]+)/i);
  if (!m) return 0;
  const v = m[1].toLowerCase();
  if (/^\d+$/.test(v)) return parseInt(v, 10);
  const h = v.match(/(\d+)h/); const min = v.match(/(\d+)m/); const sec = v.match(/(\d+)s/);
  return (h ? +h[1] * 3600 : 0) + (min ? +min[1] * 60 : 0) + (sec ? +sec[1] : 0);
}

// Classify a pasted link for the Reels link popup / YouTube search box.
// User links may be YouTube (incl. Shorts), Instagram, or a direct mp4.
export function classifyLink(text) {
  const url = String(text || '').trim();
  const yt = parseYouTubeId(url);
  if (yt) return { kind: 'youtube', videoId: yt, url };
  const ig = url.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (ig) {
    // Keep the real segment: /tv/ embeds only work as /tv/<id>/embed/
    // (rewriting them to /reel/ breaks), /reels/ normalizes to /reel/.
    const seg = ig[1].toLowerCase();
    const type = seg === 'reels' ? 'reel' : seg;
    return { kind: 'instagram', url, embedUrl: `https://www.instagram.com/${type}/${ig[2]}/embed/` };
  }
  if (/\.mp4(\?|#|$)/i.test(url)) return { kind: 'mp4', url };
  return { kind: 'link', url };
}

export const youtubeThumb = (videoId) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
// Shorts poster vertical (oardefault) - landscape hqdefault se kaalay bar aate thay.
export const youtubeShortThumb = (videoId) => `https://i.ytimg.com/vi/${videoId}/oardefault.jpg`;

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Real title/channel for a pasted YouTube link via official oEmbed.
export async function fetchYouTubeMeta(videoId) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}&format=json`);
    if (!r.ok) return null;
    const d = await r.json();
    return { title: d.title, channel: d.author_name };
  } catch (e) { return null; }
}

// No YouTube Data API key in the app, so true YouTube search is not
// available. searchYouTubeRemote() tries public Piped/Invidious
// instances (no key) and the UI falls back to filtering this catalog +
// pasted links when they are down.
const SEARCH_ENDPOINTS = [
  { type: 'piped', base: 'https://pipedapi.kavin.rocks' },
  { type: 'piped', base: 'https://pipedapi.leptons.xyz' },
  { type: 'invidious', base: 'https://invidious.nerdvpn.de' },
  { type: 'invidious', base: 'https://inv.nadeko.net' },
];

function fetchWithTimeout(url, ms) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  return fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
    .then((r) => { if (timer) clearTimeout(timer); if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .catch((e) => { if (timer) clearTimeout(timer); throw e; });
}

// Piped/Invidious can return the same video twice; keep the first hit.
function dedupeByVideoId(items) {
  const seen = new Set();
  return items.filter((it) => {
    if (!it || !it.videoId || seen.has(it.videoId)) return false;
    seen.add(it.videoId);
    return true;
  });
}

export async function searchYouTubeRemote(query) {
  const page = await searchYouTubePage(query);
  return page ? page.items : null;
}

// ---------------------------------------------------------------------------
// Full YouTube feed/search/stream without a Data API key (CH 2026-12-23:
// "pura youtube integrate krdo, search par akela alphabet bhi likho to
// videos aani chahiye, har dafa new feed").
//
// Order: YouTube's own Innertube search (same endpoint youtube.com uses,
// no key) -> public Piped instances -> public Invidious instances ->
// built-in catalog (App.js fallback). Every open picks fresh seed queries
// and shuffles, so the feed changes; continuation tokens paginate.
// Playback: resolveYouTubeStream() gets a direct muxed/HLS stream so the
// native expo-av player renders the picture (the WebView embed played
// audio with an invisible video surface on CH's phone); the official
// embed remains the fallback in player.native.js.
const PIPED_BASES = [
  'https://pipedapi.ducks.party',
  'https://api.piped.private.coffee',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.leptons.xyz',
];
const INVIDIOUS_BASES = [
  'https://yt.chocolatemoo53.com',
  'https://invidious.projectsegfau.lt',
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
];

export function shuffleArr(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fetchJsonTimeout(url, ms, opts) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  return fetch(url, { ...(opts || {}), ...(ctrl ? { signal: ctrl.signal } : {}) })
    .then((r) => { if (timer) clearTimeout(timer); if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .catch((e) => { if (timer) clearTimeout(timer); throw e; });
}

const textOf = (node) => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.simpleText) return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r) => r.text || '').join('');
  return '';
};
function parseDurationText(t) {
  const parts = String(t || '').split(':').map((x) => parseInt(x, 10));
  if (parts.some(Number.isNaN)) return 0;
  return parts.reduce((a, b) => a * 60 + b, 0);
}

// Walk an Innertube response collecting videoRenderer /
// shortsLockupViewModel items + the continuation token.
function parseInnertube(data, shorts) {
  const items = [];
  let continuation = null;
  const seen = new Set();
  const push = (videoId, title, channel, durSec, isShortForm) => {
    if (!videoId || seen.has(videoId) || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;
    // Reels = sirf asal Shorts. Search '#shorts' lambay landscape videos bhi
    // de deta hai (CH screenshot: Pakistan Idol, How-to-Shorts) jin se
    // kaalay bar + picture lagti thi. Short-form renderer ya 1-180s
    // duration lazmi hai; unknown duration wala videoRenderer reject.
    if (shorts && !isShortForm && !(durSec > 0 && durSec <= 180)) return;
    if (!shorts && !(durSec > 180)) return; // Videos mein Shorts nahi, sirf lambi videos
    seen.add(videoId);
    items.push({
      id: `yt-${videoId}`, kind: 'youtube', videoId, title: title || 'Video',
      channel: channel || 'YouTube', by: channel || 'YouTube',
      cats: shorts ? ['Shorts'] : ['Sab'], emoji: '▶️', color: '#E53935',
      dur: durSec > 0 ? fmtTime(durSec) : 'Video', durSec: durSec || 60,
      likes: 400 + Math.floor(Math.random() * 1600),
    });
  };
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 14) return;
    if (Array.isArray(node)) { node.forEach((n) => walk(n, depth + 1)); return; }
    if (node.videoRenderer) {
      const v = node.videoRenderer;
      const badgeText = JSON.stringify(v.badges || []) + JSON.stringify(v.thumbnailOverlays || []);
      const isLive = /"LIVE"|BADGE_STYLE_TYPE_LIVE_NOW|upcoming/i.test(badgeText) && !v.lengthText;
      push(v.videoId, textOf(v.title),
        textOf(v.ownerText) || textOf(v.longBylineText) || textOf(v.shortBylineText),
        isLive ? -1 : parseDurationText(textOf(v.lengthText)));
    }
    if (node.shortsLockupViewModel) {
      const v = node.shortsLockupViewModel;
      const id = v.onTap && v.onTap.innertubeCommand && v.onTap.innertubeCommand.reelWatchEndpoint
        && v.onTap.innertubeCommand.reelWatchEndpoint.videoId;
      const title = v.overlayMetadata && v.overlayMetadata.primaryText
        && v.overlayMetadata.primaryText.content;
      push(id, title, 'YouTube Shorts', 60, true);
    }
    if (node.lockupViewModel && node.lockupViewModel.contentId) {
      const v = node.lockupViewModel;
      const meta = v.metadata && v.metadata.lockupMetadataViewModel;
      push(v.contentId, meta && meta.title && meta.title.content, 'YouTube', 0);
    }
    if (node.reelItemRenderer) {
      const v = node.reelItemRenderer;
      push(v.videoId, textOf(v.headline), 'YouTube Shorts', 60, true);
    }
    if (node.continuationItemRenderer) {
      const c = node.continuationItemRenderer.continuationEndpoint
        && node.continuationItemRenderer.continuationEndpoint.continuationCommand;
      if (c && c.token) continuation = c.token;
    }
    Object.values(node).forEach((n) => walk(n, depth + 1));
  };
  walk(data, 0);
  return { items, continuation };
}

const INNERTUBE_CONTEXT = {
  client: {
    clientName: 'WEB', clientVersion: '2.20261201.00.00',
    hl: 'en', gl: 'PK', utcOffsetMinutes: 300,
  },
};

async function innertubeSearch(query, { shorts = false, continuation = null } = {}) {
  const body = continuation
    ? { context: INNERTUBE_CONTEXT, continuation }
    : {
      context: INNERTUBE_CONTEXT,
      query: shorts ? `${query} #shorts` : query,
      // params = type:video filter (base64 protobuf used by youtube.com)
      params: 'EgIQAQ==',
    };
  const data = await fetchJsonTimeout(
    'https://www.youtube.com/youtubei/v1/search?prettyPrint=false', 8000, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-YouTube-Client-Name': '1',
        'X-YouTube-Client-Version': INNERTUBE_CONTEXT.client.clientVersion,
      },
      body: JSON.stringify(body),
    });
  const out = parseInnertube(data, shorts);
  if (!out.items.length) throw new Error('empty');
  return { ...out, source: 'youtube' };
}

function pipedItem(it, shorts) {
  const rel = String(it.url || '').match(/[?&]v=([A-Za-z0-9_-]{11})/);
  const videoId = parseYouTubeId(it.url || '') || (rel && rel[1]);
  if (!videoId) return null;
  const durSec = it.duration > 0 ? it.duration : 0;
  if (shorts && it.isShort !== true && !(durSec > 0 && durSec <= 180)) return null;
  if (!shorts && (it.isShort === true || !(durSec > 180))) return null;
  return {
    id: `yt-${videoId}`, kind: 'youtube', videoId, title: it.title || 'Video',
    channel: it.uploaderName || 'YouTube', by: it.uploaderName || 'YouTube',
    cats: shorts ? ['Shorts'] : ['Sab'], emoji: '▶️', color: '#E53935',
    dur: durSec > 0 ? fmtTime(durSec) : 'Video', durSec: durSec || 60,
    likes: 400 + Math.floor(Math.random() * 1600),
  };
}

async function pipedSearch(base, query, { shorts = false, continuation = null } = {}) {
  const q = encodeURIComponent(shorts ? `${query} shorts` : query);
  const url = continuation
    ? `${base}/nextpage/search?nextpage=${encodeURIComponent(continuation)}&q=${q}&filter=videos&region=PK`
    : `${base}/search?q=${q}&filter=videos&region=PK`;
  const d = await fetchJsonTimeout(url, 7000);
  const items = dedupeByVideoId(((d && d.items) || []).map((it) => pipedItem(it, shorts)).filter(Boolean));
  if (!items.length) throw new Error('empty');
  return { items, continuation: d.nextpage || null, source: base };
}

async function invidiousSearch(base, query, { shorts = false, page = 1 } = {}) {
  const q = encodeURIComponent(shorts ? `${query} shorts` : query);
  const d = await fetchJsonTimeout(`${base}/api/v1/search?q=${q}&type=video&page=${page}&region=PK`, 7000);
  const items = dedupeByVideoId((Array.isArray(d) ? d : []).map((it) => {
    if (!it.videoId) return null;
    const durSec = it.lengthSeconds > 0 ? it.lengthSeconds : 0;
    if (shorts && !(durSec > 0 && durSec <= 180)) return null;
    if (!shorts && !(durSec > 180)) return null;
    if (it.liveNow) return null;
    return {
      id: `yt-${it.videoId}`, kind: 'youtube', videoId: it.videoId,
      title: it.title || 'Video', channel: it.author || 'YouTube', by: it.author || 'YouTube',
      cats: shorts ? ['Shorts'] : ['Sab'], emoji: '▶️', color: '#E53935',
      dur: durSec > 0 ? fmtTime(durSec) : 'Video', durSec: durSec || 60,
      likes: 400 + Math.floor(Math.random() * 1600),
    };
  }).filter(Boolean));
  if (!items.length) throw new Error('empty');
  return { items, continuation: String(page + 1), source: base };
}

// One page of real YouTube results for ANY query (even a single letter).
// opts: { shorts, continuation, source } - pass source+continuation back
// for the next page from the same backend.
export async function searchYouTubePage(query, opts = {}) {
  const { shorts = false, continuation = null, source = null } = opts;
  const q = String(query || '').trim();
  if (!q && !continuation) return null;
  if (hasApiKey()) {
    try { return await apiSearch(q, shorts, continuation); } catch (e) { return null; }
  }
  if (continuation && source) {
    try {
      if (source === 'youtube') return await innertubeSearch(q, { shorts, continuation });
      if (PIPED_BASES.includes(source)) return await pipedSearch(source, q, { shorts, continuation });
      if (INVIDIOUS_BASES.includes(source)) {
        return await invidiousSearch(source, q, { shorts, page: parseInt(continuation, 10) || 2 });
      }
    } catch (e) { /* fall through to a fresh search */ }
  }
  // Known-good instances first (verified 2026-12-23: pipedapi.ducks.party,
  // api.piped.private.coffee, yt.chocolatemoo53.com jawab dete hain; baqi
  // aksar down hote hain). Innertube phone (residential IP) par chalta hai,
  // datacenter IP par 403 deta hai - race mein Piped/Invidious jeet jata hai.
  const attempts = [
    () => innertubeSearch(q, { shorts }),
    () => pipedSearch(PIPED_BASES[0], q, { shorts }),
    () => pipedSearch(PIPED_BASES[1], q, { shorts }),
    () => invidiousSearch(INVIDIOUS_BASES[0], q, { shorts }),
    ...PIPED_BASES.slice(2).map((b) => () => pipedSearch(b, q, { shorts })),
    ...INVIDIOUS_BASES.slice(1).map((b) => () => invidiousSearch(b, q, { shorts })),
  ];
  // Race in waves so one dead instance cannot stall the search.
  for (let i = 0; i < attempts.length; i += 3) {
    try {
      return await Promise.any(attempts.slice(i, i + 3).map((fn) => fn()));
    } catch (e) { /* next wave */ }
  }
  return null;
}

// Fresh feed seeds per category: several phrasings, random pick each
// open + shuffle => feed badalta rahega, same set repeat nahi hoga.
const FEED_SEEDS = {
  Mix: ['funny videos pakistan', 'viral shorts today', 'trending pakistan', 'funny moments', 'amazing videos', 'pakistan viral'],
  Funny: ['funny pakistani', 'funny moments', 'comedy shorts', 'hasna mana hai'],
  Cricket: ['cricket highlights', 'pakistan cricket', 'cricket sixes', 'cricket funny moments'],
  Football: ['football goals', 'football skills', 'best goals'],
  Sports: ['sports highlights', 'amazing sports moments', 'sports viral'],
  Music: ['pakistani songs', 'new songs 2025', 'punjabi songs', 'urdu songs'],
  Dance: ['dance shorts', 'viral dance', 'dance performance'],
  Khana: ['street food pakistan', 'biryani recipe', 'desi khana', 'food shorts'],
  Animals: ['funny animals', 'cute animals', 'animal moments'],
  Pets: ['funny cats', 'cute dogs', 'pet funny moments'],
  Nature: ['beautiful nature', 'pakistan mountains', 'nature 4k'],
  Travel: ['travel pakistan', 'northern areas pakistan', 'travel vlog'],
  Cars: ['cars pakistan', 'supercars', 'car review urdu'],
  Bikes: ['bike ride pakistan', 'motorcycle stunts', 'bike review'],
  Films: ['movie scenes', 'film trailer', 'bollywood scenes'],
  Drama: ['pakistani drama', 'drama funny scene', 'urdu drama'],
  Gaming: ['pubg mobile', 'free fire', 'gaming shorts'],
  Technology: ['mobile tricks', 'tech urdu', 'android tips'],
  Science: ['science experiments', 'science facts urdu', 'amazing science'],
  Space: ['space facts', 'universe documentary', 'planets facts'],
  History: ['history facts urdu', 'pakistan history', 'world history'],
  Geography: ['geography facts', 'countries facts', 'world map facts'],
  News: ['pakistan news today', 'breaking news urdu', 'samaa news'],
  Islamic: ['islamic bayan urdu', 'quran tilawat', 'islamic reminder'],
  Motivational: ['motivational urdu', 'success motivation', 'life changing quotes'],
  Urdu: ['urdu funny', 'pakistani viral', 'urdu shorts'],
  English: ['english learning', 'viral english', 'english shorts'],
  Punjabi: ['punjabi funny', 'punjabi songs', 'punjabi comedy'],
  Pashto: ['pashto songs', 'pashto funny', 'pashto drama'],
  Fashion: ['fashion pakistan', 'outfit ideas', 'fashion shorts'],
  Beauty: ['makeup tutorial urdu', 'beauty hacks', 'skincare tips'],
  Fitness: ['workout at home', 'fitness tips urdu', 'gym motivation'],
  Health: ['health tips urdu', 'sehat ke tips', 'healthy food'],
  Education: ['general knowledge urdu', 'study tips', 'educational shorts'],
  Business: ['business ideas pakistan', 'online earning urdu', 'business tips'],
  DIY: ['diy hacks', 'home hacks', 'life hacks'],
  Art: ['drawing tutorial', 'art shorts', 'easy drawing'],
  Photography: ['photography tips', 'photo editing', 'camera tricks'],
  Kids: ['kids cartoon urdu', 'cartoon for kids', 'kids funny'],
  Family: ['family funny moments', 'family vlog pakistan', 'cute baby'],
  Sab: ['trending pakistan', 'viral videos today', 'pakistan videos', 'funny videos', 'new videos pakistan'],
  Shorts: ['viral shorts', 'funny shorts', 'trending shorts'],
};

const FEED_MODS = ['', '', ' viral', ' trending', ' new', ' best', ' 2026', ' latest'];
export async function fetchYouTubeFeed(cat, { shorts = false } = {}) {
  const seeds = FEED_SEEDS[cat] || FEED_SEEDS.Mix;
  // Har open par naye random seeds + modifier => feed har dafa badli hui.
  // API key ke sath ek hi search (quota), warna purana tareeqa.
  const picked = hasApiKey() ? shuffleArr(seeds).slice(0, 1) : shuffleArr(seeds).slice(0, 3)
    .map((q) => q + FEED_MODS[Math.floor(Math.random() * FEED_MODS.length)]);
  const pages = await Promise.all(picked.map((q) => searchYouTubePage(q, { shorts }).catch(() => null)));
  const ok = pages.filter(Boolean);
  if (!ok.length) return null;
  const items = shuffleArr(dedupeByVideoId(ok.flatMap((p) => p.items)));
  return { items, continuation: ok[0].continuation, source: ok[0].source, query: picked[0] };
}

// Direct playable streams (muxed mp4 / HLS) for the native player,
// with quality choices (CH 2026-12-23: resolution option bhi ho).
// resolveYouTubeStream(videoId, quality): quality 'auto' ya height
// number (144..1080). Stream list cache hoti hai taake quality badalne
// par dobara fetch na ho, video wahin se chale jahan thi.
const streamCache = new Map(); // videoId -> {streams, at}
export const QUALITY_HEIGHTS = [144, 240, 360, 480, 720, 1080];

async function hlsVariants(masterUrl) {
  // Master playlist se variant heights. Agar audio alag rendition hai
  // (AUDIO group) to variant akela chalane se awaz nahi aayegi, is liye
  // sirf master hi chalega (quality Auto adaptive) - heights null.
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
    const r = await fetch(masterUrl, ctrl ? { signal: ctrl.signal } : undefined);
    if (timer) clearTimeout(timer);
    if (!r.ok) return null;
    const txt = await r.text();
    if (/#EXT-X-MEDIA:[^\n]*TYPE=AUDIO/.test(txt)) return null;
    const out = [];
    const lines = txt.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/#EXT-X-STREAM-INF:[^\n]*RESOLUTION=\d+x(\d+)/);
      if (m && lines[i + 1] && !lines[i + 1].startsWith('#')) {
        out.push({ url: new URL(lines[i + 1].trim(), masterUrl).href, kind: 'hls', height: parseInt(m[1], 10) });
      }
    }
    return out.length ? out : null;
  } catch (e) { return null; }
}

// Har video chalni chahiye (CH: skip solution nahi). Source chain:
// Invidious HLS (demuxed, ExoPlayer audio+video) / ANDROID_VR muxed /
// IOS+ANDROID adaptive (video+audio alag tracks, player sync karke
// chalata hai - embed-restricted ARY teaser par bhi yehi route stream
// deta hai, live test 2026-12-23) / Piped / baqi Invidious.
// signatureCipher walay format skip (plain url walay clients pehle hain).
const STREAM_CLIENTS = [
  { name: 'ANDROID_VR', cn: '28', ua: 'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    ctx: { clientName: 'ANDROID_VR', clientVersion: '1.65.10', deviceMake: 'Oculus', deviceModel: 'Quest 3', osName: 'Android', osVersion: '12L', platform: 'MOBILE', hl: 'en', gl: 'PK' } },
  { name: 'IOS', cn: '5', ua: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
    ctx: { clientName: 'IOS', clientVersion: '20.10.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2.22D82', platform: 'MOBILE', hl: 'en', gl: 'PK' } },
  { name: 'ANDROID', cn: '3', ua: 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip',
    ctx: { clientName: 'ANDROID', clientVersion: '20.10.38', osName: 'Android', osVersion: '14', platform: 'MOBILE', hl: 'en', gl: 'PK', androidSdkVersion: 34 } },
  { name: 'TVHTML5', cn: '7', ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36',
    ctx: { clientName: 'TVHTML5', clientVersion: '7.20241201.00.00', hl: 'en', gl: 'PK' } },
  { name: 'MWEB', cn: '2', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    ctx: { clientName: 'MWEB', clientVersion: '2.20241202.07.00', hl: 'en', gl: 'PK' } },
];

async function innertubePlayer(videoId, client) {
  const data = await fetchJsonTimeout(
    'https://www.youtube.com/youtubei/v1/player?prettyPrint=false', 6000, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': client.ua,
        'X-YouTube-Client-Name': client.cn,
        'X-YouTube-Client-Version': client.ctx.clientVersion,
      },
      body: JSON.stringify({
        context: { client: client.ctx, user: { lockedSafetyMode: false }, request: { useSsl: true } },
        videoId,
        playbackContext: { contentPlaybackContext: { html5Preference: 'HTML5_PREF_WANTS' } },
        racyCheckOk: true, contentCheckOk: true,
      }),
    });
  const status = data && data.playabilityStatus && data.playabilityStatus.status;
  if (status && status !== 'OK') {
    const err = new Error(status);
    err.playability = status;
    err.reason = (data.playabilityStatus && data.playabilityStatus.reason) || '';
    throw err;
  }
  return data;
}

function streamsFromPlayerData(data) {
  const sd = data && data.streamingData;
  if (!sd) throw new Error('no-streaming-data');
  const muxed = (sd.formats || [])
    .filter((f) => f && f.url && /video\/mp4/.test(f.mimeType || ''))
    .map((f) => ({ url: f.url, kind: 'mp4', height: f.height || 360 }));
  if (muxed.length) return muxed;
  // Adaptive: video-only mp4 + audio-only mp4 alag tracks. Player dono
  // sync karke chalata hai (dual), is liye har height ke sath best audio.
  const adapt = (sd.adaptiveFormats || []).filter((f) => f && f.url);
  const audios = adapt.filter((f) => /^audio\/mp4/.test(f.mimeType || ''))
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  const videos = adapt.filter((f) => /^video\/mp4/.test(f.mimeType || '') && f.height);
  if (videos.length && audios.length) {
    const byHeight = new Map();
    videos.forEach((v) => { if (!byHeight.has(v.height)) byHeight.set(v.height, v); });
    return [...byHeight.values()].map((v) => ({
      url: v.url, audioUrl: audios[0].url, kind: 'dual', height: v.height,
    }));
  }
  if (sd.hlsManifestUrl) return [{ url: sd.hlsManifestUrl, kind: 'hls', height: null, hlsMaster: true }];
  throw new Error('no-muxed');
}

async function innertubeStreams(videoId, client) {
  const data = await innertubePlayer(videoId, client);
  const streams = streamsFromPlayerData(data);
  if (streams.length === 1 && streams[0].hlsMaster) {
    const variants = await hlsVariants(streams[0].url);
    return variants || streams;
  }
  return streams;
}

async function pipedStreams(base, videoId) {
  const d = await fetchJsonTimeout(`${base}/streams/${videoId}`, 5500);
  const muxed = ((d && d.videoStreams) || [])
    .filter((v) => v && v.url && !v.videoOnly && /mp4/i.test(v.mimeType || v.format || 'mp4'))
    .map((v) => ({ url: v.url, kind: 'mp4', height: v.height || parseInt(v.quality, 10) || 360 }));
  if (muxed.length) return muxed;
  const audios = ((d && d.audioStreams) || []).filter((a) => a && a.url)
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  const videos = ((d && d.videoStreams) || [])
    .filter((v) => v && v.url && v.videoOnly && /mp4/i.test(v.mimeType || v.format || 'mp4'));
  if (videos.length && audios.length) {
    return videos.map((v) => ({
      url: v.url, audioUrl: audios[0].url, kind: 'dual',
      height: v.height || parseInt(v.quality, 10) || 360,
    })).filter((v) => v.height);
  }
  if (d && d.hls) {
    const variants = await hlsVariants(d.hls);
    return variants || [{ url: d.hls, kind: 'hls', height: null }];
  }
  throw new Error('no-stream');
}

async function invidiousStreams(base, videoId) {
  const d = await fetchJsonTimeout(`${base}/api/v1/videos/${videoId}`, 5500);
  const muxed = ((d && d.formatStreams) || [])
    .filter((v) => v && v.url)
    .map((v) => ({ url: v.url, kind: 'mp4', height: parseInt(v.resolution, 10) || 360 }));
  if (muxed.length) return muxed;
  // HLS master (demuxed audio rendition ke sath) ExoPlayer seedha chalata
  // hai - embed-restricted videos par bhi ye route kaam karta hai.
  if (d && d.hlsUrl) return [{ url: d.hlsUrl, kind: 'hls', height: null }];
  const adapt = (d && d.adaptiveFormats) || [];
  const audios = adapt.filter((f) => f && f.url && /^audio\/mp4/.test(f.type || ''))
    .sort((a, b) => (parseInt(b.bitrate, 10) || 0) - (parseInt(a.bitrate, 10) || 0));
  const videos = adapt.filter((f) => f && f.url && /^video\/mp4/.test(f.type || ''));
  if (videos.length && audios.length) {
    return videos.map((v) => ({
      url: v.url, audioUrl: audios[0].url, kind: 'dual',
      height: parseInt(v.resolution, 10) || 360,
    }));
  }
  throw new Error('no-stream');
}

function pickStream(streams, quality) {
  const withH = streams.filter((x) => x.height).sort((a, b) => a.height - b.height);
  const available = withH.length ? [...new Set(withH.map((x) => x.height))].sort((a, b) => a - b) : null;
  let chosen = null;
  if (withH.length) {
    if (!quality || quality === 'auto') {
      const under = withH.filter((x) => x.height <= 720);
      chosen = under.length ? under[under.length - 1] : withH[0];
    } else {
      const under = withH.filter((x) => x.height <= quality);
      chosen = under.length ? under[under.length - 1] : withH[0];
    }
  } else {
    chosen = streams[0];
  }
  return chosen ? { ...chosen, available } : null;
}

const IS_WEB = typeof document !== 'undefined';
const streamRank = (streams) => {
  if (!streams || !streams.length) return 99;
  if (streams.some((x) => x.kind === 'mp4')) return 0; // muxed, sab se simple
  // Dual adaptive (IOS) pehle: height control mein rehti hai (auto par
  // 720 tak), avc mp4 + alag audio track player sync karke chalata hai.
  // Invidious HLS kabhi sirf 4K VP9 variant deta hai jo phone par atak
  // sakta hai, is liye HLS fallback hai, pehla route nahi (live test
  // 2026-12-23: ARY teaser HLS = sirf 3840x2160 vp09).
  if (streams.some((x) => x.kind === 'hls')) return 2;
  return 1; // dual adaptive
};

export async function resolveYouTubeStream(videoId, quality = 'auto', force = false) {
  const cached = streamCache.get(videoId);
  if (!force && cached && Date.now() - cached.at < 25 * 60 * 1000) return pickStream(cached.streams, quality);
  const attempts = [
    () => innertubeStreams(videoId, STREAM_CLIENTS[1]), // IOS adaptive (sab se tez, height control)
    () => innertubeStreams(videoId, STREAM_CLIENTS[2]), // ANDROID adaptive
    () => invidiousStreams(INVIDIOUS_BASES[0], videoId), // HLS fallback
    () => innertubeStreams(videoId, STREAM_CLIENTS[0]), // ANDROID_VR muxed
    () => pipedStreams(PIPED_BASES[0], videoId),
    () => pipedStreams(PIPED_BASES[1], videoId),
    () => invidiousStreams(INVIDIOUS_BASES[1], videoId),
    () => innertubeStreams(videoId, STREAM_CLIENTS[3]), // TVHTML5
    () => innertubeStreams(videoId, STREAM_CLIENTS[4]), // MWEB
    ...PIPED_BASES.slice(2).map((b) => () => pipedStreams(b, videoId)),
    ...INVIDIOUS_BASES.slice(2).map((b) => () => invidiousStreams(b, videoId)),
  ];
  // Waves mein try karo, lekin achha route (muxed/dual) milte hi foran
  // le lo - slow source ka intezar reel ko picture par atkaye rakhta
  // hai. Sirf HLS mila ho to wave ke baqi sources ka intezar karo, shayad
  // dual aa jaye. Ek source fail ho to usi video ka agla source, skip
  // kabhi nahi.
  for (let i = 0; i < attempts.length; i += 3) {
    const results = [];
    let pending = 0;
    await new Promise((done) => {
      const fns = attempts.slice(i, i + 3);
      pending = fns.length;
      let finished = false;
      const finish = () => { if (!finished) { finished = true; done(); } };
      fns.forEach((fn) => {
        fn().then((v) => {
          if (v && v.length) {
            results.push(v);
            // Muxed/dual mil gaya: muxed ke liye chhoti si grace, phir chalao.
            if (streamRank(v) <= 1) setTimeout(finish, streamRank(v) === 0 ? 0 : 350);
          }
        }).catch(() => {}).finally(() => { pending -= 1; if (pending <= 0) finish(); });
      });
      setTimeout(finish, 6500); // wave ki hadd, agla wave try hoga
    });
    const ok = results.sort((a, b) => streamRank(a) - streamRank(b));
    if (ok.length) {
      streamCache.set(videoId, { streams: ok[0], at: Date.now() });
      return pickStream(ok[0], quality);
    }
  }
  return null;
}

// Captions (CC): Innertube captionTracks -> timedtext json3 cues.
// Track na ho to null, UI saaf message dega.
const captionCache = new Map();
export async function resolveYouTubeCaptions(videoId) {
  if (captionCache.has(videoId)) return captionCache.get(videoId);
  let cues = null;
  for (const client of [STREAM_CLIENTS[1], STREAM_CLIENTS[2], STREAM_CLIENTS[0]]) {
    try {
      const data = await innertubePlayer(videoId, client);
      const tracks = (data.captions && data.captions.playerCaptionsTracklistRenderer
        && data.captions.playerCaptionsTracklistRenderer.captionTracks) || [];
      if (!tracks.length) continue;
      const track = tracks.find((t) => /^(ur|hi|en)/i.test(t.languageCode || '')) || tracks[0];
      const sep = track.baseUrl.includes('?') ? '&' : '?';
      const d = await fetchJsonTimeout(`${track.baseUrl}${sep}fmt=json3`, 7000);
      cues = ((d && d.events) || [])
        .filter((e) => e.segs && e.segs.length)
        .map((e) => ({
          start: (e.tStartMs || 0) / 1000,
          end: ((e.tStartMs || 0) + (e.dDurationMs || 2000)) / 1000,
          text: e.segs.map((sg) => sg.utf8 || '').join('').replace(/\n/g, ' ').trim(),
        }))
        .filter((c) => c.text);
      if (cues.length) break;
      cues = null;
    } catch (e) { /* agla client */ }
  }
  if (!cues) {
    try {
      const list = await fetchJsonTimeout(`${INVIDIOUS_BASES[0]}/api/v1/captions/${videoId}`, 7000);
      const caps = (list && list.captions) || [];
      const cap = caps.find((c) => /urdu|hindi|english/i.test(c.label || '')) || caps[0];
      if (cap && cap.url) {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
        const r = await fetch(`${INVIDIOUS_BASES[0]}${cap.url}`, ctrl ? { signal: ctrl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (r.ok) {
          const vtt = await r.text();
          cues = [];
          const blocks = vtt.split(/\n\n+/);
          blocks.forEach((b) => {
            const m = b.match(/(\d+):(\d+):([\d.]+)\s*-->\s*(\d+):(\d+):([\d.]+)/);
            if (!m) return;
            const text = b.split('\n').slice(1).join(' ').replace(/<[^>]+>/g, '').trim();
            if (text) cues.push({
              start: (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]),
              end: (+m[4]) * 3600 + (+m[5]) * 60 + parseFloat(m[6]),
              text,
            });
          });
          if (!cues.length) cues = null;
        }
      }
    } catch (e) { /* caption nahi mila */ }
  }
  captionCache.set(videoId, cues);
  return cues;
}
