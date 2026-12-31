import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Appearance, BackHandler, Image, Modal, PanResponder, Platform, Pressable, SafeAreaView, ScrollView, Share,
  StatusBar, StyleSheet, Text as RNText, TextInput as RNTextInput, View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './src/supabaseClient';
import { online, friendlyError, mapProfile } from './src/online';
import { useVoiceRoom } from './src/voice';
import { useRoomReactions } from './src/reactions';
import { useGameSync, humanSeats, isBotDriver, newGameId } from './src/gameSync';
import { REEL_ITEMS, YT_ITEMS, classifyLink, parseYouTubeId, parseYouTubeTimestamp, youtubeThumb, youtubeShortThumb, resolveYouTubeCaptions, fmtTime, fetchYouTubeMeta, searchYouTubeRemote, searchYouTubePage, fetchYouTubeFeed, shuffleArr, QUALITY_HEIGHTS } from './src/media';
import { Mp4Player, YouTubePlayer, EmbedPlayer } from './src/player';
import { pickQuizQuestions } from './src/quizBank';
import * as ImagePicker from 'expo-image-picker';
import * as ScreenOrientation from 'expo-screen-orientation';

const YELLOW = '#FFD11A', PINK = '#FF4D8D', BLUE = '#5EC8FF', PURPLE = '#7B4DFF';
const TAKEN = ['ahmed', 'bilal', 'usman', 'hamza', 'shahid', 'faisal', 'ch', 'ch786'];
const FRIENDS = [
  { id: 'ch', avatarIndex: 0, name: 'CH', username: 'ch_bhai', color: PURPLE, host: true, online: true, status: 'Adday par hai', level: 7, points: 1250, coins: 340, won: 18 },
  { id: 'ahmed', avatarIndex: 1, name: 'Ahmed', username: 'ahmed786', color: PINK, micOff: true, online: true, status: 'Quiz Battle khel raha hai', level: 6, points: 980, coins: 210, won: 12 },
  { id: 'bilal', avatarIndex: 2, name: 'Bilal', username: 'bilal_pk', color: '#35C759', online: true, status: 'Funny reels dekh raha hai', level: 5, points: 760, coins: 150, won: 9 },
  { id: 'usman', avatarIndex: 3, name: 'Usman', username: 'usman_01', color: '#FF9500', speakerOff: true, online: true, status: 'Adday par hai', level: 5, points: 690, coins: 120, won: 7 },
  { id: 'hamza', avatarIndex: 4, name: 'Hamza', username: 'hamza_x', color: BLUE, online: true, status: 'Ludo mein hai', level: 4, points: 540, coins: 90, won: 5 },
  { id: 'ali2', avatarIndex: 5, name: 'Shahid', username: 'shahid99', color: '#FF6B35', online: false, status: '2 ghantay pehle online tha', level: 3, points: 320, coins: 60, won: 3 },
];
const CATEGORIES = ['Mix', 'Funny', 'Cricket', 'Football', 'Sports', 'Music', 'Dance', 'Khana', 'Animals', 'Pets', 'Nature', 'Travel', 'Cars', 'Bikes', 'Films', 'Drama', 'Gaming', 'Technology', 'Science', 'Space', 'History', 'Geography', 'News', 'Islamic', 'Motivational', 'Urdu', 'English', 'Punjabi', 'Pashto', 'Fashion', 'Beauty', 'Fitness', 'Health', 'Education', 'Business', 'DIY', 'Art', 'Photography', 'Kids', 'Family'];
const REELS = REEL_ITEMS; // real free mp4 + YouTube Shorts embeds, see src/media.js
const VIDEOS = YT_ITEMS; // real YouTube catalog, official embeds
// Seen-history (CH: feed har dafa change honi chahiye, same repeat na ho):
// dekhi hui video/reel IDs phone par save, nayi feed mein peeche dhakel do.
const seenCache = {};
async function loadSeen(key) {
  if (seenCache[key]) return seenCache[key];
  try {
    const raw = await AsyncStorage.getItem(key);
    seenCache[key] = new Set(raw ? JSON.parse(raw) : []);
  } catch (e) { seenCache[key] = new Set(); }
  return seenCache[key];
}
function markSeen(key, items) {
  loadSeen(key).then((set) => {
    (items || []).forEach((i) => { if (i && i.videoId) set.add(i.videoId); });
    const arr = [...set].slice(-500);
    seenCache[key] = new Set(arr);
    AsyncStorage.setItem(key, JSON.stringify(arr)).catch(() => {});
  }).catch(() => {});
}
async function freshFirst(key, items) {
  const seen = await loadSeen(key);
  const fresh = shuffleArr(items.filter((i) => !seen.has(i.videoId)));
  const old = shuffleArr(items.filter((i) => seen.has(i.videoId)));
  // Nayi videos pehle, purani sirf aakhir mein taake feed khaali na ho.
  return fresh.length >= 6 ? [...fresh, ...old.slice(0, 4)] : [...fresh, ...old];
}
const GAMES = [
  ['Quiz Battle', '2–8 dost', '🧠', PURPLE, true], ['Draw & Guess', '2–8 dost', '✏️', PINK, true],
  ['Ludo', '2–8 dost', '🎲', '#E53935', true], ['Word Chain', '2–8 dost', '🔤', BLUE, false],
  ['Memory Match', '2–8 dost', '🃏', '#35C759', false], ['Reaction Race', '2–8 dost', '⚡', '#FF9500', false],
  ['Card Game', '2–8 dost', '🎴', '#E53935', false], ['Tic Tac Toe', '2 dost', '❌', BLUE, false],
  ['Chess', '2 dost', '♞', '#5D4037', false], ['Checkers', '2 dost', '⚫', '#37474F', false],
  ['Snake Battle', '2–8 dost', '🐍', '#2E7D32', false], ['Emoji Guess', '2–8 dost', '😀', YELLOW, false],
  ['Number Code', '2–8 dost', '🔢', PURPLE, false], ['Would You Rather', '2–8 dost', '🤔', PINK, false],
  ['Mini Pool', '2–4 dost', '🎱', '#00695C', false], ['Hide & Seek', '2–8 dost', '🙈', '#6A1B9A', false],
  ['Archery Master', '2–8 dost', '🏹', '#BF360C', false], ['Driving Race', '2–8 dost', '🏎️', '#1565C0', false],
  ['Escape Room', '2 dost', '🔐', '#263238', false], ['Tennis', '2 ya 4 dost', '🎾', '#9E9D24', false],
  ['Snooker', '2 dost', '🎱', '#1B5E20', false], ['Bowling', '2–8 dost', '🎳', '#4527A0', false],
  ['Guess the Logo', '2–8 dost', '🏷️', '#00838F', false], ['Red Light, Green Light', '2–8 dost', '🚦', '#C62828', false],
  ['Tug of War', '2–8 dost', '🪢', '#EF6C00', false], ['Glass Bridge', '2–8 dost', '🌉', '#0277BD', false],
  ['Carrom', '2 dost', '⚪', '#8D6E63', false],
];
const COLORS6 = [PURPLE, PINK, BLUE, '#35C759', '#FF9500', '#E53935'];
const LOCKED = ['👑 King', '🦸 Superhero', '🤖 Robot', '🥷 Ninja', '👨‍🚀 Astronaut', '🏴‍☠️ Pirate', '🦁 Sher', '🐼 Panda', '🐲 Dragon', '👨‍⚕️ Doctor', '👮 Police', '👨‍🍳 Chef', '🏏 Cricketer', '⚽ Footballer', '🧙 Jadoogar', '👻 Bhoot', '🤡 Clown', '😎 Cool Dude', '🎸 Rockstar', '🧛 Vampire'];

// ---- Language: Roman Urdu default, English actually switches every string.
// Text/TextInput wrappers translate static + dynamic strings through EN map.
let LANG = 'ur';
const EN = {
  'Adda':'Home','Naam likhna zaroori hai.':'Name is required.','Ye game online nahi chal sakti.':'This game cannot run online.','Game ka data sahi nahi gaya, dobara try karo.':'Game data did not go through, try again.','Game ka data bohat bara ho gaya hai.':'Game data became too large.','Jiski baari hai wo is room mein nahi hai.':'The player whose turn it is is not in this room.','Online sync ruk gaya hai, dobara try ho raha hai':'Online sync paused, retrying','Mode chuno':'Choose mode','Adda Choro':'Leave Adda','Adda chor diya':'Left the adda','Request pehle se gayi hai, jawab ka intezar karo':'Request already sent, wait for the reply','Mix':'Mix','Har sawal ka time':'Time per question','Difficulty':'Difficulty','Asaan':'Easy','Darmiyana':'Medium','Mushkil':'Hard','Sahi jawab ye tha!':'That was the correct answer!','Dost':'Friends','Dukaan':'Shop','Mera Card':'My Card','Adday Walay Dost':'Adda Friends',
  'Apna adda, apni mehfil':'Your adda, your gathering','Mujhe dabao':'Tap me',
  'Adda Lagao!':'Start an Adda!','Adda Lagao! 🎉':'Start an Adda! 🎉','Apna adda banao, doston ko bulao':'Make your adda, invite your friends','🏠 Adda ka naam':'🏠 Adda name','Jo naam rakho ge, doston ko wohi dikhega':'Friends will see the name you choose','🔒 Password (optional)':'🔒 Password (optional)','Password rakho, marzi hai...':'Set a password, up to you...','Khali choro to bina password adda banega':'Leave empty for an adda without a password','🎟️ Adda code':'🎟️ Adda code','Ye code doston ko do, isi se wo adday mein aayenge':'Give this code to friends, they will join with it','👥 Dost kitne aa sakte hain?':'👥 How many friends can join?','Adda Banao 🚀':'Create Adda 🚀','← Wapis Jao':'← Go Back','Adda ban raha hai…':'Creating your adda…','Sab dost yahin jama hain, scene on hai!':'All friends are here, the scene is on!','Adda lagane wala':'The one who started the adda','Dost Bulao':'Invite Friend','Ab kya scene hai?':'What is the scene now?','Sab sath khelo':'Play together','Reel sath sath':'Reels together','Video sath dekho':'Watch video together','🚪 Adda Choro':'🚪 Leave Adda','Adda chorna hai?':'Leave the adda?','Nahi, adday mein raho':'No, stay in the adda','Han, chor do':'Yes, leave','Dost ko bulao 📣':'Invite a friend 📣','Invite bhejo, dost ke Home par popup aayega':'Send an invite, a popup will appear on your friend\'s Home','Invite Bhejo':'Send Invite','Bhej diya ✓':'Sent ✓','Andar hai':'Already in','Isi adday mein hai':'In this adda','Offline hai, aate hi popup milega':'Offline, will get the popup when online','Online hai':'Online','— Ya code bhej do —':'— Or send the code —','Is Adday par password hai':'This adda has a password','Password likho':'Enter password','← Wapis':'← Back','Password sahi hua to seedha adday mein entry. Bina password walay adday mein code dalte hi seedha andar, koi password nahi manga jata.':'With the right password you enter straight in. Addas without a password let you in with just the code.','Abhi Nahi':'Not Now','Adda ban gaya 🎉 Code doston ko do':'Adda created 🎉 Give the code to your friends','Code copy ho gaya ✓':'Code copied ✓','Pehle adda ka naam likho':'First write the adda name','Pehle code likho':'First write the code','Invite bhej diya, dost ke Home par popup aayega 📣':'Invite sent, a popup will appear on your friend\'s Home 📣','Adday mein aa gaye 🎉':'You are in the adda 🎉','Pehle account banao ya mehman ban kar aao':'First make an account or come as a guest','Abhi dost list khaali hai. Dost wale page se username add karo, phir yahan se bulao.':'Your friends list is empty. Add friends by username from the Friends page, then invite them here.','Pehle adda banao, phir dost ko bulao':'First create an adda, then invite your friend','Adda chor diya to wapis code ya invite se aana hoga.':'If you leave, you will need the code or an invite to come back.','🎉 Adda Lagao!':'🎉 Start an Adda!','Adda lag raha hai…':'Starting your adda…',
  'Naya adda banao aur doston ko bulao':'Make a new adda and invite your friends',
  'Adday ka code likho':'Enter adda code','Adday Mein Aao':'Join the Adda','Aaj Adday Par Kya Scene Hai?':"What's Happening at the Adda Today?",
  'Games apne adday par, doston ko harao':'Games at your adda, beat your friends',
  'Reels apne adday par, hansi free':'Reels at your adda, laughter is free',
  'Video apne adday par, gap shap sath':'Video at your adda, chat along',
  'Adda Chal Raha Hai':'Live Addas','Ghus Jao':'Join In','Abhi koi dost online nahi. Dost wale page se username add karo.':'No friend is online yet. Add a username from the Friends page.',
  'Abhi koi adda chal nahi raha. Pehla adda tum lagao!':'No live adda right now. Start the first one!',
  'Settings':'Settings','Zuban / Language':'Language','Theme':'Theme','Gehra':'Dark','Halka':'Light','Mobile Jaisa':'Like Mobile',
  'Notifications':'Notifications','ON — dost adda lagaye to batao':'ON — tell me when a friend starts an adda','Wapis Adday Par':'Back to the Adda',
  'Apni marzi se zuban aur rang chuno':'Choose your language and colours your way',
  'Adday Ki Dukaan':'Adda Shop','Lock avatar, coins se kholo':'Locked avatars, unlock with coins',
  'Mera Adda Card':'My Adda Card','Tumhari pehchan adday par':'Your identity at the adda',
  'Avatar / rang badlo':'Change avatar / colour','Avatar Badlo ✏️':'Change Avatar ✏️','Avatar Chuno · 6 open hain, baqi coins se':'Pick Avatar · 6 open, rest with coins','Rang Chuno · 6 open, khaas rang coins se':'Pick Colour · 6 open, special colours with coins','Preview — aisa dikhega har jagah':'Preview — this is how it will look everywhere','Apni Picture':'Your Picture','Gallery se picture lagao, apni marzi ki':'Use a picture from your gallery, your choice','Gallery se picture badlo, jab chaho':'Change your gallery picture anytime','Save Karo ✓':'Save ✓','Save ho raha hai…':'Saving…','Avatar save ho gaya ✓':'Avatar saved ✓','Pehle account banao, phir avatar badlo':'First create an account, then change your avatar','Coins kam hain':'Not enough coins','game khelo aur kamao!':'play games and earn!','Unlock Karo':'Unlock','Khul gaya ✓ Ab lag bhi gaya':'Unlocked ✓ and applied','Ye khul gaya hai, ab jab chaho picture badlo':'Unlocked, change your picture anytime','Coins game jeetne se milte hain. Lock wala avatar ya rang pasand aaye to coins jama karke unlock kar lo, phir hamesha tumhara!':'Coins come from winning games. Unlock a locked avatar or colour and it is yours forever!','Profile Badlo':'Edit Profile','Naam':'Name','PIN badalna hai to purana aur naya PIN likho':'To change PIN, enter old and new PIN','Purana PIN':'Old PIN','Naya 4 hindsay ka PIN':'New 4-digit PIN','Profile Save Karo':'Save Profile','Save ho raha hai…':'Saving…','Profile save ho gaya ✓':'Profile saved ✓','Purana PIN likho':'Enter your old PIN','PIN 4 hindsay ka hona chahiye.':'PIN must be 4 digits.','Purana PIN ghalat hai.':'Old PIN is wrong.','Logout':'Log out','Dost add karo, adday par bulao':'Add friends, invite them to the adda',
  'Username se dost add karo':'Add a friend by username','Add Karo':'Add','Bulao':'Invite','Accept Karo':'Accept','Request Gayi':'Request Sent',
  'Abhi dost list khaali hai. Upar username likh kar dost add karo.':'Your friend list is empty. Add a friend by username above.',
  'Adday Ka Card Banao':'Create Your Adda Card','Apna naam':'Your name','Username (sab se alag)':'Username (unique)','4 hindsay ka PIN':'4-digit PIN',
  'Avatar chuno (6 open, baqi coins se)':'Pick an avatar (6 open, rest with coins)','Rang chuno (6 open)':'Pick a colour (6 open)',
  'Avatar chuno · sirf 6 open hain':'Pick an avatar · only 6 open','Rang chuno · sirf 6 open hain':'Pick a colour · only 6 open','Baqi avatar aur rang Dukaan se coins se khulenge':'The rest unlock from the Shop with coins','Tum Larka ho ya Larki?':'Are you a boy or a girl?','Larka':'Boy','Larki':'Girl','Bhai keh kar bulayenge':'We will call you bhai (brother)','Behan keh kar bulayenge':'We will call you behan (sister)','Pehle batao, Larka ho ya Larki?':'First tell us, boy or girl?','Naam, khaali username, 4 hindsay ka PIN aur Larka/Larki chahiye.':'Name, an available username, a 4-digit PIN and boy/girl are required.','Gender · bhai ya behan?':'Gender · bhai or behan?',
  'Card Banao, Adday Par Aao':'Create Card, Join the Adda','Card ban raha hai…':'Creating your card…','Wapis':'Back',
  'Wapis Adday Par Aao':'Come Back to the Adda','Login Karo':'Log In','Login ho raha hai…':'Logging in…',
  'Mehman Ban Kar Aao':'Join as Guest','Mehman ke points/coins save nahi honge.':'Guest points/coins will not be saved.',
  'Room code (agar hai)':'Room code (if you have one)','Adday Mein Ghus Jao':'Enter the Adda','Aa rahe ho…':'Coming in…',
  'Apne Adday par khush aamdeed!':'Welcome to your Adda!',
  'Games, Reels aur Video doston ke sath, voice aur gap shap har jagah.':'Games, Reels and Video with friends, voice and chat everywhere.',
  'Online adda hai: account, dost aur room sab asal mein sync honge.':'This is an online adda: account, friends and rooms all sync for real.',
  'Wapis Adday Par Aao (Login)':'Come Back to the Adda (Login)',
  'Reels apne adday par':'Reels at Your Adda','Video apne adday par':'Video at Your Adda','Adday par game':'Games at the Adda',
  'Videos':'Videos','Player':'Player','Search karo ya video ka link paste karo':'Search or paste a video link',
  'Ab chal rahi hai · Sab dost sath dekh rahe hain':'Now playing · All friends are watching together',
  'Pause':'Pause','Play':'Play','Next':'Next','Emojis':'Emojis','Queue +':'Queue +',
  'Queue — vote do, agli video chuno':'Queue — vote for the next video','Queue khaali hai. Videos mein ja kar Queue + dabao.':'Queue is empty. Go to Videos and tap Queue +.',
  'Is category/search mein video nahi mili. Doosri category try karo, ya YouTube link paste karo.':'No video found in this category/search. Try another category, or paste a YouTube link.',
  'Online search ho rahi hai…':'Searching online…','Online search results (Piped/Invidious se)':'Online search results',
  'Online search abhi nahi chali, app ki list mein se dikha rahe hain. Link paste karke koi bhi video laga sakte ho.':'Online search did not work, showing the app list. Paste a link to play any video.',
  'Queue mein lag gayi, vote se agli video chuno':'Added to queue, vote to pick the next video',
  'Dost ka YouTube link':'Friend\u2019s YouTube link','Link se':'From link','Dost ki video':'Friend\u2019s video',
  'Adday Ki Gap Shap':'Adda Chat','Message likho…':'Write a message…','Bhejo':'Send','Reaction Bhejo':'Send a Reaction',
  'Link Se Lagao':'Play From Link','YouTube / Instagram public link paste karo':'Paste a YouTube / Instagram public link','Lagao':'Play',
  'Player Profile':'Player Profile','Game search karo':'Search games','Leaderboard':'Leaderboard','Khelo!':'Play!','Jald aa raha hai':'Coming soon',
  'Game nahi mili. Search badal kar dekho.':'Game not found. Try a different search.',
  '< Wapis Game Select Karo':'← Back to Game Select','Game chorni hai?':'Leave the game?','Galti se dab gaya ho to nahi dabao.':'If you tapped by mistake, tap No.',
  'Nahi, khelte raho':'No, keep playing','Han, chor do':'Yes, leave it',
  'Mode chuno aur game shuru karo':'Pick a mode and start the game','Game Shuru Karo':'Start Game','Aao, khelte hain':"Come, let's play",'Game Lagao 🚀':'Start the Game 🚀','Waiting lobby · jo accept karega yahin aayega':'Waiting lobby · whoever accepts will appear here','Aa gaya ✓':'Joined ✓','Intezar…':'Waiting…','Abhi nahi aaya':'Declined','Lobby Choro':'Leave Lobby','Request Wapis Lo':'Cancel Request','Sab ek sath game mein ja rahe hain…':'Everyone is entering the game together…','Kam az kam 2 dost lobby mein hon tab game lagegi':'At least 2 friends must be in the lobby to start','Setup Chuno':'Choose Setup','Sab Ko Bulao 📣':'Invite Everyone 📣','Game shuru ho raha hai, tayyar ho jao…':'The game is starting, get ready…','Proper online game hai, demo nahi. Setup options, ready system, result aur rematch sab hai.':'Proper online game, not a demo. Setup options, ready system, result and rematch included.','Ye game jald aa raha hai, proper online hoga, demo nahi.':'This game is coming soon, proper online, not a demo.','Dice Phenko':'Roll Dice','Goti dabao':'Tap a token',
  'Har player ko random rang milega. 2 player hon to diagonal rang milenge. Board hamesha poora show hoga.':'Every player gets a random colour. With 2 players, colours are diagonal. The board always shows in full.',
  'Room mein nahi ho, baqi seat Bot bharega':'You are not in a room, bots will fill the other seats',
  'Quiz kis zuban mein ho?':'Which language for the quiz?','Category':'Category','Mix Sab':'Mix All','Kitne sawal?':'How many questions?',
  'Har sawal ka time':'Time per question','Difficulty':'Difficulty','Asaan':'Easy','Darmiyana':'Medium','Mushkil':'Hard','Mix':'Mix',
  'Quiz Shuru Karo':'Start Quiz','Result':'Result','Rematch':'Rematch','Sahi jawab ye tha!':'That was the right answer!',
  'Tum dekh rahe ho, dost jawab de rahe hain':'You are watching, friends are answering',
  'Agla Round':'Next Round','Game shuru karo aur jo marzi drawing banao, dost guess kareinge.':'Start the game and draw anything, friends will guess.','Apna secret lafz likho (optional, sirf tumhe dikhega)':'Write your secret word (optional, only you see it)','Jo marzi drawing banao':'Draw anything you like','Round Khatam Karo':'End Round','Guess':'Guess','Apna guess likho':'Write your guess','Saaf Karo':'Clear',
  'Drawing aa rahi hai…':'Drawing is coming…','Ungli se yahan drawing banao':'Draw here with your finger',
  'Game load ho raha hai, aik second':'Game is loading, one second',
  'Tum is game mein player nahi ho, dekh sakte ho':'You are not a player in this game, you can watch',
  'Tum is quiz mein player nahi ho, dekh sakte ho':'You are not a player in this quiz, you can watch',
  'Pehle account banao ya mehman ban kar aao':'First create an account or join as guest','Pehle code likho':'Enter the code first',
  'Pehle account banao':'First create an account','Pehle message likho':'Write a message first',
  'Sahi username likho':'Enter a correct username','Naam likho':'Enter your name','Ruko!':'Wait!',
  'Naam, khaali username aur 4 hindsay ka PIN chahiye.':'Name, an available username and a 4-digit PIN are required.',
  'Username aur 4 hindsay ka PIN likho.':'Enter username and 4-digit PIN.',
  'Ye naam adday par pehle se hai, koi doosra rakho.':'This name is already at the adda, pick another.',
  'Username kam az kam 3 harf ka ho, sirf English harf, number, dot ya underscore.':'Username must be at least 3 characters, only English letters, numbers, dot or underscore.',
  'Ye username khaali hai, le lo!':'This username is available, take it!',
  'Pehle account banao, phir avatar khareedo':'First create an account, then buy avatars',
  'Apni marzi ki picture bhi coins se open hogi (500 coins).':'Your own picture will also unlock with coins (500 coins).',
  '✓ Khula hai, lagao':'✓ Unlocked, use it','Mobile ke hisaab se ho gaya':'Set to match your mobile',
  'Notifications ON':'Notifications ON','Notifications OFF':'Notifications OFF',
  'Voice Ducking — bolne par awaz halki':'Voice Ducking — lower video sound while talking','Low Data Mode':'Low Data Mode','Auto Next':'Auto Next','Quality: HD':'Quality: HD',
  'Late Join Sync':'Late Join Sync','Automatic':'Automatic','Sab':'All','Khana':'Food','2 dost':'2 friends','2 ya 4 dost':'2 or 4 friends',
  'Pehle version':'First version','Dimagh walay':'Brain games','Board walay':'Board games','Race aur fun':'Race & fun',
  'Adday mein kya karna hai?':'What do you want to do at the adda?','🎮 Games khelo':'🎮 Play games','🎬 Reels dekho':'🎬 Watch Reels','▶️ Video dekho':'▶️ Watch video',
  'Sab dost control kar sakte hain. Jo koi reel/video/game badlega, sab ke paas badal jayega.':'Every friend can control. Whatever anyone changes, it changes for everyone.',
  'Apna Adda Room':'Apna Adda Room','Dost ka link':'Friend\u2019s link',
  'Link wali reel sab dost dekh rahe hain. Next dabao, sab ki reel badal jayegi.':'All friends are watching this linked reel. Tap Next and it changes for everyone.',
  'Video load nahi hui, Next dabao':'Video did not load, tap Next','Video load nahi hui, dobara try karo ya Next dabao':'Video did not load, retry or tap Next','Dobara Try Karo':'Retry',
  'Ye link app ke andar nahi chalta, YouTube / Instagram / mp4 link lagao':'This link does not play in the app, use a YouTube / Instagram / mp4 link',
  '🔇 Awaz on karo':'🔇 Turn sound on','🔊 Awaz on hai':'🔊 Sound is on','Link':'Link','Chat':'Chat','Ye reel kaisi lagi?':'How was this reel?',
  'Sahi link paste karo, https se shuru ho':'Paste a correct link starting with https',
  'Link lag gaya, lekin ye wala app mein nahi chalta':'Link added, but this one does not play in the app',
  'Link lag gaya, sab dost dekhenge':'Link added, all friends will see it',
  'Drawing tum bana rahe ho, guess dost kareinge':'You are drawing, friends will guess',
  'Sirf drawing wala dost saaf kar sakta hai':'Only the drawing friend can clear it',
  'Adday par hai':'At the adda','Quiz Battle khel raha hai':'Playing Quiz Battle','Funny reels dekh raha hai':'Watching funny reels',
  'Ludo mein hai':'In Ludo','2 ghantay pehle online tha':'Online 2 hours ago','Main':'Me',
  'Badges: Quiz Master · Ludo King · Reels Star':'Badges: Quiz Master · Ludo King · Reels Star',
};
const EN_PATTERNS = [
  [/^Assalam-o-Alaikum, (.+) (bhai|behan)!$/, 'Assalam-o-Alaikum, $1!'],
  [/^(.+) ne (.+) khelne bulaya hai$/, '$1 invited you to play $2'],
  [/^Dost ne (.+) shuru kiya, tum bhi aa gaye!$/, 'Your friend started $1, you are in too!'],
  [/^(\d+) adday walay online baithe hain\. Lagta hai sab tumhara hi intezaar kar rahe thay\.$/, '$1 friends are online. Looks like everyone was waiting for you.'],
  [/^Abhi koi dost online nahi, pehla adda tum lagao!$/, 'No friend is online yet, start the first adda!'],
  [/^Level (\d+) tak sirf (\d+) points\. Bas aik game aur jeet lo!$/, 'Only $2 points to Level $1. Just win one more game!'],
  [/^Adday Walay Dost · (\d+)$/, 'Adda Friends · $1'],
  [/^(\d+) dost · Code (.+)$/, '$1 friends · Code $2'],
  [/^(.+) ne tumhein bulaya hai! 📣$/, '$1 invited you! 📣'],
  [/^(.+) · (\d+) dost andar hain$/, '$1 · $2 friends inside'],
  [/^Dost jo aa gaye hain · (\d+)\/(\d+)$/, 'Friends who are in · $1/$2'],
  [/^Code: (.+) · (\d+) dost sath$/, 'Code: $1 · $2 friends together'],
  [/^(\d+) dost sath$/, '$1 friends together'],
  [/^(\d+) dost sath · Gap shap sath$/, '$1 friends together · Chat along'],
  [/^Coins: (\d+) · sirf khelnay se milte hain$/, 'Coins: $1 · earned only by playing'],
  [/^(.+) dost ban gaya$/, '$1 is now your friend'],
  [/^(.+) ko adday par bula liya$/, 'Invited $1 to the adda'],
  [/^@(.+) dost ban gaya$/, '@$1 is now your friend'],
  [/^@(.+) ko request bhej di$/, 'Request sent to @$1'],
  [/^(.+) jald aa raha hai$/, '$1 is coming soon'],[/^(.+) ready ✓$/, '$1 ready ✓'],[/^Naam: (.+) · Username: @(.+)$/, 'Name: $1 · Username: @$2'],[/^Level (\d+) · (\d+) points · (\d+) coins · (\d+) games jeetay$/, 'Level $1 · $2 points · $3 coins · $4 games won'],
  [/^(.+) ki baari hai, dice phenko!$/, "$1's turn, roll the dice!"],
  [/^(.+) ki baari hai \(aik aur chance\)$/, "$1's turn (one more chance)"],
  [/^(.+) ki baari hai$/, "$1's turn"],
  [/^(.+) ki baari…$/, "$1's turn…"],
  [/^Goti kat gayi! (.+) ki baari hai$/, "Token captured! $1's turn"],
  [/^Goti kat gayi! (.+) ki baari hai \(aik aur chance\)$/, "Token captured! $1's turn (one more chance)"],
  [/^(.+) jeet gaya! 🏆$/, '$1 won! 🏆'],
  [/^Dice (\d+) aaya, chamakti goti dabao$/, 'Rolled $1, tap a glowing token'],
  [/^Dice (\d+) aaya, koi goti nahi chal sakti\. 6 chahiye goti nikalne ke liye\.$/, 'Rolled $1, no token can move. You need a 6 to bring a token out.'],
  [/^(.+) ka dice (\d+), goti nahi chali\. (.+) ki baari$/, "$1 rolled $2, no move. $3's turn"],
  [/^Kitne dost khel rahe hain\? (\d+)$/, 'How many friends are playing? $1'],
  [/^Room ke dost: (.+)$/, 'Room friends: $1'],
  [/^Room ke dost ready hain: (.+)$/, 'Room friends are ready: $1'],
  [/^Sab dost ready hain: (.+)$/, 'All friends are ready: $1'],
  [/^(.+) drawing bana raha hai, lafz guess karo$/, '$1 is drawing, guess the word'],
  [/^(.+) lafz chun raha hai, tum guess karoge\. Thoda intezar karo…$/, '$1 is picking a word, you will guess. Please wait…'],[/^(.+) game shuru kar raha hai, tum guess karoge\. Thoda intezar karo…$/, '$1 is starting the game, you will guess. Please wait…'],[/^✏️ (.+) drawing bana raha hai, guess karo · ⏱️ (\d+) sec · Score (\d+)$/, '✏️ $1 is drawing, guess it · ⏱️ $2 sec · Score $3'],[/^✏️ Lafz: (.+) · ⏱️ (\d+) sec · Score (\d+)$/, '✏️ Word: $1 · ⏱️ $2 sec · Score $3'],[/^✏️ Jo marzi drawing banao · ⏱️ (\d+) sec · Score (\d+)$/, '✏️ Draw anything you like · ⏱️ $1 sec · Score $2'],[/^Round khatam! Score: (\d+)$/, 'Round over! Score: $1'],
  [/^Lafz: (.+)$/, 'Word: $1'],
  [/^(.+): (.+) ✓ sahi!$/, '$1: $2 ✓ correct!'],
  [/^Team score (\d+)\/5$/, 'Team score $1/5'],
  [/^Skip vote (\d+)\/(\d+)$/, 'Skip vote $1/$2'],
  [/^Vote (\d+)$/, 'Vote $1'],
  [/^(\d+)\. (.+)$/, '$1. $2'],
  [/^(.+) ne lagayi · (.+)$/, 'Added by $1 · $2'],
  [/^(.+) · Sab dost same reel dekh rahe hain\. Next dabao, sab ki reel badal jayegi\.$/, '$1 · All friends see the same reel. Tap Next and it changes for everyone.'],
  [/^(.+) · Sab dost same video same time par dekh rahe hain\. Pause\/aage karo, sab ke paas hoga\.$/, '$1 · All friends watch the same video at the same time. Pause/seek and it happens for everyone.'],
  [/^(.+) \/ (.+) · Bar par tap karke aage peeche karo, sab ke paas hoga$/, '$1 / $2 · Tap the bar to seek, it happens for everyone'],
  [/^Jawab lag gaya, baqi doston ka intezar… \((\d+)\/(\d+)\)$/, 'Answer locked, waiting for other friends… ($1/$2)'],
  [/^Apna jawab chuno \((\d+)\/(\d+) de chuke\)$/, 'Pick your answer ($1/$2 answered)'],
  [/^🧠 Quiz Battle · Sawal (\d+)\/(\d+)$/, '🧠 Quiz Battle · Question $1/$2'],
  [/^⏱️ (\d+) sec$/, '⏱️ $1 sec'],
  [/^(\d+) points$/, '$1 points'],
  [/^🏆 (\d+) points · 🪙 (\d+) coins · (\d+) games jeetay$/, '🏆 $1 points · 🪙 $2 coins · $3 games won'],
  [/^(.+) ke liye (\d+) coins chahiye, abhi (\d+) hain$/, '$1 needs $2 coins, you have $3'],
  [/^(.+) khul gaya aur lag bhi gaya$/, '$1 unlocked and applied'],
  [/^(.+) laga liya$/, '$1 applied'],
  [/^🔒 (\d+) coins$/, '🔒 $1 coins'],
  [/^(\d+) player khelenge, baqi dost dekh sakte hain$/, '$1 players will play, other friends can watch'],
  [/^Round khatam! Lafz tha: (.+)\. Score: (\d+)$/, 'Round over! The word was: $1. Score: $2'],
];
function tr(s) {
  if (LANG !== 'en' || typeof s !== 'string') return s;
  if (EN[s]) return EN[s];
  for (const [re, out] of EN_PATTERNS) if (re.test(s)) return s.replace(re, out);
  let r = s;
  const phrases = [
    ['dost sath', 'friends together'], ['dost', 'friends'], ['coins', 'coins'], ['points', 'points'],
    ['games jeetay', 'games won'], ['Akele ho, baqi seat Bot bharega', 'You are alone, bots will fill the other seats'],
    ['Akele ho, Bot guess karega', 'You are alone, a bot will guess'],
    ['Bot nahi hoga, sirf dost khelenge', 'No bots, only friends will play'],
    ['Baqi', 'Other'], ['seat Bot bharega', 'seats filled by bots'],
    ['Pehle', 'First'], ['khelenge, baqi dekhenge', 'will play, others will watch'],
    ['Masalan:', 'For example:'], ['Ye naam adday par pehle se hai, koi doosra rakho.', 'This name is already at the adda, pick another.'],
  ];
  for (const [a, b] of phrases) r = r.split(a).join(b);
  return r;
}
function trChildren(c) {
  if (typeof c === 'string') return tr(c);
  if (Array.isArray(c)) return c.map((x) => (typeof x === 'string' ? tr(x) : x));
  return c;
}
function Text(props) {
  const { children, ...rest } = props;
  return <RNText maxFontSizeMultiplier={1.15} {...rest}>{trChildren(children)}</RNText>;
}
function TextInput(props) {
  return <RNTextInput maxFontSizeMultiplier={1.15} {...props} placeholder={tr(props.placeholder)} />;
}
function showAlert(title, message, buttons) {
  Alert.alert(tr(title), message ? tr(message) : message,
    buttons ? buttons.map((b) => ({ ...b, text: tr(b.text) })) : buttons);
}
const levelOf = (points) => Math.floor(Math.max(0, points || 0) / 500) + 1;

const EMOJIS = ['😂','🤣','😍','🔥','👏','😮','😢','😡','🥳','😎','🤔','👍','❤️','💯','🙌','😴','🤯','🥹','👎','🎉','🏆','💪'];

function Logo({ size = 52 }) {
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size * 0.28 }]}>
      <View style={[styles.logoDot, { backgroundColor: PINK, top: -size * 0.12, right: -size * 0.12, width: size * 0.45, height: size * 0.45 }]} />
      <View style={[styles.logoDot, { backgroundColor: BLUE, bottom: -size * 0.12, left: -size * 0.12, width: size * 0.45, height: size * 0.45 }]} />
      <Text style={{ fontSize: size * 0.42, fontWeight: '900', color: PINK }}>A<Text style={{ color: PURPLE }}>A</Text></Text>
    </View>
  );
}

function FaceAvatar({ size = 57, bg = '#fde68a', skin = '#f2c79b', hair = '#111827', shirt = '#db2777', bare, accessory }) {
  const u = size / 100;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: bg, borderWidth: bare ? 0 : 3, borderColor: '#171321' }}>
      <View style={{ position: 'absolute', left: 18*u, right: 18*u, bottom: -6*u, height: 34*u, borderTopLeftRadius: 32*u, borderTopRightRadius: 32*u, backgroundColor: shirt }} />
      <View style={{ position: 'absolute', left: 27*u, top: 19*u, width: 46*u, height: 52*u, borderRadius: 23*u, backgroundColor: skin }} />
      <View style={{ position: 'absolute', left: 27*u, top: 16*u, width: 46*u, height: 24*u, borderTopLeftRadius: 23*u, borderTopRightRadius: 23*u, backgroundColor: hair }} />
      <View style={{ position: 'absolute', left: 38*u, top: 43*u, width: 5.6*u, height: 5.6*u, borderRadius: 3*u, backgroundColor: '#171321' }} />
      <View style={{ position: 'absolute', right: 38*u, top: 43*u, width: 5.6*u, height: 5.6*u, borderRadius: 3*u, backgroundColor: '#171321' }} />
      <View style={{ position: 'absolute', left: 40*u, top: 52*u, width: 20*u, height: 12*u, borderBottomWidth: 3*u, borderColor: '#171321', borderBottomLeftRadius: 12*u, borderBottomRightRadius: 12*u }} />
      <View style={{ position: 'absolute', left: 29*u, top: 51*u, width: 9*u, height: 9*u, borderRadius: 5*u, backgroundColor: '#f9a8d4' }} />
      <View style={{ position: 'absolute', right: 29*u, top: 51*u, width: 9*u, height: 9*u, borderRadius: 5*u, backgroundColor: '#f9a8d4' }} />
      {accessory === 'cap' && <View style={{ position: 'absolute', left: 24*u, top: 13*u, width: 52*u, height: 22*u, borderTopLeftRadius: 26*u, borderTopRightRadius: 26*u, backgroundColor: '#FF4D8D', borderBottomWidth: 4*u, borderColor: '#171321' }} />}
      {accessory === 'bun' && <View style={{ position: 'absolute', left: 41*u, top: 6*u, width: 18*u, height: 18*u, borderRadius: 9*u, backgroundColor: hair }} />}
      {accessory === 'ponytail' && <View style={{ position: 'absolute', right: 16*u, top: 24*u, width: 16*u, height: 34*u, borderRadius: 8*u, backgroundColor: hair }} />}
      {accessory === 'glasses' && <><View style={{ position: 'absolute', left: 31*u, top: 38*u, width: 17*u, height: 17*u, borderRadius: 9*u, borderWidth: 3*u, borderColor: '#171321' }} /><View style={{ position: 'absolute', right: 31*u, top: 38*u, width: 17*u, height: 17*u, borderRadius: 9*u, borderWidth: 3*u, borderColor: '#171321' }} /></>}
      {accessory === 'shades' && <View style={{ position: 'absolute', left: 28*u, top: 39*u, width: 44*u, height: 13*u, borderRadius: 7*u, backgroundColor: '#171321' }} />}
      {accessory === 'beard' && <View style={{ position: 'absolute', left: 30*u, top: 54*u, width: 40*u, height: 20*u, borderBottomLeftRadius: 20*u, borderBottomRightRadius: 20*u, backgroundColor: hair, opacity: 0.92 }} />}
      {accessory === 'phones' && <><View style={{ position: 'absolute', left: 20*u, top: 34*u, width: 11*u, height: 26*u, borderRadius: 6*u, backgroundColor: '#7B4DFF', borderWidth: 2*u, borderColor: '#171321' }} /><View style={{ position: 'absolute', right: 20*u, top: 34*u, width: 11*u, height: 26*u, borderRadius: 6*u, backgroundColor: '#7B4DFF', borderWidth: 2*u, borderColor: '#171321' }} /></>}
      {accessory === 'crown' && <Text style={{ position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center', fontSize: 22*u, color: '#F59E0B', fontWeight: '900' }}>♛</Text>}
    </View>
  );
}
// Mera Card edit catalog: 6 avatar + 6 rang open, baqi coins se unlock.
// Prices server SQL (supabase-mera-card-edit.sql) mein bhi yehi hain,
// coins wahan katte hain, client price par bharosa nahi.
const EDIT_AVATARS = [
  { price: 0, skin: '#f2c79b', hair: '#111827', shirt: '#DB2777', accessory: 'cap' },
  { price: 0, skin: '#eab086', hair: '#3b2314', shirt: '#2563EB', accessory: 'ponytail' },
  { price: 0, skin: '#f6cfae', hair: '#111827', shirt: '#F59E0B', accessory: 'glasses' },
  { price: 0, skin: '#c98d5e', hair: '#111827', shirt: '#059669', accessory: 'beard' },
  { price: 0, skin: '#f2c79b', hair: '#6b3410', shirt: '#7C3AED', accessory: 'bun' },
  { price: 0, skin: '#8d5524', hair: '#111827', shirt: '#DC2626', accessory: 'phones' },
  { price: 200, skin: '#f6cfae', hair: '#3b2314', shirt: '#B45309', accessory: 'crown' },
  { price: 300, skin: '#eab086', hair: '#111827', shirt: '#171321', accessory: 'shades' },
  { price: 300, skin: '#c98d5e', hair: '#111827', shirt: '#0891B2', accessory: 'cap' },
  { price: 500, skin: '#8d5524', hair: '#111827', shirt: '#DB2777', accessory: 'phones' },
  { price: 500, skin: '#f2c79b', hair: '#92400E', shirt: '#059669', accessory: 'ponytail' },
  { price: 500, skin: '#eab086', hair: '#111827', shirt: '#7C3AED', accessory: 'glasses' },
];
// EK hi open set har jagah: account creation par jo 6 avatar + 6 rang
// hain, profile edit mein bilkul wohi 6+6 (alag set bilkul nahi).
// Baqi avatar/rang Dukaan mein; buy hote hi edit mein add ho jate hain.
const OPEN_AVATARS = EDIT_AVATARS.slice(0, 6);
const OPEN_COLORS = COLORS6;
const EDIT_COLORS = [
  ...OPEN_COLORS.map((c) => ({ color: c, price: 0 })),
  { color: '#D4AF37', price: 300 }, { color: '#C026D3', price: 400 },
  { color: '#14B8A6', price: 400 }, { color: '#171321', price: 500 },
  { color: '#FB7185', price: 600 }, { color: '#C4B5FD', price: 600 },
];
const faceOf = (idx) => EDIT_AVATARS[Math.min(11, Math.max(0, idx || 0))];
// Dukaan walay emoji avatar: avatarIndex 100+i. Ek hi unlocked record
// (profiles.unlocked) dukaan aur edit dono parhta hai - buy karte hi
// edit mein add, purana '👑 King' wala record bhi pehchana jata hai.
const SHOP_AVATARS = LOCKED.map((a, i) => {
  const emoji = a.split(' ')[0];
  const name = a.split(' ').slice(1).join(' ');
  return { emoji, name, label: a, index: 100 + i, price: 100 + (i % 5) * 50, itemId: `shop-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` };
});
const shopAvatarOwned = (unlocked, sa) => !!unlocked && (unlocked.includes(sa.itemId) || unlocked.includes(sa.label));
function PersonFace({ person, size, bg }) {
  if (person && person.photo) return <Image source={{ uri: person.photo }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  const idx = (person && person.avatarIndex) || 0;
  if (idx >= 100 && SHOP_AVATARS[idx - 100]) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg || (person && person.color) || PURPLE, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <Text style={{ fontSize: size * 0.58, lineHeight: size * 0.78, textAlign: 'center' }}>{SHOP_AVATARS[idx - 100].emoji}</Text>
      </View>
    );
  }
  const f = faceOf(idx);
  return <FaceAvatar size={size} bare bg={bg || (person && person.color) || PURPLE} skin={f.skin} hair={f.hair} shirt={f.shirt} accessory={f.accessory} />;
}
function Btn({ title, onPress, color = YELLOW, textColor = '#111', style, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.btn, { backgroundColor: color, opacity: disabled ? 0.55 : pressed ? 0.85 : 1 }, style]}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.btnText, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}
function Chip({ title, active, onPress, style }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && { backgroundColor: '#FDE047', transform: [{ rotate: '-1.5deg' }] }, style]}>
      <Text numberOfLines={1} style={styles.chipText}>{title}</Text>
    </Pressable>
  );
}
function Avatar({ person, size = 46, onPress, nameColor = '#fff', hideName }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={{ alignItems: 'center', width: hideName ? size + 10 : size + 12, paddingTop: hideName ? 10 : 12 }}>
      <View>
        {person.host && <Text style={styles.crown}>♛</Text>}
        <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: person.color, overflow: 'hidden' }, person.host && styles.hostRing]}>
          <PersonFace person={person} size={size} />
        </View>
        <View style={[styles.onlineDot, { backgroundColor: person.online === false ? '#999' : '#35C759' }]} />
        {person.micOff && <View style={[styles.badge, { top: -7, left: -5 }]}><Text style={styles.badgeText}>✕</Text></View>}
        {person.speakerOff && <View style={[styles.badge, { top: -7, right: -5 }]}><Text style={styles.badgeText}>✕</Text></View>}
      </View>
      {!hideName && <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.avatarName, { color: nameColor, width: size + 12, textAlign: 'center' }]}>{person.name}</Text>}
    </Pressable>
  );
}
const genAddaCode = () => 'ADDA-' + Math.floor(1000 + Math.random() * 9000);
// EXACT fixed team bar (CH screenshot image-98ad73bc.png) — same to same,
// change nahi karni: black spacious pill, profiles scroll naam avatar ke
// neeche, host gold ring + crown, divider, pastel mic/speaker/message.
function TeamBar({ members, mic, setMic, speaker, setSpeaker, onChat, onProfile, meId }) {
  // Bar ki width fixed page ke andar: profiles left hisse mein barhtay
  // jayen lekin divider se pehle ruk jayen, baqi usi hisse mein horizontal
  // scroll. Mic/speaker/message hamesha right fixed visible, host pehla.
  const ordered = [...members.filter(Boolean)].sort((a, b) => (b.host ? 1 : 0) - (a.host ? 1 : 0));
  const shown = ordered.map((m) => (meId && m.id === meId) || (!meId && m === ordered[0]) ? { ...m, micOff: !mic, speakerOff: !speaker } : m);
  return (
    <View style={styles.teamBar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 8, paddingRight: 4, paddingTop: 1, paddingBottom: 1, alignItems: 'flex-start', gap: 8 }} style={{ flex: 1, minWidth: 0 }}>
        {shown.map((m) => <Avatar key={m.id} person={m} size={30} onPress={() => onProfile(m)} />)}
      </ScrollView>
      <View style={styles.divider} />
      <Pressable onPress={() => setMic(!mic)} style={[styles.ctrlBtn, { backgroundColor: mic ? '#DBEAFE' : '#DC2626' }]}><Text style={{ fontSize: 16, lineHeight: 20 }}>{mic ? '🎤' : '🔇'}</Text></Pressable>
      <Pressable onPress={() => setSpeaker(!speaker)} style={[styles.ctrlBtn, { backgroundColor: speaker ? '#FEF3C7' : '#DC2626' }]}><Text style={{ fontSize: 16, lineHeight: 20 }}>{speaker ? '🔊' : '🔈'}</Text></Pressable>
      <Pressable onPress={onChat} style={[styles.ctrlBtn, { backgroundColor: '#FBCFE8' }]}><Text style={{ fontSize: 16, lineHeight: 20 }}>💬</Text></Pressable>
    </View>
  );
}
function Reaction({ reaction }) {
  if (!reaction) return null;
  return (
    <View style={styles.reaction}>
      <FaceAvatar size={34} />
      <Text style={{ fontWeight: '900', fontSize: 12, color: '#171321' }}>{reaction.name}</Text>
      <Text style={{ fontSize: 22 }}>{reaction.emoji}</Text>
    </View>
  );
}
function Popup({ visible, onClose, title, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}><Text style={{ fontWeight: '900', fontSize: 15, color: '#171321' }}>×</Text></Pressable>
          </View>
          {children}
        </View>
      </Pressable>
    </Modal>
  );
}


function ProfileEdit({ theme, user, setUser, save, showToast }) {
  const [name, setName] = useState((user && user.name) || '');
  const [username, setUsername] = useState((user && user.username) || '');
  const [avail, setAvail] = useState('');
  const [curPin, setCurPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [gender, setGender] = useState((user && user.gender) || 'larka');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setName((user && user.name) || ''); setUsername((user && user.username) || ''); setGender((user && user.gender) || 'larka'); }, [user && user.id]);
  const checkUsername = async (v) => {
    setUsername(v);
    const u = v.trim().toLowerCase();
    if (!u || (user && u === user.username)) { setAvail(''); return; }
    if (!/^[a-z0-9._]{3,20}$/.test(u)) { setAvail('Username kam az kam 3 harf ka ho, sirf English harf, number, dot ya underscore.'); return; }
    try {
      const ok = await online.usernameAvailable(u);
      setAvail(ok ? 'Ye username khaali hai, le lo!' : 'Ye naam adday par pehle se hai, koi doosra rakho.');
    } catch (e) { setAvail(''); }
  };
  const doSave = async () => {
    if (!name.trim()) { showToast('Naam likho'); return; }
    if (!/^[a-z0-9._]{3,20}$/.test(username.trim().toLowerCase())) { showToast('Sahi username likho'); return; }
    if (newPin && !/^[0-9]{4}$/.test(newPin)) { showToast('PIN 4 hindsay ka hona chahiye.'); return; }
    if (newPin && !curPin) { showToast('Purana PIN likho'); return; }
    setBusy(true);
    try {
      if (user && user.id && user.token && !user.guest) {
        const fresh = await online.updateProfile(user, {
          name: name.trim(), username: username.trim().toLowerCase(),
          currentPin: curPin, newPin,
        });
        let u = { ...user, ...fresh, token: user.token, avatar: user.avatar, photo: fresh.photo || user.photo, gender: fresh.gender || gender, unlocked: [...new Set([...(user.unlocked || []), ...(fresh.unlocked || [])])] };
        if (gender !== (user.gender || 'larka')) {
          try {
            const gf = await online.setGender(user, gender);
            u = { ...u, ...gf, token: user.token, avatar: user.avatar, photo: gf.photo || u.photo, gender,
              unlocked: [...new Set([...(u.unlocked || []), ...(gf.unlocked || [])])] };
          } catch (e) { u = { ...u, gender }; /* SQL na chala ho to phone par save, greeting phir bhi sahi */ }
        }
        setUser(u); save({ user: u });
      } else {
        const u = { ...user, name: name.trim(), username: username.trim().toLowerCase(), gender };
        setUser(u); save({ user: u });
      }
      setCurPin(''); setNewPin('');
      showToast('Profile save ho gaya ✓');
    } catch (e) { showToast(friendlyError(e)); }
    setBusy(false);
  };
  const inputStyle = [styles.input, { backgroundColor: theme.input, color: theme.text }];
  return (
    <View style={[styles.card, { backgroundColor: theme.card, flexDirection: 'column', alignItems: 'stretch' }]}>
      <Text style={{ fontWeight: '900', fontSize: 17, color: theme.text }}>Profile Badlo</Text>
      <Text style={{ color: theme.sub, fontWeight: '700', marginTop: 8 }}>Naam</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Apna naam" placeholderTextColor="#888" style={inputStyle} />
      <Text style={{ color: theme.sub, fontWeight: '700', marginTop: 4 }}>Username</Text>
      <TextInput value={username} onChangeText={checkUsername} placeholder="Username (sab se alag)" placeholderTextColor="#888" autoCapitalize="none" style={inputStyle} />
      {!!avail && <Text style={{ color: avail.startsWith('Ye username khaali') ? '#35C759' : '#E53935', fontWeight: '800' }}>{avail}</Text>}
      <Text style={{ color: theme.sub, fontWeight: '700', marginTop: 8 }}>Gender · bhai ya behan?</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        {[['larka', '👦', 'Larka'], ['larki', '👧', 'Larki']].map(([g, icon, label]) => (
          <Pressable key={g} onPress={() => setGender(g)}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 11, borderRadius: 18, borderWidth: 3, borderColor: '#171321', backgroundColor: gender === g ? '#FDE047' : theme.input }}>
            <Text style={{ fontSize: 19 }}>{icon}</Text>
            <Text style={{ fontWeight: '900', fontSize: 14, color: gender === g ? '#171321' : theme.text }}>{label}{gender === g ? ' ✓' : ''}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: theme.sub, fontWeight: '700', marginTop: 10 }}>PIN badalna hai to purana aur naya PIN likho</Text>
      <TextInput value={curPin} onChangeText={(v) => setCurPin(v.replace(/[^0-9]/g, '').slice(0, 4))} placeholder="Purana PIN" placeholderTextColor="#888" keyboardType="number-pad" secureTextEntry style={inputStyle} />
      <TextInput value={newPin} onChangeText={(v) => setNewPin(v.replace(/[^0-9]/g, '').slice(0, 4))} placeholder="Naya 4 hindsay ka PIN" placeholderTextColor="#888" keyboardType="number-pad" secureTextEntry style={inputStyle} />
      <Btn title={busy ? 'Save ho raha hai…' : 'Profile Save Karo'} color={PINK} textColor="#fff" onPress={doSave} style={{ marginTop: 8 }} />
    </View>
  );
}

export default function App() {
  useEffect(() => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); }, []);
  const [screen, setScreen] = useState('welcome');
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(true);
  const [lang, setLang] = useState('ur');
  LANG = lang;
  const [notif, setNotif] = useState(true);
  const [mic, setMic] = useState(true);
  const [speaker, setSpeaker] = useState(true);
  const [popup, setPopup] = useState(null); // chat|emoji|settings|link|profile|leave
  const [profilePerson, setProfilePerson] = useState(null);
  const [reaction, setReaction] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);
  const [roomMembers, setRoomMembers] = useState([]);
  const [friendList, setFriendList] = useState([]);
  const [liveRooms, setLiveRooms] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [busy, setBusy] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [reelLink, setReelLink] = useState(null); // {url, nonce} pasted reel link
  const [roomSettings, setRoomSettings] = useState({ ducking: true, lowData: false, autoNext: true, hd: true });
  const [addaName, setAddaName] = useState('');
  const [addaPass, setAddaPass] = useState('');
  const [addaMax, setAddaMax] = useState(8);
  const [addaCode, setAddaCode] = useState(() => genAddaCode());
  const [joinPass, setJoinPass] = useState(null); // {code,name,members,max_players}
  const [joinPassText, setJoinPassText] = useState('');
  const [invites, setInvites] = useState([]);
  const [sentInvites, setSentInvites] = useState({});
  const dismissedInvites = useRef(new Set());
  const [themeMode, setThemeMode] = useState('dark');
  const [toast, setToast] = useState('');
  const [heroMsg, setHeroMsg] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [editAvatar, setEditAvatar] = useState(0);
  const [editColor, setEditColor] = useState(COLORS6[0]);
  const [editPhotoMode, setEditPhotoMode] = useState(false);
  const [unlockTarget, setUnlockTarget] = useState(null); // {kind,index,price,label}
  const [editBusy, setEditBusy] = useState(false);
  const [gameSession, setGameSession] = useState(null); // waiting lobby / countdown
  const [enteredGameSession, setEnteredGameSession] = useState(null);
  const [gameBusy, setGameBusy] = useState(false);
  const [countdownSec, setCountdownSec] = useState(3);
  const gameSessionRef = useRef(null);
  const enteredSessionRef = useRef(null); // last entered session id (leave ke baad dobara na ghusay)
  const pendingStartRef = useRef(null); // creator ka startFn, countdown ke baad chalega
  const serverOffsetRef = useRef(0); // server clock - phone clock
  const gameRefreshRef = useRef(null);
  const gameBusyRef = useRef(false);
  const gameSqlMissingRef = useRef(false);
  const reactionTimer = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('apna-adda');
        if (raw) {
          const s = JSON.parse(raw);
          if (s.user) {
            setUser(s.user); setScreen('home');
            if (s.user.id && s.user.token) {
              online.touch(s.user).then((fresh) => {
                const u = { ...s.user, ...fresh, token: s.user.token, guest: s.user.guest, photo: fresh.photo || s.user.photo, gender: fresh.gender || s.user.gender, unlocked: [...new Set([...(s.user.unlocked || []), ...(fresh.unlocked || [])])] };
                setUser(u); save({ user: u });
              }).catch((e) => { if (String((e && e.message) || e).includes('session_expired')) { setUser(null); setScreen('welcome'); save({ user: null }); } });
            }
          }
          if (typeof s.dark === 'boolean') setDark(s.dark);
          if (s.lang) setLang(s.lang);
          if (typeof s.notif === 'boolean') setNotif(s.notif);
          if (s.themeMode) setThemeMode(s.themeMode);
        }
      } catch (e) {}
    })();
  }, []);
  const save = async (patch) => {
    try {
      const raw = await AsyncStorage.getItem('apna-adda');
      const s = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem('apna-adda', JSON.stringify({ ...s, ...patch }));
    } catch (e) {}
  };
  const toastTimer = useRef(null);
  const showToast = (t) => { setToast(t); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2600); };
  const GALLERY_PRICE = 500;
  const pickGalleryPhoto = async (preset) => {
    if (!user || user.guest) { showToast('Pehle account banao, phir apni picture lagao'); return; }
    let cur = (preset && preset.id && preset.token) ? preset : user;
    if (!(cur.unlocked || []).includes('gallery-photo')) {
      if ((cur.coins || 0) < GALLERY_PRICE) { showToast(`Apni picture ke liye ${GALLERY_PRICE} coins chahiye, abhi ${cur.coins || 0} hain`); return; }
      try {
        if (cur.id && cur.token) {
          const fresh = await online.buyAvatar(cur, 'gallery-photo', GALLERY_PRICE, cur.avatarIndex || 0);
          cur = { ...cur, ...fresh, token: cur.token, avatar: cur.avatar, photo: cur.photo, unlocked: [...new Set([...(fresh.unlocked || []), 'gallery-photo'])] };
        } else {
          cur = { ...cur, coins: cur.coins - GALLERY_PRICE, unlocked: [...(cur.unlocked || []), 'gallery-photo'] };
        }
        setUser(cur); save({ user: cur });
        showToast('Apni picture khul gayi! Ab gallery se chuno');
      } catch (e) { showToast(friendlyError(e)); return; }
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { showToast('Gallery ki ijazat do, phir picture lagegi'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.35, base64: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const a = res.assets[0];
      const photo = a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri;
      if (photo.length > 1200000) { showToast('Picture bohat bari hai, choti wali chuno'); return; }
      const u = { ...cur, photo };
      setUser(u); save({ user: u });
      if (u.id && u.token) online.setPhoto(u, photo).catch(() => {});
      showToast('Tumhari picture lag gayi ✓');
    } catch (e) { showToast('Picture nahi lagi, dobara try karo'); }
  };
  // ---- Mera Card edit popup (avatar / gallery picture / rang) ----
  const openAvatarEdit = () => {
    if (!user || user.guest) { showToast('Pehle account banao, phir avatar badlo'); return; }
    setEditAvatar(Math.max(0, user.avatarIndex || 0));
    setEditColor(user.color || COLORS6[0]);
    setEditPhotoMode(!!user.photo);
    setUnlockTarget(null);
    setEditOpen(true);
    // Dukaan se buy kiya hua (King waghera) foran edit mein aaye:
    // server se fresh unlocked/coins le kar merge karo.
    if (user.id && user.token) {
      online.touch(user).then((fresh) => {
        const u = { ...user, ...fresh, token: user.token, guest: user.guest,
          avatarIndex: (fresh.avatarIndex != null ? fresh.avatarIndex : user.avatarIndex) || 0,
          color: fresh.color || user.color, photo: fresh.photo || user.photo, gender: fresh.gender || user.gender,
          unlocked: [...new Set([...(user.unlocked || []), ...(fresh.unlocked || [])])] };
        setUser(u); save({ user: u });
      }).catch(() => {});
    }
  };
  // Dukaan se khareedna: ek hi unlocked record, buy karte hi edit mein
  // add aur select bhi. Coins server par katte hain (aa_unlock_item,
  // purana SQL ho to aa_buy_avatar fallback).
  const buyShopItem = async (itemId, price, label, apply) => {
    if (!user || user.guest) { showToast('Pehle account banao, phir khareedo'); return; }
    const owned = (user.unlocked || []).includes(itemId)
      || SHOP_AVATARS.some((sa) => sa.itemId === itemId && shopAvatarOwned(user.unlocked, sa));
    if (owned) { apply(user); return; }
    if ((user.coins || 0) < price) { showToast(`${label} ke liye ${price} coins chahiye, abhi ${user.coins || 0} hain`); return; }
    try {
      let fresh;
      try {
        fresh = await online.unlockItem(user, itemId);
      } catch (e) {
        const m = String((e && e.message) || e);
        if (m.includes('invalid_item') || m.includes('Could not find the function')) {
          const sa = SHOP_AVATARS.find((x) => x.itemId === itemId);
          fresh = await online.buyAvatar(user, sa ? sa.label : itemId, price, sa ? sa.index : (user.avatarIndex || 0));
        } else throw e;
      }
      const u = { ...user, ...fresh, token: user.token, guest: user.guest,
        avatarIndex: user.avatarIndex || 0, color: user.color, photo: fresh.photo || user.photo,
        unlocked: [...new Set([...(user.unlocked || []), ...(fresh.unlocked || []), itemId])] };
      setUser(u); save({ user: u });
      showToast(`${label} khul gaya, edit mein add ho gaya ✓`);
      apply(u);
    } catch (e) { showToast(friendlyError(e)); }
  };
  const selectAvatarEverywhere = async (baseUser, idx, color) => {
    const u0 = baseUser || user;
    const u = { ...u0, avatarIndex: idx, color: color || u0.color, photo: null };
    setUser(u); save({ user: u });
    if (u.id && u.token) {
      try {
        const fresh = await online.setAvatarColor(u, idx, u.color, true);
        const u2 = { ...u, ...fresh, token: u.token, guest: u.guest, avatarIndex: idx, color: u.color, photo: null,
          unlocked: [...new Set([...(u.unlocked || []), ...(fresh.unlocked || [])])] };
        setUser(u2); save({ user: u2 });
      } catch (e) { /* naya SQL na chala ho to local select rehta hai */ }
    }
  };
  const itemUnlocked = (id) => !!user && (user.unlocked || []).includes(id);
  const tapEditAvatar = (i) => {
    if (i < 6 || itemUnlocked(`avatar-${i}`)) { setEditAvatar(i); setEditPhotoMode(false); return; }
    setUnlockTarget({ kind: 'avatar', index: i, price: EDIT_AVATARS[i].price, label: 'Ye avatar' });
  };
  const tapEditColor = (i) => {
    if (i < 6 || itemUnlocked(`color-${i}`)) { setEditColor(EDIT_COLORS[i].color); return; }
    setUnlockTarget({ kind: 'color', index: i, price: EDIT_COLORS[i].price, label: 'Ye khaas rang' });
  };
  const tapGalleryCard = () => {
    if (itemUnlocked('gallery-photo')) { setEditPhotoMode(true); pickGalleryPhoto(); return; }
    setUnlockTarget({ kind: 'gallery', index: -1, price: GALLERY_PRICE, label: 'Apni picture' });
  };
  const confirmUnlock = async () => {
    if (!unlockTarget || editBusy || !user) return;
    const t = unlockTarget;
    if ((user.coins || 0) < t.price) {
      showToast(`Coins kam hain, ${t.price - (user.coins || 0)} aur chahiye, game khelo aur kamao!`);
      return;
    }
    const itemId = t.kind === 'gallery' ? 'gallery-photo' : `${t.kind}-${t.index}`;
    setEditBusy(true);
    try {
      let fresh;
      try {
        fresh = await online.unlockItem(user, itemId);
      } catch (e) {
        // Naya SQL na chala ho to gallery purane RPC se khul jaye (500 cap ok).
        if (t.kind === 'gallery' && String((e && e.message) || e).includes('Could not find the function')) {
          fresh = await online.buyAvatar(user, 'gallery-photo', GALLERY_PRICE, user.avatarIndex || 0);
        } else throw e;
      }
      const u = { ...user, ...fresh, token: user.token, guest: user.guest,
        avatarIndex: user.avatarIndex || 0, color: user.color,
        photo: fresh.photo || user.photo,
        unlocked: [...new Set([...(user.unlocked || []), ...(fresh.unlocked || []), itemId])] };
      setUser(u); save({ user: u });
      setUnlockTarget(null);
      if (t.kind === 'avatar') { setEditAvatar(t.index); setEditPhotoMode(false); showToast('Khul gaya ✓ Ab lag bhi gaya'); }
      else if (t.kind === 'color') { setEditColor(EDIT_COLORS[t.index].color); showToast('Khul gaya ✓ Ab lag bhi gaya'); }
      else { setEditPhotoMode(true); showToast('Ye khul gaya hai, ab jab chaho picture badlo'); pickGalleryPhoto(u); }
    } catch (e) { showToast(friendlyError(e)); }
    setEditBusy(false);
  };
  const saveAvatarEdit = async () => {
    if (editBusy || !user) return;
    setEditBusy(true);
    try {
      const clearPhoto = !editPhotoMode && !!user.photo;
      const fresh = await online.setAvatarColor(user, editAvatar, editColor, clearPhoto);
      const u = { ...user, ...fresh, token: user.token, guest: user.guest,
        avatarIndex: editAvatar, color: editColor,
        photo: clearPhoto ? null : (fresh.photo || user.photo),
        unlocked: [...new Set([...(user.unlocked || []), ...(fresh.unlocked || [])])] };
      setUser(u); save({ user: u });
      setEditOpen(false);
      showToast('Avatar save ho gaya ✓');
    } catch (e) {
      // Shop avatar (100+) purane server par save na ho to local laga do,
      // naya SQL chalte hi server par bhi yehi select chalega.
      if (editAvatar >= 100) {
        const u = { ...user, avatarIndex: editAvatar, color: editColor, photo: editPhotoMode ? user.photo : null };
        setUser(u); save({ user: u }); setEditOpen(false);
        showToast('Avatar save ho gaya ✓');
      } else showToast(friendlyError(e));
    }
    setEditBusy(false);
  };
  // Style 3 bubble only (2 seconds, bottom-left); react() below also
  // broadcasts it to the room. Remote reactions call this directly.
  const showReaction = (emoji, person) => {
    setReaction({ name: person.name, color: person.color, emoji });
    clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setReaction(null), 2000);
  };
  const members = useMemo(() => {
    if (room && roomMembers.length) {
      const sorted = [...roomMembers].sort((a, b) => (b.id === (user && user.id)) - (a.id === (user && user.id)));
      return sorted;
    }
    const me = user ? { ...FRIENDS[0], id: user.id || 'me', name: user.name || 'CH', username: user.username || 'mehman', color: user.color || PURPLE, host: true, points: user.points ?? 0, coins: user.coins ?? 0, won: user.won ?? 0, level: user.level ?? 1, photo: user.photo || null, avatarIndex: user.avatarIndex || 0 } : FRIENDS[0];
    return [me];
  }, [user, room, roomMembers]);
  // Voice mesh + emoji reactions live at App level so they keep working on
  // every room screen (room, Reels, YouTube, games). Both stop when the room
  // is left / on logout (room -> null) and on unmount.
  const memberIds = useMemo(
    () => (room ? roomMembers.map((m) => m.id) : []),
    [room && room.id, roomMembers],
  );
  useVoiceRoom({
    roomId: room && room.id,
    userId: user && user.id,
    memberIds,
    micOn: mic,
    speakerOn: speaker,
    onError: showToast,
  });
  const sendReaction = useRoomReactions({
    roomId: room && room.id,
    userId: user && user.id,
    onReaction: (payload) => {
      if (!EMOJIS.includes(payload.emoji)) return;
      const sender = roomMembers.find((m) => m.id === payload.from);
      showReaction(payload.emoji, {
        name: (sender && sender.name) || payload.name || 'Dost',
        color: (sender && sender.color) || payload.color || PURPLE,
      });
    },
  });
  const react = (emoji) => {
    const me = members[0] || FRIENDS[0];
    showReaction(emoji, me);
    if (room && user && user.id) sendReaction({ emoji, name: me.name, color: me.color });
  };
  const membersRef = useRef([]); membersRef.current = roomMembers;
  const friendsRef = useRef([]); friendsRef.current = friendList;
  const nameOf = (id) => {
    if (user && id === user.id) return 'Main';
    const m = membersRef.current.find((x) => x.id === id) || friendsRef.current.find((x) => x.id === id);
    return m ? m.name : 'Dost';
  };
  const refreshFriends = async (u = user) => {
    if (!u || !u.id || !u.token) return;
    try { setFriendList(await online.friends(u)); } catch (e) {}
  };
  const refreshLiveRooms = async () => {
    try { setLiveRooms(await online.liveRooms()); } catch (e) {}
    try {
      const { data } = await supabase.from('leaderboard').select('*').limit(20);
      if (data) setLeaderboard(data.map((r) => mapProfile(r)));
    } catch (e) {}
  };
  useEffect(() => { if (user && user.id) { refreshFriends(user); refreshLiveRooms(); } }, [user && user.id]);
  useEffect(() => {
    if (!user || !user.id) return;
    const ch = supabase.channel('friends-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friends' }, () => refreshFriends(user))
      .subscribe();
    const t = setInterval(() => { refreshFriends(user); refreshLiveRooms(); }, 20000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
  }, [user && user.id]);
  const applyRoom = (snap) => {
    if (!snap || !snap.room) return;
    if (!room || room.id !== snap.room.id) setMessages([]);
    setRoom(snap.room); setRoomCode(snap.room.code);
    setRoomMembers((snap.members || []).map((m) => mapProfile(m, { host: m.host, micOff: !m.mic_on, speakerOff: !m.speaker_on, online: true })));
  };
  const copyCode = async (code) => {
    const c = String(code || '').trim();
    if (!c) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(c); showToast('Code copy ho gaya ✓'); return;
      }
    } catch (e) {}
    try { await Share.share({ message: `Apna Adda code: ${c}` }); } catch (e) {}
  };
  const openCreateAdda = () => {
    if (!user || !user.id) { showToast('Pehle account banao ya mehman ban kar aao'); return; }
    setAddaName((n) => n || `${user.name || 'CH'} ka Adda`);
    setAddaPass(''); setAddaMax(8); setAddaCode(genAddaCode());
    setScreen('createAdda');
  };
  const submitCreateAdda = async () => {
    if (busy) return;
    if (!user || !user.id) { showToast('Pehle account banao ya mehman ban kar aao'); return; }
    if (!addaName.trim()) { showToast('Pehle adda ka naam likho'); return; }
    if (room) await leaveRoomOnline();
    setBusy(true);
    let code = addaCode;
    try {
      for (let i = 0; i < 6; i++) {
        try {
          applyRoom(await online.createRoomV2(user, {
            name: addaName.trim(), max: addaMax,
            password: addaPass.trim() ? addaPass : null, code,
          }));
          setScreen('room'); showToast('Adda ban gaya 🎉 Code doston ko do');
          return;
        } catch (e) {
          if (String((e && e.message) || e).includes('code_taken') && i < 5) {
            code = genAddaCode(); setAddaCode(code); continue;
          }
          throw e;
        }
      }
    } catch (e) { showToast(friendlyError(e)); } finally { setBusy(false); }
  };
  // Code se join: password ho to popup, na ho to seedha Adda Room page.
  const joinFlow = async (rawCode, asUser) => {
    const u = asUser || user;
    if (!u || !u.id) { showToast('Pehle account banao ya mehman ban kar aao'); return; }
    const code = String(rawCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) { showToast('Pehle code likho'); return; }
    if (busy) return;
    setBusy(true);
    try {
      let info = null;
      try { info = await online.roomByCode(u, code); } catch (e) {
        // SQL setup baqi ho to purana join try karo, warna asal error dikhao.
        if (!String((e && e.message) || e).includes('Could not find the function')) throw e;
      }
      if (info && info.has_password && !info.already_member) {
        setJoinPass(info); setJoinPassText(''); return;
      }
      applyRoom(await online.joinRoomV2(u, code, null));
      setScreen('room'); showToast('Adday mein aa gaye 🎉');
    } catch (e) {
      if (String((e && e.message) || e).includes('password_required')) {
        setJoinPass({ code, name: 'Adda', members: 0, max_players: 8 }); setJoinPassText('');
      } else showToast(friendlyError(e));
    } finally { setBusy(false); }
  };
  const submitJoinPassword = async () => {
    if (!joinPass || busy) return;
    if (!joinPassText) { showToast('Password likho'); return; }
    setBusy(true);
    try {
      applyRoom(await online.joinRoomV2(user, joinPass.code, joinPassText));
      setJoinPass(null); setJoinPassText('');
      setScreen('room'); showToast('Adday mein aa gaye 🎉');
    } catch (e) { showToast(friendlyError(e)); } finally { setBusy(false); }
  };
  const joinRoomOnline = (code) => joinFlow(code);
  const createRoomOnline = async () => { openCreateAdda(); };
  const refreshInvites = async (u = user) => {
    if (!u || !u.id || !u.token) return;
    try {
      const rows = await online.myInvites(u);
      setInvites(rows.filter((r) => !dismissedInvites.current.has(r.id)));
    } catch (e) { /* SQL na chala ho to popup nahi, app crash nahi */ }
  };
  useEffect(() => {
    if (!user || !user.id) return;
    refreshInvites(user);
    const t = setInterval(() => refreshInvites(user), 2500);
    return () => clearInterval(t);
  }, [user && user.id]);
  const respondInvite = async (inv, accept) => {
    dismissedInvites.current.add(inv.id);
    setInvites((rows) => rows.filter((r) => r.id !== inv.id));
    if (!accept) {
      try { await online.respondInvite(user, inv.id, false); } catch (e) {}
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (room && room.id !== inv.room_id) await leaveRoomOnline();
      applyRoom(await online.respondInvite(user, inv.id, true));
      setScreen('room'); showToast('Adday mein aa gaye 🎉');
    } catch (e) { showToast(friendlyError(e)); } finally { setBusy(false); }
  };
  const inviteFriendAction = async (f) => {
    if (!room) { openCreateAdda(); return; }
    try {
      await online.inviteFriend(user, room.id, f.id);
      setSentInvites((m) => ({ ...m, [f.id]: true }));
      showToast('Invite bhej diya, dost ke Home par popup aayega 📣');
    } catch (e) {
      if (String((e && e.message) || e).includes('already_in_room')) {
        setSentInvites((m) => ({ ...m, [f.id]: true }));
      }
      showToast(friendlyError(e));
    }
  };
  const confirmLeaveAdda = () => {
    showAlert('Adda chorna hai?', 'Adda chor diya to wapis code ya invite se aana hoga.', [
      { text: 'Nahi, adday mein raho', style: 'cancel' },
      { text: 'Han, chor do', style: 'destructive', onPress: async () => {
        await leaveRoomOnline(); setScreen('home'); showToast('Adda chor diya');
        refreshInvites(user); refreshLiveRooms();
      } },
    ]);
  };
  const leaveRoomOnline = async () => {
    if (room && user && user.id) { try { await online.leaveRoom(user, room.id); } catch (e) {} }
    gameSessionRef.current = null; setGameSession(null);
    enteredSessionRef.current = null; setEnteredGameSession(null);
    pendingStartRef.current = null;
    setRoom(null); setRoomMembers([]); setMessages([]);
  };
  // ---- Room activity sync (CH 2026-12-23, realtime 0-delay) ----
  // Adday mein ghuste hi room realtime channel subscribe ho jata hai.
  // Reels/YouTube jo member chalaye, broadcast FORAN sab ko pohanchta hai
  // (optimistic local + timestamp), database activity late joiner ke liye
  // hai, polling sirf channel tootay to backup hai (700ms), warna dheemi
  // safety check. Games list browse karna PERSONAL hai — sab ko zabardasti
  // Games page nahi le jate; specific game ke liye request/lobby flow hai.
  // Seq/at guard se echo aur purani stale activity navigate nahi karti;
  // jo pehle se usi section mein hai wo disturb nahi hota.
  const ACTIVITY_OF_SCREEN = { room: 'adda', reels: 'reels', youtube: 'youtube' };
  const SCREEN_OF_ACTIVITY = { adda: 'room', reels: 'reels', youtube: 'youtube' };
  const ACTIVITY_LABEL = { reels: 'Reels', youtube: 'YouTube' };
  const screenRef = useRef(screen); screenRef.current = screen;
  const roomRef = useRef(room); roomRef.current = room;
  const userRef = useRef(user); userRef.current = user;
  const activityRef = useRef({ roomId: null, ready: false, lastSeq: 0, lastAt: 0, lastPublished: null, suppress: null, channel: null, realtimeOk: false });
  const publishActivity = (activity, force = false) => {
    const ref = activityRef.current;
    const r = roomRef.current; const u = userRef.current;
    if (!r || !u || !u.id || !u.token || !SCREEN_OF_ACTIVITY[activity]) return;
    if (!force && ref.lastPublished === activity) return;
    ref.lastPublished = activity;
    const at = Date.now();
    ref.lastAt = Math.max(ref.lastAt, at);
    if (ref.channel) {
      try {
        const pr = ref.channel.send({ type: 'broadcast', event: 'activity', payload: { roomId: r.id, activity, by: u.id, at } });
        if (pr && pr.catch) pr.catch(() => {});
      } catch (e) {}
    }
    online.setRoomActivity(u, r.id, activity).then((res) => {
      if (res && res.seq) ref.lastSeq = Math.max(ref.lastSeq, res.seq);
    }).catch(() => { /* SQL na chala ho to broadcast se live sync chalta rahega */ });
  };
  // Reel/video asal mein chalane par dobara announce: jo dost Adda page
  // par reh gaya ho wo bhi aa jaye, jo pehle se wahan hai wo disturb nahi.
  const announceActivity = (activity) => {
    if (activityRef.current.ready) publishActivity(activity, true);
  };
  const applyRemoteActivity = (act, opts = {}) => {
    if (!act || !SCREEN_OF_ACTIVITY[act.activity]) return false;
    const ref = activityRef.current;
    const u = userRef.current;
    if (u && act.by && act.by === u.id) {
      if (act.seq) ref.lastSeq = Math.max(ref.lastSeq, act.seq);
      return false; // apni hi change ka echo
    }
    const at = typeof act.at === 'number' ? act.at : (act.at ? Date.parse(act.at) : 0);
    if (act.seq) {
      if (act.seq <= ref.lastSeq) return false; // purani/stale activity
      ref.lastSeq = act.seq;
      if (at) ref.lastAt = Math.max(ref.lastAt, at);
    } else if (at) {
      if (at <= ref.lastAt) return false;
      ref.lastAt = at;
    }
    ref.lastPublished = act.activity;
    const curScreen = screenRef.current;
    // Game khel rahe hon ya game lobby/countdown mein hon to reel/video
    // activity screen na kheechay — game pehle khatam hoga.
    if (['quiz', 'draw', 'ludo'].includes(curScreen)) return true;
    const sess = gameSessionRef.current;
    if (sess && (sess.status === 'waiting' || sess.status === 'started')
      && (sess.participants || []).some((p) => u && p.id === u.id && p.sessionStatus === 'accepted')) return true;
    // Wapis Adda sirf reels/youtube walon ko kheechay; Games browse ya
    // profile/dukaan par betha dost personal hai, usay zabardasti nahi.
    if (act.activity === 'adda' && !['reels', 'youtube', 'room'].includes(curScreen)) return true;
    const target = SCREEN_OF_ACTIVITY[act.activity];
    if (screenRef.current !== target) {
      ref.suppress = target; // ye navigation wapis publish nahi hogi (echo loop nahi)
      setScreen(target);
      if (!opts.initial && act.activity !== 'adda') {
        showToast(`Dost ne ${ACTIVITY_LABEL[act.activity] || act.activity} shuru kiya, tum bhi aa gaye!`);
      }
    }
    return true;
  };
  // Room join/create par: pehle maujooda activity dekho (late joiner seedha
  // wahi section), phir broadcast + realtime + polling suno.
  useEffect(() => {
    const ref = activityRef.current;
    if (!room || !user || !user.id) {
      ref.roomId = null; ref.ready = false; ref.lastSeq = 0; ref.lastAt = 0;
      ref.lastPublished = null; ref.suppress = null; ref.channel = null;
      return undefined;
    }
    const roomId = room.id;
    ref.roomId = roomId; ref.ready = false; ref.lastSeq = 0; ref.lastAt = 0;
    ref.lastPublished = null; ref.suppress = null;
    let cancelled = false;
    let pollTimer = null;
    let pollDead = false;
    const channel = supabase.channel('room-activity-' + roomId, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'activity' }, ({ payload }) => {
        if (payload && payload.roomId === roomId) applyRemoteActivity(payload);
      })
      .on('broadcast', { event: 'game-session' }, ({ payload }) => {
        if (payload && payload.roomId === roomId && gameRefreshRef.current) gameRefreshRef.current();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (payload) => {
        const n = payload.new || {};
        if (n.activity) applyRemoteActivity({ activity: n.activity, seq: n.activity_seq, by: n.activity_by, at: n.activity_at });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_sessions', filter: `room_id=eq.${roomId}` }, () => {
        if (gameRefreshRef.current) gameRefreshRef.current();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_session_players' }, (payload) => {
        const row = payload.new || payload.old || {};
        const cur = gameSessionRef.current;
        if ((cur && row.session_id === cur.id)
          || (userRef.current && row.profile_id === userRef.current.id)) {
          if (gameRefreshRef.current) gameRefreshRef.current();
        }
      })
      .subscribe((status) => {
        // Channel juda hai to broadcast/postgres primary hai, polling sirf
        // dheemi safety; channel toota to polling tez backup ban jati hai.
        activityRef.current.realtimeOk = status === 'SUBSCRIBED';
      });
    ref.channel = channel;
    const startPoll = () => {
      if (cancelled || pollTimer) return;
      const loop = async () => {
        if (cancelled) return;
        if (!pollDead) {
          try {
            const act = await online.getRoomActivity(userRef.current, roomId);
            if (!cancelled && act) applyRemoteActivity(act);
          } catch (e) {
            if (String((e && e.message) || e).includes('Could not find the function')) pollDead = true;
          }
        }
        if (!cancelled) pollTimer = setTimeout(loop, activityRef.current.realtimeOk ? 3000 : 700);
      };
      pollTimer = setTimeout(loop, activityRef.current.realtimeOk ? 3000 : 700);
    };
    online.getRoomActivity(user, roomId).then((act) => {
      if (cancelled) return;
      ref.ready = true;
      const age = act && act.at ? Date.now() - Date.parse(act.at) : Infinity;
      const curAct = ACTIVITY_OF_SCREEN[screenRef.current];
      if (act && act.seq > 0 && act.activity && age < 12 * 60 * 60 * 1000) {
        if (curAct && curAct !== 'adda' && SCREEN_OF_ACTIVITY[act.activity] !== screenRef.current) {
          publishActivity(curAct, true); // user khud section chun chuka hai
        } else {
          applyRemoteActivity(act, { initial: true }); // late joiner seedha wahi
        }
      } else if (curAct) {
        publishActivity(curAct, true); // naya adda / purani stale activity reset
      }
      startPoll();
    }).catch((e) => {
      if (cancelled) return;
      ref.ready = true;
      if (String((e && e.message) || e).includes('Could not find the function')) pollDead = true;
      const curAct = ACTIVITY_OF_SCREEN[screenRef.current];
      // SQL na chala ho to 'adda' publish karke doston ko wapis mat kheecho;
      // sirf asal section announce karo, broadcast se sync ho jayega.
      if (curAct && curAct !== 'adda') publishActivity(curAct, true);
      startPoll();
    });
    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      supabase.removeChannel(channel);
      if (activityRef.current.channel === channel) activityRef.current.channel = null;
    };
  }, [room && room.id, user && user.id]);
  // Apni screen badli (room mein hon to) -> sab ko batao.
  useEffect(() => {
    const ref = activityRef.current;
    if (!room) return;
    const act = ACTIVITY_OF_SCREEN[screen];
    if (!act) { ref.lastPublished = null; return; } // games browse/profile/dukaan/settings personal hain
    if (ref.suppress === screen) { ref.suppress = null; ref.lastPublished = act; return; }
    if (!ref.ready) return; // initial activity check ke baad publish hoga
    publishActivity(act);
  }, [screen, room && room.id]);
  // ---- Game request -> waiting lobby -> countdown (CH 2026-12-23) ----
  // Games list browse karna personal hai, sab ko zabardasti Games page nahi
  // le jate. Specific game setup ke baad request jati hai: baqi sab ko
  // chota popup jahan bhi hon adday mein, jo accept kare waiting lobby
  // mein, decline wala adda par rahe. Koi bhi accepted player Start dabaye
  // to server start_at se 3-2-1 countdown, sab EK sath game mein — pehle
  // ja kar zyada time/cheating wala head-start nahi. Realtime broadcast +
  // postgres changes primary hain, polling sirf tez fallback (700ms jab
  // realtime na juda ho, warna 2.5s) taake doosri screen par 1 sec ke
  // andar asar pohanchay.
  const GAME_LABEL = { quiz: 'Quiz Battle', draw: 'Draw & Guess', ludo: 'Ludo' };
  const gameSetupText = (session) => {
    const st = (session && session.setup) || {};
    if (!session) return '';
    if (session.game === 'quiz') {
      const lang = st.langQ === 'en' ? 'English' : st.langQ === 'mix' ? 'Mix zuban' : 'Roman Urdu';
      return `${st.count || 5} sawal · ${st.secs || 15} sec har sawal · ${st.category || 'Mix Sab'} · ${st.difficulty || 'Mix'} · ${lang}`;
    }
    if (session.game === 'draw') return '60 sec ka round · ek dost drawing banayega, baqi guess kareinge';
    if (session.game === 'ludo') return `2–4 Square board · ${st.joined || 4} player seat · random rang`;
    return '';
  };
  const mySessionStatus = (session) => {
    if (!session || !userRef.current) return null;
    const me = (session.participants || []).find((p) => p.id === userRef.current.id);
    return me ? me.sessionStatus : null;
  };
  const broadcastGameSession = (sessionId) => {
    const ch = activityRef.current.channel;
    const r = roomRef.current;
    if (!ch || !r) return;
    try {
      const pr = ch.send({ type: 'broadcast', event: 'game-session', payload: { roomId: r.id, sessionId, at: Date.now() } });
      if (pr && pr.catch) pr.catch(() => {});
    } catch (e) {}
  };
  const applyGameSession = (session) => {
    const prev = gameSessionRef.current;
    if (!session) {
      if (prev && prev.status === 'waiting') {
        pendingStartRef.current = null;
        showToast('Game request khatam ho gayi');
      }
      gameSessionRef.current = null;
      setGameSession(null);
      return;
    }
    if (roomRef.current && session.roomId !== roomRef.current.id) return;
    if (session.serverNow) {
      serverOffsetRef.current = Date.parse(session.serverNow) - Date.now();
    }
    if ((session.status === 'cancelled' || session.status === 'expired')
      && prev && prev.id === session.id && prev.status === 'waiting') {
      pendingStartRef.current = null;
      showToast(session.status === 'cancelled' ? 'Game request wapis le li gayi' : 'Game request khatam ho gayi');
    }
    gameSessionRef.current = session;
    setGameSession(session);
  };
  const refreshGameSession = async () => {
    const r = roomRef.current; const u = userRef.current;
    if (!r || !u || !u.id || !u.token) return;
    try {
      const session = await online.latestGameSession(u, r.id);
      gameSqlMissingRef.current = false;
      // Purani started session jo hum khel chuke hain, usay lobby mein
      // dobara mat dikhao; nayi waiting request hamesha dikhegi.
      if (session && session.status === 'started' && enteredSessionRef.current === session.id
        && (!gameSessionRef.current || gameSessionRef.current.id !== session.id)) return;
      applyGameSession(session);
    } catch (e) {
      if (String((e && e.message) || e).includes('Could not find the function')) {
        gameSqlMissingRef.current = true;
      }
    }
  };
  gameRefreshRef.current = refreshGameSession;
  useEffect(() => {
    if (!room || !user || !user.id) {
      gameSessionRef.current = null; setGameSession(null);
      enteredSessionRef.current = null; setEnteredGameSession(null);
      pendingStartRef.current = null;
      return undefined;
    }
    let alive = true;
    let timer = null;
    const loop = async () => {
      if (!alive) return;
      await refreshGameSession();
      if (!alive) return;
      const delay = gameSqlMissingRef.current ? 8000
        : activityRef.current.realtimeOk ? 2500 : 700;
      timer = setTimeout(loop, delay);
    };
    loop();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [room && room.id, user && user.id]);
  const requestGame = async (game, setup, startFn) => {
    const r = roomRef.current; const u = userRef.current;
    if (!r || !u || !u.id || !u.token) return false; // solo: seedha start
    const cur = gameSessionRef.current;
    if (cur && cur.status === 'waiting' && mySessionStatus(cur) === 'accepted') {
      showToast('Pehle wali game lobby khuli hai, wahan se Start lagao');
      return true;
    }
    if (gameBusyRef.current) return true;
    gameBusyRef.current = true; setGameBusy(true);
    try {
      const session = await online.createGameSession(u, r.id, game, setup);
      pendingStartRef.current = { sessionId: session.id, game, startFn };
      applyGameSession(session);
      broadcastGameSession(session.id);
      showToast('Sab doston ko request bhej di 📣 Jo accept karega lobby mein aayega');
    } catch (e) {
      showToast(friendlyError(e));
    } finally {
      gameBusyRef.current = false; setGameBusy(false);
    }
    return true;
  };
  const respondGame = async (accept) => {
    const session = gameSessionRef.current;
    const u = userRef.current;
    if (!session || !u || gameBusyRef.current) return;
    gameBusyRef.current = true; setGameBusy(true);
    try {
      const next = await online.respondGameSession(u, session.id, accept);
      applyGameSession(next);
      broadcastGameSession(session.id);
      if (!accept) showToast('Theek hai, tum adday par hi raho');
    } catch (e) {
      showToast(friendlyError(e));
      refreshGameSession();
    } finally {
      gameBusyRef.current = false; setGameBusy(false);
    }
  };
  const startGameFromLobby = async () => {
    const session = gameSessionRef.current;
    const u = userRef.current;
    if (!session || !u || gameBusyRef.current) return;
    const accepted = (session.participants || []).filter((p) => p.sessionStatus === 'accepted');
    if (accepted.length < 2) { showToast('Kam az kam 2 dost lobby mein hon tab game lagegi'); return; }
    gameBusyRef.current = true; setGameBusy(true);
    try {
      const next = await online.startGameSession(u, session.id);
      applyGameSession(next);
      broadcastGameSession(session.id);
    } catch (e) {
      showToast(friendlyError(e));
      refreshGameSession();
    } finally {
      gameBusyRef.current = false; setGameBusy(false);
    }
  };
  const leaveGameLobby = async () => {
    const session = gameSessionRef.current;
    const u = userRef.current;
    if (!session || !u || gameBusyRef.current) return;
    gameBusyRef.current = true; setGameBusy(true);
    try {
      if (session.createdBy === u.id) {
        const next = await online.cancelGameSession(u, session.id);
        pendingStartRef.current = null;
        applyGameSession(next);
        broadcastGameSession(session.id);
      } else {
        const next = await online.respondGameSession(u, session.id, false);
        applyGameSession(next);
        broadcastGameSession(session.id);
        showToast('Lobby chor di, tum adday par hi raho');
      }
    } catch (e) {
      showToast(friendlyError(e));
    } finally {
      gameBusyRef.current = false; setGameBusy(false);
    }
  };
  const enterGameSession = (session) => {
    if (!session || enteredSessionRef.current === session.id) return;
    const accepted = (session.participants || []).filter((p) => p.sessionStatus === 'accepted');
    enteredSessionRef.current = session.id;
    const entered = { ...session, participants: accepted };
    setEnteredGameSession(entered);
    setScreen(session.game);
    const pending = pendingStartRef.current;
    if (pending && pending.sessionId === session.id && pending.startFn) {
      pendingStartRef.current = null;
      const startAtLocal = session.startAt
        ? Date.parse(session.startAt) - serverOffsetRef.current : Date.now();
      // Screen/prop update ke baad creator game initialize kare; snapshot
      // publish hone ke baad hi creator ko bhi game dikhega (head-start nahi).
      setTimeout(() => {
        try { pending.startFn({ participants: accepted, sessionId: session.id, startAt: startAtLocal }); } catch (e) {}
      }, 60);
    }
  };
  // Countdown server start_at se: har phone ka clock offset server_now se
  // theek karke, sab ek hi lamhe game mein ghuste hain.
  useEffect(() => {
    const session = gameSession;
    if (!session || session.status !== 'started' || !session.startAt) return undefined;
    if (mySessionStatus(session) !== 'accepted') return undefined;
    if (enteredSessionRef.current === session.id) return undefined;
    const tick = () => {
      const remainMs = Date.parse(session.startAt) - (Date.now() + serverOffsetRef.current);
      setCountdownSec(Math.max(0, Math.min(3, Math.ceil(remainMs / 1000))));
      if (remainMs <= 0) enterGameSession(session);
    };
    tick();
    const t = setInterval(tick, 50);
    return () => clearInterval(t);
  }, [gameSession]);
  const clearEnteredGame = (sessionId) => {
    setEnteredGameSession((cur) => (cur && (!sessionId || cur.id === sessionId) ? null : cur));
  };
  // Room realtime: members + chat
  useEffect(() => {
    if (!room) return;
    let alive = true;
    const loadMembers = async () => { try { const ms = await online.roomMembers(room.id); if (alive) setRoomMembers(ms); } catch (e) {} };
    const loadChat = async () => {
      try {
        const rows = await online.messages(room.id);
        if (alive) setMessages(rows.map((r) => ({ id: r.id, from: nameOf(r.profile_id), text: r.body })));
      } catch (e) {}
    };
    loadMembers(); loadChat();
    const ch = supabase.channel('room-' + room.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${room.id}` }, loadMembers)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
        (payload) => setMessages((m) => m.some((x) => x.id === payload.new.id) ? m : [...m, { id: payload.new.id, from: nameOf(payload.new.profile_id), text: payload.new.body }]))
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [room && room.id]);
  const toggleMic = (v) => { setMic(v); if (room && user) online.setMemberState(user, room.id, v, speaker).catch(() => {}); };
  const toggleSpeaker = (v) => { setSpeaker(v); if (room && user) online.setMemberState(user, room.id, mic, v).catch(() => {}); };
  const award = async (points, coins, win = true) => {
    if (!user || user.guest) return;
    const u = { ...user, points: (user.points || 0) + points, coins: (user.coins || 0) + coins };
    setUser(u); save({ user: u });
    if (user.id && user.token) {
      try { const fresh = await online.award(user, points, coins, win); const u2 = { ...u, ...fresh, token: user.token, photo: fresh.photo || u.photo, gender: fresh.gender || u.gender, unlocked: [...new Set([...(u.unlocked || []), ...(fresh.unlocked || [])])] }; setUser(u2); save({ user: u2 }); } catch (e) {}
    }
  };
  const theme = dark
    ? { bg: '#160B2E', card: '#2A1650', text: '#FFFFFF', sub: '#D8CCFF', input: '#1E0F3D' }
    : { bg: '#FFF3C4', card: '#FFFFFF', text: '#161616', sub: '#555555', input: '#FFFFFF' };
  const roomProps = {
    members, meId: user && user.id, mic, setMic: toggleMic, speaker, setSpeaker: toggleSpeaker,
    onChat: () => setPopup('chat'),
    onProfile: (p) => { setProfilePerson(p); setPopup('profile'); },
  };
  const myGameStatus = mySessionStatus(gameSession);
  const gameAccepted = gameSession
    ? (gameSession.participants || []).filter((x) => x.sessionStatus === 'accepted') : [];
  const gameCreator = gameSession
    ? (gameSession.participants || []).find((x) => x.id === gameSession.createdBy) : null;
  const lobbyVisible = !!gameSession && myGameStatus === 'accepted'
    && (gameSession.status === 'waiting'
      || (gameSession.status === 'started'
        && enteredSessionRef.current !== gameSession.id
        && (!enteredGameSession || enteredGameSession.id !== gameSession.id)));
  const gameInviteVisible = !!gameSession && gameSession.status === 'waiting'
    && myGameStatus === 'invited' && !['quiz', 'draw', 'ludo'].includes(screen);
  const enteredMembers = enteredGameSession
    ? enteredGameSession.participants.filter(
      (x) => !roomMembers.length || roomMembers.some((m) => m.id === x.id)
        || (user && x.id === user.id))
    : roomMembers;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (lobbyVisible) return true; // lobby ke button se hi niklo
      if (gameInviteVisible) { respondGame(false); return true; }
      if (popup) { setPopup(null); return true; }
      if (['ludo', 'quiz', 'draw'].includes(screen)) {
        showAlert('Game chorni hai?', 'Galti se dab gaya ho to nahi dabao.', [
          { text: 'Nahi, khelte raho', style: 'cancel' },
          { text: 'Han, chor do', style: 'destructive', onPress: () => { clearEnteredGame(); setScreen('games'); } },
        ]);
        return true;
      }
      if (screen === 'createAdda') { setScreen('home'); return true; }
      if (['reels', 'youtube', 'games', 'settings', 'friends', 'shop', 'profile'].includes(screen)) { setScreen(room ? 'room' : 'home'); return true; }
      if (screen === 'room') { setScreen('home'); return true; }
      if (['signup', 'login', 'guest'].includes(screen)) { setScreen(user ? 'home' : 'welcome'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [screen, popup, user, lobbyVisible, gameInviteVisible, room]);
  const header = (title, sub) => (
    <View style={styles.header}>
      <Logo size={52} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 19, fontWeight: '900', color: theme.text }}>{title}</Text>
        {!!sub && <Text numberOfLines={2} style={{ color: theme.text, opacity: 0.74, fontWeight: '800', fontSize: 11, marginTop: 2 }}>{sub}</Text>}
      </View>
      <Pressable onPress={() => setScreen('settings')} style={[styles.gear, { width: 45, height: 45, borderRadius: 23 }]}><Text style={{ fontSize: 20, color: '#171321' }}>⚙</Text></Pressable>
    </View>
  );
  const bottomNav = (
    <View style={[styles.bottomNav, { backgroundColor: dark ? '#1E0F3D' : '#fff' }]}>
      {[['home', '⌂', 'Adda'], ['friends', '♟', 'Dost'], ['shop', '▦', 'Dukaan'], ['profile', '◉', 'Mera Card']].map(([s, icon, label]) => (
        <Pressable key={s} onPress={() => setScreen(s)} style={[styles.navItem, screen === s && styles.navActive]}>
          <Text style={{ fontSize: 21, color: screen === s ? '#171321' : theme.text }}>{icon}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontWeight: '900', fontSize: 10.5, marginTop: 2, color: screen === s ? '#171321' : theme.text }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );

  const onlineFriends = friendList.filter((f) => f.online && f.friendStatus === 'accepted').length;
  let body = null;
  if (screen === 'welcome') body = <Welcome go={setScreen} theme={theme} />;
  else if (screen === 'signup') body = <Signup theme={theme} done={(u) => { setUser(u); save({ user: u }); setScreen('home'); }} back={() => setScreen('welcome')} />;
  else if (screen === 'login') body = <Login theme={theme} done={(u) => { setUser(u); save({ user: u }); setScreen('home'); }} back={() => setScreen('welcome')} />;
  else if (screen === 'guest') body = <Guest theme={theme} done={async (u) => { setUser(u); save({ user: u }); setScreen('home'); if (u.roomCode) joinFlow(u.roomCode, u); }} back={() => setScreen('welcome')} />;
  else if (screen === 'home') body = (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: dark ? '#160B2E' : '#FFF8DC' }]}>
      {header('Apna Adda', 'Apna adda, apni mehfil')}
      <View style={styles.hero}>
        <View style={styles.heroScene}>
          <View style={{ position: 'absolute', right: -40, top: -60, width: 210, height: 210, borderRadius: 105, backgroundColor: 'rgba(253,224,71,0.55)' }} />
          <View style={{ position: 'absolute', left: -60, bottom: -80, width: 230, height: 230, borderRadius: 115, backgroundColor: 'rgba(147,197,253,0.55)' }} />
          <View style={styles.sunCircle} />
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'flex-start', marginTop: 24 }}>
            <Pressable onPress={() => setHeroMsg((i) => i + 1)} style={{ alignItems: 'center' }}>
              <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 40, overflow: 'hidden' }}><PersonFace person={user || {}} size={74} /></View>
              <Text style={styles.tapHint}>Mujhe dabao</Text>
            </Pressable>
            <View style={styles.bubble}>
              <Text style={{ fontWeight: '900', fontSize: 20, lineHeight: 24, color: '#171321' }}>{`Assalam-o-Alaikum, ${(user && user.name) || 'Dost'} ${user && user.gender === 'larki' ? 'behan' : 'bhai'}!`}</Text>
              <Text style={{ fontSize: 12.5, fontWeight: '700', lineHeight: 19, marginTop: 6, color: '#171321' }}>{[
                onlineFriends ? `${onlineFriends} adday walay online baithe hain. Lagta hai sab tumhara hi intezaar kar rahe thay.` : 'Abhi koi dost online nahi, pehla adda tum lagao!',
                'Mujhe dabate raho, har dafa nayi baat sunaoon ga!',
                'Aaj Ludo mein kis ki goti kategi? Adda lagao, pata chal jayega!',
                'Reels par hansi free hai, doston ko bhi bula lo!',
                'Quiz mein dimagh chalao, coins bhi kamao!',
                'Chai pakro, adda shuru karo, gap shap apne aap ho jayegi!',
              ][heroMsg % 6]}</Text>
            </View>
          </View>
        </View>
        <View style={[styles.heroBottom, dark && { backgroundColor: '#2A1650' }]}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Text style={[styles.homePill, { backgroundColor: '#FDE047', transform: [{ rotate: '-1.5deg' }] }]}>{`${(user && user.coins) ?? 0} adda coins`}</Text>
            <Text style={[styles.homePill, { backgroundColor: '#F9A8D4', transform: [{ rotate: '1.2deg' }] }]}>{`Level ${levelOf((user && user.points) ?? 0)} · Quiz Master`}</Text>
            <Text style={[styles.homePill, { backgroundColor: '#93C5FD', transform: [{ rotate: '-1deg' }] }]}>{`${((user && user.points) ?? 0).toLocaleString()} points`}</Text>
          </View>
          <View style={styles.homeProgress}><View style={{ width: `${(((user && user.points) ?? 0) % 500) / 5}%`, height: '100%', backgroundColor: '#DB2777' }} /></View>
          <Text style={{ fontSize: 11, fontWeight: '800', marginTop: 7, color: dark ? '#fff' : '#171321' }}>{`Level ${levelOf((user && user.points) ?? 0) + 1} tak sirf ${500 - (((user && user.points) ?? 0) % 500)} points. Bas aik game aur jeet lo, adday ke hero ban jao!`}</Text>
        </View>
      </View>
      <View style={styles.labelRow}>
        <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>{`Adday Walay Dost  `}<Text style={styles.countPill}>{` ${onlineFriends} `}</Text></Text>
        <Pressable onPress={() => setScreen('friends')}><Text style={{ color: '#BE185D', fontSize: 12, fontWeight: '900' }}>Sab dekho ›</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 13, paddingVertical: 4, paddingHorizontal: 2 }}>
        {friendList.filter((f) => f.online && f.friendStatus === 'accepted').map((f, i) => (
          <Pressable key={f.id} onPress={() => { setProfilePerson(f); setPopup('profile'); }} style={{ width: 61, alignItems: 'center' }}>
            <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 32, overflow: 'hidden' }}><PersonFace person={f} size={57} /></View>
            <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '900', marginTop: 7, color: theme.text }}>{f.name}</Text>
            <Text numberOfLines={1} style={{ fontSize: 9.5, fontWeight: '700', opacity: 0.68, marginTop: 2, color: theme.text }}>{f.status || 'Adday par hai'}</Text>
          </Pressable>
        ))}
        {!friendList.some((f) => f.online && f.friendStatus === 'accepted') && <Text style={{ color: theme.sub, fontWeight: '700', width: 330 }}>Abhi koi dost online nahi. Dost wale page se username add karo.</Text>}
      </ScrollView>
      <Pressable onPress={openCreateAdda} style={styles.createBtn}>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '900' }}>Adda Lagao!</Text>
        <Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '800', marginTop: 4 }}>Naya adda banao aur doston ko bulao</Text>
      </Pressable>
      <View style={[styles.joinBox, dark && { backgroundColor: '#2A1650' }]}>
        <TextInput value={roomCode} onChangeText={setRoomCode} placeholder="Adday ka code likho" placeholderTextColor="#94A3B8"
          style={{ flex: 1, minWidth: 0, padding: 11, color: theme.text, fontWeight: '900', letterSpacing: 1 }} autoCapitalize="characters" />
        <Pressable onPress={() => joinRoomOnline(roomCode)} style={styles.joinBtn}><Text style={{ fontWeight: '900', color: '#171321' }}>Adday Mein Aao</Text></Pressable>
      </View>
      <View style={styles.labelRow}><Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>Aaj Adday Par Kya Scene Hai?</Text></View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[['games', '🎮', 'Games', 'Games apne adday par, doston ko harao', '#A78BFA', 1.15, '-1.6deg', 0], ['reels', '🎬', 'Reels', 'Reels apne adday par, hansi free', '#F472B6', 1, '1deg', 6], ['youtube', '▶️', 'YouTube', 'Video apne adday par, gap shap sath', '#FB7185', 1, '1.6deg', 0]].map(([sc, icon, t, sub, c, flex, rot, ty]) => (
          <Pressable key={sc} onPress={() => setScreen(sc)} style={[styles.sectionCard, { backgroundColor: c, flex, transform: [{ rotate: rot }, { translateY: ty }] }]}>
            <View style={styles.sectionIcon}><Text style={{ fontSize: 24 }}>{icon}</Text></View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: '#171321', fontWeight: '900', fontSize: 16, marginTop: 13 }}>{t}</Text>
            <Text style={{ color: '#171321', fontSize: 10.5, fontWeight: '800', lineHeight: 15, marginTop: 4 }}>{sub}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.labelRow}>
        <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>Adda Chal Raha Hai</Text>
        <Pressable onPress={refreshLiveRooms}><Text style={{ color: '#BE185D', fontSize: 12, fontWeight: '900' }}>Sab dekho ›</Text></Pressable>
      </View>
      {liveRooms.map((r, i) => (
        <View key={r.id} style={[styles.roomCard, dark && { backgroundColor: '#2A1650' }]}>
          <FaceAvatar size={51} bg={OPEN_COLORS[i % OPEN_COLORS.length]} skin={OPEN_AVATARS[i % OPEN_AVATARS.length].skin} hair={OPEN_AVATARS[i % OPEN_AVATARS.length].hair} shirt={OPEN_AVATARS[i % OPEN_AVATARS.length].shirt} accessory={OPEN_AVATARS[i % OPEN_AVATARS.length].accessory} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontWeight: '900', fontSize: 13.5, color: theme.text }}>{r.name} <Text style={styles.liveTag}> LIVE </Text></Text>
            <Text numberOfLines={2} style={{ color: theme.sub, fontSize: 11.5, fontWeight: '700', marginTop: 3 }}>{r.members} dost · Code {r.code}</Text>
          </View>
          <Pressable onPress={() => joinRoomOnline(r.code)} style={styles.ghusBtn}><Text style={{ fontWeight: '900', fontSize: 12, color: '#052E16' }}>Ghus Jao</Text></Pressable>
        </View>
      ))}
      {!liveRooms.length && <Text style={{ color: theme.sub, fontWeight: '700' }}>Abhi koi adda chal nahi raha. Pehla adda tum lagao!</Text>}
    </ScrollView>
  );
  else if (screen === 'createAdda') body = (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: dark ? '#160B2E' : '#FFF8DC', paddingBottom: 30 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 27, fontWeight: '900', color: theme.text }}>Adda Lagao! 🎉</Text>
          <Text style={{ color: theme.sub, fontWeight: '800', marginTop: 3 }}>Apna adda banao, doston ko bulao</Text>
        </View>
        <Pressable onPress={() => setScreen('settings')} style={[styles.gear, { width: 45, height: 45, borderRadius: 23 }]}><Text style={{ fontSize: 20, color: '#171321' }}>⚙</Text></Pressable>
      </View>
      <View style={{ backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 28, padding: 18, marginTop: 16, shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 7 }}>
        <Text style={{ fontWeight: '900', fontSize: 15, color: '#171321' }}>🏠 Adda ka naam</Text>
        <TextInput value={addaName} onChangeText={setAddaName} placeholder="Cousins ka Adda" placeholderTextColor="#94A3B8" maxLength={40}
          style={{ backgroundColor: '#FFF8DC', borderWidth: 3, borderColor: '#171321', borderRadius: 18, padding: 14, fontSize: 16, fontWeight: '900', color: '#171321', marginTop: 8 }} />
        <Text style={{ color: '#555', fontWeight: '700', fontSize: 12, marginTop: 7 }}>Jo naam rakho ge, doston ko wohi dikhega</Text>
        <Text style={{ fontWeight: '900', fontSize: 15, color: '#171321', marginTop: 18 }}>🔒 Password <Text style={{ color: '#DB2777' }}>(optional)</Text></Text>
        <TextInput value={addaPass} onChangeText={setAddaPass} placeholder="Password rakho, marzi hai..." placeholderTextColor="#94A3B8" secureTextEntry maxLength={40}
          style={{ backgroundColor: '#FFF8DC', borderWidth: 3, borderColor: '#171321', borderRadius: 18, padding: 14, fontSize: 16, fontWeight: '900', color: '#171321', marginTop: 8 }} />
        <Text style={{ color: '#555', fontWeight: '700', fontSize: 12, marginTop: 7 }}>Khali choro to bina password adda banega</Text>
        <Text style={{ fontWeight: '900', fontSize: 15, color: '#171321', marginTop: 18 }}>🎟️ Adda code</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FACC15', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 13, paddingHorizontal: 16, marginTop: 8, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
          <Text style={{ flex: 1, fontSize: 25, fontWeight: '900', letterSpacing: 1, color: '#171321' }}>{addaCode}</Text>
          <Pressable onPress={() => copyCode(addaCode)} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 17 }}>⧉</Text></Pressable>
        </View>
        <Text style={{ color: '#555', fontWeight: '700', fontSize: 12, marginTop: 7 }}>Ye code doston ko do, isi se wo adday mein aayenge</Text>
        <Text style={{ fontWeight: '900', fontSize: 15, color: '#171321', marginTop: 18 }}>👥 Dost kitne aa sakte hain?</Text>
        <View style={{ flexDirection: 'row', gap: 7, marginTop: 10 }}>
          {[2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Pressable key={n} onPress={() => setAddaMax(n)}
              style={{ flex: 1, aspectRatio: 0.92, borderRadius: 15, borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', backgroundColor: addaMax === n ? '#FF4D8D' : '#fff', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}>
              <Text style={{ fontSize: 17, fontWeight: '900', color: addaMax === n ? '#fff' : '#171321' }}>{n}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Pressable disabled={busy} onPress={submitCreateAdda}
        style={{ backgroundColor: '#FF4D8D', borderWidth: 3, borderColor: '#171321', borderRadius: 24, paddingVertical: 17, alignItems: 'center', marginTop: 20, opacity: busy ? 0.6 : 1, shadowColor: '#171321', shadowOffset: { width: 6, height: 6 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 }}>
        <Text style={{ color: '#fff', fontSize: 19, fontWeight: '900' }}>{busy ? 'Adda ban raha hai…' : 'Adda Banao 🚀'}</Text>
      </Pressable>
      <Pressable onPress={() => setScreen('home')}
        style={{ backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 24, paddingVertical: 15, alignItems: 'center', marginTop: 13, shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }}>
        <Text style={{ color: '#171321', fontSize: 16, fontWeight: '900' }}>← Wapis Jao</Text>
      </Pressable>
    </ScrollView>
  );
  else if (screen === 'room') body = (() => {
    const roomPeople = roomMembers.length ? roomMembers : members;
    const hostPerson = roomPeople.find((m) => m.host) || roomPeople[0] || members[0];
    const maxP = (room && room.max_players) || 8;
    const code = (room && room.code) || roomCode || 'ADDA';
    return (
    <View style={{ flex: 1, backgroundColor: dark ? '#160B2E' : '#FFF8DC' }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.page, { paddingBottom: 8, flexGrow: 1 }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 26, fontWeight: '900', color: theme.text }}>{`${(room && room.name) || 'Apna Adda'} 🎉`}</Text>
        <Text style={{ color: theme.sub, fontWeight: '800', marginTop: 3 }}>Sab dost yahin jama hain, scene on hai!</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#FACC15', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 11, paddingHorizontal: 15, marginTop: 14, shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }}>
          <Text style={{ flex: 1, fontSize: 21, fontWeight: '900', letterSpacing: 1, color: '#171321' }}>{code}</Text>
          <Pressable onPress={() => copyCode(code)} style={{ backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 7, paddingHorizontal: 13 }}><Text style={{ fontWeight: '900', fontSize: 12.5, color: '#171321' }}>⧉ Copy</Text></Pressable>
          <Pressable onPress={() => Share.share({ message: `Apna Adda code: ${code}` }).catch(() => {})} style={{ backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 7, paddingHorizontal: 13 }}><Text style={{ fontWeight: '900', fontSize: 12.5, color: '#171321' }}>↗ Share</Text></Pressable>
        </View>
        {hostPerson && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: dark ? '#3B2566' : '#EDE9FE', borderWidth: 3, borderColor: '#171321', borderRadius: 24, paddingHorizontal: 16, paddingTop: 17, paddingBottom: 15, marginTop: 15, shadowColor: '#171321', shadowOffset: { width: 6, height: 6 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 }}>
            <Avatar person={{ ...hostPerson, host: true }} size={62} hideName />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontSize: 19, fontWeight: '900', color: theme.text }}>{hostPerson.name}</Text>
              <Text style={{ color: theme.sub, fontWeight: '800', fontSize: 12.5, marginTop: 2 }}>Adda lagane wala</Text>
            </View>
            <Text style={{ backgroundColor: '#FACC15', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 14, fontSize: 12, fontWeight: '900', color: '#171321', overflow: 'hidden' }}>HOST</Text>
          </View>
        )}
        <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, marginTop: 20 }}>{`Dost jo aa gaye hain · ${roomPeople.length}/${maxP}`}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 }}>
          {roomPeople.filter((m) => !hostPerson || m.id !== hostPerson.id).map((m) => (
            <Avatar key={m.id} person={m} size={48} nameColor={theme.text}
              onPress={() => { setProfilePerson(m); setPopup('profile'); }} />
          ))}
          {roomPeople.length < maxP && (
            <Pressable onPress={() => { refreshFriends(user); setPopup('invite'); }} style={{ alignItems: 'center', width: 62, paddingTop: 14 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderStyle: 'dashed', borderColor: theme.text, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 26, fontWeight: '900', color: '#DB2777' }}>+</Text>
              </View>
              <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '900', color: '#DB2777', marginTop: 3 }}>Dost Bulao</Text>
            </Pressable>
          )}
        </View>
        <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, marginTop: 18 }}>Ab kya scene hai?</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, flex: 1, alignItems: 'stretch' }}>
          {[['games', '🎮', 'Games', 'Sab sath khelo', '#C4B5FD'], ['reels', '📱', 'Reels', 'Reel sath sath', '#F9A8D4'], ['youtube', '▶️', 'YouTube', 'Video sath dekho', '#BAE6FD']].map(([sc, icon, t, sub, c]) => (
            <Pressable key={sc} onPress={() => setScreen(sc)}
              style={{ flex: 1, minWidth: 0, minHeight: 148, backgroundColor: c, borderWidth: 3, borderColor: '#171321', borderRadius: 24, padding: 8, alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }}>
              <Text style={{ fontSize: 36 }}>{icon}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 17, fontWeight: '900', color: '#171321', marginTop: 10 }}>{t}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{ fontSize: 10.5, fontWeight: '800', color: '#171321', marginTop: 4 }}>{sub}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={confirmLeaveAdda}
          style={{ alignSelf: 'center', backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 99, paddingVertical: 11, paddingHorizontal: 26, marginTop: 18, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
          <Text style={{ color: '#DC2626', fontSize: 14.5, fontWeight: '900' }}>🚪 Adda Choro</Text>
        </Pressable>
      </ScrollView>
      <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 }}>
        <Reaction reaction={reaction} />
        <TeamBar {...roomProps} />
      </View>
    </View>
    );
  })();
  else if (screen === 'friends') body = (
    <ScrollView contentContainerStyle={styles.page}>
      {header('Adday Walay Dost', 'Dost add karo, adday par bulao')}
      <AddFriend theme={theme} showToast={showToast} user={user} refresh={() => refreshFriends(user)} />
      {friendList.map((f) => (
        <View key={f.id} style={[styles.card, { backgroundColor: theme.card }]}>
          <Avatar person={f} size={48} nameColor={theme.text} onPress={() => { setProfilePerson(f); setPopup('profile'); }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '900', color: theme.text }}>{f.name}</Text>
            <Text style={{ color: theme.sub }}>@{f.username} · {f.status}</Text>
          </View>
          <Btn title={f.friendStatus === 'pending' ? (f.direction === 'incoming' ? 'Accept Karo' : 'Request Gayi') : 'Bulao'} color={BLUE} onPress={async () => { if (f.friendStatus === 'pending' && f.direction === 'incoming') { try { await online.addFriend(user, f.username); showToast(`${f.name} dost ban gaya`); refreshFriends(user); } catch (e) { showToast(friendlyError(e)); } } else if (f.friendStatus === 'pending') showToast('Request pehle se gayi hai, jawab ka intezar karo'); else if (room) { await inviteFriendAction(f); } else { openCreateAdda(); showToast('Pehle adda banao, phir dost ko bulao'); } }} />
        </View>
      ))}
      {!friendList.length && <Text style={{ color: theme.sub, fontWeight: '700', textAlign: 'center', marginTop: 20 }}>Abhi dost list khaali hai. Upar username likh kar dost add karo.</Text>}
    </ScrollView>
  );
  else if (screen === 'profile') body = (
    <ScrollView contentContainerStyle={styles.page}>
      {header('Mera Adda Card', 'Tumhari pehchan adday par')}
      <View style={[styles.card, { backgroundColor: theme.card, flexDirection: 'column', alignItems: 'center' }]}>
        <View style={{ width: 104, height: 104, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 51, overflow: 'hidden' }}><PersonFace person={user || {}} size={96} /></View>
          <Pressable onPress={openAvatarEdit} hitSlop={8} style={{ position: 'absolute', right: 0, bottom: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: '#FF4D8D', borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
            <Text style={{ fontSize: 15, color: '#fff', fontWeight: '900' }}>✏️</Text>
          </Pressable>
        </View>
        <Text style={{ fontWeight: '900', fontSize: 22, color: theme.text }}>{(user && user.name) || 'CH'}</Text>
        <Text style={{ color: theme.sub }}>@{(user && user.username) || 'mehman'} · Level {levelOf((user && user.points) ?? 0)}</Text>
        <View style={styles.badges}>
          <Text style={[styles.badgePill, { backgroundColor: YELLOW }]}>🪙 {(user && user.coins) ?? 0} coins</Text>
          <Text style={[styles.badgePill, { backgroundColor: BLUE }]}>🏆 {(user && user.points) ?? 0} points</Text>
          <Text style={[styles.badgePill, { backgroundColor: PINK, color: '#fff' }]}>🎮 {(user && user.won) ?? 0} games jeetay</Text>
        </View>
        <Text style={{ color: theme.text, fontWeight: '800', marginTop: 8 }}>Badges: Quiz Master · Ludo King · Reels Star</Text>
        <Text style={{ color: theme.sub, fontWeight: '700', marginTop: 6 }}>{`Naam: ${(user && user.name) || 'CH'} · Username: @${(user && user.username) || 'mehman'}`}</Text>
        <Text style={{ color: theme.sub, fontWeight: '700' }}>{`Level ${levelOf((user && user.points) ?? 0)} · ${(user && user.points) ?? 0} points · ${(user && user.coins) ?? 0} coins · ${(user && user.won) ?? 0} games jeetay`}</Text>
      </View>
      <ProfileEdit theme={theme} user={user} setUser={setUser} save={save} showToast={showToast} />
      <Btn title={user && (user.unlocked || []).includes('gallery-photo') ? '🖼️ Gallery se apni picture badlo' : '🔒 Apni gallery picture lagao · 500 coins'} color={YELLOW} onPress={openAvatarEdit} style={{ marginBottom: 10 }} />
      <Btn title="Avatar / rang badlo" color={BLUE} onPress={openAvatarEdit} style={{ marginBottom: 10 }} />
      <Btn title="Logout" color="#E53935" textColor="#fff" onPress={async () => { await leaveRoomOnline(); setUser(null); setFriendList([]); setMessages([]); save({ user: null }); setScreen('welcome'); }} />
    </ScrollView>
  );
  else if (screen === 'shop') body = (
    <ScrollView contentContainerStyle={styles.page}>
      {header('Adday Ki Dukaan', `Coins: ${(user && user.coins) ?? 0} · sirf khelnay se milte hain`)}
      <Text style={{ color: theme.sub, fontWeight: '700', marginBottom: 4 }}>Jo khareedo ge wo Mera Card ke edit mein foran add ho jayega, wahan se lagao.</Text>
      <Text style={[styles.section, { color: theme.text }]}>Avatar, coins se kholo</Text>
      <View style={styles.grid}>
        {SHOP_AVATARS.map((sa) => {
          const owned = shopAvatarOwned(user && user.unlocked, sa);
          const selected = user && !user.photo && user.avatarIndex === sa.index;
          return (
            <Pressable key={sa.itemId} onPress={() => buyShopItem(sa.itemId, sa.price, sa.name, (u) => selectAvatarEverywhere(u, sa.index))}
              style={[styles.shopCard, { backgroundColor: theme.card }, selected && { borderColor: '#F59E0B', borderWidth: 4 }]}>
              <Text style={{ fontSize: 34, lineHeight: 44, textAlign: 'center' }}>{sa.emoji}</Text>
              <Text style={{ fontWeight: '800', color: theme.text, textAlign: 'center', lineHeight: 18 }}>{sa.name}</Text>
              <Text style={{ color: theme.text, fontWeight: '700', lineHeight: 18, textAlign: 'center' }}>{selected ? '✓ Laga hua hai' : owned ? '✓ Khula hai, lagao' : `🔒 ${sa.price} coins`}</Text>
            </Pressable>
          );
        })}
        {EDIT_AVATARS.slice(6).map((a, k) => {
          const i = k + 6;
          const owned = itemUnlocked(`avatar-${i}`);
          const selected = user && !user.photo && user.avatarIndex === i;
          return (
            <Pressable key={`avatar-${i}`} onPress={() => buyShopItem(`avatar-${i}`, a.price, 'Ye avatar', (u) => selectAvatarEverywhere(u, i))}
              style={[styles.shopCard, { backgroundColor: theme.card }, selected && { borderColor: '#F59E0B', borderWidth: 4 }]}>
              <FaceAvatar size={52} bg={(user && user.color) || PURPLE} skin={a.skin} hair={a.hair} shirt={a.shirt} accessory={a.accessory} />
              <Text style={{ fontWeight: '800', color: theme.text, textAlign: 'center', lineHeight: 18, marginTop: 4 }}>Khaas Avatar {k + 1}</Text>
              <Text style={{ color: theme.text, fontWeight: '700', lineHeight: 18, textAlign: 'center' }}>{selected ? '✓ Laga hua hai' : owned ? '✓ Khula hai, lagao' : `🔒 ${a.price} coins`}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Khaas rang, coins se kholo</Text>
      <View style={styles.grid}>
        {EDIT_COLORS.slice(6).map((c, k) => {
          const i = k + 6;
          const owned = itemUnlocked(`color-${i}`);
          const selected = user && user.color === c.color;
          return (
            <Pressable key={`color-${i}`} onPress={() => buyShopItem(`color-${i}`, c.price, 'Ye khaas rang', (u) => selectAvatarEverywhere(u, u.avatarIndex || 0, c.color))}
              style={[styles.shopCard, { backgroundColor: theme.card }, selected && { borderColor: '#F59E0B', borderWidth: 4 }]}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.color, borderWidth: 3, borderColor: '#171321' }} />
              <Text style={{ fontWeight: '800', color: theme.text, textAlign: 'center', lineHeight: 18, marginTop: 4 }}>Khaas Rang {k + 1}</Text>
              <Text style={{ color: theme.text, fontWeight: '700', lineHeight: 18, textAlign: 'center' }}>{selected ? '✓ Laga hua hai' : owned ? '✓ Khula hai, lagao' : `🔒 ${c.price} coins`}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={pickGalleryPhoto} style={[styles.shopCard, { backgroundColor: theme.card, marginTop: 12, alignSelf: 'stretch' }]}>
        {user && user.photo ? <Image source={{ uri: user.photo }} style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: '#171321' }} /> : <Text style={{ fontSize: 34, lineHeight: 44 }}>🖼️</Text>}
        <Text style={{ fontWeight: '900', color: theme.text, textAlign: 'center', lineHeight: 20 }}>Apni gallery picture</Text>
        <Text style={{ color: theme.text, fontWeight: '700', lineHeight: 18 }}>{user && (user.unlocked || []).includes('gallery-photo') ? '✓ Khuli hai, picture badlo' : '🔒 500 coins'}</Text>
      </Pressable>
    </ScrollView>
  );
  else if (screen === 'settings') body = (
    <ScrollView contentContainerStyle={styles.page}>
      {header('Settings', 'Apni marzi se zuban aur rang chuno')}
      <Text style={[styles.section, { color: theme.text }]}>Zuban / Language</Text>
      <View style={styles.row}>
        <Chip title="Roman Urdu" active={lang === 'ur'} onPress={() => { setLang('ur'); save({ lang: 'ur' }); }} />
        <Chip title="English" active={lang === 'en'} onPress={() => { setLang('en'); save({ lang: 'en' }); }} />
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Theme</Text>
      <View style={styles.row}>
        <Chip title="Gehra" active={themeMode === 'dark'} onPress={() => { setThemeMode('dark'); setDark(true); save({ dark: true, themeMode: 'dark' }); }} />
        <Chip title="Halka" active={themeMode === 'light'} onPress={() => { setThemeMode('light'); setDark(false); save({ dark: false, themeMode: 'light' }); }} />
        <Chip title="Mobile Jaisa" active={themeMode === 'system'} onPress={() => { const d = Appearance.getColorScheme() !== 'light'; setThemeMode('system'); setDark(d); save({ dark: d, themeMode: 'system' }); showToast('Mobile ke hisaab se ho gaya'); }} />
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Notifications</Text>
      <View style={styles.row}>
        <Chip title={notif ? 'ON — dost adda lagaye to batao' : 'OFF'} active={notif} onPress={() => { const v = !notif; setNotif(v); save({ notif: v }); showToast(v ? 'Notifications ON' : 'Notifications OFF'); }} />
      </View>
      <Btn title="Wapis Adday Par" onPress={() => setScreen('home')} style={{ marginTop: 18 }} />
    </ScrollView>
  );
  else if (screen === 'reels') body = <Reels theme={theme} roomProps={roomProps} room={room} user={user} showToast={showToast} reaction={reaction} react={react} setPopup={setPopup} back={() => setScreen(room ? 'room' : 'home')} linkItem={reelLink} onActivity={announceActivity} />;
  else if (screen === 'youtube') body = <YouTube theme={theme} roomProps={roomProps} room={room} user={user} showToast={showToast} reaction={reaction} react={react} setPopup={setPopup} back={() => setScreen(room ? 'room' : 'home')} onActivity={announceActivity} />;
  else if (screen === 'games') body = <Games theme={theme} roomProps={roomProps} leaderboard={leaderboard} reaction={reaction} go={setScreen} back={() => setScreen(room ? 'room' : 'home')} showToast={showToast} setPopup={setPopup} />;
  else if (screen === 'ludo') body = <Ludo theme={theme} roomProps={roomProps} reaction={reaction} award={award} leave={() => { clearEnteredGame(); setScreen('games'); }} room={room} user={user} syncMembers={enteredGameSession && enteredGameSession.game === 'ludo' ? enteredMembers : roomMembers} sessionInfo={enteredGameSession && enteredGameSession.game === 'ludo' ? enteredGameSession : null} onRequestStart={requestGame} onGameFinished={clearEnteredGame} showToast={showToast} />;
  else if (screen === 'quiz') body = <Quiz theme={theme} roomProps={roomProps} reaction={reaction} award={award} leave={() => { clearEnteredGame(); setScreen('games'); }} room={room} user={user} syncMembers={enteredGameSession && enteredGameSession.game === 'quiz' ? enteredMembers : roomMembers} sessionInfo={enteredGameSession && enteredGameSession.game === 'quiz' ? enteredGameSession : null} onRequestStart={requestGame} onGameFinished={clearEnteredGame} showToast={showToast} />;
  else if (screen === 'draw') body = <Draw theme={theme} roomProps={roomProps} reaction={reaction} award={award} leave={() => { clearEnteredGame(); setScreen('games'); }} room={room} user={user} syncMembers={enteredGameSession && enteredGameSession.game === 'draw' ? enteredMembers : roomMembers} sessionInfo={enteredGameSession && enteredGameSession.game === 'draw' ? enteredGameSession : null} onRequestStart={requestGame} onGameFinished={clearEnteredGame} showToast={showToast} />;

  const mainScreens = ['home', 'friends', 'shop', 'profile'];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <View style={{ flex: 1 }}>{body}</View>
      {mainScreens.includes(screen) && bottomNav}
      {!!toast && <View style={styles.toast}><Text style={{ color: '#fff', fontWeight: '800' }}>{toast}</Text></View>}

      <Popup visible={popup === 'chat'} onClose={() => setPopup(null)} title="Adday ki Gap Shap">
        <ScrollView style={{ maxHeight: 280 }}>
          {messages.map((m, i) => (
            <View key={i} style={[styles.msg, m.from === 'Main' && { alignSelf: 'flex-end', backgroundColor: '#FBCFE8' }]}>
              <Text style={{ fontWeight: '900', fontSize: 10.5, color: '#171321' }}>{m.from}</Text><Text style={{ fontSize: 12, fontWeight: '800', lineHeight: 17, color: '#171321' }}>{m.text}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={styles.row}>
          <TextInput value={chatText} onChangeText={setChatText} placeholder="Gap shap likho" style={[styles.input, { flex: 1, minWidth: 0, borderWidth: 2.5, borderRadius: 16, fontWeight: '800' }]} />
          <Btn title="Bhejo" color="#FDE047" onPress={async () => { const t = chatText.trim(); if (!t) { showToast('Pehle message likho'); return; } setChatText(''); if (room && user && user.id) { try { const row = await online.sendMessage(user, room.id, t); setMessages((m) => m.some((x) => x.id === row.id) ? m : [...m, { id: row.id, from: 'Main', text: row.body }]); } catch (e) { setChatText(t); showToast(friendlyError(e)); } } else setMessages((m) => [...m, { from: 'Main', text: t }]); }} />
        </View>
      </Popup>
      <Popup visible={popup === 'emoji'} onClose={() => setPopup(null)} title="Reaction bhejo">
        <View style={styles.emojiGrid}>
          {EMOJIS.map((e) => (
            <Pressable key={e} onPress={() => { react(e); setPopup(null); }} style={styles.emojiBtn}><Text style={{ fontSize: 21 }}>{e}</Text></Pressable>
          ))}
        </View>
      </Popup>
      <Popup visible={popup === 'settings'} onClose={() => setPopup(null)} title="Settings">
        {[
          ['ducking', 'Voice Ducking', 'Koi bolay to reel ki awaz khud kam ho jaye'],
          ['lowData', 'Low Data Mode', 'Kam internet par halki quality, 360p'],
        ].map(([k, label, desc]) => (
          <Pressable key={k} onPress={() => setRoomSettings((r) => ({ ...r, [k]: !r[k] }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 2, borderTopColor: 'rgba(23,19,33,0.18)' }}>
            <View style={{ flex: 1 }}><Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>{label}</Text><Text style={{ fontSize: 11, fontWeight: '800', opacity: 0.75, lineHeight: 15, marginTop: 2, color: '#171321' }}>{desc}</Text></View>
            <View style={{ width: 50, height: 29, borderRadius: 99, borderWidth: 2.5, borderColor: '#000', backgroundColor: roomSettings[k] ? '#86EFAC' : '#E2E8F0', justifyContent: 'center' }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', borderWidth: 2, borderColor: '#000', marginLeft: roomSettings[k] ? 23 : 3 }} />
            </View>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 2, borderTopColor: 'rgba(23,19,33,0.18)' }}>
          <View style={{ flex: 1 }}><Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>Late Join Sync</Text><Text style={{ fontSize: 11, fontWeight: '800', opacity: 0.75, lineHeight: 15, marginTop: 2, color: '#171321' }}>Beech mein join karne wala dost khud-ba-khud wohi reel wohi time se dekhega</Text></View>
          <Text style={{ backgroundColor: '#FDE047', borderWidth: 2.5, borderColor: '#000', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 11, fontSize: 11, fontWeight: '900', color: '#171321', overflow: 'hidden' }}>Automatic</Text>
        </View>
        <Pressable onPress={() => setRoomSettings((r) => ({ ...r, autoNext: !r.autoNext }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 2, borderTopColor: 'rgba(23,19,33,0.18)' }}>
          <View style={{ flex: 1 }}><Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>Auto Next</Text><Text style={{ fontSize: 11, fontWeight: '800', opacity: 0.75, lineHeight: 15, marginTop: 2, color: '#171321' }}>Reel khatam ho to agli khud chal jaye</Text></View>
          <View style={{ width: 50, height: 29, borderRadius: 99, borderWidth: 2.5, borderColor: '#000', backgroundColor: roomSettings.autoNext ? '#86EFAC' : '#E2E8F0', justifyContent: 'center' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', borderWidth: 2, borderColor: '#000', marginLeft: roomSettings.autoNext ? 23 : 3 }} />
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 2, borderTopColor: 'rgba(23,19,33,0.18)' }}>
          <View style={{ flex: 1 }}><Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>Quality</Text><Text style={{ fontSize: 11, fontWeight: '800', opacity: 0.75, lineHeight: 15, marginTop: 2, color: '#171321' }}>Abhi HD chal rahi hai</Text></View>
          <Text style={{ backgroundColor: '#FDE047', borderWidth: 2.5, borderColor: '#000', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 11, fontSize: 11, fontWeight: '900', color: '#171321', overflow: 'hidden' }}>HD</Text>
        </View>
      </Popup>
      <Popup visible={popup === 'link'} onClose={() => setPopup(null)} title="Link se reel lagao">
        <Text style={{ fontSize: 12, fontWeight: '800', lineHeight: 19, opacity: 0.85, color: '#171321', marginBottom: 8 }}>YouTube ya Instagram ki public reel ka link paste karo. Reel queue mein lag jayegi aur poora adda sath dekhega.</Text>
        <TextInput value={linkText} onChangeText={setLinkText} placeholder="Reel ka link paste karo" autoCapitalize="none" style={[styles.input, { borderWidth: 2.5, borderRadius: 16, fontWeight: '800' }]} />
        <Btn title="Lagao" color="#FDE047" onPress={async () => { const t = linkText.trim(); if (!/^https?:\/\//i.test(t)) { showToast('Sahi link paste karo, https se shuru ho'); return; } setPopup(null); setLinkText(''); setReelLink({ url: t, nonce: Date.now() }); announceActivity('reels'); if (room && user && user.id) { try { await online.setReelsState(user, room.id, 'Mix', 'link', t); } catch (e) {} } showToast(classifyLink(t).kind === 'link' ? 'Link lag gaya, lekin ye wala app mein nahi chalta' : 'Link lag gaya, sab dost dekhenge'); }} style={{ marginTop: 10 }} />
      </Popup>
      <Popup visible={popup === 'profile'} onClose={() => setPopup(null)} title="">
        {profilePerson && (
          <View style={{ transform: [{ rotate: '-1deg' }] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 28, overflow: 'hidden' }}><PersonFace person={profilePerson} size={50} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Text numberOfLines={1} style={{ fontWeight: '900', fontSize: 16, color: '#171321' }}>{profilePerson.name}</Text>
                  {profilePerson.host && <Text style={{ backgroundColor: '#FACC15', borderWidth: 2, borderColor: '#000', borderRadius: 99, paddingVertical: 2, paddingHorizontal: 8, fontSize: 9.5, fontWeight: '900', color: '#171321', overflow: 'hidden', transform: [{ rotate: '-2deg' }] }}>HOST</Text>}
                </View>
                <Text numberOfLines={1} style={{ fontSize: 10.5, fontWeight: '800', opacity: 0.72, color: '#171321', marginTop: 2 }}>@{profilePerson.username} · Level {profilePerson.level}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              {[[profilePerson.points, 'Points', '#FEF08A'], [profilePerson.coins, 'Coins', '#FBCFE8'], [profilePerson.won, 'Jeetay', '#BFDBFE']].map(([v, label, bg]) => (
                <View key={label} style={{ flex: 1, alignItems: 'center', borderWidth: 2, borderColor: '#000', borderRadius: 13, paddingVertical: 6, paddingHorizontal: 4, backgroundColor: bg, shadowColor: '#000', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 2 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#171321' }}>{v}</Text>
                  <Text style={{ fontSize: 8.5, fontWeight: '900', opacity: 0.72, color: '#171321' }}>{label}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Popup>
      <Popup visible={popup === 'invite'} onClose={() => setPopup(null)} title="Dost ko bulao 📣">
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#555', marginBottom: 10 }}>Invite bhejo, dost ke Home par popup aayega</Text>
        <ScrollView style={{ maxHeight: 320 }}>
          {friendList.filter((f) => f.friendStatus === 'accepted').map((f) => {
            const andar = roomMembers.some((m) => m.id === f.id);
            const bheja = !!sentInvites[f.id];
            return (
              <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1.5, borderBottomColor: 'rgba(23,19,33,0.15)' }}>
                <Avatar person={f} size={46} hideName />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontWeight: '900', fontSize: 15, color: '#171321' }}>{f.name}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '800', color: '#555', marginTop: 2 }}>
                    {andar ? '🎉 Isi adday mein hai' : f.online ? '🟢 Online hai' : '⚪ Offline hai, aate hi popup milega'}
                  </Text>
                </View>
                <Pressable disabled={andar || bheja} onPress={() => inviteFriendAction(f)}
                  style={{ borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: andar ? '#E5E7EB' : bheja ? '#A7F3D0' : '#FF4D8D', opacity: andar ? 0.75 : 1 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12.5, color: andar || bheja ? '#171321' : '#fff' }}>{andar ? 'Andar hai' : bheja ? 'Bhej diya ✓' : 'Invite Bhejo'}</Text>
                </Pressable>
              </View>
            );
          })}
          {!friendList.some((f) => f.friendStatus === 'accepted') && (
            <Text style={{ color: '#555', fontWeight: '800', textAlign: 'center', paddingVertical: 14 }}>Abhi dost list khaali hai. Dost wale page se username add karo, phir yahan se bulao.</Text>
          )}
        </ScrollView>
        <Text style={{ textAlign: 'center', fontWeight: '900', color: '#555', marginTop: 14, marginBottom: 9 }}>— Ya code bhej do —</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FACC15', borderWidth: 3, borderColor: '#171321', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 15 }}>
          <Text style={{ flex: 1, fontSize: 20, fontWeight: '900', letterSpacing: 1, color: '#171321' }}>{(room && room.code) || roomCode}</Text>
          <Pressable onPress={() => copyCode((room && room.code) || roomCode)} style={{ backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 7, paddingHorizontal: 14 }}>
            <Text style={{ fontWeight: '900', fontSize: 12.5, color: '#171321' }}>⧉ Copy</Text>
          </Pressable>
        </View>
      </Popup>

      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={() => setEditOpen(false)} />
          <View style={{ backgroundColor: '#FFF8DC', borderTopWidth: 3, borderLeftWidth: 3, borderRightWidth: 3, borderColor: '#171321', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 18, maxHeight: '92%', flexShrink: 1 }}>
            <View style={{ alignSelf: 'center', width: 46, height: 5, borderRadius: 3, backgroundColor: 'rgba(23,19,33,0.25)', marginBottom: 10 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 21, fontWeight: '900', color: '#171321' }}>Avatar Badlo ✏️</Text>
              <Pressable onPress={() => setEditOpen(false)} hitSlop={8} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontWeight: '900', fontSize: 15, color: '#171321' }}>×</Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator nestedScrollEnabled
              style={{ marginTop: 12, flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#E9D5FF', borderWidth: 3, borderColor: '#171321', borderRadius: 20, padding: 12 }}>
                <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 36, overflow: 'hidden' }}>
                  {editPhotoMode && user && user.photo
                    ? <Image source={{ uri: user.photo }} style={{ width: 64, height: 64 }} />
                    : <PersonFace person={{ avatarIndex: editAvatar, color: editColor }} size={64} />}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: '900', color: '#171321' }}>{(user && user.name) || 'CH'}</Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#555', marginTop: 2 }}>Preview — aisa dikhega har jagah</Text>
                </View>
                <View style={{ backgroundColor: '#FACC15', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 8, paddingHorizontal: 12, flexShrink: 0, alignSelf: 'center' }}>
                  <Text numberOfLines={1} style={{ fontWeight: '900', color: '#171321', fontSize: 12.5, lineHeight: 18, includeFontPadding: false }}>{`🪙 ${(user && user.coins) ?? 0} coins`}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 16, fontWeight: '900', color: '#171321', marginTop: 16, marginBottom: 10 }}>Avatar Chuno · 6 open, buy kiye hue bhi yahin</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {[
                  ...OPEN_AVATARS.map((a, i) => ({ key: `face-${i}`, index: i, face: a })),
                  ...EDIT_AVATARS.slice(6).map((a, k) => ({ key: `face-${k + 6}`, index: k + 6, face: a }))
                    .filter((x) => itemUnlocked(`avatar-${x.index}`)),
                  ...SHOP_AVATARS.filter((sa) => shopAvatarOwned(user && user.unlocked, sa))
                    .map((sa) => ({ key: sa.itemId, index: sa.index, emoji: sa.emoji })),
                ].map((x) => {
                  const sel = !editPhotoMode && editAvatar === x.index;
                  return (
                    <Pressable key={x.key} onPress={() => { setEditAvatar(x.index); setEditPhotoMode(false); }} style={{ width: 52, alignItems: 'center' }}>
                      <View style={{ borderWidth: sel ? 3.5 : 2.5, borderColor: sel ? '#F59E0B' : '#171321', borderRadius: 27, padding: 1, backgroundColor: sel ? '#FEF08A' : 'transparent' }}>
                        {x.emoji
                          ? <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: editColor, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Text style={{ fontSize: 25, lineHeight: 33, textAlign: 'center' }}>{x.emoji}</Text></View>
                          : <FaceAvatar size={44} bare bg={editColor} skin={x.face.skin} hair={x.face.hair} shirt={x.face.shirt} accessory={x.face.accessory} />}
                        {sel && <View style={{ position: 'absolute', right: -3, bottom: -3, width: 19, height: 19, borderRadius: 10, backgroundColor: '#22C55E', borderWidth: 2, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 10, lineHeight: 13, fontWeight: '900' }}>✓</Text></View>}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable onPress={tapGalleryCard} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#BAE6FD', borderWidth: 3, borderColor: '#171321', borderRadius: 20, padding: 13, marginTop: 16 }}>
                <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {user && user.photo ? <Image source={{ uri: user.photo }} style={{ width: 52, height: 52 }} /> : <Text style={{ fontSize: 24 }}>🖼️</Text>}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: '#171321' }}>Apni Picture</Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#444', marginTop: 2 }}>{itemUnlocked('gallery-photo') ? 'Gallery se picture badlo, jab chaho' : 'Gallery se picture lagao, apni marzi ki'}</Text>
                </View>
                {itemUnlocked('gallery-photo')
                  ? <View style={{ backgroundColor: '#A7F3D0', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 8, paddingHorizontal: 12, flexShrink: 0 }}><Text numberOfLines={1} style={{ fontWeight: '900', color: '#171321', fontSize: 12.5, lineHeight: 18 }}>✓ Khuli hai</Text></View>
                  : <View style={{ backgroundColor: '#FACC15', borderWidth: 2.5, borderColor: '#171321', borderRadius: 18, paddingVertical: 8, paddingHorizontal: 12, flexShrink: 0, alignItems: 'center' }}><Text style={{ fontWeight: '900', color: '#171321', fontSize: 12.5, lineHeight: 17, textAlign: 'center' }}>{`🔒 ${GALLERY_PRICE} coins`}</Text></View>}
              </Pressable>
              <Text style={{ fontSize: 16, fontWeight: '900', color: '#171321', marginTop: 16, marginBottom: 10 }}>Rang Chuno · 6 open, buy kiye hue bhi yahin</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {EDIT_COLORS.map((c, i) => ({ ...c, i }))
                  .filter((c) => c.i < 6 || itemUnlocked(`color-${c.i}`))
                  .map((c) => {
                    const sel = editColor === c.color;
                    return (
                      <Pressable key={c.i} onPress={() => setEditColor(c.color)} style={{ width: 52, alignItems: 'center' }}>
                        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.color, borderWidth: sel ? 3.5 : 2.5, borderColor: sel ? '#F59E0B' : '#171321', alignItems: 'center', justifyContent: 'center' }}>
                          {sel && <View style={{ position: 'absolute', right: -3, bottom: -3, width: 19, height: 19, borderRadius: 10, backgroundColor: '#22C55E', borderWidth: 2, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 10, lineHeight: 13, fontWeight: '900' }}>✓</Text></View>}
                        </View>
                      </Pressable>
                    );
                  })}
              </View>
              <View style={{ backgroundColor: '#FEF08A', borderWidth: 2.5, borderColor: '#171321', borderRadius: 18, padding: 12, marginTop: 16 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', lineHeight: 18, color: '#171321' }}>🪙 Baqi avatar aur khaas rang Dukaan mein hain. Jo buy karo ge wo yahin edit mein add ho jayega, phir hamesha tumhara!</Text>
              </View>
              <Pressable onPress={() => { setEditOpen(false); setScreen('shop'); }} style={{ backgroundColor: '#FDE047', borderWidth: 3, borderColor: '#171321', borderRadius: 18, paddingVertical: 12, alignItems: 'center', marginTop: 12 }}>
                <Text style={{ fontWeight: '900', fontSize: 14, lineHeight: 18, color: '#171321' }}>🛍️ Dukaan se aur avatar / rang lo</Text>
              </Pressable>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Pressable onPress={() => setEditOpen(false)} style={{ flex: 1, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 18, paddingVertical: 14, alignItems: 'center' }}>
                <Text style={{ fontWeight: '900', fontSize: 15, color: '#171321' }}>← Wapis</Text>
              </Pressable>
              <Pressable disabled={editBusy} onPress={saveAvatarEdit} style={{ flex: 1.4, backgroundColor: '#FF4D8D', borderWidth: 3, borderColor: '#171321', borderRadius: 18, paddingVertical: 14, alignItems: 'center', opacity: editBusy ? 0.6 : 1 }}>
                <Text style={{ fontWeight: '900', fontSize: 15, lineHeight: 19, color: '#fff' }}>{editBusy ? 'Save ho raha hai…' : 'Save Karo ✓'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!unlockTarget} transparent animationType="fade" onRequestClose={() => setUnlockTarget(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
          {unlockTarget && (
            <View style={{ alignSelf: 'stretch', backgroundColor: '#FFF8DC', borderWidth: 3, borderColor: '#171321', borderRadius: 28, padding: 20, paddingTop: 34, alignItems: 'center', shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 8 }}>
              <View style={{ position: 'absolute', top: -27, width: 54, height: 54, borderRadius: 27, backgroundColor: '#FACC15', borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24 }}>🔒</Text>
              </View>
              {unlockTarget.kind === 'avatar' && (
                <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 36, overflow: 'hidden', marginBottom: 10 }}>
                  <FaceAvatar size={64} bare bg={editColor} skin={faceOf(unlockTarget.index).skin} hair={faceOf(unlockTarget.index).hair} shirt={faceOf(unlockTarget.index).shirt} accessory={faceOf(unlockTarget.index).accessory} />
                </View>
              )}
              {unlockTarget.kind === 'color' && (
                <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: EDIT_COLORS[unlockTarget.index].color, borderWidth: 3, borderColor: '#171321', marginBottom: 10 }} />
              )}
              <Text style={{ fontSize: 20, fontWeight: '900', color: '#171321', textAlign: 'center' }}>
                {unlockTarget.kind === 'gallery' ? 'Apni picture lagani hai?' : `${unlockTarget.label} unlock karna hai?`}
              </Text>
              <Text style={{ color: '#555', fontWeight: '700', fontSize: 12.5, lineHeight: 19, textAlign: 'center', marginTop: 8 }}>
                {unlockTarget.kind === 'gallery'
                  ? 'Gallery se apni marzi ki picture profile par lagao. Ye feature coins se unlock hoga, phir jab chaho picture badal sakte ho.'
                  : 'Coins se unlock karo, phir ye hamesha tumhara hai, jab chaho lagao.'}
              </Text>
              <View style={{ alignSelf: 'stretch', backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', borderRadius: 18, padding: 13, marginTop: 14, alignItems: 'center' }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#171321' }}>{`🪙 ${unlockTarget.price} coins mein unlock`}</Text>
                {(user && (user.coins || 0) >= unlockTarget.price)
                  ? <Text style={{ color: '#15803D', fontWeight: '800', fontSize: 12, marginTop: 4 }}>{`Tumhare paas ${user.coins} coins hain, ho jayega ✓`}</Text>
                  : <Text style={{ color: '#B45309', fontWeight: '800', fontSize: 12, marginTop: 4, textAlign: 'center' }}>{`Tumhare paas abhi ${(user && user.coins) || 0} coins hain — ${unlockTarget.price - ((user && user.coins) || 0)} aur chahiye, game khelo aur kamao!`}</Text>}
              </View>
              <Pressable disabled={editBusy} onPress={confirmUnlock} style={{ alignSelf: 'stretch', backgroundColor: '#FF4D8D', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 15, alignItems: 'center', marginTop: 16, opacity: editBusy ? 0.6 : 1 }}>
                <Text style={{ color: '#fff', fontSize: 15.5, fontWeight: '900' }}>{editBusy ? 'Save ho raha hai…' : `${unlockTarget.price} Coins Se Unlock Karo`}</Text>
              </Pressable>
              <Pressable onPress={() => setUnlockTarget(null)} style={{ alignSelf: 'stretch', backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 13, alignItems: 'center', marginTop: 11 }}>
                <Text style={{ color: '#171321', fontSize: 15, fontWeight: '900' }}>Abhi Nahi</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      <Modal visible={!!joinPass} transparent animationType="fade" onRequestClose={() => setJoinPass(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
          <View style={{ alignSelf: 'stretch', backgroundColor: '#FFF8DC', borderWidth: 3, borderColor: '#171321', borderRadius: 28, padding: 20, paddingTop: 30, alignItems: 'center', shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 8 }}>
            <View style={{ position: 'absolute', top: -27, width: 54, height: 54, borderRadius: 27, backgroundColor: '#FACC15', borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 24 }}>🔐</Text>
            </View>
            <Text style={{ fontSize: 21, fontWeight: '900', color: '#171321', textAlign: 'center' }}>Is Adday par password hai</Text>
            <Text numberOfLines={1} style={{ color: '#555', fontWeight: '900', marginTop: 6 }}>{joinPass && joinPass.name}</Text>
            <Text style={{ backgroundColor: '#BAE6FD', borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 16, fontWeight: '900', letterSpacing: 1, color: '#171321', overflow: 'hidden', marginTop: 10 }}>{joinPass && joinPass.code}</Text>
            <Text style={{ alignSelf: 'flex-start', fontWeight: '900', color: '#171321', marginTop: 18 }}>Password likho</Text>
            <TextInput value={joinPassText} onChangeText={setJoinPassText} placeholder="••••••" placeholderTextColor="#94A3B8" secureTextEntry autoFocus
              style={{ alignSelf: 'stretch', backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 18, padding: 14, fontSize: 16, fontWeight: '900', color: '#171321', marginTop: 8 }} />
            <Pressable disabled={busy} onPress={submitJoinPassword}
              style={{ alignSelf: 'stretch', backgroundColor: '#FF4D8D', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 15, alignItems: 'center', marginTop: 16, opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900' }}>Adday Mein Aao 🚀</Text>
            </Pressable>
            <Pressable onPress={() => { setJoinPass(null); setJoinPassText(''); }}
              style={{ alignSelf: 'stretch', backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 13, alignItems: 'center', marginTop: 11 }}>
              <Text style={{ color: '#171321', fontSize: 15, fontWeight: '900' }}>← Wapis</Text>
            </Pressable>
            <Text style={{ color: '#555', fontWeight: '700', fontSize: 11.5, lineHeight: 17, textAlign: 'center', marginTop: 14 }}>Password sahi hua to seedha adday mein entry. Bina password walay adday mein code dalte hi seedha andar, koi password nahi manga jata.</Text>
          </View>
        </View>
      </Modal>

      {/* Game request popup: jahan bhi ho adday mein, chota popup aayega */}
      <Modal visible={gameInviteVisible} transparent animationType="fade" onRequestClose={() => respondGame(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
          {gameSession && (
            <View style={{ alignSelf: 'stretch', backgroundColor: '#FFF8DC', borderWidth: 3, borderColor: '#171321', borderRadius: 26, padding: 18, shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ borderWidth: 3, borderColor: '#171321', borderRadius: 30, overflow: 'hidden' }}>
                  <PersonFace person={gameCreator || {}} size={54} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: '#171321', lineHeight: 22 }}>
                    {`${(gameCreator && gameCreator.name) || 'Dost'} ne ${GAME_LABEL[gameSession.game] || gameSession.game} khelne bulaya hai`}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#555', marginTop: 3, lineHeight: 17 }}>{gameSetupText(gameSession)}</Text>
                </View>
              </View>
              <Btn title={gameBusy ? 'Aik second…' : 'Aao, khelte hain'} color={PINK} textColor="#fff"
                onPress={() => respondGame(true)} style={{ marginTop: 16 }} />
              <Btn title="Abhi Nahi" color="#fff" onPress={() => respondGame(false)} style={{ marginTop: 10 }} />
            </View>
          )}
        </View>
      </Modal>

      {/* Waiting lobby: kon aa gaya, kon reh gaya/decline — live. Koi bhi
          accepted player Start dabaye, phir 3-2-1 countdown sab ke liye. */}
      <Modal visible={lobbyVisible} transparent animationType="fade" onRequestClose={() => {}}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
          {gameSession && (
            <View style={{ alignSelf: 'stretch', backgroundColor: '#FFF8DC', borderWidth: 3, borderColor: '#171321', borderRadius: 28, padding: 20, shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 8 }}>
              {gameSession.status === 'started' ? (
                <View style={{ alignItems: 'center', paddingVertical: 18 }}>
                  <Text style={{ fontSize: 76, fontWeight: '900', color: '#DB2777', lineHeight: 86 }}>{countdownSec > 0 ? countdownSec : '🚀'}</Text>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: '#171321', textAlign: 'center' }}>
                    {`${GAME_LABEL[gameSession.game] || gameSession.game} shuru ho raha hai!`}
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#555', marginTop: 6, textAlign: 'center' }}>Sab ek sath game mein ja rahe hain…</Text>
                </View>
              ) : (
                <>
                  <Text style={{ fontSize: 21, fontWeight: '900', color: '#171321', textAlign: 'center' }}>
                    {`🎮 ${GAME_LABEL[gameSession.game] || gameSession.game}`}
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#555', marginTop: 5, textAlign: 'center', lineHeight: 18 }}>{gameSetupText(gameSession)}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#171321', marginTop: 12, textAlign: 'center' }}>Waiting lobby · jo accept karega yahin aayega</Text>
                  <ScrollView style={{ maxHeight: 260, marginTop: 10 }}>
                    {(gameSession.participants || []).map((x) => (
                      <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', borderRadius: 18, paddingVertical: 8, paddingHorizontal: 11, marginBottom: 8 }}>
                        <View style={{ borderWidth: 2.5, borderColor: '#171321', borderRadius: 22, overflow: 'hidden' }}>
                          <PersonFace person={x} size={38} />
                        </View>
                        <Text numberOfLines={1} style={{ flex: 1, fontWeight: '900', fontSize: 14, color: '#171321' }}>
                          {x.name}{x.id === gameSession.createdBy ? ' · bulane wala' : ''}{user && x.id === user.id ? ' (tum)' : ''}
                        </Text>
                        <Text style={{
                          fontWeight: '900', fontSize: 11, color: '#171321', overflow: 'hidden',
                          borderWidth: 2, borderColor: '#171321', borderRadius: 99,
                          paddingVertical: 4, paddingHorizontal: 9,
                          backgroundColor: x.sessionStatus === 'accepted' ? '#A7F3D0' : x.sessionStatus === 'declined' ? '#FECACA' : '#FDE047',
                        }}>
                          {x.sessionStatus === 'accepted' ? 'Aa gaya ✓' : x.sessionStatus === 'declined' ? 'Abhi nahi aaya' : 'Intezar…'}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#555', textAlign: 'center', marginTop: 2 }}>
                    {gameAccepted.length < 2
                      ? 'Kam az kam 2 dost lobby mein hon tab game lagegi'
                      : `${gameAccepted.length} dost aa gaye hain — koi bhi Start daba sakta hai!`}
                  </Text>
                  <Btn title={gameBusy ? 'Aik second…' : 'Game Lagao 🚀'} color={gameAccepted.length < 2 ? '#CBD5E1' : PINK}
                    textColor={gameAccepted.length < 2 ? '#475569' : '#fff'}
                    onPress={startGameFromLobby} style={{ marginTop: 14 }} />
                  <Btn title={user && gameSession.createdBy === user.id ? 'Request Wapis Lo' : 'Lobby Choro'}
                    color="#fff" onPress={leaveGameLobby} style={{ marginTop: 10 }} />
                </>
              )}
            </View>
          )}
        </View>
      </Modal>

      <Modal visible={screen === 'home' && invites.length > 0 && !joinPass && !popup} transparent animationType="fade" onRequestClose={() => invites[0] && respondInvite(invites[0], false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
          {invites[0] && (
            <View style={{ alignSelf: 'stretch', backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 26, padding: 18, shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 8 }}>
              <Pressable onPress={() => respondInvite(invites[0], false)} style={{ position: 'absolute', top: 12, right: 12, width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, borderColor: '#171321', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}>
                <Text style={{ fontWeight: '900', color: '#171321' }}>×</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 34 }}>
                <Avatar person={{ ...invites[0].from, host: true }} size={54} hideName />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: '#171321', lineHeight: 23 }}>{`${invites[0].from.name} ne tumhein bulaya hai! 📣`}</Text>
                  <Text numberOfLines={2} style={{ color: '#555', fontWeight: '800', fontSize: 12.5, marginTop: 3 }}>{`${invites[0].room_name} · ${invites[0].members} dost andar hain`}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <Pressable disabled={busy} onPress={() => respondInvite(invites[0], true)}
                  style={{ flex: 1.2, backgroundColor: '#FF4D8D', borderWidth: 3, borderColor: '#171321', borderRadius: 18, paddingVertical: 13, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14.5 }}>Adday Mein Aao</Text>
                </Pressable>
                <Pressable onPress={() => respondInvite(invites[0], false)}
                  style={{ flex: 1, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 18, paddingVertical: 13, alignItems: 'center' }}>
                  <Text style={{ color: '#171321', fontWeight: '900', fontSize: 14.5 }}>Abhi Nahi</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function AddFriend({ theme, showToast, user, refresh }) {
  const [name, setName] = useState('');
  return (
    <View style={styles.row}>
      <TextInput value={name} onChangeText={setName} placeholder="Username se dost add karo" placeholderTextColor="#888"
        style={[styles.input, { flex: 1, backgroundColor: theme.input, color: theme.text }]} autoCapitalize="none" />
      <Btn title="Add Karo" onPress={async () => {
        const n = name.trim().replace(/^@/, '').toLowerCase();
        if (!/^[a-z0-9._]{3,}$/.test(n)) { showToast('Sahi username likho'); return; }
        if (!user || !user.id) { showToast('Pehle account banao'); return; }
        try {
          const r = await online.addFriend(user, n);
          showToast(r.status === 'accepted' ? `@${n} dost ban gaya` : `@${n} ko request bhej di`);
          setName(''); if (refresh) refresh();
        } catch (e) { showToast(friendlyError(e)); }
      }} />
    </View>
  );
}
function Welcome({ go, theme }) {
  return (
    <ScrollView contentContainerStyle={[styles.page, { alignItems: 'center', paddingTop: 48 }]}>
      <Logo size={110} />
      <Text style={[styles.bigTitle, { color: theme.text }]}>Apna Adda</Text>
      <Text style={{ color: theme.sub, fontWeight: '700', textAlign: 'center' }}>Apne Adday par khush aamdeed!{'\n'}Games, Reels aur Video doston ke sath, voice aur gap shap har jagah.</Text>
      <Text style={{ color: theme.sub, textAlign: 'center', marginVertical: 12 }}>Online adda hai: account, dost aur room sab asal mein sync honge.</Text>
      <Btn title="Adday Ka Card Banao" onPress={() => go('signup')} style={{ alignSelf: 'stretch', marginBottom: 10 }} />
      <Btn title="Wapis Adday Par Aao (Login)" color={BLUE} onPress={() => go('login')} style={{ alignSelf: 'stretch', marginBottom: 10 }} />
      <Btn title="Mehman Ban Kar Aao" color={PINK} textColor="#fff" onPress={() => go('guest')} style={{ alignSelf: 'stretch' }} />
    </ScrollView>
  );
}
function Signup({ theme, done, back }) {
  const [name, setName] = useState(''); const [username, setUsername] = useState('');
  const [pin, setPin] = useState(''); const [avatarIdx, setAvatarIdx] = useState(0); const [color, setColor] = useState(COLORS6[0]);
  const [gender, setGender] = useState(null); // lazmi: Larka / Larki
  const uname = username.trim().toLowerCase();
  const [takenOnline, setTakenOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!/^[a-z0-9._]{3,20}$/.test(uname)) { setTakenOnline(false); return; }
    const t = setTimeout(() => { online.usernameAvailable(uname).then((ok) => setTakenOnline(!ok)).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, [uname]);
  const taken = TAKEN.includes(uname) || takenOnline;
  const valid = name.trim() && uname.length >= 3 && !taken && /^[a-z0-9._]+$/.test(uname) && pin.length === 4 && !!gender;
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>Adday Ka Card Banao</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Apna naam" placeholderTextColor="#888" style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      <TextInput value={username} onChangeText={setUsername} placeholder="Username (sab se alag)" placeholderTextColor="#888" autoCapitalize="none" style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      {!!uname && (taken
        ? <Text style={{ color: '#E53935', fontWeight: '800' }}>Ye naam adday par pehle se hai, koi doosra rakho. Masalan: {uname}786, {uname}_pk, {uname}123</Text>
        : !/^[a-z0-9._]{3,}$/.test(uname)
          ? <Text style={{ color: '#E53935', fontWeight: '800' }}>Username kam az kam 3 harf ka ho, sirf English harf, number, dot ya underscore.</Text>
          : <Text style={{ color: '#2E7D32', fontWeight: '800' }}>Ye username khaali hai, le lo!</Text>)}
      <TextInput value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))} placeholder="4 hindsay ka PIN" placeholderTextColor="#888" keyboardType="number-pad" secureTextEntry style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      <Text style={[styles.section, { color: theme.text }]}>Tum Larka ho ya Larki?</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[['larka', '👦', 'Larka', 'Bhai keh kar bulayenge', '#BAE6FD'], ['larki', '👧', 'Larki', 'Behan keh kar bulayenge', '#F9A8D4']].map(([g, icon, label, sub, bg]) => (
          <Pressable key={g} onPress={() => setGender(g)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8, borderRadius: 22, borderWidth: 3, borderColor: '#171321', backgroundColor: gender === g ? bg : theme.input, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: gender === g ? 1 : 0, shadowRadius: 0, elevation: gender === g ? 4 : 0, transform: [{ rotate: gender === g ? '-1deg' : '0deg' }] }}>
            <Text style={{ fontSize: 34, lineHeight: 42 }}>{icon}</Text>
            <Text style={{ fontWeight: '900', fontSize: 16, color: gender === g ? '#171321' : theme.text }}>{label}{gender === g ? ' ✓' : ''}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontWeight: '800', fontSize: 10.5, marginTop: 3, color: gender === g ? '#171321' : theme.sub }}>{sub}</Text>
          </Pressable>
        ))}
      </View>
      {!gender && <Text style={{ color: '#E53935', fontWeight: '800', marginTop: 7 }}>Pehle batao, Larka ho ya Larki?</Text>}
      <Text style={[styles.section, { color: theme.text }]}>Avatar chuno · sirf 6 open hain</Text>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {OPEN_AVATARS.map((a, i) => (
          <Pressable key={i} onPress={() => setAvatarIdx(i)}
            style={{ borderRadius: 34, borderWidth: avatarIdx === i ? 4 : 3, borderColor: avatarIdx === i ? '#F59E0B' : '#171321', padding: 2, backgroundColor: '#fff' }}>
            <FaceAvatar size={54} bare bg={color} skin={a.skin} hair={a.hair} shirt={a.shirt} accessory={a.accessory} />
            {avatarIdx === i && <Text style={{ position: 'absolute', right: -3, bottom: -3, width: 22, height: 22, borderRadius: 11, backgroundColor: '#35C759', borderWidth: 2.5, borderColor: '#171321', color: '#fff', fontSize: 12, fontWeight: '900', textAlign: 'center', lineHeight: 18, overflow: 'hidden' }}>✓</Text>}
          </Pressable>
        ))}
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Rang chuno · sirf 6 open hain</Text>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {OPEN_COLORS.map((c) => (
          <Pressable key={c} onPress={() => setColor(c)}
            style={[styles.colorPick, { backgroundColor: c, alignItems: 'center', justifyContent: 'center' }, color === c && { borderWidth: 4, borderColor: '#F59E0B' }]}>
            {color === c && <Text style={{ color: '#fff', fontSize: 17, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 }}>✓</Text>}
          </Pressable>
        ))}
      </View>
      <Text style={{ color: theme.sub, fontWeight: '800', fontSize: 12, marginTop: 4 }}>Baqi avatar aur rang Dukaan se coins se khulenge</Text>
      <Btn title={busy ? 'Card ban raha hai…' : 'Card Banao, Adday Par Aao'} onPress={async () => {
        if (!valid) { showAlert('Ruko!', 'Naam, khaali username, 4 hindsay ka PIN aur Larka/Larki chahiye.'); return; }
        setBusy(true);
        try { done(await online.signup({ name: name.trim(), username: uname, pin, avatarIndex: avatarIdx, color, gender })); }
        catch (e) { showAlert('Ruko!', friendlyError(e)); } finally { setBusy(false); }
      }} style={{ marginTop: 16 }} />
      <Btn title="Wapis" color="#ccc" onPress={back} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}
function Login({ theme, done, back }) {
  const [username, setUsername] = useState(''); const [pin, setPin] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>Wapis Adday Par Aao</Text>
      <TextInput value={username} onChangeText={setUsername} placeholder="Username" placeholderTextColor="#888" autoCapitalize="none" style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      <TextInput value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))} placeholder="4 hindsay ka PIN" placeholderTextColor="#888" keyboardType="number-pad" secureTextEntry style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      <Btn title={busy ? 'Login ho raha hai…' : 'Login Karo'} color={BLUE} onPress={async () => {
        const uname = username.trim().toLowerCase();
        if (!uname || pin.length !== 4) { showAlert('Ruko!', 'Username aur 4 hindsay ka PIN likho.'); return; }
        setBusy(true);
        try { done(await online.login({ username: uname, pin })); }
        catch (e) { showAlert('Ruko!', friendlyError(e)); } finally { setBusy(false); }
      }} style={{ marginTop: 14 }} />
      <Btn title="Wapis" color="#ccc" onPress={back} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}
function Guest({ theme, done, back }) {
  const [name, setName] = useState(''); const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>Mehman Ban Kar Aao</Text>
      <Text style={{ color: theme.sub }}>Mehman ke points/coins save nahi honge.</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Apna naam" placeholderTextColor="#888" style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      <TextInput value={code} onChangeText={setCode} placeholder="Room code (agar hai)" placeholderTextColor="#888" autoCapitalize="characters" style={[styles.input, { backgroundColor: theme.input, color: theme.text }]} />
      <Btn title={busy ? 'Aa rahe ho…' : 'Adday Mein Ghus Jao'} color={PINK} textColor="#fff" onPress={async () => {
        if (!name.trim()) { showAlert('Naam likho'); return; }
        setBusy(true);
        try { const u = await online.guest(name.trim()); done({ ...u, roomCode: code.trim().toUpperCase() }); }
        catch (e) { showAlert('Ruko!', friendlyError(e)); } finally { setBusy(false); }
      }} style={{ marginTop: 14 }} />
      <Btn title="Wapis" color="#ccc" onPress={back} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}

function RoomHeader({ title, sub, back, setPopup, darkText }) {
  const col = darkText ? '#171321' : '#fff';
  return (
    <View style={[styles.header, { alignItems: 'flex-start', marginBottom: 0 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{ fontSize: 19, fontWeight: '900', letterSpacing: -0.4, color: col, textShadowColor: darkText ? 'transparent' : 'rgba(0,0,0,0.35)', textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 }}>{title}</Text>
        <Text numberOfLines={1} style={{ color: col, opacity: 0.92, fontWeight: '800', fontSize: 11.5, marginTop: 3 }}>{sub}</Text>
      </View>
      <Pressable onPress={() => setPopup('settings')} style={[styles.gear, { flexShrink: 0 }]}><Text style={{ fontSize: 20, color: '#171321' }}>⚙</Text></Pressable>
    </View>
  );
}
function Reels({ roomProps, reaction, react, setPopup, back, room, user, linkItem, onActivity }) {
  const [cat, setCat] = useState('Mix');
  const [idx, setIdx] = useState(0);
  const [liked, setLiked] = useState(false);
  const [stars, setStars] = useState(0);
  const [link, setLink] = useState(null); // {url} pasted link, team-wide
  const [muted, setMuted] = useState(Platform.OS === 'web'); // web autoplay needs mute first
  const [soundNonce, setSoundNonce] = useState(0);
  const soundAtRef = useRef(0);
  const wakeSound = () => { setMuted(false); const now = Date.now(); if (now - soundAtRef.current > 600) { soundAtRef.current = now; setSoundNonce((n) => n + 1); } };
  const [startAt, setStartAt] = useState(0); // late-join offset into the reel
  const [failedKey, setFailedKey] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [thumbOk, setThumbOk] = useState(true);
  const [thumbFallback, setThumbFallback] = useState(null);
  const [readyKey, setReadyKey] = useState(null);
  const [holdHide, setHoldHide] = useState(false); // press-hold par UI hide, release par wapis
  const holdTimerRef = useRef(null);
  const holdStart = () => { clearTimeout(holdTimerRef.current); holdTimerRef.current = setTimeout(() => setHoldHide(true), 350); };
  const holdEnd = () => { clearTimeout(holdTimerRef.current); setHoldHide(false); };
  // Fresh Shorts feed har open/category par (poora YouTube), catalog sirf fallback.
  const [feedItems, setFeedItems] = useState(() => shuffleArr(REELS));
  const feedMetaRef = useRef({ continuation: null, source: null, query: null });
  const loadingMoreRef = useRef(false);
  const catalogPool = cat === 'Mix' ? REELS : REELS.filter((r) => r.cats.includes(cat));
  const pool = feedItems.length ? feedItems : catalogPool;
  useEffect(() => {
    let alive = true;
    fetchYouTubeFeed(cat, { shorts: true }).then(async (feed) => {
      if (!alive || !feed || !feed.items.length) return;
      feedMetaRef.current = { continuation: feed.continuation, source: feed.source, query: feed.query };
      const items = await freshFirst('aa-seen-reels', feed.items);
      if (!alive) return;
      markSeen('aa-seen-reels', items.slice(0, 25));
      setFeedItems(items.map((it) => ({ ...it, cats: [cat] })));
    }).catch(() => {});
    return () => { alive = false; };
  }, [cat]);
  // Feed ke aakhir ke paas pahuncho to agli page ki reels le aao (infinite).
  useEffect(() => {
    if (idx < pool.length - 5 || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    const meta = feedMetaRef.current;
    const load = meta.query
      ? searchYouTubePage(meta.query, { shorts: true, continuation: meta.continuation, source: meta.source })
      : fetchYouTubeFeed(cat, { shorts: true });
    load.then((page) => {
      loadingMoreRef.current = false;
      if (!page || !page.items.length) return;
      feedMetaRef.current = { continuation: page.continuation, source: page.source, query: meta.query || page.query };
      setFeedItems((prev) => {
        const seen = new Set(prev.map((x) => x.videoId));
        return [...prev, ...page.items.filter((x) => !seen.has(x.videoId)).map((it) => ({ ...it, cats: [cat] }))];
      });
    }).catch(() => { loadingMoreRef.current = false; });
  }, [idx, pool.length, cat]);
  const reel = pool.length ? pool[((idx % pool.length) + pool.length) % pool.length] : REELS[0];
  const linkInfo = link ? classifyLink(link.url) : null;
  const mediaKey = link ? `link:${link.url}` : reel.id;
  useEffect(() => { setThumbOk(true); setThumbFallback(null); }, [mediaKey]);
  const prevKeyRef = useRef(mediaKey);
  useEffect(() => {
    if (prevKeyRef.current !== mediaKey) { prevKeyRef.current = mediaKey; setLiked(false); setStars(0); setFailedKey(null); setThumbOk(true); }
  }, [mediaKey]);
  // Link pasted in the popup (this device): show it here right away; the
  // popup already pushed it to reels_state for the rest of the team.
  const linkSeenRef = useRef(linkItem && linkItem.nonce);
  useEffect(() => {
    if (linkItem && linkItem.url) {
      setLink({ url: linkItem.url }); setStartAt(0);
      if (linkSeenRef.current !== linkItem.nonce) {
        linkSeenRef.current = linkItem.nonce;
        if (reelChannelRef.current && room) {
          try {
            const pr = reelChannelRef.current.send({ type: 'broadcast', event: 'reel-state', payload: { roomId: room.id, by: user && user.id, sent_at_ms: Date.now(), nonce: `${Date.now()}-${Math.random()}`, category: 'Mix', item_id: 'link', item_url: linkItem.url, position_sec: 0 } });
            if (pr && pr.catch) pr.catch(() => {});
          } catch (e) {}
        }
      }
    }
  }, [linkItem && linkItem.nonce]);
  const reelChannelRef = useRef(null);
  const reelRealtimeOkRef = useRef(false);
  const reelRemoteKeyRef = useRef('');
  const applyRemote = (st, opts = {}) => {
    if (!st) return;
    const key = st.nonce || `${st.updated_at || ''}|${st.category || ''}|${st.item_id || ''}|${st.item_url || ''}`;
    if (key && key === reelRemoteKeyRef.current) return; // poll dobara wohi row na lagaye
    reelRemoteKeyRef.current = key;
    const remoteCat = st.category && CATEGORIES.includes(st.category) ? st.category : 'Mix';
    // Timestamp compensation: broadcast pohanchne mein jitna time laga,
    // reel utna aage se shuru ho taake sab ek hi jagah par hon.
    const elapsed = opts.broadcast && st.sent_at_ms
      ? Math.max(0, st.position_sec || 0) + Math.min(5, Math.max(0, (Date.now() - st.sent_at_ms) / 1000))
      : st.started_at ? Math.max(0, (Date.now() - new Date(st.started_at).getTime()) / 1000) : 0;
    if (st.item_url && st.item_url.startsWith('aa:')) {
      const item = REELS.find((r) => r.id === st.item_url.slice(3));
      if (item) {
        const remotePool = remoteCat === 'Mix' ? REELS : REELS.filter((r) => r.cats.includes(remoteCat));
        const pos = remotePool.findIndex((r) => r.id === item.id);
        setCat(pos >= 0 ? remoteCat : 'Mix');
        setIdx(pos >= 0 ? pos : REELS.findIndex((r) => r.id === item.id));
        setLink(null);
        setStartAt(item.kind === 'youtube' && item.durSec ? elapsed % item.durSec : elapsed);
        return;
      }
    }
    if (st.item_url && /^https?:\/\//i.test(st.item_url)) {
      const vid = parseYouTubeId(st.item_url);
      const pos = vid ? pool.findIndex((r) => r.videoId === vid) : -1;
      if (pos >= 0) { setCat(remoteCat); setIdx(pos); setLink(null); }
      else {
        setCat(remoteCat); setLink({ url: st.item_url });
        if (vid) fetchYouTubeMeta(vid).then((m) => { if (m) setLink((l) => (l && l.url === st.item_url ? { ...l, title: m.title, by: m.channel } : l)); }).catch(() => {});
      }
      setStartAt(elapsed % 60);
      return;
    }
    const n = parseInt(st.item_id, 10);
    if (!Number.isNaN(n)) { setCat(remoteCat); setIdx(n); setLink(null); setStartAt(elapsed); }
  };
  useEffect(() => {
    if (!room) return undefined;
    let alive = true;
    let timer = null;
    online.reelsState(room.id).then((st) => { if (alive) applyRemote(st); }).catch(() => {}); // late join
    const ch = supabase.channel('reels-' + room.id, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'reel-state' }, ({ payload }) => {
        if (payload && payload.roomId === room.id && (!user || payload.by !== user.id)) {
          applyRemote(payload, { broadcast: true }); // foran, DB ka intezar nahi
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reels_state', filter: `room_id=eq.${room.id}` },
        (payload) => { if (!user || payload.new.updated_by !== user.id) applyRemote(payload.new); })
      .subscribe((status) => { reelRealtimeOkRef.current = status === 'SUBSCRIBED'; });
    reelChannelRef.current = ch;
    const loop = async () => {
      if (!alive) return;
      try {
        const st = await online.reelsState(room.id);
        if (alive && st && (!user || st.updated_by !== user.id)) applyRemote(st);
      } catch (e) {}
      if (alive) timer = setTimeout(loop, reelRealtimeOkRef.current ? 3000 : 700);
    };
    timer = setTimeout(loop, 700); // polling sirf backup, channel toota to tez
    return () => { alive = false; if (timer) clearTimeout(timer); reelChannelRef.current = null; supabase.removeChannel(ch); };
  }, [room && room.id]);
  const broadcastReel = (payload) => {
    const ch = reelChannelRef.current;
    if (!ch || !room) return;
    try {
      const pr = ch.send({ type: 'broadcast', event: 'reel-state', payload: { roomId: room.id, by: user && user.id, sent_at_ms: Date.now(), nonce: `${Date.now()}-${Math.random()}`, ...payload } });
      if (pr && pr.catch) pr.catch(() => {});
    } catch (e) {}
  };
  const pushReel = (c, i, item) => {
    if (onActivity) onActivity('reels');
    const url = item && item.videoId ? `https://www.youtube.com/shorts/${item.videoId}` : null;
    broadcastReel({ category: c, item_id: String(i), item_url: url, position_sec: 0 });
    if (room && user && user.id) online.setReelsState(user, room.id, c, String(i), url).catch(() => {});
  };
  const goTo = (c, i) => { wakeSound();
    const p = c === cat ? pool : shuffleArr(c === 'Mix' ? REELS : REELS.filter((r) => r.cats.includes(c)));
    if (c !== cat) setFeedItems(p);
    const item = p.length ? p[((i % p.length) + p.length) % p.length] : REELS[0];
    setCat(c); setIdx(i); setLink(null); setStartAt(0);
    pushReel(c, i, item);
  };
  const next = () => goTo(cat, idx + 1);
  const nextLocal = () => { setLink(null); setIdx(idx + 1); setStartAt(0); };
  const prev = () => goTo(cat, idx - 1);
  const nextRef = useRef(next); nextRef.current = next;
  const prevRef = useRef(prev); prevRef.current = prev;
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => Math.abs(g.dy) > 24 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
    onPanResponderRelease: (e, g) => { if (g.dy < -45) nextRef.current(); else if (g.dy > 45) prevRef.current(); },
  })).current;
  // CH: har reel chalni chahiye, skip solution nahi. Saaray source fail
  // hon to wohi reel dobara try karo (player khud source chain chalata
  // hai), Next sirf user khud dabaye to.
  const retrySameReel = () => { setFailedKey(null); setReadyKey(null); setThumbOk(true); setRetryNonce((n) => n + 1); };
  const title = link ? (link.title || 'Dost ka link') : reel.title;
  const byLine = link
    ? `${link.by || 'Dost'} · Sab dost same reel dekh rahe hain. Upar swipe karo, sab ki reel badal jayegi.`
    : `${reel.by} · Sab dost same reel dekh rahe hain. Upar swipe karo, sab ki reel badal jayegi.`;
  const failed = failedKey === mediaKey;
  // Final layout (CH 2026-12-24 demo v8): dark background, left side
  // rating stars kharay, darmayan reel poori fit (upar/neeche hide nahi),
  // right side saaray button neeche rating ki line mein, reel ke upar
  // kuch nahi. Neeche sirf title + team bar, rating neeche se khatam.
  // Koi border nahi. Press-hold par dono side hide.
  return (
    <View style={{ flex: 1, backgroundColor: '#161126' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, minWidth: 0, overflow: 'hidden' }} contentContainerStyle={{ paddingLeft: 2, paddingRight: 8, paddingVertical: 4 }}>
          {CATEGORIES.map((c) => <Chip key={c} title={c} active={cat === c} onPress={() => goTo(c, 0)} style={{ marginBottom: 0 }} />)}
        </ScrollView>
        <Pressable onPress={() => setPopup('settings')} style={[styles.gear, { width: 40, height: 40, borderRadius: 20, flexShrink: 0 }]}><Text style={{ fontSize: 19, color: '#171321' }}>⚙</Text></Pressable>
      </View>
      <View {...swipe.panHandlers} onTouchStart={() => { wakeSound(); holdStart(); }} onTouchEnd={holdEnd} onTouchCancel={holdEnd} style={[styles.reelBox, { flex: 1, flexDirection: 'row', position: 'relative', backgroundColor: '#161126' }]}>
      <View pointerEvents={holdHide ? 'none' : 'auto'} style={{ width: 50, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 16, opacity: holdHide ? 0 : 1 }}>
        <Text style={{ color: '#FFD11A', fontWeight: '900', fontSize: 10.5, marginBottom: 6 }}>Rating</Text>
        {[1, 2, 3, 4, 5].map((st) => (
          <Pressable key={st} onPress={() => setStars(st)} hitSlop={6} style={{ paddingVertical: 3 }}>
            <Text style={{ fontSize: 25, lineHeight: 30, color: st <= stars ? '#FFD11A' : '#E7E2F5' }}>{st <= stars ? '★' : '☆'}</Text>
          </Pressable>
        ))}
        <Text style={{ color: '#E7E2F5', fontWeight: '800', fontSize: 9.5, textAlign: 'center', marginTop: 6 }}>{stars ? `Score ${stars}/5` : 'Kaisi lagi?'}</Text>
      </View>
      <View style={{ flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: '#161126' }}>
      {thumbOk && readyKey !== mediaKey && ((linkInfo && linkInfo.kind === 'youtube') || (!link && reel.kind === 'youtube')) && (
        <Image key={mediaKey} onError={(e) => { const id = linkInfo && linkInfo.kind === 'youtube' ? linkInfo.videoId : reel.videoId; if (!thumbFallback) setThumbFallback(id); else setThumbOk(false); }} source={{ uri: thumbFallback ? youtubeThumb(thumbFallback) : youtubeShortThumb(linkInfo && linkInfo.kind === 'youtube' ? linkInfo.videoId : reel.videoId) }} resizeMode="contain"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: 1 }} />
      )}
      {!failed && linkInfo && linkInfo.kind === 'youtube' && (
        <YouTubePlayer key={`${mediaKey}-${retryNonce}`} videoId={linkInfo.videoId} playing muted={muted} unmuteNonce={soundNonce} loop coverCrop resizeMode="cover" startAtSec={startAt} onReady={() => setReadyKey(mediaKey)} onError={() => setFailedKey(mediaKey)} />
      )}
      {!failed && linkInfo && linkInfo.kind === 'mp4' && (
        <Mp4Player key={`${mediaKey}-${retryNonce}`} uri={linkInfo.url} playing muted={muted} loop resizeMode="cover" startAtSec={startAt} onError={() => setFailedKey(mediaKey)} />
      )}
      {!failed && linkInfo && linkInfo.kind === 'instagram' && (
        <EmbedPlayer key={mediaKey} url={linkInfo.embedUrl} onError={() => setFailedKey(mediaKey)} />
      )}
      {!failed && !link && reel.kind === 'mp4' && (
        <Mp4Player key={`${mediaKey}-${retryNonce}`} uri={reel.url} playing muted={muted} loop resizeMode="cover" startAtSec={startAt} onError={() => setFailedKey(mediaKey)} />
      )}
      {!failed && !link && reel.kind === 'youtube' && (
        <YouTubePlayer key={`${mediaKey}-${retryNonce}`} videoId={reel.videoId} playing muted={muted} unmuteNonce={soundNonce} loop coverCrop resizeMode="cover" startAtSec={startAt} onReady={() => setReadyKey(mediaKey)} onError={(code) => { if ([100, 101, 150].includes(code)) nextLocal(); else setFailedKey(mediaKey); }} />
      )}
      {(failed || (linkInfo && linkInfo.kind === 'link')) && (
        <View style={{ alignItems: 'center', padding: 20 }}>
          <Text style={{ fontSize: 54 }}>{link ? '🔗' : '▶️'}</Text>
          <Text style={{ color: '#fff', fontWeight: '800', textAlign: 'center' }}>
            {failed ? 'Reel load nahi hui, dobara try karo — wohi reel chalegi' : 'Ye link app ke andar nahi chalta, YouTube / Instagram / mp4 link lagao'}
          </Text>
          {!!link && <Text style={{ color: '#D8CCFF', textAlign: 'center', marginTop: 6 }}>{link.url}</Text>}
          {failed && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Btn title="Dobara Try Karo" onPress={retrySameReel} />
              <Btn title="Next" color={BLUE} onPress={next} />
            </View>
          )}
        </View>
      )}
      {muted && (
        <Pressable onPress={() => setMuted(false)} style={{ position: 'absolute', top: 12, left: 14, zIndex: 6, opacity: holdHide ? 0 : 1, backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 2, borderColor: '#fff', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 }}>
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>🔇 Awaz on karo</Text>
        </Pressable>
      )}
      <View style={{ position: 'absolute', left: 10, bottom: 14, zIndex: 7 }}><Reaction reaction={reaction} /></View>
      </View>
      <View pointerEvents={holdHide ? 'none' : 'auto'} style={{ width: 56, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 16, gap: 5, opacity: holdHide ? 0 : 1 }}>
        {[
          [liked ? '❤️' : '🤍', String((link ? 0 : reel.likes) + (liked ? 1 : 0)), () => setLiked(!liked)],
          ['😂', 'Emojis', () => setPopup('emoji')],
          ['🔗', 'Link', () => setPopup('link')],
          ['💬', 'Chat', () => setPopup('chat')],
          ['⏭️', 'Next', next],
        ].map(([icon, label, fn]) => (
          <Pressable key={label} onPress={fn} hitSlop={8} style={{ alignItems: 'center', width: 46, paddingVertical: 2 }}>
            <Text style={{ fontSize: 24, lineHeight: 29, textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 1.5, height: 1.5 }, textShadowRadius: 3 }}>{icon}</Text>
            <Text style={styles.reelBtnText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
        <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '900', fontSize: 15, lineHeight: 19 }}>{title}</Text>
      </View>
      <View style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8 }}><TeamBar {...roomProps} /></View>
    </View>
  );
}
function YouTube({ theme, roomProps, reaction, react, setPopup, back, room, user, showToast, onActivity }) {
  const [tab, setTab] = useState('videos');
  const [cat, setCat] = useState('Sab');
  const [current, setCurrent] = useState(VIDEOS[0]);
  const [playing, setPlaying] = useState(true);
  const [posSec, setPosSec] = useState(0);
  const [durSec, setDurSec] = useState(0);
  const [startAt, setStartAt] = useState(0);
  const [seek, setSeek] = useState({ sec: 0, nonce: 0 });
  const [queue, setQueue] = useState([]);
  const [skipVoters, setSkipVoters] = useState([]);
  const [search, setSearch] = useState('');
  const [remote, setRemote] = useState(null); // online search results, if any
  const [searchNote, setSearchNote] = useState('');
  const [searching, setSearching] = useState(false);
  const [playerError, setPlayerError] = useState(false);
  const [playerNonce, setPlayerNonce] = useState(0);
  const [feed, setFeed] = useState(() => shuffleArr(VIDEOS)); // fresh feed har open par
  const [ytReady, setYtReady] = useState(false);
  const [quality, setQuality] = useState('auto'); // sirf apne phone ki quality, team sync nahi hoti
  const [qualities, setQualities] = useState(null); // available heights, null = Auto adaptive/unknown
  const [qualityOpen, setQualityOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [controlsOn, setControlsOn] = useState(true);
  const [ccOn, setCcOn] = useState(false);
  const [captions, setCaptions] = useState(null); // cues ya null
  const [fs, setFs] = useState(false);
  const [soundNonce, setSoundNonce] = useState(0);
  const wakeSound = () => setSoundNonce((n) => n + 1);
  const fsOn = fs && tab === 'player';
  useEffect(() => {
    if (fsOn) ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    else ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    if (!fsOn) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setFs(false); return true; });
    return () => { sub.remove(); ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); };
  }, [fsOn]);
  const [seekFlash, setSeekFlash] = useState(''); // '+10' / '-10'
  const tapRef = useRef({ at: 0, side: '', timer: null });
  const controlsTimer = useRef(null);
  const showControls = () => {
    setControlsOn(true);
    clearTimeout(controlsTimer.current);
    controlsTimer.current = setTimeout(() => setControlsOn(false), 3500);
  };
  useEffect(() => { showControls(); }, [current && current.videoId]);
  useEffect(() => {
    let alive = true;
    setCaptions(null);
    if (current && current.videoId) {
      resolveYouTubeCaptions(current.videoId).then((c) => { if (alive) setCaptions(c); }).catch(() => {});
    }
    return () => { alive = false; };
  }, [current && current.videoId]);
  const toggleCc = () => {
    if (!ccOn && !captions) {
      if (showToast) showToast('Is video mein caption nahi hai');
      return;
    }
    setCcOn(!ccOn);
    if (showToast) showToast(!ccOn ? 'Caption ON' : 'Caption OFF');
  };
  const captionText = ccOn && captions
    ? ((captions.find((c) => posSec >= c.start && posSec < c.end) || {}).text || '')
    : '';
  const [ytLinkText, setYtLinkText] = useState('');
  useEffect(() => {
    AsyncStorage.getItem('aa-yt-quality').then((v) => {
      if (v === 'auto') setQuality('auto'); else if (QUALITY_HEIGHTS.includes(parseInt(v, 10))) { const n = parseInt(v, 10); setQuality(n <= 360 ? 240 : n <= 600 ? 480 : n <= 900 ? 720 : 1080); }
    }).catch(() => {});
  }, []);
  const chooseQuality = (q) => {
    setQualityOpen(false);
    if (q === quality) return;
    // Wahin se chalao jahan video thi, team ko kuch nahi hoga (local hai).
    setStartAt(posRef.current);
    setYtReady(false);
    setQuality(q);
    AsyncStorage.setItem('aa-yt-quality', String(q)).catch(() => {});
    if (showToast) showToast(q === 'auto' ? 'Quality Auto ho gayi, net ke hisab se chalegi' : `Quality ${{ 240: 'Halki', 480: 'Darmiyani', 720: 'Saaf', 1080: 'Full Saaf' }[q] || 'Saaf'} ho gayi, sirf tumhare phone par`);
  };
  const feedMetaRef = useRef({ continuation: null, source: null, query: null, mode: 'feed' });
  const loadingMoreRef = useRef(false);
  const posRef = useRef(0);
  const searchSeqRef = useRef(0);
  const lastSyncRef = useRef({ pos: 0, at: Date.now(), playing: true });
  const stateRef = useRef({});
  stateRef.current = { current, playing, queue, skipVoters };
  useEffect(() => {
    if (search.trim()) return undefined;
    let alive = true;
    setFeed(shuffleArr(cat === 'Sab' ? VIDEOS : VIDEOS.filter((v) => v.cats.includes(cat))));
    fetchYouTubeFeed(cat, { shorts: cat === 'Shorts' }).then(async (f) => {
      if (!alive || !f || !f.items.length) return;
      feedMetaRef.current = { continuation: f.continuation, source: f.source, query: f.query, mode: 'feed' };
      const items = await freshFirst('aa-seen-yt', f.items);
      if (!alive) return;
      markSeen('aa-seen-yt', items.slice(0, 25));
      setFeed(items);
    }).catch(() => {});
    return () => { alive = false; };
  }, [cat]);
  const membersCount = (roomProps && roomProps.members && roomProps.members.length) || 1;
  const skipNeeded = Math.min(4, Math.max(1, membersCount));

  // youtube_state sync: video_id = real YouTube id; playing rows carry
  // started_at (server clock) + offsetSec in votes.__meta, paused rows
  // carry paused_at_seconds. Queue items keep full video info.
  const ytChannelRef = useRef(null);
  const ytRealtimeOkRef = useRef(false);
  const ytRemoteKeyRef = useRef('');
  const pushYt = (video, isPlaying, pos, q, skip) => {
    if (!room || !user || !user.id) return;
    const meta = {
      title: video.title, channel: video.channel, emoji: video.emoji,
      color: video.color, dur: video.dur, cats: video.cats,
      offsetSec: isPlaying ? Math.max(0, pos || 0) : 0, by: user.name || 'Dost',
    };
    const queueMapped = (q || stateRef.current.queue).slice(0, 50).map((v) => ({
      videoId: v.videoId, title: v.title, channel: v.channel, emoji: v.emoji,
      color: v.color, dur: v.dur, cats: v.cats, votes: v.votes || 0, voters: v.voters || [], by: v.by || 'Dost',
    }));
    const skipMapped = skip || stateRef.current.skipVoters;
    // Broadcast FORAN (play/pause/seek/video change), DB late join ke liye.
    if (ytChannelRef.current) {
      try {
        const pr = ytChannelRef.current.send({ type: 'broadcast', event: 'yt-state', payload: {
          roomId: room.id, by: user.id, sent_at_ms: Date.now(),
          nonce: `${Date.now()}-${Math.random()}`,
          video_id: video.videoId,
          paused_at_seconds: isPlaying ? null : Math.max(0, pos || 0),
          queue: queueMapped, votes: { __meta: meta }, skip_votes: skipMapped,
          updated_by: user.id,
        } });
        if (pr && pr.catch) pr.catch(() => {});
      } catch (e) {}
    }
    online.setYoutubeState(
      user, room.id, video.videoId, isPlaying ? null : Math.max(0, pos || 0),
      queueMapped, { __meta: meta }, skipMapped,
    ).catch(() => {});
  };
  const playVideo = (video, q, skip, startSec = 0) => {
    if (onActivity) onActivity('youtube');
    setPlayerError(false); setYtReady(false); setQualities(null); setControlsOn(true);
    setCurrent(video); setTab('player'); setPlaying(true);
    lastSyncRef.current = { pos: startSec, at: Date.now(), playing: true };
    posRef.current = startSec; setPosSec(startSec); setDurSec(0); setStartAt(startSec);
    setSeek((s) => ({ sec: startSec, nonce: s.nonce + 1 }));
    if (q) setQueue(q);
    setSkipVoters(skip || []);
    markSeen('aa-seen-yt', [video]);
    pushYt(video, true, startSec, q, skip || []);
  };
  // Link dalo (Reels jaisa hi option): koi bhi YouTube link, poori team sync.
  const submitYtLink = (toQueue) => {
    const text = ytLinkText.trim();
    const id = parseYouTubeId(text);
    if (!id) {
      if (showToast) showToast('Ye link to adday tak bhi nahi pahuncha 😅 Sahi YouTube link paste karo');
      return;
    }
    const startSec = parseYouTubeTimestamp(text);
    const base = { videoId: id, title: 'Dost ka YouTube link', channel: 'Link se', cats: ['Shorts'], emoji: '🔗', color: '#E53935', dur: 'Video' };
    setLinkOpen(false); setYtLinkText('');
    if (toQueue) {
      addToQueue(base);
      if (showToast) showToast('Link queue mein lag gaya, sab dost dekhenge');
    } else {
      playVideo(base, null, [], startSec);
      if (showToast) showToast('Link lag gaya, sab dost sath dekhenge');
    }
    fetchYouTubeMeta(id).then((meta) => {
      if (!meta) return;
      const v = { ...base, ...meta };
      if (toQueue) setQueue((prev) => prev.map((x) => (x.videoId === id ? { ...x, ...meta } : x)));
      else { setCurrent((c) => (c.videoId === id ? v : c)); pushYt(v, true, posRef.current); }
    }).catch(() => {});
  };
  const advanceQueue = (q) => {
    const sorted = [...(q || stateRef.current.queue)].sort((a, b) => (b.votes || 0) - (a.votes || 0));
    if (sorted.length) { playVideo(sorted[0], sorted.slice(1), []); return true; }
    // Queue khaali ho to feed ki agli video khud lag jaye, rukna nahi hai.
    const nextSug = [...(remote || []), ...feed].find((v) => v.videoId !== stateRef.current.current.videoId && v.dur !== 'Short' && !(v.durSec > 0 && v.durSec <= 180));
    if (nextSug) { playVideo(nextSug, [], []); return true; }
    return false;
  };
  useEffect(() => {
    if (!room) return undefined;
    let alive = true;
    let timer = null;
    const applyRemote = (st, opts = {}) => {
      if (!st || !st.video_id) return;
      const key = st.nonce || `${st.updated_at || ''}|${st.video_id}|${st.paused_at_seconds}`;
      if (key && key === ytRemoteKeyRef.current && !opts.force) return;
      ytRemoteKeyRef.current = key;
      const meta = (st.votes && st.votes.__meta) || {};
      const found = VIDEOS.find((x) => x.videoId === st.video_id || x.title === st.video_id);
      const video = found || {
        videoId: st.video_id, title: meta.title || 'Dost ki video',
        channel: meta.channel || 'YouTube', emoji: meta.emoji || '▶️',
        color: meta.color || '#E53935', dur: meta.dur || 'Video', cats: meta.cats || ['Shorts'],
      };
      const isPlaying = st.paused_at_seconds === null || st.paused_at_seconds === undefined;
      let pos = 0;
      if (!isPlaying) pos = Math.max(0, Number(st.paused_at_seconds) || 0);
      else if (opts.broadcast && st.sent_at_ms) {
        // Timestamp compensation: pohanchne ka time jod kar wohi jagah.
        pos = Math.max(0, (meta.offsetSec || 0)
          + Math.min(10, Math.max(0, (Date.now() - st.sent_at_ms) / 1000)));
      } else if (st.started_at) pos = Math.max(0, (meta.offsetSec || 0) + (Date.now() - new Date(st.started_at).getTime()) / 1000);
      const prev = stateRef.current;
      const videoChanged = !prev.current || prev.current.videoId !== video.videoId;
      const playChanged = prev.playing !== isPlaying;
      const posJump = Math.abs(pos - posRef.current) > 2.5;
      setCurrent(video); setPlaying(isPlaying);
      if (videoChanged) setTab('player');
      if (videoChanged || playChanged || posJump) {
        lastSyncRef.current = { pos, at: Date.now(), playing: isPlaying };
        posRef.current = pos; setPosSec(pos); setStartAt(pos);
        setSeek((s) => ({ sec: pos, nonce: s.nonce + 1 }));
      }
      if (Array.isArray(st.queue)) {
        setQueue(st.queue.map((item) => {
          const base = VIDEOS.find((x) => x.videoId === item.videoId || x.title === item.title) || {};
          return { ...base, ...item, videoId: item.videoId || base.videoId, title: item.title || base.title, channel: item.channel || base.channel, emoji: item.emoji || base.emoji || '▶️', color: item.color || base.color || '#E53935', dur: item.dur || base.dur || 'Video', votes: item.votes || 0, by: item.by || 'Dost' };
        }).filter((v) => v.videoId));
      }
      if (Array.isArray(st.skip_votes)) setSkipVoters(st.skip_votes.filter((v) => typeof v === 'string'));
    };
    online.youtubeState(room.id).then((st) => { if (alive) applyRemote(st); }).catch(() => {}); // late join
    const ch = supabase.channel('yt-' + room.id, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'yt-state' }, ({ payload }) => {
        if (payload && payload.roomId === room.id && (!user || payload.by !== user.id)) {
          applyRemote(payload, { broadcast: true });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'youtube_state', filter: `room_id=eq.${room.id}` },
        (payload) => { if (!user || payload.new.updated_by !== user.id) applyRemote(payload.new); })
      .subscribe((status) => { ytRealtimeOkRef.current = status === 'SUBSCRIBED'; });
    ytChannelRef.current = ch;
    const loop = async () => {
      if (!alive) return;
      try {
        const st = await online.youtubeState(room.id);
        if (alive && st && (!user || st.updated_by !== user.id)) applyRemote(st);
      } catch (e) {}
      if (alive) timer = setTimeout(loop, ytRealtimeOkRef.current ? 3000 : 700);
    };
    timer = setTimeout(loop, 700);
    return () => { alive = false; if (timer) clearTimeout(timer); ytChannelRef.current = null; supabase.removeChannel(ch); };
  }, [room && room.id]);

  const togglePlay = () => {
    const nextPlaying = !playing;
    if (nextPlaying && onActivity) onActivity('youtube');
    setPlaying(nextPlaying);
    lastSyncRef.current = { pos: posRef.current, at: Date.now(), playing: nextPlaying };
    pushYt(current, nextPlaying, posRef.current);
  };
  const seekTo = (sec) => {
    const target = Math.max(0, durSec > 0 ? Math.min(sec, Math.max(0, durSec - 1)) : sec);
    posRef.current = target; setPosSec(target); setStartAt(target);
    lastSyncRef.current = { pos: target, at: Date.now(), playing };
    setSeek((s) => ({ sec: target, nonce: s.nonce + 1 }));
    pushYt(current, playing, target);
  };
  const voteQueue = (video) => {
    const me = (user && user.id) || 'main';
    const existing = queue.find((v) => v.videoId === video.videoId);
    let q;
    if (!existing) {
      // Suggestion par vote = queue mein meray vote ke sath, team ko sync.
      q = [...queue, { ...video, by: (user && user.name) || 'Main', votes: 1, voters: [me] }];
    } else if ((existing.voters || []).includes(me)) {
      q = queue.map((v) => (v.videoId === video.videoId
        ? { ...v, votes: Math.max(0, (v.votes || 0) - 1), voters: (v.voters || []).filter((x) => x !== me) } : v));
    } else {
      q = queue.map((v) => (v.videoId === video.videoId
        ? { ...v, votes: (v.votes || 0) + 1, voters: [...(v.voters || []), me] } : v));
    }
    setQueue(q);
    pushYt(current, playing, posRef.current, q);
  };
  const addToQueue = (video) => {
    if (queue.some((v) => v.videoId === video.videoId)) { if (showToast) showToast('Ye video queue mein pehle se hai'); return; }
    const q = [...queue, { ...video, by: (user && user.name) || 'Main', votes: 0, voters: [] }];
    if (skipVoters.length >= skipNeeded) { advanceQueue(q); return; }
    setQueue(q);
    pushYt(current, playing, posRef.current, q);
    if (showToast) showToast('Queue mein lag gayi, vote se agli video chuno');
  };
  const skipVote = () => {
    const me = (user && user.id) || 'main';
    if (skipVoters.includes(me)) return;
    const voters = [...skipVoters, me];
    if (voters.length >= skipNeeded && queue.length) { advanceQueue(); return; }
    setSkipVoters(voters);
    pushYt(current, playing, posRef.current, queue, voters);
  };
  const runSearch = async () => {
    const text = search.trim();
    if (!text) return;
    const linkedId = parseYouTubeId(text);
    if (linkedId) {
      const base = { videoId: linkedId, title: 'Dost ka YouTube link', channel: 'Link se', cats: ['Shorts'], emoji: '🔗', color: '#E53935', dur: 'Video' };
      playVideo(base, null, [], parseYouTubeTimestamp(text));
      fetchYouTubeMeta(linkedId).then((meta) => {
        if (meta) { const v = { ...base, ...meta }; setCurrent((c) => (c.videoId === linkedId ? v : c)); pushYt(v, true, posRef.current); }
      });
      return;
    }
    setSearching(true); setSearchNote('Online search ho rahi hai…');
    const seq = (searchSeqRef.current += 1);
    const page = await searchYouTubePage(text);
    if (seq !== searchSeqRef.current) return;
    setSearching(false);
    if (page && page.items.length) {
      feedMetaRef.current = { continuation: page.continuation, source: page.source, query: text, mode: 'search' };
      setRemote(page.items);
      setSearchNote('YouTube se results aa gaye');
    } else {
      // Online fail ho to sirf milti-julti catalog videos, ghalat videos nahi
      // (cricket search par bunny nahi aayega). Kuch na mile to saaf batao.
      const terms = text.toLowerCase().split(/\s+/).filter(Boolean);
      const matches = [...VIDEOS, ...REELS].filter((v) => {
        const hay = `${v.title} ${v.channel || v.by || ''} ${(v.cats || []).join(' ')}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      }).map((v) => ({ ...v, channel: v.channel || v.by, dur: v.dur || 'Short' }));
      const seenIds = new Set();
      const uniq = matches.filter((v) => !seenIds.has(v.videoId) && seenIds.add(v.videoId));
      setRemote(uniq);
      setSearchNote(uniq.length
        ? 'Online search abhi nahi chali, app ki list se milti-julti videos dikha rahe hain.'
        : 'Is search par video nahi mili 😅 Doosra lafz try karo, ya 🔗 Link se koi bhi YouTube video laga lo.');
    }
  };
  useEffect(() => {
    const text = search.trim();
    if (!text || parseYouTubeId(text)) return undefined;
    const t = setTimeout(() => { runSearch(); }, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  const loadMore = () => {
    const meta = feedMetaRef.current;
    if (loadingMoreRef.current || !meta.query) return;
    loadingMoreRef.current = true;
    searchYouTubePage(meta.query, {
      shorts: meta.mode === 'feed' && cat === 'Shorts',
      continuation: meta.continuation, source: meta.source,
    }).then((page) => {
      loadingMoreRef.current = false;
      if (!page || !page.items.length) return;
      feedMetaRef.current = { ...meta, continuation: page.continuation, source: page.source };
      const append = (prev) => {
        const seen = new Set((prev || []).map((x) => x.videoId));
        return [...(prev || []), ...page.items.filter((x) => !seen.has(x.videoId))];
      };
      if (meta.mode === 'search') setRemote((prev) => append(prev));
      else setFeed((prev) => append(prev));
    }).catch(() => { loadingMoreRef.current = false; });
  };
  const notShort = (v) => cat === 'Shorts' || (v.dur !== 'Short' && !(v.durSec > 0 && v.durSec <= 180));
  const shown = (remote || feed).filter(notShort);
  const progressPct = durSec > 0 ? Math.min(100, (posSec / durSec) * 100) : 0;
  const barWidthRef = useRef(0);
  return (
    <View style={{ flex: 1, backgroundColor: theme && theme.bg ? theme.bg : '#FFF8DC', paddingHorizontal: 13, paddingTop: 12, paddingBottom: 8, ...(fsOn ? { backgroundColor: '#000', paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 } : null) }}>
      {!fsOn && <RoomHeader darkText title="Video apne adday par" sub={`${(roomProps.members || []).length} dost sath · HD · Gap shap sath`} back={back} setPopup={setPopup} />}
      <View style={{ display: fsOn ? 'none' : 'flex', flexDirection: 'row', gap: 7, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 21, padding: 6, marginTop: 15, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
        {[['videos', 'Videos'], ['player', 'Player']].map(([k, label]) => (
          <Pressable key={k} onPress={() => { if (k === 'player') { const s = lastSyncRef.current; const pos = s.playing ? Math.max(posRef.current, s.pos + (Date.now() - s.at) / 1000) : posRef.current; posRef.current = pos; setPosSec(pos); setStartAt(pos); } setTab(k); }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 15, backgroundColor: tab === k ? '#FDE047' : 'transparent', borderWidth: tab === k ? 2.5 : 0, borderColor: '#171321', transform: tab === k ? [{ rotate: '-1deg' }] : [] }}>
            <Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'videos' ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }} onScroll={(e) => { const n = e.nativeEvent; if (n.contentOffset.y + n.layoutMeasurement.height > n.contentSize.height - 600) loadMore(); }} scrollEventThrottle={400}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
            <TextInput value={search} onChangeText={(t) => { setSearch(t); setRemote(null); setSearchNote(''); }} placeholder="Search karo ya video ka link paste karo" placeholderTextColor="#888" style={[styles.input, { flex: 1, minWidth: 0, marginVertical: 0, borderRadius: 18, fontWeight: '800', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0 }]} autoCapitalize="none" onSubmitEditing={runSearch} returnKeyType="search" />
            <Pressable onPress={runSearch} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#F9A8D4', borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}><Text style={{ fontSize: 18 }}>{searching ? '⏳' : '🔍'}</Text></Pressable>
            <Pressable onPress={() => setLinkOpen(true)} style={{ alignItems: 'center', width: 48 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#BFDBFE', borderWidth: 3, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}><Text style={{ fontSize: 20 }}>🔗</Text></View>
              <Text style={{ fontSize: 10, fontWeight: '900', color: '#171321', marginTop: 2 }}>Link dalo</Text>
            </Pressable>
          </View>
          {!!searchNote && <Text style={{ color: '#171321', fontWeight: '700', marginVertical: 6 }}>{searchNote}</Text>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ height: 66, flexGrow: 0, overflow: 'hidden' }} contentContainerStyle={{ paddingTop: 12, paddingBottom: 8, paddingRight: 8, alignItems: 'center' }}>
            {['Sab', 'Funny', 'Cricket', 'Music', 'Shorts', 'Khana', 'Urdu', 'English'].map((c) => <Chip key={c} title={c} active={cat === c} onPress={() => { setCat(c); setRemote(null); setSearchNote(''); }} />)}
          </ScrollView>
          {shown.map((v) => (
            <Pressable key={v.videoId} onPress={() => playVideo(v)} style={{ backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 24, padding: 9, marginTop: 11, shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }}>
              <View style={{ height: 128, borderWidth: 3, borderColor: '#171321', borderRadius: 18, overflow: 'hidden', backgroundColor: v.color, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={{ uri: youtubeThumb(v.videoId) }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} resizeMode="cover" />
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#DC2626', fontSize: 18, fontWeight: '900' }}>▶</Text></View>
                <Text style={styles.dur}>{v.dur}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={2} style={{ color: '#171321', fontWeight: '900', fontSize: 14.5 }}>{v.title}</Text>
                  <Text numberOfLines={1} style={{ color: '#171321', opacity: 0.8, fontWeight: '800', fontSize: 11.5, marginTop: 2 }}>{v.channel}</Text>
                </View>
                <Btn title="Queue +" onPress={() => addToQueue(v)} />
              </View>
            </Pressable>
          ))}
          {!shown.length &&
            <Text style={{ color: '#171321', fontWeight: '800', textAlign: 'center', marginTop: 24 }}>Is category/search mein video nahi mili. Doosri category try karo, ya YouTube link paste karo.</Text>}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <Text style={{ display: fsOn ? 'none' : 'flex', color: '#DB2777', fontWeight: '900', fontSize: 11.5, marginTop: 10 }}>Ab chal rahi hai · Sab dost sath dekh rahe hain</Text>
          <View style={[styles.playerBox, { backgroundColor: '#000', overflow: 'hidden', borderRadius: 24, shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, fsOn && { flex: 1, width: '100%', height: undefined, maxHeight: undefined, aspectRatio: undefined, marginTop: 0, borderWidth: 0, borderRadius: 0 }]}>
            {!ytReady && <Image source={{ uri: youtubeThumb(current.videoId) }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} resizeMode={current.dur === 'Short' ? 'contain' : 'cover'} />}
            <YouTubePlayer
              key={`${current.videoId}-${playerNonce}`}
              videoId={current.videoId}
              quality={quality}
              captionsOn={ccOn}
              onQualities={setQualities}
              resizeMode="contain"
              onReady={() => setYtReady(true)}
              playing={playing}
              muted={false}
              unmuteNonce={soundNonce}
              startAtSec={startAt}
              seekToSec={seek.sec}
              seekNonce={seek.nonce}
              onProgress={(sec, dur) => {
                posRef.current = sec;
                if (Math.floor(sec) !== Math.floor(posSec)) setPosSec(sec);
                if (dur > 0 && Math.abs(dur - durSec) > 1) setDurSec(dur);
              }}
              onEnded={() => { if (queue.length) advanceQueue(); else setPlaying(false); }}
              onError={(code) => { if (![100, 101, 150].includes(code) || !advanceQueue()) setPlayerError(true); }}
            />
            {/* Tap zones: single tap controls, double-tap right +10 / left -10 */}
            {['left', 'right'].map((side) => (
              <Pressable key={side}
                style={{ position: 'absolute', top: 0, bottom: 44, [side]: 0, width: '42%', zIndex: 3 }}
                onPress={() => {
                  wakeSound();
                  const now = Date.now();
                  const last = tapRef.current;
                  if (last.side === side && now - last.at < 320) {
                    clearTimeout(last.timer);
                    tapRef.current = { at: 0, side: '', timer: null };
                    const delta = side === 'right' ? 10 : -10;
                    seekTo(posRef.current + delta);
                    setSeekFlash(delta > 0 ? '+10' : '-10');
                    setTimeout(() => setSeekFlash(''), 650);
                    showControls();
                  } else {
                    tapRef.current = {
                      at: now, side,
                      timer: setTimeout(() => { setControlsOn((v) => !v); if (!controlsOn) showControls(); }, 320),
                    };
                  }
                }} />
            ))}
            {!!seekFlash && (
              <View pointerEvents="none" style={{ position: 'absolute', top: '38%', [seekFlash === '+10' ? 'right' : 'left']: '16%', zIndex: 5, backgroundColor: '#FDE047', borderWidth: 3, borderColor: '#171321', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 16, shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4, transform: [{ rotate: seekFlash === '+10' ? '2deg' : '-2deg' }] }}>
                <Text style={{ color: '#171321', fontWeight: '900', fontSize: 17 }}>{seekFlash === '+10' ? '⏩ +10s' : '⏪ -10s'}</Text>
              </View>
            )}
            {!!captionText && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 14, bottom: controlsOn ? 92 : 16, zIndex: 4, alignItems: 'center' }}>
                <Text style={{ color: '#fff', backgroundColor: 'rgba(0,0,0,0.72)', fontWeight: '800', fontSize: 13.5, lineHeight: 19, textAlign: 'center', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8, overflow: 'hidden' }}>{captionText}</Text>
              </View>
            )}
            {controlsOn && !playerError && (
              <>
                <Pressable onPress={() => { wakeSound(); togglePlay(); showControls(); }}
                  style={{ position: 'absolute', top: '50%', left: '50%', marginLeft: -34, marginTop: -34, width: 68, height: 68, borderRadius: 34, backgroundColor: '#FDE047', borderWidth: 3.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', zIndex: 6, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6, transform: [{ rotate: '-2deg' }] }}>
                  <Text style={{ color: '#171321', fontSize: 27, lineHeight: 33, fontWeight: '900' }}>{playing ? '⏸' : '▶'}</Text>
                </Pressable>
                <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 6, paddingHorizontal: 10, paddingBottom: 9, paddingTop: 4 }}>
                  <Pressable
                    onLayout={(e) => { barWidthRef.current = e.nativeEvent.layout.width; }}
                    onPress={(e) => { if (barWidthRef.current > 0 && durSec > 0) { seekTo((e.nativeEvent.locationX / barWidthRef.current) * durSec); showControls(); } }}
                    style={{ paddingVertical: 8 }}>
                    <View style={{ height: 11, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.45)', borderWidth: 2, borderColor: '#171321' }}>
                      <View style={{ width: `${progressPct}%`, height: '100%', borderRadius: 99, backgroundColor: '#FF4D8D' }} />
                      <View pointerEvents="none" style={{ position: 'absolute', top: -5.5, left: `${progressPct}%`, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#FDE047', borderWidth: 3, borderColor: '#171321', shadowColor: '#171321', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }} />
                    </View>
                  </Pressable>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <View style={{ paddingVertical: 5, paddingHorizontal: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                      <Text style={{ color: '#171321', fontWeight: '900', fontSize: 11.5 }}>{fmtTime(posSec)} / {durSec > 0 ? fmtTime(durSec) : '--:--'}</Text>
                    </View>
                    <View style={{ flex: 1 }} />
                    <Pressable onPress={() => { toggleCc(); showControls(); }} hitSlop={5} style={{ width: 38, height: 36, borderRadius: 999, backgroundColor: ccOn ? '#FF4D8D' : '#BFDBFE', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                      <Text style={{ color: ccOn ? '#fff' : '#171321', fontWeight: '900', fontSize: 12 }}>CC</Text>
                    </Pressable>
                    <Pressable onPress={() => { setQualityOpen((v) => !v); showControls(); }} hitSlop={5} accessibilityLabel="Video quality" style={{ width: 38, height: 36, borderRadius: 999, backgroundColor: '#FDE047', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                      <Text style={{ color: '#171321', fontWeight: '900', fontSize: 16, lineHeight: 19 }}>⚙</Text>
                    </Pressable>
                    <Pressable onPress={() => { if (!advanceQueue() && showToast) showToast('Queue khaali hai, pehle video queue mein lagao'); }} hitSlop={5} accessibilityLabel="Agli video" style={{ width: 38, height: 36, borderRadius: 999, backgroundColor: '#BFDBFE', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                      <Text style={{ color: '#171321', fontWeight: '900', fontSize: 14, lineHeight: 17 }}>⏭</Text>
                    </Pressable>
                    <Pressable onPress={() => { wakeSound(); setFs((v) => !v); showControls(); }} hitSlop={5} accessibilityLabel="Fullscreen" style={{ width: 38, height: 36, borderRadius: 999, backgroundColor: '#DDD6FE', borderWidth: 2.5, borderColor: '#171321', alignItems: 'center', justifyContent: 'center', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                      <Text style={{ color: '#171321', fontWeight: '900', fontSize: 14, lineHeight: 17 }}>⛶</Text>
                    </Pressable>
                  </View>
                </View>
              </>
            )}
            {qualityOpen && controlsOn && !playerError && (
              <View style={{ position: 'absolute', right: 10, bottom: 80, zIndex: 7, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 272, gap: 5 }}>
                {[['auto', 'Auto'], [240, 'Halki'], [480, 'Darmiyani'], [720, 'Saaf'], [1080, 'Full Saaf']].map(([q, label]) => {
                  const enabled = q === 'auto' || !qualities || qualities.some((h) => (q === 240 && h <= 360) || (q === 480 && h > 300 && h <= 600) || (q === 720 && h > 540 && h <= 900) || (q === 1080 && h > 900));
                  const active = quality === q;
                  return (
                    <Pressable key={label} disabled={!enabled} onPress={() => chooseQuality(q)}
                      style={{ paddingVertical: 6, paddingHorizontal: 13, borderRadius: 999, backgroundColor: active ? '#FDE047' : '#fff', borderWidth: 2.5, borderColor: '#171321', opacity: enabled ? 1 : 0.45, shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                      <Text style={{ color: '#171321', fontWeight: '900', fontSize: 12.5 }}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {playerError && (
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.72)', padding: 16 }}>
                <Text style={{ color: '#fff', fontWeight: '900', textAlign: 'center', marginBottom: 10 }}>Video load nahi hui, dobara try karo — wohi video chalegi</Text>
                <View style={styles.row}>
                  <Btn title="Dobara Try Karo" onPress={() => { setPlayerError(false); setYtReady(false); setPlayerNonce((n) => n + 1); }} />
                  <Btn title="Next" color={BLUE} onPress={() => { setPlayerError(false); advanceQueue(); }} />
                </View>
              </View>
            )}
          </View>
          <ScrollView style={{ flex: 1, display: fsOn ? 'none' : 'flex' }} contentContainerStyle={{ paddingBottom: 8 }}
            onScroll={(e) => { const n = e.nativeEvent; if (n.contentOffset.y + n.layoutMeasurement.height > n.contentSize.height - 700) loadMore(); }} scrollEventThrottle={400}>
            <Text numberOfLines={2} style={{ color: theme.text, fontWeight: '900', fontSize: 15, lineHeight: 20, marginTop: 10 }}>{current.title}</Text>
            <Text numberOfLines={1} style={{ color: theme.text, opacity: 0.85, fontWeight: '800', fontSize: 11.5, lineHeight: 15, marginTop: 2 }}>{current.channel} · Sab dost same video, same time par</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Pressable onPress={() => setLinkOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#BFDBFE', borderWidth: 2.5, borderColor: '#171321', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#171321' }}>🔗 Link dalo</Text>
              </Pressable>
              <Pressable onPress={() => setPopup('emoji')} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#DDD6FE', borderWidth: 2.5, borderColor: '#171321', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#171321' }}>😂 Emojis</Text>
              </Pressable>
            </View>
            <Reaction reaction={reaction} />
            <Text style={{ fontSize: 14.5, fontWeight: '900', color: theme.text, marginTop: 13 }}>Agli videos · Vote karo</Text>
            <Text style={{ color: theme.text, opacity: 0.8, fontWeight: '800', fontSize: 11, lineHeight: 15, marginTop: 2, marginBottom: 8 }}>Player upar fixed chalega, neeche jitna scroll karo utni videos. Sab se zyada vote wali agli chalegi.</Text>
            {(() => {
              const me = (user && user.id) || 'main';
              const voted = [...queue].sort((a, b) => (b.votes || 0) - (a.votes || 0));
              const inQueue = new Set(voted.map((v) => v.videoId));
              const seenSug = new Set();
              const suggestions = [...(remote || []), ...feed].filter(notShort).filter((v) => {
                if (!v.videoId || v.videoId === current.videoId || inQueue.has(v.videoId) || seenSug.has(v.videoId)) return false;
                seenSug.add(v.videoId); return true;
              });
              const options = [...voted, ...suggestions];
              const topVotes = voted.length ? (voted[0].votes || 0) : 0;
              return options.map((v, i) => {
                const isTop = topVotes > 0 && i === 0;
                const myVote = (v.voters || []).includes(me);
                return (
                  <View key={`${v.videoId}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: isTop ? '#FEF9C3' : '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 9, marginBottom: 10, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
                    <View style={{ width: 92, height: 54, borderRadius: 12, borderWidth: 2.5, borderColor: '#171321', overflow: 'hidden', backgroundColor: v.color || '#E53935' }}>
                      <Image source={{ uri: youtubeThumb(v.videoId) }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} resizeMode="cover" />
                      <Text style={[styles.dur, { fontSize: 9 }]}>{v.dur || 'Video'}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      {isTop && <Text style={{ color: '#DB2777', fontWeight: '900', fontSize: 10 }}>👑 Sab se zyada vote, ye agli chalegi</Text>}
                      <Text numberOfLines={2} style={{ color: '#171321', fontWeight: '900', fontSize: 12.5 }}>{v.title}</Text>
                      <Text numberOfLines={1} style={{ color: '#171321', opacity: 0.8, fontWeight: '800', fontSize: 10.5, marginTop: 2 }}>{v.channel || v.by || 'YouTube'}{v.by && inQueue.has(v.videoId) ? ` · ${v.by} ne lagayi` : ''}</Text>
                    </View>
                    <Btn title={`${myVote ? '✓ ' : ''}Vote ${v.votes || 0}`} color={myVote ? '#FDE047' : '#BFDBFE'} onPress={() => voteQueue(v)} />
                  </View>
                );
              });
            })()}
            <Text style={{ color: theme.text, opacity: 0.75, fontWeight: '800', fontSize: 11, textAlign: 'center', marginVertical: 8 }}>Neeche scroll karo, aur videos aa jayengi ↓</Text>
          </ScrollView>
        </View>
      )}
      <Popup visible={linkOpen} onClose={() => setLinkOpen(false)} title="Link se video lagao">
        <Text style={{ fontSize: 12, fontWeight: '800', lineHeight: 19, opacity: 0.85, color: '#171321', marginBottom: 8 }}>Kisi bhi YouTube video ka link paste karo, poora adda sath dekhega. Shorts, live, youtu.be, sab chalega.</Text>
        <TextInput value={ytLinkText} onChangeText={setYtLinkText} placeholder="YouTube link paste karo" autoCapitalize="none" autoCorrect={false} style={[styles.input, { borderWidth: 2.5, borderRadius: 16, fontWeight: '800' }]} />
        <Btn title="▶ Abhi Lagao" color="#FDE047" onPress={() => submitYtLink(false)} style={{ marginTop: 10 }} />
        <Btn title="Queue Mein Lagao" color="#BFDBFE" onPress={() => submitYtLink(true)} style={{ marginTop: 8 }} />
      </Popup>
      <View style={{ marginTop: 6 }}><TeamBar {...roomProps} /></View>
    </View>
  );
}
const GAME_ART = {
  'Quiz Battle': '💡🏆', 'Draw & Guess': '🎨👀', Ludo: '🔴🔵', 'Word Chain': '🔗📝',
  'Memory Match': '🃏🧠', 'Reaction Race': '⚡🏁', 'Card Game': '🎴🃏', 'Tic Tac Toe': '⭕❌',
  Chess: '♟️👑', Checkers: '🔴⚫', 'Snake Battle': '🐍🍎', 'Emoji Guess': '😀❓',
  'Number Code': '🔢🔐', 'Would You Rather': '🤔💭', 'Mini Pool': '🎱🕳️', 'Hide & Seek': '🙈🏠',
  'Archery Master': '🏹🎯', 'Driving Race': '🏎️🏁', 'Escape Room': '🔐🚪', Tennis: '🎾🏆',
  Snooker: '🎱🔴', Bowling: '🎳💥', 'Guess the Logo': '🏷️⏱️', 'Red Light, Green Light': '🚦🏃',
  'Tug of War': '🪢💪', 'Glass Bridge': '🌉💎', Carrom: '⚪🎯',
};
function Games({ theme, roomProps, reaction, go, back, showToast, setPopup, leaderboard = [] }) {
  const [tab, setTab] = useState('games');
  const [lobby, setLobby] = useState(null); // [name, players, icon, color, playable]
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('Sab');
  const catGames = {
    Sab: null,
    'Pehle version': ['Quiz Battle', 'Draw & Guess', 'Ludo'],
    'Dimagh walay': ['Quiz Battle', 'Word Chain', 'Memory Match', 'Emoji Guess', 'Number Code', 'Guess the Logo', 'Escape Room'],
    'Board walay': ['Ludo', 'Chess', 'Checkers', 'Tic Tac Toe', 'Carrom', 'Mini Pool', 'Snooker'],
    'Race aur fun': ['Reaction Race', 'Driving Race', 'Hide & Seek', 'Archery Master', 'Tennis', 'Bowling', 'Snake Battle', 'Red Light, Green Light', 'Tug of War', 'Glass Bridge'],
  };
  const list = GAMES.filter(([name]) => name.toLowerCase().includes(query.toLowerCase()) && (!catGames[cat] || catGames[cat].includes(name)));
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 8 }}>
      <RoomHeader darkText title="Adday par game" sub={`${(roomProps.members || []).length} dost sath · Doston ko harao`} back={back} setPopup={setPopup} />
      <View style={{ flexDirection: 'row', gap: 7, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 21, padding: 6, marginTop: 15, shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
        {[['games', 'Games'], ['board', 'Leaderboard']].map(([k, label]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 15, backgroundColor: tab === k ? '#FDE047' : 'transparent', borderWidth: tab === k ? 2.5 : 0, borderColor: '#171321', transform: tab === k ? [{ rotate: '-1deg' }] : [] }}>
            <Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'games' ? (
        <>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <TextInput value={query} onChangeText={setQuery} placeholder="Game search karo" placeholderTextColor="#888"
              style={[styles.input, { flex: 1, minWidth: 0, marginVertical: 0, backgroundColor: '#fff', color: '#171321', borderRadius: 18, fontWeight: '800', shadowColor: '#171321', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0 }]} />
            <Pressable style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#F472B6', borderWidth: 3, borderColor: '#000', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}><Text style={{ fontSize: 19 }}>🔍</Text></Pressable>
          </View>
          <View style={{ height: 62 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ overflow: 'hidden' }} contentContainerStyle={{ paddingTop: 12, paddingBottom: 8, paddingRight: 8 }}>
              {['Sab', 'Pehle version', 'Dimagh walay', 'Board walay', 'Race aur fun'].map((c) => <Chip key={c} title={c} active={cat === c} onPress={() => setCat(c)} />)}
            </ScrollView>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }}>
            <View style={styles.grid}>
              {list.map(([name, players, icon, color, playable], gi) => (
                <Pressable key={name} style={{ width: '48.5%', borderWidth: 3, borderColor: '#000', borderRadius: 23, paddingTop: 12, paddingHorizontal: 10, paddingBottom: 11, alignItems: 'center', backgroundColor: ['#C4B5FD', '#F9A8D4', '#BFDBFE', '#FDE68A'][gi % 4], transform: [{ rotate: ['-1deg', '1deg', '1deg', '-1deg'][gi % 4] }], shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}
                  onPress={() => setLobby([name, players, icon, color, playable])}>
                  <View style={{ width: 52, height: 52, borderWidth: 3, borderColor: '#000', borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}>
                    <Text style={{ fontSize: 25 }}>{icon}</Text>
                  </View>
                  <Text numberOfLines={2} style={{ fontWeight: '900', color: '#171321', textAlign: 'center', fontSize: 13.5, lineHeight: 18, marginTop: 9 }}>{name}</Text>
                  <Text style={{ color: '#171321', opacity: 0.75, fontSize: 10.5, fontWeight: '900', marginTop: 3 }}>{players}</Text>
                  <Text style={{ marginTop: 7, borderWidth: 2, borderColor: '#000', borderRadius: 99, backgroundColor: playable ? '#BBF7D0' : '#fff', paddingVertical: 3, paddingHorizontal: 8, fontSize: 9, fontWeight: '900', color: '#171321', overflow: 'hidden' }}>{playable ? 'Khelo!' : 'Jald aa raha hai'}</Text>
                </Pressable>
              ))}
            </View>
            {!list.length && <Text style={{ color: theme.sub, fontWeight: '800', textAlign: 'center', marginTop: 24 }}>Game nahi mili. Search badal kar dekho.</Text>}
          </ScrollView>
        </>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }}>
          {leaderboard.map((f, i) => (
            <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 3, borderColor: '#000', borderRadius: 22, backgroundColor: '#fff', padding: 12, marginTop: 10, shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2.5, borderColor: '#000', backgroundColor: ['#FDE047', '#E5E7EB', '#FDBA74', '#BFDBFE'][Math.min(i, 3)], alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 2 }}>
                <Text style={{ fontWeight: '900', color: '#171321' }}>{i + 1}</Text>
              </View>
              <Pressable onPress={() => roomProps.onProfile(f)}><PersonFace person={f} size={46} /></Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontWeight: '900', fontSize: 14, color: '#171321' }}>{f.name}{f.host ? ' · HOST' : ''}</Text>
                <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', opacity: 0.72, marginTop: 2, color: '#171321' }}>{f.won} games jeetay · {f.coins} adda coins</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#171321' }}>{Number(f.points || 0).toLocaleString()}</Text>
                <Text style={{ fontSize: 10, fontWeight: '800', opacity: 0.7, marginTop: 2, color: '#171321' }}>points</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      <Popup visible={!!lobby} onClose={() => setLobby(null)} title={lobby ? lobby[0] : ''}>
        {lobby && (
          <View>
            <Text style={{ fontSize: 12, fontWeight: '800', lineHeight: 19, opacity: 0.82, color: '#171321', marginBottom: 10 }}>
              {lobby[4]
                ? `${lobby[0]} proper online game hai, demo nahi. Pehle setup chuno, phir sab doston ko request jayegi — jo accept karega waiting lobby mein aayega, phir countdown ke sath sab ek sath game shuru kareinge. ${lobby[1]} khel sakte hain.`
                : `${lobby[0]} jald aa raha hai, proper online hoga, demo nahi. ${lobby[1]} khel sakenge.`}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginVertical: 10 }}>
              {(roomProps.members || []).map((m) => (
                <Text key={m.id} style={{ borderWidth: 2.5, borderColor: '#000', borderRadius: 99, backgroundColor: '#BBF7D0', paddingVertical: 6, paddingHorizontal: 10, fontSize: 11, fontWeight: '900', color: '#171321', overflow: 'hidden' }}>{m.name}</Text>
              ))}
            </View>
            <Btn title={lobby[4] ? 'Setup Chuno' : 'Jald Aa Raha Hai'} color="#FDE047" style={{ marginTop: 10, borderRadius: 18, paddingVertical: 13 }}
              onPress={() => {
                const [name, , , , playable] = lobby;
                setLobby(null);
                if (playable) go(name === 'Ludo' ? 'ludo' : name === 'Quiz Battle' ? 'quiz' : 'draw');
                else showToast(`${name} jald aa raha hai`);
              }} />
          </View>
        )}
      </Popup>
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );
}
function LeaveBtn({ leave }) {
  return (
    <Btn title="< Wapis Game Select Karo" color="#ccc" onPress={() => showAlert('Game chorni hai?', 'Galti se dab gaya ho to nahi dabao.', [
      { text: 'Nahi, khelte raho', style: 'cancel' },
      { text: 'Han, chor do', style: 'destructive', onPress: leave },
    ])} style={{ marginTop: 10 }} />
  );
}

const LUDO_COLORS = {
  4: ['#E53935', '#1E88E5', '#FDD835', '#43A047'],
  6: ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA'],
  8: ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#00ACC1', '#1E88E5', '#8E24AA', '#EC407A'],
};
// Final 2-4 square board (widget-998b636d): red TL, blue TR, yellow BR,
// green BL; home arms red left, blue top, yellow right, green bottom.
const LUDO_PATH4 = [
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],
  [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
  [7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],
  [13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],
  [8,3],[8,2],[8,1],[8,0],[7,0],[6,0],
];
const LUDO_HOME4 = [
  [[7,1],[7,2],[7,3],[7,4],[7,5]],
  [[1,7],[2,7],[3,7],[4,7],[5,7]],
  [[7,13],[7,12],[7,11],[7,10],[7,9]],
  [[13,7],[12,7],[11,7],[10,7],[9,7]],
];
const ludoTrack = (mode) => mode * 13;
const ludoFinish = (mode) => mode * 13 + 5;
function baseCenter(mode, i) {
  if (mode === 4) return [[20,20],[80,20],[80,80],[20,80]][i];
  const a = (i / mode) * Math.PI * 2 - Math.PI / 2;
  const r = mode === 6 ? 36 : 37;
  return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
}
function basePos(mode, i) {
  const [cx, cy] = baseCenter(mode, i);
  const size = mode === 4 ? 40 : mode === 6 ? 25 : 22;
  return { left: `${cx - size / 2}%`, top: `${cy - size / 2}%`, width: `${size}%`, height: `${size}%` };
}
function trackCenter(playerIdx, mode, progress) {
  const track = ludoTrack(mode);
  if (mode === 4) {
    if (progress >= track) {
      if (progress >= ludoFinish(4)) return [50 + (playerIdx % 2 ? 3 : -3), 50 + (playerIdx > 1 ? 3 : -3)];
      const [r, c] = LUDO_HOME4[playerIdx][progress - track];
      return [(c + 0.5) * (100 / 15), (r + 0.5) * (100 / 15)];
    }
    const [r, c] = LUDO_PATH4[(progress + playerIdx * 13) % 52];
    return [(c + 0.5) * (100 / 15), (r + 0.5) * (100 / 15)];
  }
  const baseAngle = (playerIdx / mode) * Math.PI * 2 - Math.PI / 2;
  if (progress >= track) {
    if (progress >= ludoFinish(mode)) return [50, 50];
    const r = 19 - (progress - track) * 4;
    return [50 + Math.cos(baseAngle) * r, 50 + Math.sin(baseAngle) * r];
  }
  const a = baseAngle + (progress / track) * Math.PI * 2;
  return [50 + Math.cos(a) * 24.5, 50 + Math.sin(a) * 24.5];
}
function trackPos(playerIdx, mode, progress) {
  const [cx, cy] = trackCenter(playerIdx, mode, progress);
  const size = mode === 4 ? 5.6 : 4.4;
  return { left: `${cx - size / 2}%`, top: `${cy - size / 2}%`, width: `${size}%`, height: `${size}%` };
}
// Board cells under the tokens: full proper track + home arms + centre.
function LudoCells({ mode }) {
  if (mode === 4) {
    const cells = [];
    const homeColor = {};
    LUDO_HOME4.forEach((arm, bi) => arm.forEach(([r, c]) => { homeColor[`${r},${c}`] = LUDO_COLORS[4][bi]; }));
    const startColor = { '6,1': LUDO_COLORS[4][0], '1,8': LUDO_COLORS[4][1], '8,13': LUDO_COLORS[4][2], '13,6': LUDO_COLORS[4][3] };
    const stars = new Set(['2,6', '6,12', '12,8', '8,2']);
    for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) {
      const inBase = (r < 6 || r > 8) && (c < 6 || c > 8);
      const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
      if (inBase || inCenter) continue;
      const key = `${r},${c}`;
      cells.push(
        <View key={key} style={{
          position: 'absolute', left: `${c * (100 / 15)}%`, top: `${r * (100 / 15)}%`,
          width: `${100 / 15}%`, height: `${100 / 15}%`, borderWidth: 1, borderColor: '#333',
          backgroundColor: homeColor[key] || startColor[key] || '#fff',
          alignItems: 'center', justifyContent: 'center',
        }}>
          {stars.has(key) && <Text style={{ fontSize: 13, color: '#555' }}>★</Text>}
        </View>,
      );
    }
    return (
      <>
        {cells}
        <View style={{ position: 'absolute', left: '40%', top: '40%', width: '20%', height: '20%', borderWidth: 1, borderColor: '#333', overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: 0, top: 0, width: '50%', height: '50%', backgroundColor: LUDO_COLORS[4][0] }} />
          <View style={{ position: 'absolute', right: 0, top: 0, width: '50%', height: '50%', backgroundColor: LUDO_COLORS[4][1] }} />
          <View style={{ position: 'absolute', right: 0, bottom: 0, width: '50%', height: '50%', backgroundColor: LUDO_COLORS[4][2] }} />
          <View style={{ position: 'absolute', left: 0, bottom: 0, width: '50%', height: '50%', backgroundColor: LUDO_COLORS[4][3] }} />
          <Text style={{ position: 'absolute', alignSelf: 'center', top: '32%', fontSize: 18 }}>🏠</Text>
        </View>
      </>
    );
  }
  const track = ludoTrack(mode);
  const cells = [];
  for (let abs = 0; abs < track; abs++) {
    const a = -Math.PI / 2 + (abs / track) * Math.PI * 2;
    const cx = 50 + Math.cos(a) * 24.5, cy = 50 + Math.sin(a) * 24.5;
    const isStart = abs % 13 === 0;
    const isStar = abs % 13 === 8;
    cells.push(
      <View key={`t${abs}`} style={{
        position: 'absolute', left: `${cx - 1.8}%`, top: `${cy - 1.8}%`, width: '3.6%', height: '3.6%',
        borderRadius: 999, borderWidth: 1, borderColor: '#333',
        backgroundColor: isStart ? LUDO_COLORS[mode][abs / 13] : '#fff',
        alignItems: 'center', justifyContent: 'center',
      }}>{isStar && <Text style={{ fontSize: 10, color: '#555' }}>★</Text>}</View>,
    );
  }
  for (let bi = 0; bi < mode; bi++) {
    const a = (bi / mode) * Math.PI * 2 - Math.PI / 2;
    for (let k = 0; k < 5; k++) {
      const r = 19 - k * 4;
      const cx = 50 + Math.cos(a) * r, cy = 50 + Math.sin(a) * r;
      cells.push(
        <View key={`h${bi}-${k}`} style={{
          position: 'absolute', left: `${cx - 2}%`, top: `${cy - 2}%`, width: '4%', height: '4%',
          borderRadius: 999, borderWidth: 1, borderColor: '#333', backgroundColor: LUDO_COLORS[mode][bi],
        }} />,
      );
    }
  }
  return (
    <>
      {cells}
      <View style={{ position: 'absolute', left: '43%', top: '43%', width: '14%', height: '14%', borderRadius: 999, backgroundColor: '#fff', borderWidth: 2, borderColor: '#111', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 18 }}>🏠</Text>
      </View>
    </>
  );
}
function Ludo({ theme, roomProps, reaction, award, leave, room, user, syncMembers = [], sessionInfo = null, onRequestStart, onGameFinished, showToast }) {
  const [mode, setMode] = useState(4);
  const [joined, setJoined] = useState(4);
  const [players, setPlayers] = useState(null);
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState(null);
  const [status, setStatus] = useState('Mode chuno aur game shuru karo');
  const [winner, setWinner] = useState(null);
  const [winnerId, setWinnerId] = useState(null);
  const [turnOpenAt, setTurnOpenAt] = useState(0);
  const metaRef = useRef({ gameId: null, hostId: null, sessionId: null });
  const stateRef = useRef(null);
  const awardedRef = useRef(null);
  const localId = (user && user.id) || 'me';
  const humans = humanSeats(syncMembers, user);
  const applyRemote = (s) => {
    if (!s || !Array.isArray(s.players) || !s.players.length) return;
    if (sessionInfo && s.sessionId !== sessionInfo.id) return;
    if (!sessionInfo && room && s.sessionId && s.hostId !== localId) return;
    metaRef.current = { gameId: s.gameId || null, hostId: s.hostId || null, sessionId: s.sessionId || null };
    if (s.mode) setMode(s.mode);
    if (s.joined) setJoined(s.joined);
    setPlayers(s.players); setTurn(s.turn || 0);
    setDice(s.dice ?? null); setStatus(s.status || '');
    setWinner(s.winner || null); setWinnerId(s.winnerId || null);
    setTurnOpenAt(s.turnOpenAt || 0);
  };
  const sync = useGameSync({ game: 'ludo', room, user, showToast, onRemote: applyRemote });
  const snap = (over) => ({
    gameId: metaRef.current.gameId, hostId: metaRef.current.hostId,
    sessionId: metaRef.current.sessionId, turnOpenAt,
    mode, joined, players, turn, dice, status, winner, winnerId, ...over,
  });
  const publishSnap = (s) => {
    const cur = s.players && s.players[s.turn];
    sync.publish(s, cur && !cur.bot ? cur.id : null);
  };
  const myTurn = !!(players && players[turn] && !players[turn].bot && players[turn].id === localId);
  const botDriver = !sync.inRoom || isBotDriver(
    { hostId: metaRef.current.hostId, players }, syncMembers, user);

  // Award the winner once per game, whether the win was local or remote.
  useEffect(() => {
    if (!winner || !players) return;
    const w = winnerId ? players.find((p) => p.id === winnerId) : players.find((p) => p.name === winner);
    const key = metaRef.current.gameId || 'local';
    if (w && w.id === localId && awardedRef.current !== key) {
      awardedRef.current = key;
      award(100, 40);
    }
  }, [winner, players]);

  const start = (override) => {
    if (sync.inRoom && !sync.ready) { showToast('Game load ho raha hai, aik second'); return; }
    if (sync.inRoom && players && !override && !players.some((p) => p.id === localId)) {
      showToast('Tum is game mein player nahi ho, dekh sakte ho'); return;
    }
    // Sirf accept karne walay seat par; decline wala bahir. Seat kam hon
    // to Bot bharega, accept zyada hon to sab khelenge (mode tak).
    const seatHumans = override && override.participants
      ? humanSeats(override.participants, user) : humans;
    const effectiveJoined = override
      ? Math.min(mode, Math.max(joined, seatHumans.length)) : joined;
    const seated = sync.onlineGame
      ? seatHumans.slice(0, effectiveJoined)
      : [{ id: localId, name: (user && user.name) || 'CH' }];
    const botNames = ['Ahmed', 'Bilal', 'Usman', 'Hamza', 'Shahid', 'Faisal', 'Imran']
      .filter((n) => !seated.some((h) => h.name === n));
    const seats = [...seated];
    while (seats.length < effectiveJoined) {
      seats.push({ id: null, name: `Bot ${botNames[seats.length - seated.length] || seats.length}`, bot: true });
    }
    const bases = Array.from({ length: mode }, (_, i) => i);
    let chosen;
    if (effectiveJoined === 2) {
      const first = Math.floor(Math.random() * mode);
      chosen = [first, (first + mode / 2) % mode]; // diagonal
    } else {
      chosen = [...bases].sort(() => Math.random() - 0.5).slice(0, effectiveJoined); // random rang
    }
    const nextPlayers = chosen.map((base, i) => ({
      id: seats[i].id || null, name: seats[i].name, base,
      color: LUDO_COLORS[mode][base], tokens: [-1, -1, -1, -1], bot: !!seats[i].bot,
    }));
    metaRef.current = { gameId: newGameId(), hostId: localId, sessionId: (override && override.sessionId) || null };
    const st = `${nextPlayers[0].name} ki baari hai, dice phenko!`;
    const openAt = override && override.startAt ? override.startAt + 1200 : Date.now();
    const built = snap({
      gameId: metaRef.current.gameId, hostId: localId,
      sessionId: metaRef.current.sessionId, turnOpenAt: openAt,
      joined: effectiveJoined,
      players: nextPlayers, turn: 0, dice: null, winner: null, winnerId: null, status: st,
    });
    if (override && override.sessionId) {
      // Snapshot publish ho jaye tab creator ko bhi board dikhe.
      sync.publish(built, nextPlayers[0] && !nextPlayers[0].bot ? nextPlayers[0].id : null)
        .then(() => {
          const wait = Math.max(0, openAt - 300 - Date.now());
          setTimeout(() => applyRemote(built), wait);
        });
    } else {
      setJoined(effectiveJoined);
      setPlayers(nextPlayers); setTurn(0); setDice(null); setWinner(null); setWinnerId(null); setStatus(st); setTurnOpenAt(openAt);
      publishSnap(built);
    }
  };
  const requestStart = () => {
    if (sync.inRoom && onRequestStart) {
      onRequestStart('ludo', { mode, joined }, (ov) => start(ov));
    } else start();
  };
  const movable = (p, d) => p.tokens.map((t, i) => ({ t, i })).filter(({ t }) => (t === -1 && d === 6) || (t >= 0 && t + d <= ludoFinish(mode))).map(({ i }) => i);
  const move = (state, pi, ti, d) => {
    const next = state.map((p) => ({ ...p, tokens: [...p.tokens] }));
    const p = next[pi];
    p.tokens[ti] = p.tokens[ti] === -1 ? 0 : Math.min(ludoFinish(mode), p.tokens[ti] + d);
    let captured = false;
    const track = ludoTrack(mode);
    const absPos = (p.tokens[ti] + p.base * 13) % track;
    const safe = absPos % 13 === 0 || absPos % 13 === 8;
    if (!safe && p.tokens[ti] < track) {
      next.forEach((o, oi) => {
        if (oi === pi) return;
        o.tokens = o.tokens.map((t) => {
          const absMine = (p.tokens[ti] + p.base * 13) % track;
          const absOther = t >= 0 && t < track ? (t + o.base * 13) % track : -99;
          if (Math.abs(absMine - absOther) < 0.01) { captured = true; return -1; }
          return t;
        });
      });
    }
    return { next, captured, finished: p.tokens[ti] === ludoFinish(mode) };
  };
  const afterMove = (next, pi, d, captured, finished) => {
    setPlayers(next); setDice(null);
    if (next[pi].tokens.every((t) => t === ludoFinish(mode))) {
      const st = `${next[pi].name} jeet gaya! 🏆`;
      setWinner(next[pi].name); setWinnerId(next[pi].id || null); setStatus(st);
      publishSnap(snap({ players: next, turn: pi, dice: null, winner: next[pi].name, winnerId: next[pi].id || null, status: st }));
      return;
    }
    const extra = d === 6 || captured || finished;
    const nt = extra ? pi : (pi + 1) % next.length;
    const st = `${captured ? 'Goti kat gayi! ' : ''}${next[nt].name} ki baari hai${extra ? ' (aik aur chance)' : ''}`;
    setTurn(nt); setStatus(st);
    publishSnap(snap({ players: next, turn: nt, dice: null, status: st }));
  };
  const roll = () => {
    if (!players || winner || dice !== null) return;
    if (turnOpenAt && Date.now() < turnOpenAt) { showToast('Tayyar ho jao, dice sab ke liye ek sath khulega'); return; }
    if (!myTurn) { if (sync.inRoom) showToast(`${players[turn].name} ki baari hai`); return; }
    const d = 1 + Math.floor(Math.random() * 6);
    setDice(d);
    const moves = movable(players[turn], d);
    if (!moves.length) {
      const st = `Dice ${d} aaya, koi goti nahi chal sakti. 6 chahiye goti nikalne ke liye.`;
      setStatus(st);
      publishSnap(snap({ dice: d, status: st }));
      const curPlayers = players; const curTurn = turn; const curGame = metaRef.current.gameId;
      setTimeout(() => {
        if (metaRef.current.gameId !== curGame) return;
        const nt = (curTurn + 1) % curPlayers.length;
        const st2 = `${curPlayers[nt].name} ki baari hai`;
        setDice(null); setTurn(nt); setStatus(st2);
        publishSnap(snap({ players: curPlayers, turn: nt, dice: null, status: st2 }));
      }, 1100);
    } else {
      const st = `Dice ${d} aaya, chamakti goti dabao`;
      setStatus(st);
      publishSnap(snap({ dice: d, status: st }));
    }
  };
  const tapToken = (ti) => {
    if (!players || dice === null || winner || !myTurn) return;
    if (!movable(players[turn], dice).includes(ti)) return;
    const r = move(players, turn, ti, dice);
    afterMove(r.next, turn, dice, r.captured, r.finished);
  };
  // Bots move only on one phone (host / first seated human still present),
  // then publish, so every member sees the same bot move.
  useEffect(() => {
    if (!players || winner || !players[turn] || !players[turn].bot || !botDriver) return undefined;
    const t = setTimeout(() => {
      const d = 1 + Math.floor(Math.random() * 6);
      const moves = movable(players[turn], d);
      if (!moves.length) {
        const nt = (turn + 1) % players.length;
        const st = `${players[turn].name} ka dice ${d}, goti nahi chali. ${players[nt].name} ki baari`;
        setTurn(nt); setStatus(st);
        publishSnap(snap({ turn: nt, dice: null, status: st }));
      } else {
        const ti = moves[Math.floor(Math.random() * moves.length)];
        const r = move(players, turn, ti, d);
        afterMove(r.next, turn, d, r.captured, r.finished);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [players, turn, winner, botDriver]);

  useEffect(() => {
    if (winner && sessionInfo && onGameFinished) onGameFinished(sessionInfo.id);
  }, [winner]);
  if (!players && sessionInfo) return (
    <View style={{ flex: 1, backgroundColor: theme.bg, padding: 12 }}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>🎲 Ludo Adda</Text>
      <Text style={{ color: theme.sub, fontWeight: '800', marginTop: 10 }}>Game shuru ho raha hai, tayyar ho jao… Board sab ko ek hi time par milega.</Text>
      <View style={{ flex: 1 }} />
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );
  if (!players) return (
    <View style={{ flex: 1, backgroundColor: theme.bg, padding: 12 }}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>🎲 Ludo Adda</Text>
      <Text style={{ color: theme.sub, fontWeight: '700' }}>Goti chalao, dost ki goti kaato</Text>
      <Text style={[styles.section, { color: theme.text }]}>Mode chuno</Text>
      <View style={styles.row}>
        {[[4, '2–4\nSquare board'], [6, '2–6\nHex board'], [8, '2–8\nOctagon board']].map(([m, label]) => {
          const locked = m !== 4; // CH: 2-6 aur 2-8 abhi lock, sirf 2-4 chalega
          return (
            <Pressable key={m} onPress={() => {
              if (locked) { if (showToast) showToast('🔒 Ye board abhi band hai, jald aa raha hai. Abhi 2–4 wala khelo!'); return; }
              setMode(m); setJoined(Math.min(joined, m));
            }} style={[styles.modeCard, mode === m && !locked && { backgroundColor: YELLOW }, locked && { opacity: 0.55, backgroundColor: '#E5E0F5' }]}>
              <Text style={{ fontWeight: '900', textAlign: 'center' }}>{locked ? `🔒 ${label}\nJald aa raha hai` : label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Kitne dost khel rahe hain? {joined}</Text>
      <View style={styles.row}>
        <Btn title="−" onPress={() => setJoined(Math.max(2, joined - 1))} />
        <Btn title="+" color={BLUE} onPress={() => setJoined(Math.min(mode, joined + 1))} />
      </View>
      <Text style={{ color: theme.sub, marginVertical: 8 }}>Har player ko random rang milega. 2 player hon to diagonal rang milenge. Board hamesha poora show hoga.</Text>
      <Text style={{ color: theme.sub, marginBottom: 8, fontWeight: '700' }}>
        {sync.inRoom
          ? `Setup ke baad sab doston ko request jayegi: ${humans.map((h) => h.name).join(', ')}. Jo accept karega wohi khelega, seat kam hon to Bot bharega.`
          : 'Room mein nahi ho, baqi seat Bot bharega'}
      </Text>
      <Btn title={sync.inRoom ? 'Sab Ko Bulao 📣' : 'Game Shuru Karo'} color={PINK} textColor="#fff" onPress={requestStart} />
      <View style={{ flex: 1 }} />
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );

  const byBase = {};
  players.forEach((p, pi) => { byBase[p.base] = { ...p, pi }; });
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 8, paddingBottom: 8, flexGrow: 1 }}>
        <Text style={[styles.hTitle, { color: theme.text }]}>🎲 Ludo Adda</Text>
        <View style={[styles.row, { flexWrap: 'wrap' }]}>
          {players.map((p, i) => (
            <View key={p.id || `${p.name}-${i}`} style={[styles.playerPill, { backgroundColor: p.color }, turn === i && { borderWidth: 3, borderColor: '#111' }]}>
              <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{p.name}{turn === i ? ' ▶' : ''}</Text>
            </View>
          ))}
        </View>
        <View style={styles.board}>
          <LudoCells mode={mode} />
          {Array.from({ length: mode }, (_, base) => {
            const owner = byBase[base];
            return (
              <View key={base} style={[styles.base, basePos(mode, base), { backgroundColor: LUDO_COLORS[mode][base], padding: mode === 4 ? '5.5%' : '2.6%' }]}>
                <View style={styles.baseInner}>
                  {[0, 1, 2, 3].map((ti) => {
                    const inBase = !owner || owner.tokens[ti] === -1;
                    const canTap = owner && owner.pi === turn && myTurn && dice !== null && movable(owner, dice).includes(ti);
                    return (
                      <Pressable key={ti} onPress={() => owner && owner.pi === turn && tapToken(ti)}
                        style={[styles.baseSpot, { left: ti % 2 ? '60%' : '10%', top: ti > 1 ? '60%' : '10%' }]}>
                        {inBase && <View style={[styles.token, { backgroundColor: LUDO_COLORS[mode][base] }, canTap && styles.tokenGlow]} />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
          {players.map((p, pi) => p.tokens.map((t, ti) => t >= 0 && (
            <Pressable key={`${pi}-${ti}`} onPress={() => pi === turn && tapToken(ti)}
              style={[styles.trackToken, trackPos(p.base, mode, t), { backgroundColor: p.color },
                pi === turn && myTurn && dice !== null && movable(p, dice).includes(ti) && styles.tokenGlow]} />
          )))}
        </View>
        <Text style={{ color: theme.text, fontWeight: '800', textAlign: 'center', marginVertical: 6 }}>{status}</Text>
        <View style={[styles.row, { justifyContent: 'center', flexWrap: 'wrap' }]}>
          <View style={styles.dice}><Text style={{ fontSize: 28, fontWeight: '900' }}>{dice || '🎲'}</Text></View>
          {!winner
            ? <Btn title={myTurn ? (dice !== null ? 'Goti dabao' : 'Dice Phenko') : `${players[turn].name} ki baari…`} color={PINK} textColor="#fff" onPress={roll} />
            : <Btn title={sync.inRoom ? 'Rematch · Sab Ko Bulao 📣' : 'Rematch'} color={PINK} textColor="#fff" onPress={requestStart} />}
        </View>
        <LeaveBtn leave={leave} />
      </ScrollView>
      <View style={{ paddingHorizontal: 8, paddingTop: 6, paddingBottom: 8 }}>
        <Reaction reaction={reaction} /><TeamBar {...roomProps} />
      </View>
    </View>
  );
}

function Quiz({ theme, roomProps, reaction, award, leave, room, user, syncMembers = [], sessionInfo = null, onRequestStart, onGameFinished, showToast }) {
  const [phase, setPhase] = useState('setup'); // setup | play | reveal | result
  const [langQ, setLangQ] = useState('ur');
  const [count, setCount] = useState(5);
  const [secs, setSecs] = useState(15);
  const [difficulty, setDifficulty] = useState('Mix');
  const [category, setCategory] = useState('Mix Sab');
  const [qi, setQi] = useState(0);
  const [time, setTime] = useState(15);
  const [scores, setScores] = useState([0, 0, 0, 0]);
  const [players, setPlayers] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({}); // seatId -> {choice, gain}
  const [deadline, setDeadline] = useState(null);
  const [answersOpenAt, setAnswersOpenAt] = useState(0);
  const metaRef = useRef({ gameId: null, hostId: null, sessionId: null });
  const stateRef = useRef(null);
  const awardedRef = useRef(null);
  const localId = (user && user.id) || 'me';
  const humans = humanSeats(syncMembers, user);
  const q = questions[qi];
  const mySeat = players ? players.findIndex((p) => p.id === localId) : -1;
  const picked = answers[localId] ? answers[localId].choice : null;
  const reveal = phase === 'reveal' || phase === 'result';
  const driver = !room || isBotDriver(
    { hostId: metaRef.current.hostId, players }, syncMembers, user);

  const applySnapshot = (s) => {
    if (!s || !Array.isArray(s.players) || !s.players.length) return;
    // Sirf apni accepted session ka game dikhe; browse/setup par purana
    // game zabardasti na ghusay, decline wala bahir hi rahe.
    if (sessionInfo && s.sessionId !== sessionInfo.id) return;
    if (!sessionInfo && room && s.sessionId && s.hostId !== localId) return;
    metaRef.current = { gameId: s.gameId || null, hostId: s.hostId || null, sessionId: s.sessionId || null };
    setPhase(s.phase || 'setup');
    if (s.langQ) setLangQ(s.langQ);
    if (s.count) setCount(s.count);
    if (s.secs) setSecs(s.secs);
    if (s.difficulty) setDifficulty(s.difficulty);
    if (s.category) setCategory(s.category);
    setPlayers(s.players); setQuestions(s.questions || []);
    setScores(s.scores || s.players.map(() => 0));
    setQi(s.qi || 0); setAnswers(s.answers || {});
    setDeadline(s.deadline || null); setAnswersOpenAt(s.answersOpenAt || 0);
    stateRef.current = { ...s };
  };
  const sync = useGameSync({ game: 'quiz', room, user, showToast, onRemote: applySnapshot });
  const baseSnap = () => stateRef.current || {
    gameId: metaRef.current.gameId, hostId: metaRef.current.hostId,
    sessionId: metaRef.current.sessionId,
    phase, langQ, count, secs, difficulty, category,
    players, questions, scores, qi, answers, deadline, answersOpenAt,
  };
  useEffect(() => {
    stateRef.current = {
      gameId: metaRef.current.gameId, hostId: metaRef.current.hostId,
      phase, langQ, count, secs, difficulty, category,
      players, questions, scores, qi, answers, deadline,
    };
  });

  // Reveal: apply every seat's gain at once (bots are scored here, by
  // whichever phone triggers the reveal, so scores land exactly once).
  const buildReveal = (base, nextAnswers) => {
    const qq = (base.questions || [])[base.qi || 0];
    if (!qq) return null;
    const nextScores = (base.players || []).map((p, i) => {
      const cur = (base.scores && base.scores[i]) || 0;
      if (p.bot) return cur + (Math.random() < 0.55 ? 100 + Math.floor(Math.random() * 60) : 0);
      const a = nextAnswers[p.id];
      return cur + (a ? a.gain || 0 : 0);
    });
    return { ...base, phase: 'reveal', answers: nextAnswers, scores: nextScores, deadline: null };
  };
  // Add my answer to a base snapshot; reveal if every human has answered.
  const buildAfterAnswer = (base, myAnswer) => {
    if (!base || base.phase !== 'play' || (base.answers && base.answers[localId])) return null;
    const nextAnswers = { ...(base.answers || {}), [localId]: myAnswer };
    const humansIn = (base.players || []).filter((p) => !p.bot);
    if (humansIn.every((p) => nextAnswers[p.id])) return buildReveal(base, nextAnswers);
    return { ...base, answers: nextAnswers };
  };
  const publishWithMerge = (built, mergeBuild) => {
    applySnapshot(built);
    sync.publish(built, null, (remote) => {
      if (!remote || remote.gameId !== built.gameId || remote.qi !== built.qi) return null;
      const merged = mergeBuild(remote);
      return merged ? { state: merged, turnProfileId: null } : null;
    });
  };

  const start = (override) => {
    if (sync.inRoom && !sync.ready) { showToast('Game load ho raha hai, aik second'); return; }
    if (sync.inRoom && players && phase !== 'setup' && mySeat < 0 && !override) {
      showToast('Tum is quiz mein player nahi ho, dekh sakte ho'); return;
    }
    // Sirf accept karne walay dost player hain; decline wala bahir.
    // Bots sirf solo game ko 4 tak bharte hain.
    const seatHumans = override && override.participants
      ? humanSeats(override.participants, user) : humans;
    let seats = sync.onlineGame
      ? seatHumans.slice(0, 8).map((h) => ({ id: h.id, name: h.name, bot: false }))
      : [{ id: localId, name: (user && user.name) || 'CH', bot: false }];
    if (seats.length < 2) {
      seats = [...seats, ...['Ahmed', 'Bilal', 'Usman']
        .filter((n) => n !== seats[0].name)
        .map((n) => ({ id: `bot-${n.toLowerCase()}`, name: `Bot ${n}`, bot: true }))];
    }
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9) ^ ((room && room.code) ? [...String(room.code)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) : 0)) >>> 0;
    const qs = pickQuizQuestions({ lang: langQ, category, difficulty, count, seed });
    metaRef.current = { gameId: newGameId(), hostId: localId, sessionId: (override && override.sessionId) || null };
    // Jawab countdown ke 1.2 sec baad khuleinge: snapshot sab tak pohanch
    // jaye, creator ko pehle sawal dekh kar head-start na mile.
    const openAt = override && override.startAt ? override.startAt + 1200 : Date.now();
    const built = {
      gameId: metaRef.current.gameId, hostId: localId,
      sessionId: metaRef.current.sessionId, phase: 'play',
      langQ, count, secs, difficulty, category,
      players: seats, questions: qs, scores: seats.map(() => 0),
      qi: 0, answers: {}, answersOpenAt: openAt, deadline: openAt + secs * 1000,
    };
    if (override && override.sessionId) {
      sync.publish(built, null).then(() => {
        const wait = Math.max(0, openAt - 300 - Date.now());
        setTimeout(() => applySnapshot(built), wait);
      });
    } else {
      applySnapshot(built);
      sync.publish(built, null);
    }
  };
  const requestStart = () => {
    if (sync.inRoom && onRequestStart) {
      onRequestStart('quiz', { langQ, count, secs, difficulty, category }, (ov) => start(ov));
    } else start();
  };

  const answer = (choice) => {
    if (phase !== 'play' || !q || picked !== null) return;
    if (answersOpenAt && Date.now() < answersOpenAt) { showToast('Tayyar ho jao, sawal sab ke liye ek sath khulega'); return; }
    if (mySeat < 0) { showToast('Tum is quiz mein player nahi ho, dekh sakte ho'); return; }
    const remaining = deadline
      ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : time;
    const myAnswer = { choice, gain: choice === q[2] ? 100 + remaining * 5 : 0 };
    const built = buildAfterAnswer(baseSnap(), myAnswer);
    if (built) publishWithMerge(built, (remote) => buildAfterAnswer(remote, myAnswer));
  };

  // Countdown from the shared deadline so every phone shows the same time.
  useEffect(() => {
    if (phase !== 'play' || !deadline) return undefined;
    const tick = () => setTime(Math.min(secs, Math.max(0, Math.ceil((deadline - Date.now()) / 1000))));
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [phase, deadline]);

  // Only the driver phone reveals on timeout / advances after a reveal, so
  // two phones never both move the quiz on.
  useEffect(() => {
    if (phase !== 'play' || !deadline || !driver) return undefined;
    const ms = Math.max(0, deadline - Date.now());
    const t = setTimeout(() => {
      const latest = baseSnap();
      const built = buildReveal(latest, latest.answers || {});
      if (built) publishWithMerge(built, (remote) => (
        remote.phase === 'play' ? buildReveal(remote, remote.answers || {}) : null));
    }, ms);
    return () => clearTimeout(t);
  }, [phase, deadline, driver, qi]);
  useEffect(() => {
    if (phase !== 'reveal' || !driver) return undefined;
    const buildNext = (base) => {
      if (!base || base.phase !== 'reveal') return null;
      if ((base.qi || 0) + 1 >= (base.questions || []).length) {
        return { ...base, phase: 'result', deadline: null };
      }
      return {
        ...base, phase: 'play', qi: (base.qi || 0) + 1, answers: {},
        answersOpenAt: Date.now(), deadline: Date.now() + (base.secs || secs) * 1000,
      };
    };
    const t = setTimeout(() => {
      const built = buildNext(baseSnap());
      if (built) publishWithMerge(built, buildNext);
    }, 1400);
    return () => clearTimeout(t);
  }, [phase, driver, qi]);

  useEffect(() => {
    if (phase !== 'result' || mySeat < 0) return;
    const key = metaRef.current.gameId || 'local';
if (awardedRef.current !== key) {
      awardedRef.current = key;
      const order = (players || []).map((p, i) => scores[i] || 0).sort((a, b) => b - a);
      const myScore = scores[mySeat] || 0;
      const rank = order.indexOf(myScore);
      award(rank === 0 ? 60 : rank === 1 ? 35 : 15, rank === 0 ? 25 : rank === 1 ? 15 : 5, rank === 0);
    }
  }, [phase, mySeat]);

  useEffect(() => {
    if (phase === 'result' && sessionInfo && onGameFinished) onGameFinished(sessionInfo.id);
  }, [phase]);
  if (phase === 'setup' && sessionInfo && !players) return (
    <View style={[styles.page, { flex: 1 }]}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>🧠 Quiz Battle</Text>
      <Text style={{ color: theme.sub, fontWeight: '800', marginTop: 10 }}>Game shuru ho raha hai, tayyar ho jao… Pehla sawal sab ko ek hi time par milega.</Text>
      <View style={{ flex: 1 }} />
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );
  if (phase === 'setup') return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>🧠 Quiz Battle</Text>
      <Text style={[styles.section, { color: theme.text }]}>Quiz kis zuban mein ho?</Text>
      <View style={styles.row}>
        <Chip title="Roman Urdu" active={langQ === 'ur'} onPress={() => setLangQ('ur')} />
        <Chip title="English" active={langQ === 'en'} onPress={() => setLangQ('en')} />
        <Chip title="Mix" active={langQ === 'mix'} onPress={() => setLangQ('mix')} />
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Category</Text>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {['Mix Sab', 'General Knowledge', 'Sports', 'Cricket', 'Films', 'History', 'Science', 'Pakistan', 'Animals'].map((c) => <Chip key={c} title={c} active={category === c} onPress={() => setCategory(c)} />)}
      </View>
      <Text style={[styles.section, { color: theme.text }]}>Kitne sawal?</Text>
      <View style={styles.row}>{[5, 10, 15, 20].map((n) => <Chip key={n} title={`${n}`} active={count === n} onPress={() => setCount(n)} />)}</View>
      <Text style={[styles.section, { color: theme.text }]}>Har sawal ka time</Text>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>{[5, 10, 15, 20].map((n) => <Chip key={n} title={`${n} sec`} active={secs === n} onPress={() => setSecs(n)} />)}</View>
      <Text style={[styles.section, { color: theme.text }]}>Difficulty</Text>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>{['Asaan', 'Darmiyana', 'Mushkil', 'Mix'].map((d) => <Chip key={d} title={d} active={difficulty === d} onPress={() => setDifficulty(d)} />)}</View>
      <Text style={{ color: theme.sub, marginVertical: 8 }}>
        {sync.inRoom
          ? `Setup ke baad sab doston ko request jayegi: ${humans.map((h) => h.name).join(', ')}. Jo accept karega wohi khelega, decline wala adda par rahega.`
          : `Sab dost ready hain: ${(user && user.name) || 'CH'} ✓ Bot Ahmed ✓ Bot Bilal ✓ Bot Usman ✓`}
      </Text>
      <Btn title={sync.inRoom ? 'Sab Ko Bulao 📣' : 'Quiz Shuru Karo'} color={PURPLE} textColor="#fff" onPress={requestStart} />
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </ScrollView>
  );
  if (phase === 'result') {
    const order = (players || []).map((p, i) => [p.name, scores[i] || 0]).sort((a, b) => b[1] - a[1]);
    return (
      <View style={[styles.page, { flex: 1 }]}>
        <Text style={[styles.bigTitle, { color: theme.text }]}>🏆 Result</Text>
        {order.map(([n, s], i) => (
          <View key={`${n}-${i}`} style={[styles.card, { backgroundColor: theme.card }]}>
            <Text style={{ fontSize: 24 }}>{['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'][i] || '🎖️'}</Text>
            <Text style={{ flex: 1, fontWeight: '900', color: theme.text }}>{n}</Text>
            <Text style={{ fontWeight: '900', color: theme.text }}>{s} points</Text>
          </View>
        ))}
        <Btn title={sync.inRoom ? 'Rematch · Sab Ko Bulao 📣' : 'Rematch'} color={PURPLE} textColor="#fff" onPress={requestStart} style={{ marginTop: 12 }} />
        <View style={{ flex: 1 }} />
        <LeaveBtn leave={leave} />
        <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
      </View>
    );
  }
  const answeredCount = players
    ? players.filter((p) => !p.bot && answers[p.id]).length : 0;
  const humanCount = players ? players.filter((p) => !p.bot).length : 0;
  return (
    <View style={[styles.page, { flex: 1 }]}>
      <Text style={[styles.hTitle, { color: theme.text }]}>🧠 Quiz Battle · Sawal {qi + 1}/{questions.length}</Text>
      <View style={styles.progress}><View style={{ width: `${Math.min(100, (time / secs) * 100)}%`, height: '100%', backgroundColor: time <= 4 ? '#E53935' : PINK }} /></View>
      <Text style={{ color: theme.text, fontWeight: '900', textAlign: 'center' }}>⏱️ {time} sec</Text>
      <Text style={{ color: theme.sub, fontWeight: '800', textAlign: 'center', marginBottom: 6 }}>
        {reveal ? 'Sahi jawab ye tha!'
          : picked !== null ? `Jawab lag gaya, baqi doston ka intezar… (${answeredCount}/${humanCount})`
            : mySeat < 0 ? 'Tum dekh rahe ho, dost jawab de rahe hain'
              : `Apna jawab chuno (${answeredCount}/${humanCount} de chuke)`}
      </Text>
      <View style={{ flex: 1, justifyContent: 'center' }}>
      <View style={[styles.card, { backgroundColor: theme.card, flexDirection: 'column' }]}>
        <Text style={{ fontWeight: '900', fontSize: 20, color: theme.text }}>{q && q[0]}</Text>
      </View>
      {q && q[1].map((opt, i) => (
        <Pressable key={opt} onPress={() => answer(i)} style={[styles.option,
          !reveal && picked === i && { backgroundColor: YELLOW },
          reveal && i === q[2] && { backgroundColor: '#35C759' },
          reveal && picked === i && i !== q[2] && { backgroundColor: '#E53935' }]}>
          <Text style={{ fontWeight: '900', fontSize: 17, color: reveal && (picked === i || i === q[2]) ? '#fff' : '#111' }}>{String.fromCharCode(65 + i)}. {opt}</Text>
        </Pressable>
      ))}
      <View style={styles.row}>
        {(players || []).map((p, i) => <Text key={p.id} style={[styles.badgePill, { backgroundColor: [PURPLE, PINK, '#35C759', '#FF9500', BLUE, '#E53935', '#00ACC1', '#8E24AA'][i % 8], color: '#fff' }]}>{p.name}: {scores[i] || 0}</Text>)}
      </View>
      </View>
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );
}

function Draw({ theme, roomProps, reaction, award, leave, room, user, syncMembers = [], sessionInfo = null, onRequestStart, onGameFinished, showToast }) {
  const words = ['Billi', 'Ghar', 'Car', 'Ped', 'Machli', 'Jahaz', 'Seb', 'Suraj'];
  const [phase, setPhase] = useState('choosing'); // choosing | drawing | done
  const [word, setWord] = useState(null);
  const [dots, setDots] = useState([]); // normalized {x:0..1, y:0..1, color}
  const [color, setColor] = useState('#111111');
  const colorRef = useRef('#111111');
  const [guess, setGuess] = useState('');
  const [secretWord, setSecretWord] = useState('');
  const [feed, setFeed] = useState([]);
  const [players, setPlayers] = useState(null);
  const [scores, setScores] = useState([]);
  const [drawerId, setDrawerId] = useState(null);
  const [round, setRound] = useState(1);
  const [deadline, setDeadline] = useState(null);
  const [drawOpenAt, setDrawOpenAt] = useState(0);
  const [winnerId, setWinnerId] = useState(null);
  const [time, setTime] = useState(60);
  const [canvasSize, setCanvasSize] = useState({ width: 300, height: 250 });
  const metaRef = useRef({ gameId: null, hostId: null, roundId: null, sessionId: null });
  const awardedRef = useRef(null);
  const localId = (user && user.id) || 'me';
  const humans = humanSeats(syncMembers, user);
  const humanPlayers = (players || []).filter((p) => !p.bot);
  const solo = humanPlayers.length <= 1;
  const isDrawer = drawerId === localId;
  const mySeat = players ? players.findIndex((p) => p.id === localId) : -1;
  const myScore = mySeat >= 0 ? (scores[mySeat] || 0) : 0;
  const choices = useMemo(
    () => [...words].sort(() => Math.random() - 0.5).slice(0, 4),
    [phase === 'choosing', round]);

  const applySnapshot = (s) => {
    if (!s || !s.phase) return;
    if (sessionInfo && s.sessionId !== sessionInfo.id) return;
    if (!sessionInfo && room && s.sessionId && s.hostId !== localId) return;
    metaRef.current = {
      gameId: s.gameId || null, hostId: s.hostId || null,
      roundId: s.roundId || null, sessionId: s.sessionId || null,
    };
    setPhase(s.phase); setWord(s.word || null); setDots(s.dots || []);
    setFeed(s.feed || []); setPlayers(s.players || null);
    setScores(s.scores || []); setDrawerId(s.drawerId || null);
    setRound(s.round || 1); setDeadline(s.deadline || null);
    setDrawOpenAt(s.drawOpenAt || 0);
    setWinnerId(s.winnerId || null);
  };
  const sync = useGameSync({ game: 'draw', room, user, showToast, onRemote: applySnapshot });
  const baseSnap = () => ({
    gameId: metaRef.current.gameId, hostId: metaRef.current.hostId,
    sessionId: metaRef.current.sessionId,
    roundId: metaRef.current.roundId, round, phase, word, dots, feed,
    players, scores, drawerId, deadline, drawOpenAt, winnerId, lastGuess: stateRef.current ? stateRef.current.lastGuess : null,
  });
  const stateRef = useRef(null);
  stateRef.current = { ...baseSnap(), solo, isDrawer };
  const publishSnap = (s, mergeBuild) => {
    applySnapshot(s);
    sync.publish(s, s.drawerId && !(s.players || []).some((p) => p.id === s.drawerId && p.bot)
      ? s.drawerId : null,
    mergeBuild ? (remote) => {
      if (!remote || remote.roundId !== s.roundId) return null;
      const merged = mergeBuild(remote);
      return merged ? { state: merged, turnProfileId: merged.drawerId || null } : null;
    } : null);
  };

  const buildGuess = (base, guesserId, guesserName, text) => {
    if (!base || base.phase !== 'drawing') return null;
    const nextPlayers = [...(base.players || [])];
    const nextScores = [...(base.scores || [])];
    let idx = nextPlayers.findIndex((p) => p.id === guesserId);
    if (idx < 0) {
      nextPlayers.push({ id: guesserId, name: guesserName, bot: false });
      nextScores.push(0);
      idx = nextPlayers.length - 1;
    }
    const ok = !!base.word && text.trim().toLowerCase() === String(base.word).toLowerCase();
    const remaining = base.deadline
      ? Math.min(60, Math.max(0, Math.ceil((base.deadline - Date.now()) / 1000))) : 0;
    if (ok) nextScores[idx] = (nextScores[idx] || 0) + 100 + remaining;
    return {
      ...base, players: nextPlayers, scores: nextScores,
      feed: [...(base.feed || []), `${guesserName}: ${text.trim()}${ok ? ' ✓ sahi!' : ''}`],
      phase: ok ? 'done' : base.phase,
      winnerId: ok ? guesserId : base.winnerId || null,
      lastGuess: { id: guesserId, name: guesserName, text: text.trim() },
      deadline: ok ? null : base.deadline,
    };
  };

  const chooseWord = (w, override) => {
    if (sync.inRoom && !sync.ready) { showToast('Game load ho raha hai, aik second'); return; }
    const drawerGone = drawerId && sync.inRoom
      && !syncMembers.some((m) => m.id === drawerId);
    if (!override && drawerId && drawerId !== localId && !drawerGone) {
      showToast('Drawing wala dost lafz chun raha hai'); return;
    }
    // Sirf accept karne walay player hain; decline wala bahir. Bots sirf
    // solo game mein guess karte hain.
    const seatHumans = override && override.participants
      ? humanSeats(override.participants, user) : humans;
    let seats = (players && !sync.onlineGame && !override) ? [...players] : (sync.onlineGame
      ? seatHumans.slice(0, 8).map((h) => ({ id: h.id, name: h.name, bot: false }))
      : [{ id: localId, name: (user && user.name) || 'CH', bot: false }]);
let nextScores = seats.map((p) => {
      const old = players ? players.findIndex((x) => x.id === p.id) : -1;
      return old >= 0 ? (scores[old] || 0) : 0;
    });
    if (sync.onlineGame && !override) { // agle round mein naye dost bhi aa sakte hain
      humans.forEach((h) => {
        if (!seats.some((p) => p.id === h.id) && seats.length < 8) {
          seats.push({ id: h.id, name: h.name, bot: false }); nextScores.push(0);
        }
      });
    }
    if (seats.filter((p) => !p.bot).length < 2 && !seats.some((p) => p.bot)) {
      ['Ahmed', 'Bilal', 'Usman'].filter((n) => n !== seats[0].name).forEach((n) => {
        seats.push({ id: `bot-${n.toLowerCase()}`, name: `Bot ${n}`, bot: true });
        nextScores.push(0);
      });
    }
    metaRef.current = {
      gameId: override ? newGameId() : (metaRef.current.gameId || newGameId()),
      hostId: override ? localId : (metaRef.current.hostId || localId),
      roundId: newGameId(),
      sessionId: override ? override.sessionId : metaRef.current.sessionId,
    };
    // Drawing countdown ke 1.2 sec baad khulegi taake snapshot sab tak
    // pohanch jaye, drawer ko head-start na mile.
    const openAt = override && override.startAt ? override.startAt + 1200 : Date.now();
    const built = {
      gameId: metaRef.current.gameId, hostId: metaRef.current.hostId,
      sessionId: metaRef.current.sessionId,
      roundId: metaRef.current.roundId, round: override ? 1 : round,
      phase: 'drawing', word: w,
      dots: [], feed: [], players: seats,
      scores: override ? seats.map(() => 0) : nextScores,
      drawerId: override ? localId : (drawerGone ? localId : (drawerId || localId)),
      drawOpenAt: openAt, deadline: openAt + 60000, winnerId: null,
    };
    if (override && override.sessionId) {
      sync.publish(built, built.drawerId).then(() => {
        const wait = Math.max(0, openAt - 300 - Date.now());
        setTimeout(() => applySnapshot(built), wait);
      });
    } else {
      publishSnap(built);
    }
  };
  const requestStart = (w) => {
    if (sync.inRoom && onRequestStart) {
      onRequestStart('draw', { roundSec: 60 }, (ov) => chooseWord(w, ov));
    } else chooseWord(w);
  };

  const submitGuess = () => {
    const text = guess.trim();
    if (!text || phase !== 'drawing') return;
    if (drawOpenAt && Date.now() < drawOpenAt) { showToast('Tayyar ho jao, drawing sab ke liye ek sath khulegi'); return; }
    if (isDrawer && !solo) { showToast('Drawing tum bana rahe ho, guess dost kareinge'); return; }
    setGuess('');
    const myName = (user && user.name) || 'Main';
    const built = buildGuess(baseSnap(), localId, myName, text);
    if (built) publishSnap(built, (remote) => buildGuess(remote, localId, myName, text));
  };

  const nextRound = () => {
    if (sync.inRoom && players && mySeat < 0) {
      showToast('Tum is game mein player nahi ho, dekh sakte ho'); return;
    }
    const humanSeatsIn = (players || []).filter((p) => !p.bot);
    const curIdx = humanSeatsIn.findIndex((p) => p.id === drawerId);
    const nextDrawer = humanSeatsIn.length
      ? humanSeatsIn[(curIdx + 1) % humanSeatsIn.length].id : localId;
    metaRef.current = { ...metaRef.current, roundId: newGameId() };
    publishSnap({
      ...baseSnap(), roundId: metaRef.current.roundId, round: round + 1,
      phase: 'choosing', word: null, dots: [], feed: [], deadline: null, drawOpenAt: 0,
      winnerId: null, drawerId: nextDrawer,
    });
  };

  // Drawing: only the drawer draws; strokes are normalized so they land in
  // the same place on every screen, and debounced before publishing.
  const dotsRef = useRef([]);
  dotsRef.current = dots;
  const canvasRef = useRef(canvasSize);
  canvasRef.current = canvasSize;
  const addDot = (e) => {
    const st = stateRef.current;
    if (!st || st.phase !== 'drawing' || !st.isDrawer) return;
    if (drawOpenAt && Date.now() < drawOpenAt) return;
    const { width, height } = canvasRef.current;
    if (!width || !height) return;
    const dot = {
      x: Math.min(1, Math.max(0, e.nativeEvent.locationX / width)),
      y: Math.min(1, Math.max(0, e.nativeEvent.locationY / height)),
      color: colorRef.current,
    };
    const nextDots = [...dotsRef.current.slice(-900), dot];
    dotsRef.current = nextDots;
    setDots(nextDots);
    sync.publishDebounced(() => { const st2 = stateRef.current; const { solo: _s, isDrawer: _d, ...snapOnly } = st2; return { ...snapOnly, dots: dotsRef.current }; }, drawerId, 350);
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => addDotRef.current(e),
    onPanResponderMove: (e) => addDotRef.current(e),
    onPanResponderRelease: () => flushRef.current(),
    onPanResponderTerminate: () => flushRef.current(),
  })).current;
  const addDotRef = useRef(addDot);
  addDotRef.current = addDot;
  const flushRef = useRef(() => {});
  flushRef.current = () => {
    const st = stateRef.current;
    if (st && st.phase === 'drawing' && st.isDrawer) {
      sync.publish({ ...baseSnap(), dots: dotsRef.current }, drawerId);
    }
  };

  // Shared countdown; the drawer (or, if they left, the bot driver) ends it.
  useEffect(() => {
    if (phase !== 'drawing' || !deadline) return undefined;
    const tick = () => setTime(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [phase, deadline]);
  useEffect(() => {
    if (phase !== 'drawing' || !deadline) return undefined;
    const drawerPresent = syncMembers.some((m) => m.id === drawerId);
    const iEndIt = !sync.inRoom || isDrawer
      || (!drawerPresent && isBotDriver(
        { hostId: metaRef.current.hostId, players }, syncMembers, user));
    if (!iEndIt) return undefined;
    const t = setTimeout(() => {
      const st = stateRef.current;
      if (!st || st.phase !== 'drawing') return;
      const { solo: _s, isDrawer: _d, ...snapOnly } = st;
      publishSnap({ ...snapOnly, phase: 'done', deadline: null });
    }, Math.max(0, deadline - Date.now()));
    return () => clearTimeout(t);
  }, [phase, deadline, isDrawer, syncMembers]);

  // Solo only: bots guess, as before. With 2+ dost there are no bots.
  useEffect(() => {
    if (phase !== 'drawing' || !solo) return undefined;
    const guesses = ['Ghar?', 'Billi lag rahi hai', 'Car hai?', 'Ped?', 'Machli!'];
    const t = setInterval(() => {
      const st = stateRef.current;
      if (!st || st.phase !== 'drawing') return;
      const bots = (st.players || []).filter((p) => p.bot);
      if (!bots.length) return;
      const n = (st.feed || []).length;
      const bot = bots[n % bots.length];
      const text = st.word && n >= guesses.length ? st.word : guesses[n % guesses.length];
      const { solo: _s, isDrawer: _d, ...snapOnly } = st;
      const built = buildGuess(snapOnly, bot.id, bot.name, text);
      if (built) publishSnap(built, (remote) => buildGuess(remote, bot.id, bot.name, text));
    }, 7000);
    return () => clearInterval(t);
  }, [phase, solo]);

  useEffect(() => {
    if (phase !== 'done' || !winnerId) return;
    const key = metaRef.current.roundId || 'local';
    if ((winnerId === localId || (solo && isDrawer)) && awardedRef.current !== key) {
      awardedRef.current = key;
      award(50, 20);
    }
  }, [phase, winnerId, solo, isDrawer]);

  if (phase === 'choosing' && sessionInfo && !players) return (
    <View style={[styles.page, { flex: 1 }]}>
      <Text style={[styles.bigTitle, { color: theme.text }]}>✏️ Draw & Guess</Text>
      <Text style={{ color: theme.sub, fontWeight: '800', marginTop: 10 }}>Game shuru ho raha hai, tayyar ho jao… Drawing sab ko ek hi time par milegi.</Text>
      <View style={{ flex: 1 }} />
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );
  if (phase === 'choosing') {
    const drawerName = players && drawerId
      ? ((players.find((p) => p.id === drawerId) || {}).name || 'Dost') : null;
    const iChoose = !drawerId || isDrawer
      || (sync.inRoom && !syncMembers.some((m) => m.id === drawerId));
    return (
      <View style={[styles.page, { flex: 1 }]}>
        <Text style={[styles.bigTitle, { color: theme.text }]}>✏️ Draw & Guess</Text>
        <Text style={{ color: theme.sub, fontWeight: '700' }}>
          {iChoose
            ? (sync.inRoom
              ? 'Secret lafz likho (marzi hai), phir sab doston ko request bhejo. Jo accept karega wohi khelega, tum drawing banaoge.'
              : 'Game shuru karo aur jo marzi drawing banao, dost guess kareinge.')
            : `${drawerName} game shuru kar raha hai, tum guess karoge. Thoda intezar karo…`}
        </Text>
        {sync.inRoom && (
          <Text style={{ color: theme.sub, fontWeight: '700', marginTop: 6 }}>
            {`Request in doston ko jayegi: ${humans.map((h) => h.name).join(', ')}. Decline wala adda par rahega.`}
          </Text>
        )}
        {iChoose && (
          <>
            <TextInput value={secretWord} onChangeText={setSecretWord}
              placeholder="Apna secret lafz likho (optional)"
              placeholderTextColor="#888" autoCapitalize="none"
              style={[styles.input, { backgroundColor: theme.input, color: theme.text, marginTop: 14 }]} />
            <Btn title={sync.inRoom ? 'Sab Ko Bulao 📣' : 'Game Shuru Karo'} color={PINK} textColor="#fff"
              onPress={() => { const w = secretWord.trim(); setSecretWord(''); requestStart(w || null); }}
              style={{ marginTop: 8 }} />
          </>
        )}
        <View style={{ flex: 1 }} />
        <LeaveBtn leave={leave} />
        <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
      </View>
    );
  }
  const drawerName = players
    ? ((players.find((p) => p.id === drawerId) || {}).name || 'Dost') : 'Dost';
  return (
    <View style={[styles.page, { flex: 1 }]}>
      <Text style={[styles.hTitle, { color: theme.text }]}>
        ✏️ {isDrawer ? (word ? `Lafz: ${word}` : 'Jo marzi drawing banao') : `${drawerName} drawing bana raha hai, guess karo`} · ⏱️ {time} sec · Score {myScore}
      </Text>
      <View {...pan.panHandlers} style={[styles.canvas, { flex: 1, minHeight: 230 }]}
        onLayout={(e) => setCanvasSize(e.nativeEvent.layout)}>
        {dots.map((d, i) => <View key={i} style={{ position: 'absolute', left: d.x * canvasSize.width - 4, top: d.y * canvasSize.height - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: d.color }} />)}
        {!dots.length && <Text style={{ color: '#999', fontWeight: '800', textAlign: 'center', marginTop: 90 }}>{isDrawer ? 'Ungli se yahan drawing banao' : 'Drawing aa rahi hai…'}</Text>}
      </View>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {['#111111', '#E53935', '#1E88E5', '#43A047', '#FB8C00', '#FFFFFF'].map((c) => (
          <Pressable key={c} onPress={() => { setColor(c); colorRef.current = c; }} style={[styles.colorPick, { backgroundColor: c }, color === c && { borderWidth: 4 }]} />
        ))}
        <Btn title="Saaf Karo" color="#ccc" onPress={() => {
          if (!isDrawer) { showToast('Sirf drawing wala dost saaf kar sakta hai'); return; }
          setDots([]); dotsRef.current = [];
          publishSnap({ ...baseSnap(), dots: [] });
        }} />
      </View>
      <ScrollView style={{ maxHeight: 110 }}>
        {feed.map((f, i) => <Text key={i} style={{ color: theme.text, fontWeight: '700' }}>{f}</Text>)}
        {phase === 'done' && <Text style={{ color: '#2E7D32', fontWeight: '900', fontSize: 17 }}>{word ? `Round khatam! Lafz tha: ${word}. Score: ${myScore}` : `Round khatam! Score: ${myScore}`}</Text>}
      </ScrollView>
      <View style={styles.row}>
        <TextInput value={guess} onChangeText={setGuess} placeholder="Apna guess likho" placeholderTextColor="#888"
          style={[styles.input, { flex: 1, backgroundColor: theme.input, color: theme.text }]} />
        <Btn title="Guess" color={PINK} textColor="#fff" onPress={submitGuess} />
      </View>
      {phase === 'drawing' && isDrawer && !word && feed.length > 0 && <Btn title="Aakhri Guess Sahi Tha!" color="#35C759" textColor="#fff" onPress={() => {
          const st = stateRef.current; const lg = st && st.lastGuess;
          if (!lg) { showToast('Abhi koi guess nahi aaya'); return; }
          const built = buildGuess({ ...baseSnap(), word: lg.text }, lg.id, lg.name, lg.text);
          if (built) publishSnap({ ...built, word: lg.text }, (remote) => buildGuess({ ...remote, word: lg.text }, lg.id, lg.name, lg.text));
        }} style={{ marginTop: 8 }} />}
      {phase === 'drawing' && isDrawer && <Btn title="Round Khatam Karo" color="#ccc" onPress={() => publishSnap({ ...baseSnap(), phase: 'done', deadline: null })} style={{ marginTop: 8 }} />}
      {phase === 'done' && <Btn title="Agla Round" onPress={nextRound} style={{ marginTop: 8 }} />}
      <LeaveBtn leave={leave} />
      <View style={{ marginTop: 6 }}><Reaction reaction={reaction} /><TeamBar {...roomProps} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 14, paddingBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  hTitle: { fontSize: 20, fontWeight: '900' },
  bigTitle: { fontSize: 30, fontWeight: '900', marginVertical: 10 },
  section: { fontSize: 17, fontWeight: '900', marginTop: 14, marginBottom: 8 },
  logo: { backgroundColor: YELLOW, borderWidth: 3, borderColor: '#111', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ rotate: '-7deg' }], shadowColor: '#171321', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 },
  logoDot: { position: 'absolute', borderRadius: 999, borderWidth: 2, borderColor: '#111' },
  gear: { width: 43, height: 43, borderRadius: 22, backgroundColor: '#fff', borderWidth: 3, borderColor: '#000', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 },
  btn: { borderWidth: 3, borderColor: '#111', borderRadius: 16, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 },
  btnText: { fontWeight: '900', fontSize: 15 },
  chip: { backgroundColor: 'rgba(255,255,255,0.94)', borderWidth: 2.5, borderColor: '#000', borderRadius: 99, paddingVertical: 9, paddingHorizontal: 14, justifyContent: 'center', marginRight: 8, marginBottom: 8, shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 },
  chipText: { color: '#171321', fontWeight: '900', fontSize: 11.5, lineHeight: 16, includeFontPadding: false },
  input: { backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', borderRadius: 14, padding: 11, marginVertical: 6, fontSize: 15, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 3, borderColor: '#111', borderRadius: 18, padding: 12, marginBottom: 10 },
  hero: { marginTop: 21, borderWidth: 3, borderColor: '#171321', borderRadius: 31, backgroundColor: '#fff', overflow: 'hidden', transform: [{ rotate: '-0.5deg' }], shadowColor: '#171321', shadowOffset: { width: 8, height: 8 }, shadowOpacity: 1, shadowRadius: 0, elevation: 8 },
  heroScene: { minHeight: 168, padding: 20, paddingHorizontal: 18, backgroundColor: '#F9A8D4', overflow: 'hidden' },
  sunCircle: { position: 'absolute', right: 18, top: 15, width: 54, height: 54, borderRadius: 27, backgroundColor: '#FACC15', borderWidth: 3, borderColor: '#171321', zIndex: 1 },
  tapHint: { backgroundColor: '#171321', color: '#fff', borderRadius: 99, paddingVertical: 3, paddingHorizontal: 8, fontSize: 9, fontWeight: '900', marginTop: 8, overflow: 'hidden' },
  heroBottom: { padding: 18, paddingTop: 16, backgroundColor: '#FFF7ED' },
  homePill: { borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 7, paddingHorizontal: 11, fontSize: 11.5, fontWeight: '900', color: '#171321', overflow: 'hidden' },
  homeProgress: { height: 15, borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, backgroundColor: '#fff', overflow: 'hidden', marginTop: 15 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 23, marginBottom: 11 },
  countPill: { backgroundColor: '#171321', color: '#fff', borderRadius: 99, fontSize: 11, fontWeight: '900', overflow: 'hidden' },
  createBtn: { borderWidth: 3, borderColor: '#171321', borderRadius: 26, padding: 18, marginTop: 16, backgroundColor: '#DB2777', transform: [{ rotate: '-0.6deg' }], shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 7 },
  joinBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 13, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 22, padding: 6, shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 },
  joinBtn: { borderWidth: 2.5, borderColor: '#171321', borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: '#FACC15' },
  roomCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#FFF7ED', borderWidth: 3, borderColor: '#171321', borderRadius: 25, padding: 12, marginTop: 11, shadowColor: '#171321', shadowOffset: { width: 6, height: 6 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 },
  liveTag: { backgroundColor: '#DC2626', color: '#fff', fontSize: 9, fontWeight: '900', overflow: 'hidden' },
  ghusBtn: { borderWidth: 2.5, borderColor: '#171321', borderRadius: 99, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#4ADE80' },
  sun: { position: 'absolute', right: 10, top: 6, fontSize: 44 },
  heroAvatar: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', borderRadius: 20, padding: 10, alignItems: 'center' },
  bubble: { flex: 1, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 21, padding: 14, paddingVertical: 13, transform: [{ rotate: '1deg' }], shadowColor: '#171321', shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  badgePill: { borderWidth: 2, borderColor: '#111', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10, fontWeight: '900', overflow: 'hidden' },
  progress: { height: 16, backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', borderRadius: 999, overflow: 'hidden', marginVertical: 10 },
  sectionCard: { minWidth: 0, borderWidth: 3, borderColor: '#171321', borderRadius: 27, padding: 16, paddingHorizontal: 12, minHeight: 138, overflow: 'hidden', shadowColor: '#171321', shadowOffset: { width: 6, height: 6 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 },
  sectionIcon: { backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#171321', borderRadius: 16, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  bottomNav: { flexDirection: 'row', marginHorizontal: 13, marginBottom: 8, backgroundColor: '#fff', borderWidth: 3, borderColor: '#171321', borderRadius: 28, padding: 8, paddingHorizontal: 6, gap: 4, shadowColor: '#171321', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 7 },
  navItem: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 2, borderRadius: 20 },
  navActive: { backgroundColor: '#FACC15', borderWidth: 2.5, borderColor: '#171321', transform: [{ rotate: '-1deg' }] },
  avatar: { borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  hostRing: { borderColor: '#FACC15', borderWidth: 3, shadowColor: '#FACC15', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 8, elevation: 6 },
  crown: { position: 'absolute', top: -12, alignSelf: 'center', fontSize: 12, lineHeight: 14, color: '#FACC15', fontWeight: '900', zIndex: 2, transform: [{ rotate: '-5deg' }] },
  onlineDot: { position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: 6, borderWidth: 2.5, borderColor: '#0D1017' },
  badge: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: '#DC2626', borderWidth: 2, borderColor: '#0D1017', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900', lineHeight: 12 },
  avatarName: { color: '#fff', fontSize: 9.5, lineHeight: 12, fontWeight: '800', marginTop: 2 },
  teamBar: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', width: '100%', backgroundColor: '#0D1017', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.18)', borderRadius: 36, paddingVertical: 4, paddingHorizontal: 8, gap: 6, marginTop: 0, height: 70 },
  ctrlBtn: { width: 39, height: 39, flexShrink: 0, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  divider: { width: 1.5, height: 44, flexShrink: 0, backgroundColor: 'rgba(255,255,255,0.35)', marginHorizontal: 2 },
  roundBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', borderWidth: 3, borderColor: '#000', alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  reaction: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 3, borderColor: '#000', borderRadius: 19, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, marginBottom: 8, transform: [{ rotate: '-1deg' }], shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 },
  reactionAvatar: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#111', alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', paddingHorizontal: 12 },
  sheet: { backgroundColor: '#fff', borderWidth: 3, borderColor: '#000', borderRadius: 25, padding: 16, maxHeight: '82%', marginBottom: 86, shadowColor: '#000', shadowOffset: { width: 7, height: 7 }, shadowOpacity: 1, shadowRadius: 0, elevation: 7 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: '#171321', flex: 1, marginRight: 34 },
  closeBtn: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#FDE047', borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 2 },
  msg: { alignSelf: 'flex-start', backgroundColor: '#EFF6FF', borderWidth: 2.5, borderColor: '#000', borderRadius: 17, paddingVertical: 9, paddingHorizontal: 11, marginBottom: 9, maxWidth: '88%', shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiBtn: { width: '14.5%', aspectRatio: 1, borderRadius: 16, backgroundColor: '#FFF7ED', borderWidth: 2.5, borderColor: '#000', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 2 },
  settingRow: { flexDirection: 'row', backgroundColor: '#fff', borderWidth: 2, borderColor: '#111', borderRadius: 14, padding: 12, marginBottom: 8 },
  toast: { position: 'absolute', bottom: 110, left: 14, right: 14, zIndex: 50, elevation: 8, alignSelf: 'center', backgroundColor: '#111', borderRadius: 999, paddingVertical: 10, paddingHorizontal: 18 },
  pick: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', alignItems: 'center', justifyContent: 'center' },
  pickActive: { backgroundColor: YELLOW, borderWidth: 4 },
  colorPick: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: '#111' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shopCard: { width: '31%', borderWidth: 3, borderColor: '#111', borderRadius: 18, padding: 10, alignItems: 'center' },
  reelBox: { flex: 1, overflow: 'hidden', position: 'relative', backgroundColor: '#000' },
  reelOptions: { position: 'absolute', right: 8, bottom: 14, alignItems: 'center', gap: 9, zIndex: 6 },
  reelBtn: { width: 47, height: 47, borderRadius: 24, borderWidth: 3, borderColor: '#000', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 },
  reelBtnText: { color: '#fff', fontSize: 9, lineHeight: 11, fontWeight: '900', marginTop: 2, paddingVertical: 1, paddingHorizontal: 6, borderRadius: 999, backgroundColor: 'rgba(23,19,33,0.55)', overflow: 'hidden', textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 },
  reelCaption: { position: 'absolute', left: 16, right: 84, bottom: 98, zIndex: 6 },
  thumb: { width: 92, height: 64, borderRadius: 14, borderWidth: 3, borderColor: '#111', alignItems: 'center', justifyContent: 'center' },
  dur: { position: 'absolute', right: 4, bottom: 3, backgroundColor: '#000', color: '#fff', fontSize: 11, fontWeight: '800', paddingHorizontal: 4, borderRadius: 4, overflow: 'hidden' },
  playerBox: { width: '100%', aspectRatio: 16 / 9, position: 'relative', borderWidth: 3, borderColor: '#111', borderRadius: 20, marginTop: 8 },
  playBtn: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', alignItems: 'center', justifyContent: 'center' },
  gameCard: { width: '31%', borderWidth: 3, borderColor: '#111', borderRadius: 18, padding: 8, alignItems: 'center' },
  gameThumb: { width: '100%', height: 76, overflow: 'hidden', borderRadius: 14, borderWidth: 3, borderColor: '#111', alignItems: 'center', justifyContent: 'center', marginBottom: 7 },
  gameBadge: { color: '#fff', fontWeight: '900', fontSize: 11, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8, marginTop: 5, overflow: 'hidden' },
  modeCard: { flex: 1, backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', borderRadius: 18, padding: 14 },
  playerPill: { borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10, borderWidth: 2, borderColor: '#111' },
  board: { width: '100%', aspectRatio: 1, backgroundColor: '#FFF8E1', borderWidth: 3, borderColor: '#111', borderRadius: 14, position: 'relative', overflow: 'hidden' },
  base: { position: 'absolute', borderWidth: 1, borderColor: '#333', borderRadius: 6, padding: '5.5%' },
  baseInner: { flex: 1, backgroundColor: '#fff', borderRadius: 14, position: 'relative' },
  baseSpot: { position: 'absolute', width: '30%', height: '30%', borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  token: { width: '72%', height: '72%', borderRadius: 999, borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOffset: { width: 1, height: 2 }, shadowOpacity: 0.35, shadowRadius: 2, elevation: 3 },
  tokenGlow: { borderColor: '#FFD11A', borderWidth: 5 },
  centerHome: { position: 'absolute', left: '42%', top: '42%', width: '16%', height: '16%', backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  trackToken: { position: 'absolute', borderRadius: 999, borderWidth: 2, borderColor: '#fff', zIndex: 3, shadowColor: '#000', shadowOffset: { width: 1, height: 2 }, shadowOpacity: 0.4, shadowRadius: 2, elevation: 3 },
  dice: { width: 58, height: 58, borderRadius: 16, backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', alignItems: 'center', justifyContent: 'center' },
  option: { backgroundColor: '#fff', borderWidth: 3, borderColor: '#111', borderRadius: 16, padding: 15, marginBottom: 10 },
  canvas: { height: 230, backgroundColor: '#fff', borderWidth: 4, borderColor: '#111', borderRadius: 20, overflow: 'hidden', marginVertical: 8 },
});
