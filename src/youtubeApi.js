// Official YouTube Data API v3: sirf embed hone wali, Pakistan mein chalne wali videos.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { YT_API_KEY, YT_CERT_SHA1 } from './ytKey';

export const hasApiKey = () => !!YT_API_KEY;
const TTL = 6 * 60 * 60 * 1000; // quota bachane ke liye cache

async function get(path, params) {
  const qs = new URLSearchParams({ ...params, key: YT_API_KEY }).toString();
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${qs}`, {
    headers: { 'X-Android-Package': 'com.apnaadda.app', 'X-Android-Cert': YT_CERT_SHA1 },
  });
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);
  return res.json();
}

const seconds = (iso) => {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || '') || [];
  return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
};

export async function apiSearch(query, shorts, pageToken) {
  const cacheKey = `aa-ytapi2:${shorts ? 's' : 'v'}:${query}:${pageToken || ''}`;
  try {
    const hit = JSON.parse(await AsyncStorage.getItem(cacheKey));
    if (hit && Date.now() - hit.at < TTL) return hit.page;
  } catch (e) {}
  const found = await get('search', {
    part: 'id', type: 'video', maxResults: '50', q: shorts ? `${query} #shorts` : query,
    videoEmbeddable: 'true', videoSyndicated: 'true', regionCode: 'PK', safeSearch: 'moderate',
    videoDuration: shorts ? 'short' : 'medium', ...(pageToken ? { pageToken } : {}),
  });
  const ids = (found.items || []).map((i) => i.id.videoId).filter(Boolean);
  const info = ids.length ? await get('videos', { part: 'snippet,status,contentDetails', id: ids.join(',') }) : { items: [] };
  const items = (info.items || []).filter((v) => {
    const r = v.contentDetails.regionRestriction || {};
    const d = seconds(v.contentDetails.duration);
    return v.status.embeddable && v.status.privacyStatus === 'public'
      && !(r.blocked || []).includes('PK') && (!r.allowed || r.allowed.includes('PK'))
      && !(v.contentDetails.contentRating || {}).ytRating
      && d > 0 && (shorts ? d <= 180 : d > 180);
  }).map((v) => {
    const d = seconds(v.contentDetails.duration);
    return {
      id: `yt-${v.id}`, kind: 'youtube', videoId: v.id, title: v.snippet.title,
      channel: v.snippet.channelTitle, by: v.snippet.channelTitle,
      cats: shorts ? ['Shorts'] : ['Sab'], emoji: '▶️', color: '#E53935',
      dur: `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`, durSec: d,
      likes: 400 + Math.floor(Math.random() * 1600),
    };
  });
  const page = { items, continuation: found.nextPageToken || null, source: 'api', query };
  AsyncStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), page })).catch(() => {});
  return page;
}
