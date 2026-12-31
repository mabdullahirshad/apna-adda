import { supabase } from './supabaseClient';

const AVATAR_EMOJIS = ['🧑', '👧', '🧔', '🧢', '👓', '🧑‍🦱'];

export function mapProfile(p, extra = {}) {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    username: p.username,
    avatar: typeof p.avatar === 'number' ? (AVATAR_EMOJIS[p.avatar] || '😀') : (p.avatar || '😀'),
    avatarIndex: typeof p.avatar === 'number' ? Math.max(0, p.avatar) : 0,
    color: p.color || '#7B4DFF',
    points: p.points ?? 0,
    coins: p.coins ?? 0,
    won: p.wins ?? p.won ?? 0,
    level: p.level ?? 1,
    unlocked: p.unlocked || [],
    photo: p.photo || null,
    gender: p.gender === 'larki' ? 'larki' : (p.gender === 'larka' ? 'larka' : null),
    online: p.online !== false,
    status: p.status || (p.online === false ? 'Offline hai' : 'Adday par hai'),
    ...extra,
  };
}

export function mapGameSession(r) {
  if (!r || !r.id) return null;
  return {
    id: r.id, roomId: r.room_id, game: r.game, setup: r.setup || {},
    status: r.status, createdBy: r.created_by, startedBy: r.started_by || null,
    startAt: r.start_at || null, createdAt: r.created_at, expiresAt: r.expires_at,
    serverNow: r.server_now || null,
    participants: (r.participants || []).map((p) => mapProfile(p, {
      sessionStatus: p.session_status || 'invited', host: !!p.host,
    })),
  };
}

async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message || fn);
  return data;
}

export const online = {
  usernameAvailable: (username) => rpc('aa_username_available', { p_username: username }),
  signup: async ({ name, username, pin, avatarIndex, color, gender }) => {
    const g = gender === 'larki' ? 'larki' : 'larka';
    try {
      const r = await rpc('aa_signup', {
        p_name: name, p_username: username, p_pin: pin,
        p_avatar: avatarIndex ?? 0, p_color: color, p_gender: g,
      });
      return { ...mapProfile(r.profile), gender: (r.profile && r.profile.gender) || g, token: r.token };
    } catch (e) {
      // Gender wala SQL abhi na chala ho to purana signup chal jaye,
      // gender phone par save rahega aur SQL chalte hi sync ho jayega.
      const m = String((e && e.message) || e);
      if (!m.includes('Could not find the function') && !m.includes('PGRST202')) throw e;
      const r = await rpc('aa_signup', {
        p_name: name, p_username: username, p_pin: pin,
        p_avatar: avatarIndex ?? 0, p_color: color,
      });
      return { ...mapProfile(r.profile), gender: g, token: r.token };
    }
  },
  setGender: async (user, gender) =>
    mapProfile(await rpc('aa_set_gender', {
      p_id: user.id, p_token: user.token,
      p_gender: gender === 'larki' ? 'larki' : 'larka',
    })),
  login: async ({ username, pin }) => {
    const r = await rpc('aa_login', { p_username: username, p_pin: pin });
    return { ...mapProfile(r.profile), token: r.token };
  },
  guest: async (name) => {
    const r = await rpc('aa_guest', { p_name: name });
    return { ...mapProfile(r.profile), token: r.token, guest: true };
  },
  updateProfile: async (user, { name, username, currentPin, newPin }) =>
    mapProfile(await rpc('aa_update_profile', {
      p_id: user.id, p_token: user.token, p_name: name, p_username: username,
      p_current_pin: currentPin || null, p_new_pin: newPin || null,
    })),
  touch: async (user) => mapProfile(await rpc('aa_touch', { p_id: user.id, p_token: user.token })),
  // p_win is optional: pass win=true/false (or { win }) when the caller
  // knows the result; omitted, it keeps the old points>0 heuristic so
  // existing award(user, points, coins) callers behave exactly as before.
  award: async (user, points, coins, win) => {
    const explicit = (win && typeof win === 'object') ? win.win : win;
    return mapProfile(await rpc('aa_award', {
      p_id: user.id, p_token: user.token, p_points: points, p_coins: coins,
      p_win: explicit ?? (points > 0),
    }));
  },
  buyAvatar: async (user, item, price, avatarIndex) =>
    mapProfile(await rpc('aa_buy_avatar', { p_id: user.id, p_token: user.token, p_item: item, p_price: price, p_avatar: avatarIndex ?? 0 })),
  setPhoto: async (user, photo) => mapProfile(await rpc('aa_set_photo', { p_id: user.id, p_token: user.token, p_photo: photo })),
  // Mera Card edit: price server SQL mein hai, client sirf item bhejta hai.
  unlockItem: async (user, item) =>
    mapProfile(await rpc('aa_unlock_item', { p_id: user.id, p_token: user.token, p_item: item })),
  setAvatarColor: async (user, avatarIndex, color, clearPhoto) =>
    mapProfile(await rpc('aa_set_avatar_color', {
      p_id: user.id, p_token: user.token, p_avatar: avatarIndex,
      p_color: color, p_clear_photo: !!clearPhoto,
    })),
  addFriend: (user, username) => rpc('aa_add_friend', { p_id: user.id, p_token: user.token, p_username: username }),
  friends: async (user) => {
    const rows = await rpc('aa_friends', { p_id: user.id, p_token: user.token });
    return (rows || []).map((p) => mapProfile(p, {
      friendStatus: p.status, direction: p.direction, online: !!p.online,
      status: p.status === 'pending'
        ? (p.direction === 'incoming' ? 'Request aayi hai, Add Karo dabao' : 'Request bheji hai')
        : (p.online ? 'Adday par hai' : 'Offline hai'),
    }));
  },
  createRoom: (user, name, max = 8) => rpc('aa_create_room', { p_id: user.id, p_token: user.token, p_name: name, p_max: max }),
  // Proper Adda flow (supabase-adda-flow.sql). SQL na chala ho to RPC
  // 'Could not find the function' dega, friendlyError saaf message banayega.
  createRoomV2: (user, { name, max = 8, password = null, code = null }) =>
    rpc('aa_create_room_v2', {
      p_id: user.id, p_token: user.token, p_name: name, p_max: max,
      p_password: password || null, p_code: code || null,
    }),
  roomByCode: (user, code) => rpc('aa_room_by_code', { p_id: user.id, p_token: user.token, p_code: code }),
  joinRoom: (user, code) => rpc('aa_join_room', { p_id: user.id, p_token: user.token, p_code: code }),
  joinRoomV2: (user, code, password = null) =>
    rpc('aa_join_room_v2', { p_id: user.id, p_token: user.token, p_code: code, p_password: password || null }),
  inviteFriend: (user, roomId, friendId) =>
    rpc('aa_invite_friend', { p_id: user.id, p_token: user.token, p_room: roomId, p_friend: friendId }),
  myInvites: async (user) => {
    const rows = await rpc('aa_my_invites', { p_id: user.id, p_token: user.token });
    return (rows || []).map((r) => ({ ...r, from: mapProfile(r.from) }));
  },
  respondInvite: (user, inviteId, accept) =>
    rpc('aa_respond_invite', { p_id: user.id, p_token: user.token, p_invite: inviteId, p_accept: !!accept }),
  leaveRoom: (user, roomId) => rpc('aa_leave_room', { p_id: user.id, p_token: user.token, p_room: roomId }),
  // Room activity sync: jo section/game koi shuru kare sab wahi jayen.
  setRoomActivity: (user, roomId, activity) =>
    rpc('aa_set_room_activity', { p_id: user.id, p_token: user.token, p_room: roomId, p_activity: activity }),
  getRoomActivity: (user, roomId) =>
    rpc('aa_get_room_activity', { p_id: user.id, p_token: user.token, p_room: roomId }),
  // Game request -> waiting lobby -> countdown start (supabase-gender-activity.sql).
  createGameSession: async (user, roomId, game, setup) =>
    mapGameSession(await rpc('aa_create_game_session', {
      p_id: user.id, p_token: user.token, p_room: roomId, p_game: game, p_setup: setup || {},
    })),
  respondGameSession: async (user, sessionId, accept) =>
    mapGameSession(await rpc('aa_respond_game_session', {
      p_id: user.id, p_token: user.token, p_session: sessionId, p_accept: !!accept,
    })),
  startGameSession: async (user, sessionId) =>
    mapGameSession(await rpc('aa_start_game_session', {
      p_id: user.id, p_token: user.token, p_session: sessionId,
    })),
  cancelGameSession: async (user, sessionId) =>
    mapGameSession(await rpc('aa_cancel_game_session', {
      p_id: user.id, p_token: user.token, p_session: sessionId,
    })),
  latestGameSession: async (user, roomId) =>
    mapGameSession(await rpc('aa_latest_game_session', {
      p_id: user.id, p_token: user.token, p_room: roomId,
    })),
  liveRooms: () => rpc('aa_live_rooms', {}),
  setMemberState: (user, roomId, mic, speaker) =>
    rpc('aa_set_member_state', { p_id: user.id, p_token: user.token, p_room: roomId, p_mic: mic, p_speaker: speaker }),
  sendMessage: (user, roomId, body) => rpc('aa_send_message', { p_id: user.id, p_token: user.token, p_room: roomId, p_body: body }),
  setReelsState: (user, roomId, category, itemId, itemUrl) =>
    rpc('aa_set_reels_state', { p_id: user.id, p_token: user.token, p_room: roomId, p_category: category, p_item_id: itemId, p_item_url: itemUrl || null }),
  setYoutubeState: (user, roomId, videoId, pausedSeconds, queue, votes, skipVotes) =>
    rpc('aa_set_youtube_state', {
      p_id: user.id, p_token: user.token, p_room: roomId, p_video_id: videoId,
      p_paused_seconds: pausedSeconds, p_queue: queue || [], p_votes: votes || {}, p_skip_votes: skipVotes || [],
    }),
  messages: async (roomId) => {
    // Newest 200, not oldest 200: fetch descending with the limit, then
    // reverse back to chronological order for display.
    const { data, error } = await supabase.from('messages').select('*')
      .eq('room_id', roomId).order('created_at', { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return (data || []).slice().reverse();
  },
  roomMembers: async (roomId) => {
    let { data, error } = await supabase.from('room_members')
      .select('room_id, profile_id, is_host, mic_on, speaker_on, joined_at, profiles(id,name,username,avatar,color,points,coins,wins,level,unlocked,photo,last_seen)')
      .eq('room_id', roomId).order('joined_at', { ascending: true });
    if (error) { // photo column SQL abhi na chala ho to purani select
      ({ data, error } = await supabase.from('room_members')
        .select('room_id, profile_id, is_host, mic_on, speaker_on, joined_at, profiles(id,name,username,avatar,color,points,coins,wins,level,unlocked,last_seen)')
        .eq('room_id', roomId).order('joined_at', { ascending: true }));
    }
    if (error) throw new Error(error.message);
    return (data || []).map((m) => mapProfile(m.profiles, {
      host: m.is_host, micOff: !m.mic_on, speakerOff: !m.speaker_on, online: true,
    }));
  },
  reelsState: async (roomId) => {
    const { data, error } = await supabase.from('reels_state').select('*').eq('room_id', roomId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
  setGameState: (user, roomId, game, state, turnProfileId, expectedVersion) =>
    rpc('aa_set_game_state', {
      p_id: user.id, p_token: user.token, p_room: roomId, p_game: game,
      p_state: state, p_turn_profile_id: turnProfileId || null,
      p_expected_version: expectedVersion ?? 0,
    }),
  getGameState: (user, roomId) =>
    rpc('aa_get_game_state', { p_id: user.id, p_token: user.token, p_room: roomId }),
  youtubeState: async (roomId) => {
    const { data, error } = await supabase.from('youtube_state').select('*').eq('room_id', roomId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
};

// Every string returned here is also a translation key: App.js tr() maps
// these exact Urdu strings to English, so keep them stable, plain and
// free of interpolated values (add new ones to tr() at the same time).
export function friendlyError(e) {
  const m = String((e && e.message) || e || '');
  if (m.includes('username_taken')) return 'Ye naam adday par pehle se hai, koi doosra rakho.';
  if (m.includes('name_required')) return 'Naam likhna zaroori hai.';
  if (m.includes('gender_required')) return 'Pehle batao, Larka ho ya Larki?';
  if (m.includes('wrong_current_pin')) return 'Purana PIN ghalat hai.';
  if (m.includes('pin_4_digits')) return 'PIN 4 hindsay ka hona chahiye.';
  if (m.includes('username_invalid')) return 'Username kam az kam 3 harf ka ho, sirf English harf, number, dot ya underscore.';
  if (m.includes('wrong_username_or_pin')) return 'Username ya PIN ghalat hai.';
  if (m.includes('friend_not_found')) return 'Ye username adday par nahi mila.';
  if (m.includes('cannot_add_self')) return 'Apne aap ko dost nahi bana sakte 😂';
  if (m.includes('room_not_found')) return 'Ye code wala adda nahi mila, code dobara check karo 😅';
  if (m.includes('room_full')) return 'Adda full ho gaya hai, jagah khaali nahi bachi 😅';
  if (m.includes('password_required')) return 'Is adday par password hai, pehle password likho 🔒';
  if (m.includes('wrong_password')) return 'Password ghalat hai, adda nahi khula 😅 Dobara try karo.';
  if (m.includes('code_taken')) return 'Ye code kisi aur adday ka hai, naya code bana raha hoon…';
  if (m.includes('code_invalid')) return 'Code sahi nahi bana, dobara try karo.';
  if (m.includes('not_friend')) return 'Pehle isay dost banao, phir adday par bulao.';
  if (m.includes('already_in_room')) return 'Ye dost pehle se adday mein hai 😂';
  if (m.includes('cannot_invite_self')) return 'Apne aap ko invite? Tum to pehle se andar ho 😂';
  if (m.includes('invite_not_found')) return 'Ye invite khatam ho gaya hai, dost se dobara bulwao.';
  if (m.includes('version_conflict')) return 'Doosre dost ki move pehle aa gayi, game update ho gaya.';
  if (m.includes('unknown_game')) return 'Ye game online nahi chal sakti.';
  if (m.includes('need_two_players')) return 'Kam az kam 2 dost lobby mein hon tab game lagegi.';
  if (m.includes('game_session_expired')) return 'Ye game request khatam ho gayi, dost se dobara bulwao.';
  if (m.includes('game_session_not_found')) return 'Ye game request nahi mili, dobara try karo.';
  if (m.includes('not_in_game_lobby')) return 'Pehle Aao, khelte hain dabao, phir Start lagega.';
  if (m.includes('not_game_host')) return 'Request bhejne wala hi lobby band kar sakta hai.';
  if (m.includes('state_must_be_object')) return 'Game ka data sahi nahi gaya, dobara try karo.';
  if (m.includes('state_too_large')) return 'Game ka data bohat bara ho gaya hai.';
  if (m.includes('turn_not_in_room')) return 'Jiski baari hai wo is room mein nahi hai.';
  if (m.includes('not_in_room')) return 'Tum is room mein nahi ho.';
  if (m.includes('not_enough_coins')) return 'Coins kam hain, game khelo aur kamao!';
  if (m.includes('item_locked')) return 'Ye abhi lock hai, pehle coins se unlock karo 🔒';
  if (m.includes('invalid_item') || m.includes('invalid_color') || m.includes('invalid_avatar')) return 'Ye wala nahi chalega, doosra chuno.';
  if (m.includes('photo_locked')) return 'Apni picture pehle 500 coins se unlock karo 🔒';
  if (m.includes('session_expired')) return 'Session khatam, dobara login karo.';
  if (m.includes('Could not find the function') || m.includes('PGRST202') || m.includes('404')) return 'Online setup abhi baqi hai, thodi dair baad try karo.';
  if (m.includes('permission denied') || m.includes('row-level security')) return 'Online ijazat ka masla hai, dobara login karo.';
  if (m.includes('Network request failed') || m.includes('Failed to fetch') || m.includes('fetch failed')) return 'Internet ka masla lagta hai, dobara try karo.';
  return 'Internet ka masla lagta hai, dobara try karo.';
}
