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
  // 🎵 New Long Drive Radio Playlist

  "https://youtu.be/29YRI-6low0",   // Tose Naina — Arijit Singh
  "https://youtu.be/ki0Ocze98U8",   // One Dance — Drake ft. Wizkid & Kyla
  "https://youtu.be/UpsKGvPjAgw",   // Steal My Girl — One Direction
  "https://youtu.be/aJOTlE1K90k",   // Girls Like You — Maroon 5 ft. Cardi B
  "https://youtu.be/r7qovpFAGrQ",   // UNSACREDMANE
  "https://youtu.be/liTfD88dbCo",   // Shape of You — Ed Sheeran
  "https://youtu.be/JgDNFQ2RaLQ",   // Sapphire — Ed Sheeran
  "https://youtu.be/nHkfshv7OKc",   // YouTube video
  "https://youtu.be/TwFBtV13KQQ",   // YouTube video
  "https://youtu.be/MfY9YO3u7GM",   // YouTube video
  "https://youtu.be/YM9CBJXHWdY",   // YouTube video
  "https://youtu.be/oGneAab3e88",   // Jai Jai Shivshankar
  "https://youtu.be/WxtJqyIyThU",   // Kashmir Main Tu Kanyakumari
  "https://youtu.be/Fi9p_Ml1aeA",   // YouTube video
  "https://youtu.be/GFljvZMZI0U",   // Soni De Nakhre
  "https://youtu.be/7TManB-eG_g",   // YouTube video
  "https://youtu.be/YR12Z8f1Dh8",   // Why This Kolaveri Di
  "https://youtu.be/gsEYCQgPSTc",   // YouTube video
  "https://youtu.be/yDv0WSgXJVg",   // YouTube video
  "https://youtu.be/oAVhUAaVCVQ",   // Chammak Challo — Akon
  "https://youtu.be/caySD0OJJvk",   // YouTube video
  "https://youtu.be/4MOV2I1QVoU",   // YouTube video
  "https://youtu.be/w_pkPm13nDE",   // YouTube video
  "https://youtu.be/sY6nvCkdEKI",   // YouTube video
  "https://youtu.be/3SLXNc41-Uc",   // YouTube video
  "https://youtu.be/ln8KreDppvI",   // YouTube video
  "https://youtu.be/AQjuXZ40eOQ",   // YouTube video
  "https://youtu.be/TCOlBJOo5Zw"    // YouTube video
];