import React, { useRef, useMemo, useEffect, useState } from 'react'
import { useFrame, useLoader, extend } from '@react-three/fiber'
import * as THREE from 'three'
import { shaderMaterial, Text } from '@react-three/drei'

const IMAGE_PATHS = Array.from({ length: 526 }, (_, i) => `/photos/img_${i + 1}.jpg`)

// Build video paths — prefer mp4, fall back to mov
const VIDEO_PATHS = [
  ...Array.from({ length: 8 }, (_, i) => `/videos/vid_${i + 1}.mp4`),
  '/videos/vid_9.mov',
  ...Array.from({ length: 12 }, (_, i) => `/videos/vid_${i + 10}.mov`),
  '/videos/vid_22.mp4', '/videos/vid_23.mp4', '/videos/vid_24.mp4',
]

// ═══════════════════════════════════════════
// SHADERS
// ═══════════════════════════════════════════

const ImageParticleMaterial = shaderMaterial(
  { uTexture: null, uGlow: 0.5, uTime: 0 },
  `varying vec2 vUv;
   void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `uniform sampler2D uTexture; uniform float uGlow; uniform float uTime; varying vec2 vUv;
   void main() {
     vec4 tex = texture2D(uTexture, vUv);
     vec3 c = tex.rgb;
     float lum = dot(c, vec3(0.299, 0.587, 0.114));
     c += pow(lum, 1.2) * uGlow * vec3(0.4, 0.42, 0.45);
     gl_FragColor = vec4(c, 1.0);
   }`
)

const MusicMaterial = shaderMaterial(
  { uSeed: 0, uTint: new THREE.Color('#ffffff'), uOpacity: 0.9, uTime: 0 },
  `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `uniform float uSeed; uniform vec3 uTint; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
   float h(float n) { return fract(sin(n) * 43758.5453); }
   void main() {
     vec2 uv = vUv; float s = uSeed;
     vec3 c1 = vec3(h(s*12.99), h(s*78.23), h(s*45.16)) * 0.4 + 0.4;
     vec3 c2 = vec3(h(s*33.71), h(s*91.18), h(s*67.45)) * 0.4 + 0.4;
     float a = h(s * 93.12) * 6.28;
     vec3 c = mix(c1, c2, clamp(dot(uv-0.5, vec2(cos(a), sin(a)))+0.5, 0.0, 1.0));
     c = mix(c, c * 0.85 + uTint * 0.3, smoothstep(0.22, 0.16, length(uv - vec2(h(s*55.0)*0.6+0.2, h(s*77.0)*0.6+0.2))));
     c = mix(c, uTint, 0.12);
     vec2 e = abs(uv - 0.5);
     gl_FragColor = vec4(c, uOpacity * smoothstep(0.5, 0.47, max(e.x, e.y)));
   }`
)

const RipMaterial = shaderMaterial(
  { uOpacity: 0.3, uSeed: 0, uTime: 0 },
  `varying vec2 vUv;
   void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `uniform float uOpacity; uniform float uSeed; uniform float uTime; varying vec2 vUv;
   float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
   float noise(vec2 p) {
     vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
     return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
   }
   void main() {
     vec2 uv = vUv;
     float n1 = noise(vec2(uv.y * 8.0 + uSeed, uSeed * 3.7)) * 0.4;
     float n2 = noise(vec2(uv.y * 20.0 + uSeed * 2.0, uSeed * 7.1 + uTime * 0.3)) * 0.2;
     float n3 = noise(vec2(uv.y * 50.0 + uSeed * 5.0, uSeed * 11.3)) * 0.08;
     float edgeNoise = n1 + n2 + n3;
     float centerDist = abs(uv.x - 0.5) * 2.0;
     float ripWidth = 0.3 + edgeNoise;
     float taper = smoothstep(0.0, 0.15, uv.y) * smoothstep(1.0, 0.85, uv.y);
     ripWidth *= taper;
     float edge = smoothstep(ripWidth, ripWidth - 0.15, centerDist);
     float inner = smoothstep(0.0, ripWidth * 0.5, centerDist);
     float darkness = mix(0.06, 0.18, inner);
     vec3 col = vec3(darkness);
     float alpha = edge * taper * uOpacity;
     float flicker = noise(vec2(uTime * 2.0 + uSeed * 10.0, uSeed));
     alpha *= smoothstep(0.15, 0.4, flicker);
     gl_FragColor = vec4(col, alpha);
   }`
)

extend({ ImageParticleMaterial, MusicMaterial, RipMaterial })

// ═══════════════════════════════════════════
// DATA
// ═══════════════════════════════════════════

const DATA_FRAGMENTS = [
  '98.2%', '2:47am', '127 bpm', '23°C', '3.2 mi',
  '52 min', '1,247', '△ 12.4', '67%', '4:33am',
  '142/90', '0.91', '36.8°', '△ -3.1', '♡ 72',
  '88 dB', '11:11pm', '5,280', '2.4 GB', '99.7%',
  '6:15am', '0.73', '48 bpm', '94%', '12.8k',
  '3:22am', '78%', '0.88', '156 bpm', '41°C',
  '7.2 hrs', '△ 8.9', '1,024', '62 dB', '5:01am'
]

const CODE_SNIPPETS = [
  '{ "emotion": "joy" }',
  '"bpm": 127,',
  '{ "sleep": 8.2 }',
  '"timestamp": "2:47am"',
  '[ 0.91, 0.73, 0.88 ]',
  '"mood": "calm",',
  '{ "deep": "2.5h" }',
  '"rem_cycles": 4,',
  '{ "track": "Golden Hour" }',
  '"heart_rate": 72',
  '{ "temp": 23.4 }',
  '"steps": 5280,',
  '[ "joy", "calm" ]',
  '"screen_time": "3.2h"',
  '{ "score": 98.2 }',
  '"anxiety": 0.12,',
  '{ "focus": true }',
  '"dreams": null,',
  '[ 142, 90 ]',
  '"caffeine_mg": 240',
  'if (mood === "joy")',
  'return data.filter()',
  'async fetch("/api")',
  'const sleep = await',
  '.map(d => d.val)',
  'export { emotions }',
  'import { heart }',
  'console.log(self)',
  'throw new Error()',
  'Promise.resolve()',
  '// TODO: breathe',
  '/* processing */',
  'useState(null)',
  'useEffect(() => {})',
  '<Fragment />',
  'npm run dream',
  'git commit -m "feel"',
  'SELECT * FROM days',
  'WHERE mood > 0.8',
  'ORDER BY time DESC',
  '0x4A6F79',
  '0b10110100',
  'rgba(240,168,48,1)',
  '#7744bb',
  'NaN',
  'undefined',
  'Infinity',
  '<<EOF',
  '\\n\\t\\r',
  'true',
]

const DENSE_TEXT = [
  // timestamps & dates
  '03:41:22 AM', '11:58 PM', '2024-06-14', '00:00:00', 'T+00:42:17',
  'JUN 14 2024', 'DAY 021', '23:59:59', 'EPOCH 1718323200', '12:00 NOON',
  'MON 03:22', 'FRI 11:11', 'SAT 04:44', 'WEEK 24', 'Q2 2024',
  // metrics
  '98.2%', '127 bpm', '23°C', '3.2 mi', '52 min', '67%', '36.8°F',
  '142/90', '88 dB', '5,280 steps', '2.4 GB', '99.7%', '1,024 KB',
  '48 bpm', '62 dB', '7.2 hrs', '0.91 ratio', '156 bpm', '41°C',
  '△ 12.4%', '△ -3.1%', '△ 8.9%', '▽ 2.7%', '→ 0.0%',
  // coordinates & data
  '37.7749° N', '122.4194° W', 'ALT 52m', 'HEADING 247°',
  'LAT 34.0522', 'LNG -118.2437', 'DIST 412.8 km', 'BEARING 182°',
  'SECTOR 7G', 'NODE 0x4F2A', 'CLUSTER 09', 'RING 03',
  // system
  'SYNC OK', 'CONNECTED', 'BUFFERING...', 'SCANNING', 'IDLE',
  'STATUS: NOMINAL', 'UPTIME 42d', 'LATENCY 12ms', 'PACKET LOSS 0.01%',
  'SIGNAL STRONG', 'FREQ 440Hz', 'BANDWIDTH 94%', 'LOAD 0.73',
  'MEMORY 84%', 'CPU 23%', 'THREADS 16', 'CACHE HIT',
  'QUEUE EMPTY', 'HEARTBEAT OK', 'ACK RECEIVED',
  // fragments
  'remember this', 'golden hour', 'can\'t sleep', 'keep going',
  'still here', 'not yet', 'almost there', 'one more time',
  'it\'s 3am again', 'the quiet part', 'between breaths',
  'half asleep', 'wide awake', 'déjà vu', 'in transit',
  'on repeat', 'ctrl+z', 'no signal', 'loading...',
  'end of tape', 'side B', 'track 7', 'vol. II',
  // more code/data
  'fn main() {}', 'while(true)', 'break;', 'continue;',
  '0xFF00FF', '#000000', 'null', 'void', '() => {}',
  'async/await', 'try { } catch', 'for (;;)', 'switch(mood)',
  'class Memory', 'extends Dream', 'implements Hope',
  'const now = Date.now()', 'setTimeout(breathe, 1000)',
  'addEventListener("feel")', 'removeEventListener("doubt")',
  'new Promise((resolve))', 'Object.keys(self)',
  'Array.from(moments)', 'Math.random() * life',
  'JSON.parse(feelings)', 'localStorage.setItem("day", 21)',
  'window.requestAnimationFrame', 'navigator.geolocation',
  'crypto.getRandomValues', 'performance.now()',
  // symbols & misc
  '■ ■ ■ ■ □ □', '▓▓▓░░░░', '████░░', '◼◼◻◻◻',
  '>>> READY', '$ _', 'root@self ~#', 'user@day21:~$',
  'EOF', '---', '===', '***', '////', '####',
  'DEPTH: 7', 'LAYER: 03', 'FRAME: 2847', 'PASS: 1/3',
  'RESOLUTION: 1920x1080', 'SAMPLE RATE: 44100',
  'BIT DEPTH: 24', 'CHANNELS: 2',
  'INPUT RECEIVED', 'OUTPUT READY', 'PROCESSING...',
  'RENDERING FRAME', 'COMPILING MEMORY', 'INDEXING DREAMS',
]

// ═══════════════════════════════════════════
// DIGITAL FOOTPRINT — multi-line blocks
// ═══════════════════════════════════════════

const DIGITAL_BLOCKS = [
  // ── EMAILS ──
  `From: notifications@spotify.com\nTo: me\nSubject: Your 2024 Wrapped is here\n\nYou listened to 42,847 minutes this year.\nTop genre: Alternative\nTop artist: Radiohead\nYou were in the top 2% of listeners.`,

  `From: me\nTo: mom\nSubject: Re: how are you?\n\nI'm good! Just been really busy with\nwork lately. I'll call you this weekend\nI promise. Love you`,

  `From: uber@uber.com\nSubject: Your trip receipt\n\nTrip on Jun 14, 2024\nPickup: 742 Evergreen Terrace\nDropoff: Downtown Station\nDistance: 8.2 mi\nTotal: $24.67\nRating: ★★★★★`,

  `From: no-reply@github.com\nSubject: [Day21] Pull request merged\n\n✓ PR #47 merged into main\n  "Add hand tracking gesture controls"\n  +2,847 -412 across 14 files\n  Approved by 2 reviewers`,

  `From: team@figma.com\nSubject: Someone commented on your design\n\n"Love the particle system! Can we\nmake the text more dense though?"\n— Sarah, 2 hours ago`,

  `From: noreply@amazon.com\nSubject: Your order has shipped!\n\nOrder #112-4837261-9283746\nUSB-C Hub, 7-in-1 ........... $34.99\nMechanical Keyboard ......... $89.00\nDesk Lamp, LED .............. $42.50\nEstimated delivery: Jun 17`,

  `From: me\nTo: self\nSubject: ideas for later\n\n- 3D photo constellation project\n- hand tracking interface\n- generative music visualizer\n- something with dreams\n- digital footprint thing`,

  `From: calendar@google.com\nSubject: Reminder: Dentist appointment\n\nDr. Chen's Office\nTomorrow at 2:30 PM\n123 Medical Plaza, Suite 4B\n\nDon't forget to floss.`,

  // ── TEXT MESSAGES ──
  `iMessage — Yesterday\n\n  hey are you coming tonight?\n                        yeah probably\n                        running a bit late tho\n  no worries take your time\n  we're at the usual spot\n                        omw!\n                        🚗💨`,

  `iMessage — 3:42 AM\n\n                        can't sleep again\n                        been thinking about\n                        everything\n  me too honestly\n  want to get food?\n                        yes please\n                        waffle house?\n  always 🧇`,

  `iMessage — Mom\n\n  Did you eat today?\n                        yes mom lol\n  Send me a photo\n                        📸\n  You look tired\n  Come home soon okay?\n                        i will ❤️`,

  `Group Chat — "the gang" (5)\n\nMike: who's free this weekend\nSarah: me!\nJen: saturday works\nMike: perfect let's do brunch\nYou: i'm in\nMike: NICE ok i'll book`,

  // ── BROWSER HISTORY ──
  `🔍 Recent Searches\n\nhow to fix insomnia\nweather tomorrow\nbest coffee shops near me\nthree.js particle systems\nwhy do cats purr\nflight prices to tokyo\nhow to be happy\nmedian rent san francisco 2024\nnpm install not working`,

  `Browser History — Today\n\n09:14  mail.google.com\n09:31  stackoverflow.com/questions/...\n10:02  github.com/day21/pulls\n10:45  youtube.com — lofi hip hop radio\n11:20  figma.com/file/draft\n12:01  doordash.com\n12:33  twitter.com/home\n13:15  docs.google.com\n14:08  reddit.com/r/webdev`,

  `Tabs Open (27)\n\n× React Three Fiber docs\n× Stack Overflow - useFrame\n× YouTube - how to make...\n× Gmail (3)\n× Spotify Web Player\n× Amazon.com - Cart (2)\n× Wikipedia - Fibonacci\n× Google Maps - directions\n× Reddit - r/threejs\n× localhost:5173`,

  // ── NOTIFICATIONS ──
  `Notifications\n\n📱 Screen Time Report\n   Daily average: 6h 42m\n   ▲ 23% from last week\n\n🔔 Instagram: 3 new likes\n💬 Slack: 12 unread messages\n📧 Gmail: 847 unread\n🎵 Spotify: Daily Mix ready\n📅 Calendar: Meeting in 30m\n⚡ Battery: 23% remaining`,

  `iPhone — Lock Screen\n\n  6:47 AM\n  Monday, June 14\n\n  📱 SCREEN TIME\n  You averaged 7h 12m/day\n  last week\n\n  🌤 72°F Partly Cloudy\n\n  💬 3 new messages\n  📧 14 new emails\n  📸 Memories: 3 years ago`,

  // ── SOCIAL MEDIA ──
  `@user · 2h\nfinally finished this project at 4am.\nsometimes the best work happens\nwhen everyone else is asleep\n\n♡ 247  ↻ 18  💬 12`,

  `@user · Jun 14\nthinking about how much data\nwe generate just by existing.\nevery search, every text, every\nheartbeat tracked by a watch.\nwe are our own constellations\n\n♡ 1,247  ↻ 389  💬 67`,

  `r/showerthoughts · 4h\n\nYour phone probably knows\nyou better than most of\nyour friends do.\n\n↑ 12.4k  💬 847 comments`,

  `Instagram Story Views\n\n  👁 342 viewers\n\n  Sarah liked your story\n  Mike screenshot your story\n  Mom replied: "beautiful!"\n\n  Posted 3h ago\n  🗑 Delete  📊 Insights`,

  // ── ASCII GRAPHS ──
  `Screen Time This Week\n\nMon ████████████████░░ 6.2h\nTue ██████████████░░░░ 5.4h\nWed ████████████████████ 7.8h\nThu ███████████████░░░ 5.9h\nFri ██████████████████░ 7.1h\nSat ████████████████████ 8.3h\nSun ███████████░░░░░░░ 4.2h`,

  `Heart Rate — 24h\n\n100┤\n 90┤      ╭─╮\n 80┤  ╭──╮│ │    ╭╮\n 70┤──╯  ╰╯ ╰────╯╰──╮\n 60┤                   ╰──\n 50┤\n   └──────────────────────\n   12a  6a  12p  6p  12a`,

  `Sleep Cycles\n\n AWAKE ──╮     ╭──╮\n   REM   ╰──╮  │  ╰─╮\n LIGHT      ╰─╮│    │╭─\n  DEEP        ╰╯    ╰╯\n        ─────────────────\n       11pm  1am  3am  5am\n\n  Total: 6h 42m\n  Quality: 78%`,

  `Monthly Spending\n\n  Rent ............ $1,850\n  Food ............ $  487\n  Transport ....... $  156\n  Subscriptions ... $   89\n  Shopping ........ $  234\n  Coffee .......... $   67\n  ─────────────────────────\n  Total            $2,883\n  Budget         - $3,000\n  Remaining        $  117`,

  `Steps This Month\n\n  30k┤        ╭╮\n  20k┤  ╭╮╭╮ ││╭╮\n  10k┤╭╮││││╭╯╰╯│╭╮\n   0k┤╰╯╰╯╰╯    ╰╯╰─\n     └─────────────────\n      1  7  14  21  28\n\n  Avg: 8,247/day\n  Goal: 10,000/day`,

  `Wi-Fi Signal Strength\n\n ▁▂▃▅▆▇█▇▆▅▃▂▁▂▃▅▇█\n\n  Network: HomeWiFi-5G\n  Speed: 247 Mbps ↓ / 42 Mbps ↑\n  Ping: 12ms\n  Connected devices: 14`,

  // ── WEBSITE CONTENT ──
  `═══════════════════════\n       YOUR PROFILE\n═══════════════════════\n\n  Username: @user\n  Joined: March 2019\n  Posts: 1,247\n  Following: 342\n  Followers: 891\n\n  Bio: building things\n  at 3am. probably need\n  more sleep.\n\n  🔗 github.com/user`,

  `Cookie Consent\n\n┌─────────────────────────┐\n│ This website uses       │\n│ cookies to track your   │\n│ browsing experience     │\n│                         │\n│ ☑ Necessary             │\n│ ☑ Analytics             │\n│ ☑ Marketing             │\n│ ☑ Preferences           │\n│                         │\n│ [Accept All] [Settings] │\n└─────────────────────────┘`,

  `Terms of Service\n\nBy using this service you agree\nto the collection of:\n\n  • Device information\n  • Location data\n  • Browsing history\n  • Contact information\n  • Usage patterns\n  • Biometric data\n  • Purchase history\n\nLast updated: Jun 14, 2024\nSection 7.3.1, Paragraph 2`,

  `CAPTCHA\n\n┌─────────────────────────┐\n│                         │\n│   ☑ I'm not a robot     │\n│                         │\n│          reCAPTCHA       │\n│    Privacy - Terms       │\n└─────────────────────────┘`,

  // ── PASSWORDS & LOGIN ──
  `Password Manager\n\n  gmail.com      ••••••••••••\n  github.com     ••••••••••••\n  spotify.com    ••••••••••••\n  amazon.com     ••••••••••••\n  netflix.com    ••••••••••••\n  bank.com       ••••••••••••\n\n  Last changed: 247 days ago\n  Strength: ████████░░ Good\n  Reused: ⚠ 3 passwords`,

  `Login\n\n  ┌─────────────────────┐\n  │ email@email.com     │\n  └─────────────────────┘\n  ┌─────────────────────┐\n  │ ••••••••••••        │\n  └─────────────────────┘\n\n  ☐ Remember me\n\n  [ Sign In ]\n\n  Forgot password?`,

  // ── JOURNAL / NOTES ──
  `Notes — 3:47 AM\n\nI keep thinking about how every\nmoment gets recorded somewhere.\nEvery photo, every text, every\nlate-night search query. We leave\ntrails of ourselves everywhere\nwithout even trying.\n\nIs that beautiful or terrifying?\nMaybe both.`,

  `Voice Memo — 00:42\n\n  ►  ▓▓▓▓▓▓▓▓░░░░░  00:42\n\n  "Note to self: remember to\n  back up the hard drive.\n  Also, call grandma.\n  Also... what was the third\n  thing? I always forget\n  the third thing."`,

  `Saved Places ★\n\n  ★ Home\n    742 Evergreen Terrace\n  ★ Work\n    1 Infinite Loop\n  ★ Mom's House\n    24 Maple Drive\n  ★ That coffee shop\n    Corner of 5th & Main\n  ★ The spot\n    You know the one`,

  // ── CALENDAR ──
  `June 2024\n\nMo Tu We Th Fr Sa Su\n                1  2\n 3  4  5  6  7  8  9\n10 11 12 13 ●● 15 16\n17 18 19 20 21 22 23\n24 25 26 27 28 29 30\n\n● Today: Day 21 project\n  2:30 PM — Dentist\n  7:00 PM — Dinner w/ Sarah`,

  `Upcoming\n\n  TODAY\n  ├─ 09:00  Stand-up\n  ├─ 10:30  Design review\n  ├─ 12:00  Lunch w/ Mike\n  ├─ 14:30  Dentist\n  ├─ 16:00  Focus time\n  └─ 19:00  Dinner\n\n  TOMORROW\n  ├─ 09:00  Stand-up\n  └─ 11:00  1:1 with manager`,

  // ── TERMINAL ──
  `$ neofetch\n\n  user@macbook\n  ──────────────\n  OS: macOS 15.1\n  Host: MacBook Pro\n  Kernel: Darwin 24.1.0\n  Uptime: 14 days, 3h\n  Shell: zsh 5.9\n  Terminal: iTerm2\n  CPU: Apple M3 Pro\n  Memory: 12.4G / 18G\n  Disk: 347G / 512G`,

  `$ git log --oneline -10\n\n  a3f2c1d fix: particle drift\n  8b7e4a2 feat: hand tracking\n  1c9d3f5 style: white text\n  4e2a7b8 add: dense text layer\n  7f1c9d3 refactor: clusters\n  2a4b6c8 feat: glitch lines\n  9d3f1a5 init: three.js scene\n  6b8c2e4 add: image loader\n  3f5a7c1 setup: vite config\n  0d2e4f6 initial commit`,

  `$ top\n\n  PID   COMMAND      %CPU  MEM\n  412   Chrome       34.2  1.8G\n  1847  node         12.7  342M\n  2103  Spotify       8.4  512M\n  891   Figma         6.1  890M\n  3042  Slack         4.8  445M\n  127   WindowServer  3.2  267M\n  2891  vite          2.1  128M\n\n  Load Avg: 3.42 2.18 1.97`,

  `$ df -h\n\n  Filesystem   Size  Used  Avail  Use%\n  /dev/disk1  500G  347G   153G   69%\n  /dev/disk2    2T  1.8T   200G   90%\n\n  ⚠ External drive almost full\n  847 GB of photos\n  342 GB of videos\n  611 GB of "other"`,

  // ── MUSIC / PLAYLISTS ──
  `Now Playing\n\n  ♫ Everything In Its Right Place\n    Radiohead — Kid A\n\n   advancement ▓▓▓▓▓▓▓░░░░ 3:27/4:11\n\n   advancement ◂◂  ▮▮  ▸▸   advancement 🔀 🔁\n  advancement Vol: ▓▓▓▓▓▓░░ 75%`,

  `On Repeat — This Month\n\n  1. Motion Sickness — Phoebe\n     ▶ 47 plays\n  2. Skinny Love — Bon Iver\n     ▶ 38 plays\n  3. Space Song — Beach House\n     ▶ 34 plays\n  4. Holocene — Bon Iver\n     ▶ 29 plays\n  5. Midnight City — M83\n     ▶ 27 plays`,

  // ── BANKING ──
  `Account Summary\n\n  Checking  ••••4827\n  Balance: $2,847.32\n\n  Recent:\n  -$4.50   Coffee Bean\n  -$24.67  Uber\n  -$12.99  Spotify\n  -$89.00  Amazon\n  +$3,200  Direct Deposit\n  -$1,850  Rent\n\n  ⚠ Subscription renewal\n    Netflix — $15.99 on Jun 17`,

  // ── FITNESS ──
  `Today's Activity\n\n  🏃 Steps:  8,247 / 10,000\n     ████████░░ 82%\n\n  ❤️ Heart:  72 bpm (resting)\n  🔥 Cal:    1,847 / 2,200\n  🚶 Dist:   3.8 mi\n  🧘 Mindful: 12 min\n  😴 Sleep:  6h 42m\n     Quality: ███████░░░ 72%`,

  // ── MAP/LOCATION ──
  `Location History — Today\n\n  06:47  🏠 Home\n  07:23  🚗 Driving — 12 min\n  07:35  ☕ Blue Bottle Coffee\n  08:02  🚗 Driving — 8 min\n  08:10  🏢 Office\n  12:15  🍜 Pho King Good\n  12:52  🏢 Office\n  18:30  🏋️ Gym — 47 min\n  19:42  🛒 Trader Joe's\n  20:15  🏠 Home`,

  // ── DOWNLOADS ──
  `Downloads\n\n  ✓ IMG_3584.JPG      2.4 MB\n  ✓ presentation.pdf  8.7 MB\n  ✓ song.mp3         4.2 MB\n  ◌ movie.mkv        2.1 GB\n    ████████████░░  87%\n    12.4 MB/s — 2 min left\n  ✓ update.dmg      412 MB\n  ✓ font-pack.zip    34 MB`,

  // ── CODE EDITOR ──
  `SpaceParticles.jsx\n\n  1│ import React from 'react'\n  2│ import { useFrame } from\n  3│   '@react-three/fiber'\n  4│\n  5│ function SpaceParticles() {\n  6│   const ref = useRef()\n  7│   useFrame((state) => {\n  8│     // everything drifts\n  9│     // nothing stays\n 10│   })\n 11│ }`,

  `console output\n\n  [vite] hot module reload\n  [Three.js] WebGL 2.0\n  textures loaded: 526\n  particles: 6000\n  fps: 58.4\n  draw calls: 847\n  triangles: 12,481\n  ⚠ memory: 412MB\n  [HMR] updated: SpaceParticles`,

  // ── RECIPES / RANDOM ──
  `Saved Recipe\n\n  Late Night Ramen\n  ────────────────\n  1 pack instant noodles\n  1 soft boiled egg\n  green onions, sliced\n  sesame oil\n  chili flakes\n  a little bit of loneliness\n\n  Cook at 3am for best results`,

  `Notes — Grocery List\n\n  □ oat milk\n  □ avocados (3)\n  □ sourdough bread\n  □ eggs\n  □ coffee beans\n  ☑ instant ramen (bought)\n  □ bananas\n  □ that one cheese\n  □ sriracha\n  □ sparkling water`,

  // ── BROWSER HISTORY (CHROME-STYLE) ──
  `History\n\n  Today — Tuesday, June 14, 2024\n\n  11:47 PM  why am i still awake\n            google.com/search\n  11:32 PM  is it normal to sleep 4 hours\n            google.com/search\n  11:14 PM  Reddit - can't sleep again\n            reddit.com/r/insomnia\n  10:58 PM  YouTube - 10 hour rain sounds\n            youtube.com/watch?v=jfKfP...\n  10:45 PM  lofi hip hop radio - beats to\n            youtube.com/watch?v=5qap5...`,

  `History\n\n  Today — Tuesday, June 14, 2024\n\n  3:22 AM   three.js particle tutorial\n            threejs.org/docs\n  3:18 AM   react three fiber examples\n            docs.pmnd.rs/react-three\n  3:04 AM   how to make 3d text float\n            stackoverflow.com/questions\n  2:51 AM   webgl performance tips\n            developer.mozilla.org\n  2:34 AM   why is my gpu usage so high\n            google.com/search`,

  `History\n\n  Yesterday — Monday, June 13\n\n  9:47 PM   flights to tokyo 2024\n            google.com/flights\n  9:32 PM   best time to visit japan\n            google.com/search\n  9:18 PM   japan rail pass worth it\n            reddit.com/r/JapanTravel\n  9:02 PM   how much yen do i need\n            google.com/search\n  8:44 PM   tokyo airbnb shibuya\n            airbnb.com/s/Shibuya`,

  `History\n\n  Yesterday — Monday, June 13\n\n  2:15 PM   Amazon.com: Shopping Cart\n            amazon.com/gp/cart\n  2:08 PM   USB-C Hub 7-in-1 Reviews\n            amazon.com/dp/B09X7T...\n  1:52 PM   best usb c hub 2024 reddit\n            reddit.com/r/UsbCHardware\n  1:34 PM   mechanical keyboard guide\n            reddit.com/r/MechanicalKey\n  1:20 PM   Keychron K2 vs K8\n            google.com/search`,

  `History\n\n  Sunday, June 12\n\n  11:58 PM  what does my dream mean\n            google.com/search\n  11:42 PM  dream about falling meaning\n            dreamdictionary.org\n  11:30 PM  is lucid dreaming real\n            google.com/search\n  10:15 PM  Spotify Web Player\n            open.spotify.com\n  10:02 PM  Radiohead - Kid A full album\n            youtube.com/watch?v=onr...`,

  `History\n\n  Saturday, June 11\n\n  4:12 AM   how to tell if someone likes you\n            google.com/search\n  4:03 AM   attachment styles quiz\n            attachmentproject.com/quiz\n  3:48 AM   why do i push people away\n            google.com/search\n  3:31 AM   Reddit - does anyone else\n            reddit.com/r/DoesAnybodyElse\n  3:15 AM   how to be alone and happy\n            google.com/search`,

  `History\n\n  Friday, June 10\n\n  12:47 PM  Google Maps - Blue Bottle\n            google.com/maps/place/Blue\n  12:33 PM  best coffee near me\n            google.com/maps/search\n  11:20 AM  Figma - Day21 Draft v3\n            figma.com/file/xK2j8...\n  10:45 AM  CSS grid vs flexbox when to use\n            css-tricks.com\n  10:12 AM  Gmail - Inbox (847)\n            mail.google.com`,

  `History\n\n  Thursday, June 9\n\n  8:22 PM   how many calories in ramen\n            google.com/search\n  8:15 PM   DoorDash - Pho King Good\n            doordash.com/store/pho-king\n  6:30 PM   gym workout plan for beginners\n            google.com/search\n  6:12 PM   is it bad to skip leg day\n            reddit.com/r/fitness\n  5:58 PM   Spotify - Workout Playlist\n            open.spotify.com/playlist`,

  // ── ADDRESS BAR / AUTOCOMPLETE ──
  `🔍 google.com/search?q=\n\n  how to mass\n  ├─ how to mass delete emails\n  ├─ how to mass unfollow on instagram\n  ├─ how to mass rename files mac\n  └─ how to mass export photos`,

  `🔍 google.com/search?q=\n\n  is it normal to\n  ├─ is it normal to talk to yourself\n  ├─ is it normal to not have friends\n  ├─ is it normal to cry for no reason\n  └─ is it normal to feel lost at 25`,

  `🔍 google.com/search?q=\n\n  why does my\n  ├─ why does my chest hurt\n  ├─ why does my code not work\n  ├─ why does my cat stare at me\n  └─ why does my wifi keep dropping`,

  `🔍 google.com/search?q=\n\n  best way to\n  ├─ best way to learn javascript\n  ├─ best way to fall asleep fast\n  ├─ best way to save money\n  └─ best way to forget someone`,

  // ── BOOKMARKS BAR ──
  `☆ Bookmarks Bar\n\n  📁 Work\n    ├─ GitHub - day21\n    ├─ Figma - Projects\n    ├─ Jira Board\n    ├─ Notion - Notes\n    └─ Confluence - Docs\n  📁 Personal\n    ├─ Gmail\n    ├─ Google Drive\n    ├─ Spotify\n    └─ Netflix\n  📁 Learning\n    ├─ Three.js Docs\n    ├─ React Docs\n    ├─ MDN Web Docs\n    └─ Shader Tutorial`,

  `☆ Reading List (24 unread)\n\n  ☐ The Art of Doing Nothing\n     longreads.com\n  ☐ Why We Sleep - Summary\n     blinkist.com\n  ☐ Digital Minimalism\n     calnewport.com\n  ☐ How to Do Nothing\n     medium.com/@jenny\n  ☐ The World Beyond Your Head\n     newyorker.com\n  ☐ Attention as Currency\n     aeon.co`,

  // ── GOOGLE SEARCH RESULTS ──
  `Google — "how to be present"\n\nAbout 2,340,000,000 results\n\n  How to Be Present: 12 Tips\n  mindful.org › how-to-be-present\n  Being present means fully attending\n  to what's happening right now...\n\n  The Power of Now - Eckhart Tolle\n  eckharttolle.com › power-of-now\n  "Realize deeply that the present\n  moment is all you have..."`,

  `Google — "what should i do with my life"\n\nAbout 4,120,000,000 results\n\n  How to Figure Out What to Do\n  With Your Life - 15 Steps\n  wikihow.com › Find-a-Purpose\n  Step 1: Stop comparing yourself\n  to others...\n\n  People also ask:\n  ▸ How do I find my passion?\n  ▸ Is it OK to not know what\n    you want to do?\n  ▸ What career is right for me?`,

  `Google — "how to fix undefined is not a function"\n\nAbout 12,400,000 results\n\n  TypeError: undefined is not a\n  function - Stack Overflow\n  stackoverflow.com/questions/...\n  This error occurs when you try\n  to call something that isn't...\n  Answered: 847 votes\n\n  Common JavaScript Errors\n  developer.mozilla.org/errors\n  Check that the variable is\n  properly initialized before...`,

  // ── COOKIES / TRACKING ──
  `Cookies stored: 2,847\n\n  _ga          google.com     2y\n  _fbp         facebook.com   90d\n  session_id   amazon.com     30d\n  _sp_id       spotify.com    1y\n  csrf_token   github.com     session\n  _pin_unauth  pinterest.com  1y\n  NID          google.com     6mo\n  datr         facebook.com   2y\n  IDE          doubleclick    1y\n  fr           facebook.com   90d\n\n  ⚠ 847 third-party cookies`,

  `Your data collected today:\n\n  📍 Location points: 47\n  🔍 Searches: 23\n  📧 Emails scanned: 14\n  🎵 Songs tracked: 31\n  📱 App opens: 142\n  👆 Taps/clicks: 2,847\n  📸 Photos metadata: 8\n  💬 Messages analyzed: 67\n  🌐 Sites visited: 89\n  ⏱ Time tracked: 14h 22m\n\n  Total data points: ~12,400`,

  // ── RECENTLY CLOSED TABS ──
  `Recently Closed\n\n  ✕ how to center a div - CSS\n     3 minutes ago\n  ✕ Reddit - Am I overthinking\n     12 minutes ago\n  ✕ Spotify - Sad Songs playlist\n     28 minutes ago\n  ✕ WebMD - why is my eye twitching\n     45 minutes ago\n  ✕ Google Maps - how far is the moon\n     1 hour ago\n  ✕ YouTube - 3 AM Coding Session\n     2 hours ago`,

  `Incognito Mode\n\n  ┌─────────────────────────────┐\n  │                             │\n  │    🕶  You've gone incognito │\n  │                             │\n  │  Now you can browse          │\n  │  privately. Other people     │\n  │  who use this device won't   │\n  │  see your activity.          │\n  │                             │\n  │  Your activity might still   │\n  │  be visible to:              │\n  │    • Your employer           │\n  │    • Your ISP                │\n  │    • Websites you visit      │\n  └─────────────────────────────┘`,

  // ── FORM AUTOFILL ──
  `Autofill Suggestions\n\n  Name\n  ┌──────────────────────┐\n  │ ▼ Queenie             │\n  │   queenie@gmail.com   │\n  │   (555) 123-4567     │\n  │   742 Evergreen Terr │\n  │   San Francisco, CA  │\n  │   94102              │\n  └──────────────────────┘\n\n  Chrome · Manage addresses`,

  // ── EXTENSIONS / DEVTOOLS ──
  `Extensions (12)\n\n  ✓ uBlock Origin\n  ✓ React DevTools\n  ✓ Dark Reader\n  ✓ 1Password\n  ✓ Grammarly\n  ✓ Momentum\n  ✓ JSON Formatter\n  ✓ ColorZilla\n  ✓ WhatFont\n  ✓ Wappalyzer\n  ✓ Honey\n  ✓ Vimium`,

  `DevTools — Network\n\n  Name          Status  Size   Time\n  index.html    200     1.2KB  12ms\n  app.js        200     1.2MB  142ms\n  style.css     200     4.8KB  8ms\n  img_1.jpg     200     2.4MB  847ms\n  img_2.jpg     200     1.8MB  612ms\n  api/user      200     342B   45ms\n  fonts.woff2   200     48KB   23ms\n  analytics.js  200     89KB   34ms\n\n  47 requests | 12.4 MB | 2.1s`,
]

// ═══════════════════════════════════════════
// DIGITAL FOOTPRINT BLOCKS — floating panels
// ═══════════════════════════════════════════

function DigitalFootprint({ count = 200 }) {
  const refsArr = useRef([])

  const items = useMemo(() =>
    Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2
      const r = 3 + Math.random() * 42
      const y = (Math.random() - 0.5) * 42
      const dir = [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2]
      const mag = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2) || 1
      const driftSpeed = 0.05 + Math.random() * 0.3
      return {
        text: DIGITAL_BLOCKS[Math.floor(Math.random() * DIGITAL_BLOCKS.length)],
        bx: r * Math.cos(angle), by: y, bz: r * Math.sin(angle),
        dx: (dir[0] / mag) * driftSpeed,
        dy: (dir[1] / mag) * driftSpeed,
        dz: (dir[2] / mag) * driftSpeed,
        size: 0.15 + Math.random() * 0.25,
        opacity: 0.15 + Math.random() * 0.4,
        wobbleSpeed: 0.08 + Math.random() * 0.25,
        seed: Math.random() * 100,
      }
    }), [count])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const camQ = state.camera.quaternion
    const wrap = 46
    for (let i = 0; i < items.length; i++) {
      const ref = refsArr.current[i]
      if (!ref) continue
      const p = items[i]
      let x = p.bx + p.dx * t + Math.sin(t * p.wobbleSpeed + p.seed) * 0.2
      let y = p.by + p.dy * t + Math.cos(t * p.wobbleSpeed * 0.4 + p.seed * 1.1) * 0.15
      let z = p.bz + p.dz * t + Math.sin(t * p.wobbleSpeed * 0.3 + p.seed * 0.7) * 0.2
      x = ((x % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      y = ((y % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      z = ((z % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      ref.position.set(x, y, z)
      ref.quaternion.copy(camQ)
    }
  })

  return (
    <group>
      {items.map((p, i) => (
        <Text key={i} ref={el => { refsArr.current[i] = el }}
          fontSize={p.size} color="#ffffff" anchorX="left" anchorY="top"
          fillOpacity={p.opacity} lineHeight={1.4}
          maxWidth={8}>
          {p.text}
        </Text>
      ))}
    </group>
  )
}

// ═══════════════════════════════════════════
// DENSE SCATTERED TEXT — packed everywhere
// ═══════════════════════════════════════════

const ALL_TEXT = [...DATA_FRAGMENTS, ...CODE_SNIPPETS, ...DENSE_TEXT]

function ScatteredText({ count = 600 }) {
  const refsArr = useRef([])

  const items = useMemo(() =>
    Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2
      const r = 1.5 + Math.random() * 45
      const y = (Math.random() - 0.5) * 45
      const dir = [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2]
      const mag = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2) || 1
      const driftSpeed = 0.1 + Math.random() * 0.6
      return {
        text: ALL_TEXT[Math.floor(Math.random() * ALL_TEXT.length)],
        bx: r * Math.cos(angle), by: y, bz: r * Math.sin(angle),
        dx: (dir[0] / mag) * driftSpeed,
        dy: (dir[1] / mag) * driftSpeed,
        dz: (dir[2] / mag) * driftSpeed,
        size: 0.15 + Math.random() * 0.45,
        opacity: 0.15 + Math.random() * 0.4,
        wobbleSpeed: 0.15 + Math.random() * 0.4,
        seed: Math.random() * 100,
        color: '#ffffff'
      }
    }), [count])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const camQ = state.camera.quaternion
    const wrap = 48
    for (let i = 0; i < items.length; i++) {
      const ref = refsArr.current[i]
      if (!ref) continue
      const p = items[i]
      let x = p.bx + p.dx * t + Math.sin(t * p.wobbleSpeed + p.seed) * 0.3
      let y = p.by + p.dy * t + Math.cos(t * p.wobbleSpeed * 0.5 + p.seed * 1.2) * 0.25
      let z = p.bz + p.dz * t + Math.sin(t * p.wobbleSpeed * 0.3 + p.seed * 0.8) * 0.3
      x = ((x % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      y = ((y % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      z = ((z % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      ref.position.set(x, y, z)
      ref.quaternion.copy(camQ)
    }
  })

  return (
    <group>
      {items.map((p, i) => (
        <Text key={i} ref={el => { refsArr.current[i] = el }}
          fontSize={p.size} color={p.color} anchorX="left" anchorY="middle"
          fillOpacity={p.opacity}>
          {p.text}
        </Text>
      ))}
    </group>
  )
}

// ═══════════════════════════════════════════
// FLOATING VIDEOS — autoplay scattered in space
// ═══════════════════════════════════════════

function VideoPlane({ videoSrc, position, scale, seed }) {
  const meshRef = useRef()
  const [videoTexture, setVideoTexture] = useState(null)

  useEffect(() => {
    const video = document.createElement('video')
    video.src = videoSrc
    video.crossOrigin = 'anonymous'
    video.loop = true
    video.muted = true
    video.playsInline = true
    video.autoplay = true
    video.play().catch(() => {})

    const tex = new THREE.VideoTexture(video)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.format = THREE.RGBAFormat
    setVideoTexture(tex)

    return () => {
      video.pause()
      video.src = ''
      tex.dispose()
    }
  }, [videoSrc])

  useFrame((state) => {
    if (!meshRef.current) return
    const t = state.clock.getElapsedTime()
    meshRef.current.quaternion.copy(state.camera.quaternion)
    meshRef.current.position.set(
      position[0] + Math.sin(t * 0.08 + seed) * 0.3,
      position[1] + Math.cos(t * 0.06 + seed * 1.3) * 0.25,
      position[2] + Math.sin(t * 0.05 + seed * 0.7) * 0.3
    )
  })

  if (!videoTexture) return null

  return (
    <mesh ref={meshRef} scale={scale}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={videoTexture} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  )
}

function FloatingVideos() {
  const items = useMemo(() =>
    VIDEO_PATHS.map((src, i) => {
      const angle = (i / VIDEO_PATHS.length) * Math.PI * 2 + Math.random() * 0.5
      const r = 6 + Math.random() * 30
      const y = (Math.random() - 0.5) * 30
      const sc = 2.5 + Math.random() * 3.5
      return {
        src,
        position: [r * Math.cos(angle), y, r * Math.sin(angle)],
        scale: [sc * 1.5, sc, 1],
        seed: Math.random() * 100
      }
    }), [])

  return (
    <group>
      {items.map((item, i) => (
        <VideoPlane key={i} videoSrc={item.src} position={item.position} scale={item.scale} seed={item.seed} />
      ))}
    </group>
  )
}

// ═══════════════════════════════════════════
// 10 CLUSTERS — ring around the viewer with slight vertical variation
// ═══════════════════════════════════════════

const RING_RADIUS = 20
const ang = (n) => Math.PI * 2 * n / 10
// Slight vertical variations (mostly at eye level with small offsets)
const yVariations = [1.5, -1.2, 0.8, -0.5, 2.0, -1.8, 0.3, 1.0, -0.8, 0.5]

const CLUSTER_CONFIGS = [
  {
    name: 'Joy',
    position: [RING_RADIUS * Math.cos(ang(0)), yVariations[0], RING_RADIUS * Math.sin(ang(0))],
    radius: 10, emotionColor: '#f0a830', particleCount: 160, cardScale: 1.1,
    flowSpeed: 0.8, selfSpin: 0.004, realVideoCount: 3, musicCount: 10,
    planetType: 'dense-center',
    songs: ['Golden Hour — JVKE', 'Happy — Pharrell', 'Good as Hell — Lizzo'],
    dataFrags: DATA_FRAGMENTS.slice(0, 5)
  },
  {
    name: 'Calm',
    position: [RING_RADIUS * Math.cos(ang(1)), yVariations[1], RING_RADIUS * Math.sin(ang(1))],
    radius: 9.5, emotionColor: '#3aafdc', particleCount: 140, cardScale: 1.2,
    flowSpeed: 0.4, selfSpin: 0.003, realVideoCount: 3, musicCount: 9,
    planetType: 'even',
    songs: ['Weightless — Marconi', 'Clair de Lune — Debussy', 'Blue in Green — Miles'],
    dataFrags: DATA_FRAGMENTS.slice(3, 8)
  },
  {
    name: 'Melancholy',
    position: [RING_RADIUS * Math.cos(ang(2)), yVariations[2], RING_RADIUS * Math.sin(ang(2))],
    radius: 10, emotionColor: '#7744bb', particleCount: 150, cardScale: 1.0,
    flowSpeed: 0.5, selfSpin: 0.004, realVideoCount: 2, musicCount: 10,
    planetType: 'layered',
    songs: ['Skinny Love — Bon Iver', 'Motion Sickness — Phoebe', 'Liability — Lorde'],
    dataFrags: DATA_FRAGMENTS.slice(6, 11)
  },
  {
    name: 'Energy',
    position: [RING_RADIUS * Math.cos(ang(3)), yVariations[3], RING_RADIUS * Math.sin(ang(3))],
    radius: 9, emotionColor: '#e8453a', particleCount: 160, cardScale: 1.0,
    flowSpeed: 1.2, selfSpin: -0.005, realVideoCount: 3, musicCount: 11,
    planetType: 'explosive',
    songs: ['HUMBLE. — Kendrick', 'Levitating — Dua Lipa', 'Blinding Lights — Weeknd'],
    dataFrags: DATA_FRAGMENTS.slice(9, 14)
  },
  {
    name: 'Nostalgia',
    position: [RING_RADIUS * Math.cos(ang(4)), yVariations[4], RING_RADIUS * Math.sin(ang(4))],
    radius: 9.5, emotionColor: '#e06688', particleCount: 140, cardScale: 1.1,
    flowSpeed: 0.55, selfSpin: 0.004, realVideoCount: 3, musicCount: 9,
    planetType: 'dense-outer',
    songs: ['Dreams — Fleetwood Mac', 'Video Games — Lana Del Rey', 'Space Song — Beach House'],
    dataFrags: DATA_FRAGMENTS.slice(12, 17)
  },
  {
    name: 'Wonder',
    position: [RING_RADIUS * Math.cos(ang(5)), yVariations[5], RING_RADIUS * Math.sin(ang(5))],
    radius: 10, emotionColor: '#44ddaa', particleCount: 150, cardScale: 1.1,
    flowSpeed: 0.7, selfSpin: 0.003, realVideoCount: 2, musicCount: 10,
    planetType: 'dense-center',
    songs: ['Runaway — Aurora', 'Shelter — Porter Robinson', 'Midnight City — M83'],
    dataFrags: DATA_FRAGMENTS.slice(15, 20)
  },
  {
    name: 'Focus',
    position: [RING_RADIUS * Math.cos(ang(6)), yVariations[6], RING_RADIUS * Math.sin(ang(6))],
    radius: 9, emotionColor: '#5588cc', particleCount: 160, cardScale: 1.0,
    flowSpeed: 0.35, selfSpin: 0.002, realVideoCount: 3, musicCount: 10,
    planetType: 'even',
    songs: ['Experience — Ludovico', 'Time — Hans Zimmer', 'Nuvole Bianche — Einaudi'],
    dataFrags: DATA_FRAGMENTS.slice(18, 23)
  },
  {
    name: 'Tension',
    position: [RING_RADIUS * Math.cos(ang(7)), yVariations[7], RING_RADIUS * Math.sin(ang(7))],
    radius: 9.5, emotionColor: '#cc6633', particleCount: 150, cardScale: 1.0,
    flowSpeed: 1.0, selfSpin: -0.004, realVideoCount: 2, musicCount: 11,
    planetType: 'layered',
    songs: ['In the Hall — Grieg', 'Run — AWOLNATION', 'Stressed Out — 21 Pilots'],
    dataFrags: DATA_FRAGMENTS.slice(21, 26)
  },
  {
    name: 'Serenity',
    position: [RING_RADIUS * Math.cos(ang(8)), yVariations[8], RING_RADIUS * Math.sin(ang(8))],
    radius: 10, emotionColor: '#88bbaa', particleCount: 140, cardScale: 1.2,
    flowSpeed: 0.3, selfSpin: 0.003, realVideoCount: 3, musicCount: 9,
    planetType: 'even',
    songs: ['Bloom — Radiohead', 'Holocene — Bon Iver', 'Breathe Me — Sia'],
    dataFrags: DATA_FRAGMENTS.slice(24, 29)
  },
  {
    name: 'Drive',
    position: [RING_RADIUS * Math.cos(ang(9)), yVariations[9], RING_RADIUS * Math.sin(ang(9))],
    radius: 9.5, emotionColor: '#dd55aa', particleCount: 160, cardScale: 1.1,
    flowSpeed: 0.9, selfSpin: -0.003, realVideoCount: 2, musicCount: 10,
    planetType: 'explosive',
    songs: ['Nightcall — Kavinsky', 'Pursuit of Happiness — Kid Cudi', 'Electric Feel — MGMT'],
    dataFrags: DATA_FRAGMENTS.slice(27, 35)
  }
]

// ═══════════════════════════════════════════
// RIPS — organic torn streaks
// ═══════════════════════════════════════════

function GlitchLines({ count = 35 }) {
  const meshRefs = useRef([])
  const matRefs = useRef([])

  const rips = useMemo(() =>
    Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2
      const r = 3 + Math.random() * 35
      const y = (Math.random() - 0.5) * 35
      return {
        bx: r * Math.cos(angle), by: y, bz: r * Math.sin(angle),
        w: 0.15 + Math.random() * 0.6, h: 1.5 + Math.random() * 6.0,
        rotZ: (Math.random() - 0.5) * 1.2,
        seed: Math.random() * 100,
        baseOpacity: 0.2 + Math.random() * 0.4
      }
    }), [count])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const camQ = state.camera.quaternion
    for (let i = 0; i < rips.length; i++) {
      const mesh = meshRefs.current[i]
      const mat = matRefs.current[i]
      if (!mesh || !mat) continue
      const l = rips[i]
      mesh.position.set(
        l.bx + Math.sin(t * 0.06 + l.seed) * 0.4,
        l.by + Math.cos(t * 0.04 + l.seed * 1.2) * 0.3,
        l.bz + Math.sin(t * 0.03 + l.seed * 0.7) * 0.35
      )
      mesh.quaternion.copy(camQ)
      mesh.rotateZ(l.rotZ)
      mat.uTime = t
    }
  })

  return (
    <group>
      {rips.map((l, i) => (
        <mesh key={i} ref={el => { meshRefs.current[i] = el }}>
          <planeGeometry args={[l.w, l.h]} />
          <ripMaterial ref={el => { matRefs.current[i] = el }}
            uOpacity={l.baseOpacity} uSeed={l.seed} transparent depthWrite={false} side={2} />
        </mesh>
      ))}
    </group>
  )
}

// ═══════════════════════════════════════════
// FLOATING CODE
// ═══════════════════════════════════════════

function FloatingCode({ count = 250 }) {
  const refsArr = useRef([])

  const items = useMemo(() =>
    Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2
      const r = 3 + Math.random() * 38
      const y = (Math.random() - 0.5) * 36
      const dir = [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2]
      const mag = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2) || 1
      const driftSpeed = 0.2 + Math.random() * 0.8
      return {
        text: CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)],
        bx: r * Math.cos(angle), by: y, bz: r * Math.sin(angle),
        dx: (dir[0] / mag) * driftSpeed,
        dy: (dir[1] / mag) * driftSpeed,
        dz: (dir[2] / mag) * driftSpeed,
        size: 0.18 + Math.random() * 0.4,
        opacity: 0.15 + Math.random() * 0.4,
        wobbleSpeed: 0.2 + Math.random() * 0.5,
        seed: Math.random() * 100
      }
    }), [count])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const camQ = state.camera.quaternion
    const wrap = 42
    for (let i = 0; i < items.length; i++) {
      const ref = refsArr.current[i]
      if (!ref) continue
      const p = items[i]
      let x = p.bx + p.dx * t + Math.sin(t * p.wobbleSpeed + p.seed) * 0.4
      let y = p.by + p.dy * t + Math.cos(t * p.wobbleSpeed * 0.6 + p.seed * 1.1) * 0.3
      let z = p.bz + p.dz * t + Math.sin(t * p.wobbleSpeed * 0.4 + p.seed * 0.9) * 0.35
      x = ((x % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      y = ((y % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      z = ((z % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      ref.position.set(x, y, z)
      ref.quaternion.copy(camQ)
    }
  })

  return (
    <group>
      {items.map((p, i) => (
        <Text key={i} ref={el => { refsArr.current[i] = el }}
          fontSize={p.size} color="#ffffff" anchorX="left" anchorY="middle"
          fillOpacity={p.opacity}>
          {p.text}
        </Text>
      ))}
    </group>
  )
}

// ═══════════════════════════════════════════
// AMBIENT MOTES
// ═══════════════════════════════════════════

function AmbientMotes({ count = 6000 }) {
  const ref = useRef()
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 8 + Math.random() * 100
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      a[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      a[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      a[i * 3 + 2] = r * Math.cos(phi)
    }
    return a
  }, [count])
  useFrame((s) => { ref.current.rotation.y = s.clock.getElapsedTime() * 0.0008 })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#888888" size={0.04} transparent opacity={0.25} sizeAttenuation depthWrite={false} />
    </points>
  )
}

// ═══════════════════════════════════════════
// DATA CLUSTER
// ═══════════════════════════════════════════

// Organize images in spherical shells by date with different planet patterns
// dateIndex: 0 = oldest, higher = newer
function fibPosByDate(i, total, radius, dateIndex, totalImages, planetType = 'even') {
  const phi = Math.acos(1 - 2 * (i + 0.5) / total)
  const theta = Math.PI * (1 + Math.sqrt(5)) * i

  // Normalize dateIndex to 0-1 range (0 = oldest, 1 = newest)
  const dateNorm = dateIndex / totalImages

  let r
  switch (planetType) {
    case 'dense-center':
      // Recent images tightly clustered in center
      r = radius * (0.25 + Math.pow(1.0 - dateNorm, 1.5) * 0.75 + Math.random() * 0.1)
      break
    case 'dense-outer':
      // Old images prominent on outer surface
      r = radius * (0.3 + Math.pow(dateNorm, 0.7) * 0.7 + Math.random() * 0.1)
      break
    case 'layered':
      // Distinct concentric shells
      const layer = Math.floor((1.0 - dateNorm) * 5) / 5
      r = radius * (0.3 + layer * 0.7 + Math.random() * 0.08)
      break
    case 'explosive':
      // More scattered/random distribution
      r = radius * (0.2 + (1.0 - dateNorm) * 0.5 + Math.random() * 0.4)
      break
    case 'even':
    default:
      // Linear distribution from center to outer
      r = radius * (0.3 + (1.0 - dateNorm) * 0.7 + Math.random() * 0.12)
      break
  }

  return [r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi)]
}

function fibPos(i, total, radius) {
  const phi = Math.acos(1 - 2 * (i + 0.5) / total)
  const theta = Math.PI * (1 + Math.sqrt(5)) * i
  const r = radius * (0.25 + Math.random() * 0.9)
  return [r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi)]
}

function DataCluster({ config, textures, textureOffset, allImagesRef }) {
  const groupRef = useRef()
  const imgMeshRefs = useRef([])
  const imgMatRefs = useRef([])
  const musMeshRefs = useRef([])
  const musMatRefs = useRef([])
  const txtRefs = useRef([])

  const emotionColor = useMemo(() => new THREE.Color(config.emotionColor), [config.emotionColor])

  const imgData = useMemo(() => {
    const n = config.particleCount
    return Array.from({ length: n }, (_, i) => {
      const texIdx = (i + textureOffset) % textures.length
      const tex = textures[texIdx]
      const asp = tex && tex.image ? tex.image.width / tex.image.height : 0.75

      // Use texture index as date proxy - organize by chronology with planet-specific pattern
      const [x, y, z] = fibPosByDate(i, n, config.radius, texIdx, textures.length, config.planetType)

      return {
        bx: x, by: y, bz: z,
        texIdx,
        seed: Math.random() * 100,
        sc: config.cardScale * (0.5 + Math.random() * 1.0),
        asp
      }
    })
  }, [config, textures, textureOffset])

  const musData = useMemo(() =>
    Array.from({ length: config.musicCount }, (_, i) => {
      const [x, y, z] = fibPos(i * 5 + 1, config.musicCount * 5, config.radius * 0.9)
      return { bx: x, by: y, bz: z, seed: i * 7.77 + config.position[0] * 3.33, sc: 0.45 + Math.random() * 0.35 }
    }), [config])

  const txtData = useMemo(() => {
    const items = []
    const gridSize = Math.ceil(Math.sqrt(config.particleCount))
    const spacing = 1.2

    config.songs.forEach((song, i) => {
      const x = (Math.random() - 0.5) * gridSize * spacing * 1.1
      const y = (Math.random() - 0.5) * gridSize * spacing * 1.1
      items.push({ text: song, bx: x, by: y, bz: 0, seed: Math.random() * 100, size: 0.3 })
    })
    config.dataFrags.forEach((frag, i) => {
      const x = (Math.random() - 0.5) * gridSize * spacing * 1.15
      const y = (Math.random() - 0.5) * gridSize * spacing * 1.15
      items.push({ text: frag, bx: x, by: y, bz: 0, seed: Math.random() * 100, size: 0.25 + Math.random() * 0.15 })
    })
    return items
  }, [config])

  useFrame((state) => {
    if (!groupRef.current) return
    const camQ = state.camera.quaternion
    const t = state.clock.getElapsedTime()

    // Rotate the entire cluster like a planet
    groupRef.current.rotation.y += config.selfSpin

    for (let i = 0; i < imgData.length; i++) {
      const mesh = imgMeshRefs.current[i]
      if (!mesh) continue
      const p = imgData[i]

      // Rotate position around Y axis within the globe
      const rotY = t * config.flowSpeed * 0.1
      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const x = p.bx * cosY - p.bz * sinY
      const z = p.bx * sinY + p.bz * cosY

      mesh.position.set(x, p.by, z)
      mesh.quaternion.copy(camQ)
      mesh.scale.set(p.sc * p.asp, p.sc, 1)
    }

    for (let i = 0; i < musData.length; i++) {
      const mesh = musMeshRefs.current[i]
      if (!mesh) continue
      const p = musData[i]

      // Rotate position around Y axis within the globe
      const rotY = t * config.flowSpeed * 0.1
      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const x = p.bx * cosY - p.bz * sinY
      const z = p.bx * sinY + p.bz * cosY

      mesh.position.set(x, p.by, z)
      mesh.quaternion.copy(camQ)
      mesh.scale.set(p.sc, p.sc, 1)
    }

    for (let i = 0; i < txtData.length; i++) {
      const ref = txtRefs.current[i]
      if (!ref) continue
      const p = txtData[i]

      // Rotate position around Y axis within the globe
      const rotY = t * config.flowSpeed * 0.1
      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const x = p.bx * cosY - p.bz * sinY
      const z = p.bx * sinY + p.bz * cosY

      ref.position.set(x, p.by, z)
      ref.quaternion.copy(camQ)
    }
  })

  return (
    <group ref={groupRef} position={config.position}>
      {imgData.map((p, i) => {
        const imageId = `${config.name}-${i}`

        return (
          <mesh
            key={`i${i}`}
            ref={el => {
              imgMeshRefs.current[i] = el
              if (el && !allImagesRef.current.includes(el)) {
                el.userData.imageId = imageId
                el.userData.texIdx = p.texIdx
                allImagesRef.current.push(el)
              }
            }}
          >
            <planeGeometry args={[1, 1]} />
            <imageParticleMaterial
              ref={el => { imgMatRefs.current[i] = el }}
              uTexture={textures[p.texIdx]}
              side={THREE.DoubleSide}
            />
          </mesh>
        )
      })}

      {musData.map((p, i) => (
        <mesh key={`m${i}`} ref={el => { musMeshRefs.current[i] = el }}>
          <planeGeometry args={[1, 1]} />
          <musicMaterial ref={el => { musMatRefs.current[i] = el }}
            uSeed={p.seed} uTint={emotionColor} transparent depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {txtData.map((td, i) => (
        <Text key={`t${i}`} ref={el => { txtRefs.current[i] = el }}
          fontSize={td.size} color="#dddddd" anchorX="center" anchorY="middle"
          fillOpacity={0.6} outlineWidth={0.003} outlineColor={config.emotionColor}>
          {td.text}
        </Text>
      ))}
    </group>
  )
}

// ═══════════════════════════════════════════
// MAIN SCENE
// ═══════════════════════════════════════════

function SpaceParticles({ handData }) {
  const sceneRef = useRef()
  const tiltXRef = useRef(0)
  const tiltZRef = useRef(0)
  const rotYRef = useRef(0)
  const fovRef = useRef(90)
  const lastRightPosRef = useRef(null)
  const lastPinchDistRef = useRef(null)
  const allImagesRef = useRef([])

  const textures = useLoader(THREE.TextureLoader, IMAGE_PATHS)

  useFrame((state) => {
    const left = handData.left
    const right = handData.right

    // Don't track hands that are making fists
    const leftActive = left && !left.isFist ? left : null
    const rightActive = right && !right.isFist ? right : null

    const bothPinching = leftActive && leftActive.isPinching && rightActive && rightActive.isPinching

    if (bothPinching) {
      // Two-hand pinch for zoom
      const dx = rightActive.palmCenter.x - leftActive.palmCenter.x
      const dy = rightActive.palmCenter.y - leftActive.palmCenter.y
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (lastPinchDistRef.current !== null) {
        const delta = dist - lastPinchDistRef.current
        fovRef.current = Math.max(20, Math.min(140, fovRef.current - delta * 200))
      }
      lastPinchDistRef.current = dist
      lastRightPosRef.current = null
    } else {
      lastPinchDistRef.current = null

      // Right hand controls ALL camera movement
      if (rightActive && rightActive.isPinching) {
        const rx = rightActive.palmCenter.x
        const ry = rightActive.palmCenter.y
        if (lastRightPosRef.current !== null) {
          // X movement = horizontal rotation
          rotYRef.current -= (rx - lastRightPosRef.current.x) * 5
          // Y movement = vertical tilt
          tiltXRef.current += (ry - lastRightPosRef.current.y) * 4
        }
        lastRightPosRef.current = { x: rx, y: ry }
      } else {
        lastRightPosRef.current = null
        tiltXRef.current *= 0.97
        tiltZRef.current *= 0.97
      }
    }

    state.camera.fov = fovRef.current
    state.camera.updateProjectionMatrix()

    if (sceneRef.current) {
      sceneRef.current.rotation.x = tiltXRef.current
      sceneRef.current.rotation.y = rotYRef.current
      sceneRef.current.rotation.z = tiltZRef.current
    }

  })

  return (
    <group ref={sceneRef}>
      <AmbientMotes count={6000} />
      <FloatingCode count={350} />
      <ScatteredText count={600} />
      <DigitalFootprint count={200} />
      <FloatingVideos />
      <GlitchLines count={40} />
      {CLUSTER_CONFIGS.map((config, i) => (
        <DataCluster
          key={i}
          config={config}
          textures={textures}
          textureOffset={i * 53}
          allImagesRef={allImagesRef}
        />
      ))}
    </group>
  )
}

export default SpaceParticles
