/* ==========================================================================
   LONG DRIVE RADIO — SITE SETTINGS
   --------------------------------------------------------------------------
   Edit this object to change the station name, tagline, caption and the
   Instagram handle — the whole site updates automatically (no code edits).
   ========================================================================== */

const SITE = {
  name: "LONG DRIVE RADIO",                                   // station name
  tagline: "For drives that shouldn't end.",                  // hero subtitle + footer
  caption: "🎧 Put your phone down. Let the road choose the song.", // under START DRIVE
  instagramHandle: "_.p_.a_.p_.u_",                          // without the @
  instagramUrl: "https://www.instagram.com/_.p_.a_.p_.u_/",  // full profile URL
  year: 2026                                                  // footer copyright year
};

/* ==========================================================================
   LONG DRIVE RADIO — YouTube Queue
   ==========================================================================
   This is the ONLY file you need to edit to manage the station.

   HOW TO ADD A SONG
   -----------------
   Paste any YouTube link into the YOUTUBE_PLAYLIST array. Supported
   formats (video IDs are extracted automatically):

     https://youtu.be/VIDEO_ID?si=...
     https://www.youtube.com/watch?v=VIDEO_ID&...
     https://www.youtube.com/embed/VIDEO_ID
     https://youtube.com/shorts/VIDEO_ID

   Example:
     "https://youtu.be/VIDEO_ID",

   Song titles & artists are fetched automatically from YouTube (oEmbed)
   and shown in the player / playlist panel — you never type them here.

   HOW IT PLAYS
   ------------
   • The site uses YouTube's official IFrame Player API. Nothing is
     downloaded, scraped or extracted — ads and YouTube restrictions
     are never bypassed (by design).
   • One song ends → the next starts automatically → after the last
     song it loops back to the first, like a continuous radio station.
   • Videos whose uploader disabled embedding will show "unavailable"
     in the player and are skipped automatically. That is YouTube's
     rule — we don't bypass it.
   ========================================================================== */

const YOUTUBE_PLAYLIST = [
  "https://youtu.be/4adZ7AguVcw?si=s0zmUFM-VPY0wCzg",
  "https://youtu.be/cH7u10arGg0?si=K44xEbqnBd3ys7Pj",
  "https://youtu.be/y9Kqb2z9Lzs?si=tA1WESyRNJ7-gHrU",
  "https://youtu.be/qdpXxGPqW-Y?si=A42oCarwjzq9AV7q",
  "https://youtu.be/SHupbUfCuB4?si=b_kQGc2ydvzwfdkZ",
  "https://youtu.be/dFp_b5DPIIo?si=aIRIL4aq9Q97QzDq",
  "https://youtu.be/liTfD88dbCo?si=m5LudFboDoPTIWmQ",
  "https://youtu.be/mY9fNwGE7YA?si=tzDm_hYhA1s6cZup",
  "https://youtu.be/AYyDX8DFmy0?si=JLegHii9HhZGbjb4",
  "https://youtu.be/qcucgNV7Cmc?si=Vc1ifmDu58UruBtg",
  "https://youtu.be/LHBY05bR2NQ?si=3FD5PJZiBoDmKA8y",
  "https://youtu.be/JZgLUEGZp1s?si=tZK8PYQG8tGzMG3s",
  "https://youtu.be/7E-27S-47t4?si=e0m-y1q-0CWcQGD0",
  "https://youtu.be/kYRkQAk_bJQ?si=yqBq1XGylhkLb3IB",
  "https://youtu.be/1c9GQMUvnhs?si=ZMdrot5-8TI5zyWr",
  "https://youtu.be/geIAO3PrE2g?si=Dig99Fn3l_NwZhl",
  "https://youtu.be/_wMsvhz8YSk?si=RWrh4XMgMnd_u3G5",
  "https://youtu.be/5clqmEi-0no?si=98-jsr6YFYuOJ1Io",
  "https://youtu.be/6y7Rl6ricwk?si=6kY0HR6C6wZvbEJK",
  "https://youtu.be/d3nBjAuBmME?si=Mnwz-pg3jwj6qBvP",
  "https://youtu.be/pwKmLIPvEjI?si=VPme5Z1G3NtKgc7T",
  "https://youtu.be/AGsOTkX7ssM?si=T2hoQL8heY6Zr7Nu",
  "https://youtu.be/lSPNH_rYKIg?si=85xme53cgRwlnm56",
  "https://youtu.be/OXO_iPk0hg0?si=kjIJN-DvwAwcJDeb",
  "https://youtu.be/ou0phHbzz-0?si=JiN1f2hhQtiJX3nN",
  "https://youtu.be/syFZfO_wfMQ?si=LWhUZDkXruj9A_oa",
  "https://youtu.be/TO-_3tck2tg?si=k9W1SwbP2Wjt4Hd0",
  "https://youtu.be/mNEUkkoUoIA?si=iy4IE0oszk8s4mt-",
  "https://youtu.be/OeLC1sc6ckg?si=5AqFs9lxcJHMwVOT",
  "https://youtu.be/3f8tFtcuIkI?si=DG4LJDojvVyQ5nR1",
  "https://youtu.be/vcY5eb1_qhw?si=49W4viugR4ptgJa6",
  "https://youtu.be/Ffs-tQd5Ihs?si=BLGc8bLy1FUFXTSd",
  "https://youtu.be/go-j1EpaGVo?si=Cvp-EMeEcIEx_SyW",
  "https://youtu.be/DzWP07XqoeQ?si=W5C1wEbDpJkSUecu",
  "https://youtu.be/EvkNGIfRJb4?si=xQNzzIFnZOhbPrjq"
];
