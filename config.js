/* ==========================================================================
   config.js — EVERYTHING personal lives here.
   Edit the names, messages, letter, promises, and media paths below.
   No personal text is hard-coded anywhere else in the site.
   ========================================================================== */

const HER_NAME = "Subbii";
const MY_NAME = "Subbii";

window.CONFIG = {
  // Basic identity
  HER_NAME,
  MY_NAME,
  PAGE_TITLE: `Happy Birthday, ${HER_NAME}!`,

  // Media paths (missing files safely fall back without breaking)
  AUDIO: {
    music: "assets/music.mp3",
    voice: "assets/voice.mp4",
  },

  // 15 photos used in the collage, scratch room, and puzzle
  PHOTOS: [
    { src: "assets/photos/1.jpg", caption: "Pure main character vibes", position: "center center" },
    { src: "assets/photos/2.jpg", caption: "Traditional queen energy", position: "center 18%" },
    { src: "assets/photos/3.jpg", caption: "Golden hour & bamboo greens", position: "center 25%" },
    { src: "assets/photos/4.jpg", caption: "That unstoppable smile", position: "center 22%" },
    { src: "assets/photos/5.jpg", caption: "Too cute to handle", position: "center 35%" },
    { src: "assets/photos/6.jpg", caption: "Soft aesthetic perfection", position: "center 40%" },
    { src: "assets/photos/7.jpg", caption: "Drama queen since day one", position: "center 22%" },
    { src: "assets/photos/8.jpg", caption: "My favorite duo always", position: "center 30%" },
    { src: "assets/photos/9.jpg", caption: "Bestie selfie energy", position: "center 40%" },
    { src: "assets/photos/10.jpg", caption: "Saree & peacock feather glow", position: "center 12%" },
    { src: "assets/photos/11.jpg", caption: "Zero filter, full chaos", position: "center 25%" },
    { src: "assets/photos/12.jpg", caption: "Red rose & timeless charm", position: "center 25%" },
    { src: "assets/photos/13.jpg", caption: "Flowers matching the smile", position: "center 20%" },
    { src: "assets/photos/14.jpg", caption: "Happiest little candid", position: "center 28%" },
    { src: "assets/photos/15.jpg", caption: "April night sparkles", position: "center 45%" },
  ],

  // Exactly 5 exclusive photos for Room I (Unlocked Memories scratch page)
  SCRATCH_PHOTOS: [
    { src: "assets/photos/scratch-1.jpg", caption: "Chai break with the bestie", position: "center 35%" },
    { src: "assets/photos/scratch-2.jpg", caption: "Cute cat mood on Thursday", position: "center 28%" },
    { src: "assets/photos/scratch-3.jpg", caption: "Cool shades & butterfly tee", position: "center 26%" },
    { src: "assets/photos/scratch-4.jpg", caption: "Best duo, always smiling", position: "center 25%" },
    { src: "assets/photos/scratch-5.jpg", caption: "Sweetest smile in purple", position: "center 20%" },
  ],

  // 21 unique photos for Room V — 3D Rotating Old Memories Gallery
  OLD_MEMORIES: [
    { src: "assets/old/old-1.jpg", caption: "Jasmine, silk & pure grace", position: "center 20%" },
    { src: "assets/old/old-2.jpg", caption: "Golden days by the lake", position: "center 25%" },
    { src: "assets/old/old-3.jpg", caption: "Red roses & peaceful smiles", position: "center 28%" },
    { src: "assets/old/old-4.jpg", caption: "Heart hands & total swag", position: "center 25%" },
    { src: "assets/old/old-5.jpg", caption: "Timeless monochrome magic", position: "center 22%" },
    { src: "assets/old/old-6.jpg", caption: "Partners in pure mischief", position: "center 22%" },
    { src: "assets/old/old-7.jpg", caption: "Saree with sneakers icon", position: "center 18%" },
    { src: "assets/old/old-8.jpg", caption: "Cutest pout on record", position: "center 24%" },
    { src: "assets/old/old-9.jpg", caption: "Wink & endless good vibes", position: "center 24%" },
    { src: "assets/old/old-10.jpg", caption: "Balloons & the brightest laugh", position: "center 30%" },
    { src: "assets/old/old-11.jpg", caption: "Pastel greens & soft smiles", position: "center 22%" },
    { src: "assets/old/old-12.jpg", caption: "Shy candid in yellow & pink", position: "center 24%" },
    { src: "assets/old/old-13.jpg", caption: "Tiny boss saluting from day one", position: "center 22%" },
    { src: "assets/old/old-14.jpg", caption: "Butterfly dress & pure sunshine", position: "center 18%" },
    { src: "assets/old/old-15.jpg", caption: "Focused on capturing the moment", position: "center 25%" },
    { src: "assets/old/old-16.jpg", caption: "Total goofball energy", position: "center 25%" },
    { src: "assets/old/old-17.jpg", caption: "Butterfly soul, literally", position: "center 24%" },
    { src: "assets/old/old-18.jpg", caption: "This place has our hearts", position: "center 22%" },
    { src: "assets/old/old-19.jpg", caption: "Best duo closing the year", position: "center 26%" },
    { src: "assets/old/old-20.jpg", caption: "Flower blush & soft sunshine", position: "center 22%" },
    { src: "assets/old/old-21.jpg", caption: "Happy soul in daisy slippers", position: "center 20%" },
  ],

  // 9 Video Memories for Room VI — Cinema Reel (original voice/audio preserved!)
  VIDEOS: [
    { src: "assets/videos/video-1.mp4", title: "Reel I", caption: "Moments worth replaying forever" },
    { src: "assets/videos/video-2.mp4", title: "Reel II", caption: "Pure joy caught on camera" },
    { src: "assets/videos/video-3.mp4", title: "Reel III", caption: "Unfiltered laughs & real vibes" },
    { src: "assets/videos/video-4.mp4", title: "Reel IV", caption: "A tiny film for my favorite person" },
    { src: "assets/videos/video-6.mp4", title: "Reel V", caption: "Always making life funnier" },
    { src: "assets/videos/video-8.mp4", title: "Reel VI", caption: "Good times & loud laughs" },
    { src: "assets/videos/video-9.mp4", title: "Reel VII", caption: "One unforgettable clip" },
    { src: "assets/videos/video-10.mp4", title: "Reel VIII", caption: "New memory unlocked" },
    { src: "assets/videos/video-11.mp4", title: "Reel IX", caption: "Saved the best vibes for last" },
  ],

  // Accessibility / UI labels
  UI: {
    muteAria: "Toggle background music",
    tapToContinue: "tap anywhere to continue",
    replayButton: "Replay",
    roomProgressAria: "Birthday room progress",
  },

  // Scene 1: Bow and arrow
  SCENE_1: {
    prompt: "someone made a birthday surprise, just for you",
    hint: "PULL & LET GO",
    afterText: `Best friend forever. Happy Birthday! - ${MY_NAME}`,
    fireButtonAria: "Pull bow and fire arrow",
  },

  // Scene 2: Big birthday reveal
  SCENE_2: {
    intro: "today is all about you...",
    title: "Happy Birthday",
    subtitle: "to the best friend anyone could ever ask for",
  },

  // Scene 3: Celebration tree
  SCENE_3: {
    lines: [
      "made for my bestie, by hand",
      "Happy Birthday",
      "here's to all our crazy memories",
    ],
    continueHint: "tap to keep going",
  },

  // Scene 4: Gift box
  SCENE_4: {
    prompt: `Happy Birthday, ${HER_NAME}! (tap to open)`,
    openAria: "Open the birthday gift box",
  },

  // Scene 5: Flower shower
  SCENE_5: {
    whisper: "Every petal, a wish for your happiest year yet.",
  },

  // Scene 6: From your bestie
  SCENE_6: {
    title: "From your bestie.",
    line: "So lucky to have a friend like you.",
    continueHint: "tap to see our memories",
  },

  // Scene 7: Photo collage
  SCENE_7: {
    heading: "Our best memories",
    prompt: `See what ${MY_NAME} made for your birthday - tap to go in`,
  },

  // Scene 8: Surprise room door
  SCENE_8: {
    namePlate: `${HER_NAME}'s Birthday Room`,
    prompt: "Knock three times. That's the birthday rule.",
    knocksLeft: ["Two more knocks...", "One more knock..."],
    welcome: `Happy Birthday, ${HER_NAME}!`,
    doorAria: "Knock on the birthday room door",
  },

  // Scene 9: Room 1 — Scratch photo
  SCENE_9: {
    roomLabel: "Room I",
    title: "Unlocked Memories",
    hint: "Scratch the gold away with your finger or mouse",
    clearedNote: "Always the best times with you.",
    prevAria: "Previous photo",
    nextAria: "Next photo",
    nextButton: "Keep walking",
  },

  // Scene 10: Room 2 — Puzzle
  SCENE_10: {
    roomLabel: "Room II",
    title: "This memory fell apart.",
    hint: "Tap two pieces to swap, or drag them into place.",
    movesLabel: "Moves",
    timeLabel: "Time",
    solveButton: "Solve for me",
    solvedMessage: "Besties stick together — always.",
    nextButton: "Next room",
    puzzlePhotoIndex: 7, // Index in PHOTOS (7 = 8.jpg)
  },

  // Scene 11: Room 3 — Birthday letter & voice note
  SCENE_11: {
    roomLabel: "Room III",
    title: "A Birthday Note for You",
    envelopeHint: "Tap the seal to open",
    salutation: `Happy Birthday, ${HER_NAME}!`,
    letterParagraphs: [
      "I wanted to make something fun and special just to remind you how awesome you are and how grateful I am to have you as my best friend.",
      "Thank you for all the nonstop laughs, the random rants, the worst jokes that still crack us up, and for always showing up whenever it matters.",
      "Life is genuinely way brighter and funnier with a friend like you in it. I hope this new year brings you huge wins, peace, exciting adventures, and everything you've been dreaming of.",
      "Never stop being your hilarious, kind, one-of-a-kind self. Today is all yours — go celebrate big!",
    ],
    signOff: "Always in your corner,",
    signature: `${MY_NAME}`,
    voiceLabel: "A special voice wish for you",
    voicePlayAria: "Play birthday voice note",
    voicePauseAria: "Pause birthday voice note",
    nextButton: "One last room",
  },

  // Scene 12: Room 4 — Best Friend Promises
  SCENE_12: {
    roomLabel: "Room IV",
    title: "Tick the bestie promises you agree to.",
    promises: [
      "I promise to always listen to your endless rants and hype you up anyway.",
      "I promise to celebrate every win — big or tiny — like it's a festival.",
      "I promise to keep making terrible jokes whenever you need a laugh.",
      "I promise to always have your back, no matter what life throws at us.",
      "I promise we'll keep making unforgettable memories every single year.",
    ],
    sealButton: "Make it official",
    stampText: "SEALED",
    sealedNote: `Best Friend Pact officially sealed for ${HER_NAME}!`,
    finishButton: "Enter Old Memories",
  },

  // Scene 13: Room 5 — 3D Rotating Old Memories Gallery
  SCENE_13: {
    roomLabel: "Room V",
    title: "Old Memories",
    subtitle: "Drag or swipe to spin through time — tap any photo to admire",
    nextButton: "Watch Our Videos",
  },

  // Scene 14: Room 6 — Cinema Video Reel (original sound preserved)
  SCENE_14: {
    roomLabel: "Room VI",
    title: "Our Video Memories",
    subtitle: "Turn your volume up — real voices, real laughs, zero edits",
    soundBadge: "Original Sound On",
    nextButton: "Grand Finale",
  },

  // Final screen (Grand Closing Animation)
  FINAL: {
    title: `Happy Birthday, ${HER_NAME}!`,
    subtitle: `Every memory, every laugh, every frame — forever iconic.`,
    footer: "Tap the sky for fireworks · Replay anytime you want a smile.",
  },
};
