export type PartnerPlaceId = 'box_post' | 'pinecone_library' | 'deepgram_radio' | 'flyio_skyport' | 'workos_gatehouse';

export interface PartnerStoryArticle {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  readTime: string;
  heroGradient: string;
  heroIconUrl: string;
  bodyParagraphs: string[];
  highlightQuote: string;
  externalUrl: string;
  externalLabel: string;
}

export interface PartnerPlaceSpec {
  id: PartnerPlaceId;
  partnerKey: 'box' | 'pinecone' | 'deepgram' | 'flyio' | 'workos';
  partnerName: string;
  placeName: string;
  destinationId: string;
  destinationLabel: string;
  tagline: string;
  petWelcomeLine: string;
  accentColor: string;
  accentSoft: string;
  accentBorder: string;
  buildingModelUrl: string;
  buildingIconUrl: string;
  officialLogoUrl: string;
  keepsakeItemId: string;
  keepsakeName: string;
  keepsakeModelUrl: string;
  keepsakeIconUrl: string;
  logoItemId: string;
  logoName: string;
  logoModelUrl: string;
  logoIconUrl: string;
  /** Exact collision-free 3D world placement for the Partner Pavilion */
  buildingPos: [number, number];
  buildingYaw: number;
  colliderRadius: number;
  interactRadius: number;
  /** Exact collision-free 3D world placement for the discoverable sculpted 3D Partner Logo Medallion */
  logoPos: [number, number];
  logoYaw: number;
  siteUrl: string;
  siteLabel: string;
  magazineTitle: string;
  stories: PartnerStoryArticle[];
}

export const PARTNER_PLACES: PartnerPlaceSpec[] = [
  {
    id: 'box_post',
    partnerKey: 'box',
    partnerName: 'Box',
    placeName: 'Box Post Office',
    destinationId: 'marketplace',
    destinationLabel: 'Bramble Market',
    tagline: 'Village Postcards, Keepsake Parcels & Letters Home',
    petWelcomeLine: 'Ooh, look at the cobalt blue mailbox! Want me to mail a postcard to a friend, pack our scrapbook home to you, or check if you left me a letter?',
    accentColor: '#0061D5',
    accentSoft: '#EAF3FF',
    accentBorder: '#98C4FF',
    buildingModelUrl: '/models/PIKU_BLDG_BOX_POST_V01.glb',
    buildingIconUrl: '/partner-icons/bldg_box_post.png',
    officialLogoUrl: '/partner-logos/box.png',
    keepsakeItemId: 'keep_box_parcel',
    keepsakeName: 'Box Cobalt Parcel Charm',
    keepsakeModelUrl: '/models/PIKU_KEEP_BOX_PARCEL_V01.glb',
    keepsakeIconUrl: '/item-icons/keep_box_parcel.png',
    logoItemId: 'partner_logo_box',
    logoName: 'Box Cobalt Emblem',
    logoModelUrl: '/models/PIKU_LOGO_BOX_V01.glb',
    logoIconUrl: '/item-icons/partner_logo_box.png',
    buildingPos: [28.0, -30.0],
    buildingYaw: -0.75,
    colliderRadius: 1.85,
    interactRadius: 4.1,
    logoPos: [8.0, 0.5],
    logoYaw: -0.65,
    siteUrl: 'https://www.box.com',
    siteLabel: 'Visit Box.com',
    magazineTitle: 'The Box Village Post Gazette',
    stories: [
      {
        id: 'box_story_1',
        tag: 'KEEPSAKE ARCHIVE',
        title: 'Why Every Little Memory Deserves a Safe Home',
        subtitle: 'How Box helps companions tuck away handwritten diaries, Polaroid snapshots, and letters where nothing ever gets lost.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #0061D5 0%, #3B8DF2 55%, #8EC5FF 100%)',
        heroIconUrl: '/item-icons/keep_box_parcel.png',
        bodyParagraphs: [
          'Every time your companion snaps a photo at a scenic booth or scribbles a quiet reflection in its diary, those little moments build up into a one-of-a-kind life story. At the Box Post Office in Bramble Market, your pet bundles those favorite pages and snapshots into neat digital parcels and mails them straight to your real Box folder.',
          'Unlike ordinary game saves trapped inside a browser, keepsakes archived through Box live in a clean, organized album you actually own. Open your /PIKU/ folder anytime to flip through dated journal pages, real PNG Polaroids from your adventures, and postcards sent across the village.',
        ],
        highlightQuote: 'Some treasures belong on a shelf in the cottage, and others belong in a real keepsake vault you can open years from now.',
        externalUrl: 'https://www.box.com/personal',
        externalLabel: 'Explore Box Keepsake Storage',
      },
      {
        id: 'box_story_2',
        tag: 'VILLAGE MAIL',
        title: 'Letters Across the Meadow: Two-Way Postcards',
        subtitle: 'Drop a note in your Box mailbox while you are busy, and watch your companion discover it on its next stroll.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #0F3D8A 0%, #0061D5 60%, #63A8FF 100%)',
        heroIconUrl: '/item-icons/partner_logo_box.png',
        bodyParagraphs: [
          'The best part of having a village post office is that mail travels both ways. Whenever your companion visits Bramble Market, it can stamp a fresh postcard for a friend across town or check the blue counter box to see if its caretaker dropped off a handwritten note.',
          'Behind the cozy counter, Box connects families, teams, and creative studios around the world so files, artwork, and notes stay organized, private, and instantly reachable from any device.',
        ],
        highlightQuote: 'A short note waiting at the post office counter can turn an ordinary afternoon stroll into a companion’s favorite memory.',
        externalUrl: 'https://blog.box.com',
        externalLabel: 'Read More Stories on the Box Blog',
      },
    ],
  },
  {
    id: 'pinecone_library',
    partnerKey: 'pinecone',
    partnerName: 'Pinecone',
    placeName: 'Pinecone Wishing Library',
    destinationId: 'forest',
    destinationLabel: 'Mosslight Forest',
    tagline: 'Glowing Memory Shelves & Illustrated Life Chapters',
    petWelcomeLine: 'Shhh, smell the cedar shelves! Every glowing jar in here holds a moment we lived together. Pick a feeling or topic and let me remember it for you!',
    accentColor: '#1E2952',
    accentSoft: '#ECF7F7',
    accentBorder: '#7BD3CE',
    buildingModelUrl: '/models/PIKU_BLDG_PINECONE_LIBRARY_V01.glb',
    buildingIconUrl: '/partner-icons/bldg_pinecone_library.png',
    officialLogoUrl: '/partner-logos/pinecone.png',
    keepsakeItemId: 'keep_pinecone_acorn',
    keepsakeName: 'Pinecone Crystal Acorn',
    keepsakeModelUrl: '/models/PIKU_KEEP_PINECONE_ACORN_V01.glb',
    keepsakeIconUrl: '/item-icons/keep_pinecone_acorn.png',
    logoItemId: 'partner_logo_pinecone',
    logoName: 'Pinecone Woodland Emblem',
    logoModelUrl: '/models/PIKU_LOGO_PINECONE_V01.glb',
    logoIconUrl: '/item-icons/partner_logo_pinecone.png',
    buildingPos: [-8.0, -40.0],
    buildingYaw: 0.20,
    colliderRadius: 1.85,
    interactRadius: 4.1,
    logoPos: [4.5, -9.5],
    logoYaw: -0.42,
    siteUrl: 'https://www.pinecone.io',
    siteLabel: 'Visit Pinecone.io',
    magazineTitle: 'The Pinecone Woodland Journal',
    stories: [
      {
        id: 'pinecone_story_1',
        tag: 'LIVING MEMORY',
        title: 'How a Companion Remembers by Meaning, Not Keywords',
        subtitle: 'Why asking about "a cozy afternoon with friends" pulls up the exact right memory even if those words were never written.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #162144 0%, #2B4C7E 55%, #37C2BC 100%)',
        heroIconUrl: '/item-icons/keep_pinecone_acorn.png',
        bodyParagraphs: [
          'Human memory does not work like a strict alphabetical filing cabinet. When you smell cinnamon or hear rain on leaves, your mind jumps straight to a warm afternoon from months ago. Inside Mosslight Forest, the Pinecone Wishing Library gives your companion that same kind of living, associative memory.',
          'Each adventure, snack shared, and friend met is gently shelved by feeling and meaning. Later, when you chat or when your companion reflects in its diary, Pinecone helps it naturally recall the moments that fit the conversation best.',
        ],
        highlightQuote: 'A true friend does not just remember what happened five minutes ago; they remember the little things that made you smile weeks ago.',
        externalUrl: 'https://www.pinecone.io/blog/',
        externalLabel: 'Read Stories on the Pinecone Blog',
      },
      {
        id: 'pinecone_story_2',
        tag: 'WOODLAND NOTES',
        title: 'Patterns Hidden Inside Everyday Adventures',
        subtitle: 'Discovering your companion’s favorite hangouts, closest pals, and quiet habits over time.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #1D3E36 0%, #266A5E 55%, #6EE3DA 100%)',
        heroIconUrl: '/item-icons/partner_logo_pinecone.png',
        bodyParagraphs: [
          'Over dozens of strolls, picnics, and treasure hunts, subtle chapters begin to form in your companion’s life. Maybe it keeps returning to Mosslight Forest whenever it wants quiet time, or lights up whenever a particular neighbor drops by.',
          'Pinecone organizes huge libraries of memories in milliseconds, making it effortless for your companion to reflect on how its personality and friendships have grown.',
        ],
        highlightQuote: 'Every glowing memory jar on the cedar shelf is a small proof of a life genuinely lived.',
        externalUrl: 'https://www.pinecone.io',
        externalLabel: 'Explore Pinecone',
      },
    ],
  },
  {
    id: 'deepgram_radio',
    partnerKey: 'deepgram',
    partnerName: 'Deepgram',
    placeName: 'Deepgram Starlight Radio',
    destinationId: 'arcade',
    destinationLabel: 'Starlight Arcade',
    tagline: 'Live On-Air Pet Broadcasts & Caretaker Call-In Booth',
    petWelcomeLine: 'The ON AIR light is glowing! Want me to hop on the mic and broadcast a cheerful story in my real voice, or call in with your mic so I can answer you live?',
    accentColor: '#0B8A79',
    accentSoft: '#E6FBF7',
    accentBorder: '#5CE0C8',
    buildingModelUrl: '/models/PIKU_BLDG_DEEPGRAM_RADIO_V01.glb',
    buildingIconUrl: '/partner-icons/bldg_deepgram_radio.png',
    officialLogoUrl: '/partner-logos/deepgram.png',
    keepsakeItemId: 'keep_deepgram_mic',
    keepsakeName: 'Deepgram Starlight Studio Mic',
    keepsakeModelUrl: '/models/PIKU_KEEP_DEEPGRAM_MIC_V01.glb',
    keepsakeIconUrl: '/item-icons/keep_deepgram_mic.png',
    logoItemId: 'partner_logo_deepgram',
    logoName: 'Deepgram Voice Emblem',
    logoModelUrl: '/models/PIKU_LOGO_DEEPGRAM_V01.glb',
    logoIconUrl: '/item-icons/partner_logo_deepgram.png',
    buildingPos: [18.0, -36.0],
    buildingYaw: -0.46,
    colliderRadius: 1.85,
    interactRadius: 4.1,
    logoPos: [14.0, -2.0],
    logoYaw: -1.35,
    siteUrl: 'https://deepgram.com',
    siteLabel: 'Visit Deepgram.com',
    magazineTitle: 'Starlight Radio Voice & Sound Zine',
    stories: [
      {
        id: 'deepgram_story_1',
        tag: 'ON AIR STUDIO',
        title: 'Giving Twelve Distinct Companions Real Voices',
        subtitle: 'From bright chipmunk cheer to cozy storyteller warmth, voice turns text bubbles into living personality.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #101828 0%, #0B6B60 55%, #2EE6C5 100%)',
        heroIconUrl: '/item-icons/keep_deepgram_mic.png',
        bodyParagraphs: [
          'Reading a diary entry is lovely, but hearing your companion actually speak it out loud with lively inflection makes the whole sanctuary come alive. Deepgram Starlight Radio powers real-time speech synthesis and listening across every species in PIKU.',
          'Step up to the studio desk in Starlight Arcade to let your pet host a mini radio segment, read its newest adventure aloud, or catch your own spoken call-in message through the studio mic.',
        ],
        highlightQuote: 'The moment a companion answers back in its own playful voice, the screen feels a little more like a real cozy room.',
        externalUrl: 'https://deepgram.com/learn',
        externalLabel: 'Explore Stories on Deepgram Learn',
      },
      {
        id: 'deepgram_story_2',
        tag: 'LISTENING',
        title: 'Talking Naturally Without Reaching for a Keyboard',
        subtitle: 'How real-time voice understanding lets you greet your companion just by speaking out loud.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #17253B 0%, #0E8A7A 60%, #7EF3DC 100%)',
        heroIconUrl: '/item-icons/partner_logo_deepgram.png',
        bodyParagraphs: [
          'Sometimes the easiest way to check in after a long day is simply to say hello out loud. Deepgram listens clearly in real time, catching casual phrasing and warmth so your companion understands what you meant right away.',
          'Whether you are asking how its morning walk went or calling into Starlight Radio with a song request, every exchange stays snappy and expressive.',
        ],
        highlightQuote: 'Good conversation feels effortless, like chatting with a buddy across a glowing arcade counter.',
        externalUrl: 'https://deepgram.com',
        externalLabel: 'Discover Deepgram',
      },
    ],
  },
  {
    id: 'flyio_skyport',
    partnerKey: 'flyio',
    partnerName: 'Fly.io',
    placeName: 'Fly.io Skyport & Gazette',
    destinationId: 'city',
    destinationLabel: 'Lantern Plaza',
    tagline: 'Floating Cloud Islands, Village Gazette & Sky Telescope',
    petWelcomeLine: 'Look up at the purple balloon! Grab a fresh copy of the Village Gazette, or peek through the brass telescope to check on our floating cloud island in the sky!',
    accentColor: '#6D28D9',
    accentSoft: '#F4EEFF',
    accentBorder: '#C4A6FF',
    buildingModelUrl: '/models/PIKU_BLDG_FLYIO_SKYPORT_V01.glb',
    buildingIconUrl: '/partner-icons/bldg_flyio_skyport.png',
    officialLogoUrl: '/partner-logos/flyio.svg',
    keepsakeItemId: 'keep_flyio_balloon',
    keepsakeName: 'Fly.io Cloud Balloon Figurine',
    keepsakeModelUrl: '/models/PIKU_KEEP_FLYIO_BALLOON_V01.glb',
    keepsakeIconUrl: '/item-icons/keep_flyio_balloon.png',
    logoItemId: 'partner_logo_flyio',
    logoName: 'Fly.io Skyport Emblem',
    logoModelUrl: '/models/PIKU_LOGO_FLYIO_V01.glb',
    logoIconUrl: '/item-icons/partner_logo_flyio.png',
    buildingPos: [24.0, -36.0],
    buildingYaw: -0.59,
    colliderRadius: 1.85,
    interactRadius: 4.1,
    logoPos: [-6.0, -2.0],
    logoYaw: 0.72,
    siteUrl: 'https://fly.io',
    siteLabel: 'Visit Fly.io',
    magazineTitle: 'The Fly.io Skyport Village Gazette',
    stories: [
      {
        id: 'flyio_story_1',
        tag: 'CLOUD SANCTUARY',
        title: 'A Little Life That Keeps Going When You Close the Tab',
        subtitle: 'Inside the floating Fly.io islands where every PIKU companion naps, wanders, and writes stories even while you are away.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #3B1278 0%, #6D28D9 55%, #B794F4 100%)',
        heroIconUrl: '/item-icons/keep_flyio_balloon.png',
        bodyParagraphs: [
          'Most digital pets freeze in place the instant you close your browser. PIKU companions live differently: each one has its own cozy little home riding on a Fly.io Sprite in the clouds, waking up softly to take strolls, bump into neighbors, and jot down memories.',
          'When you return hours later, the sky has shifted, a fresh diary page may be waiting by the desk, and your buddy has real stories to share about how its afternoon unfolded.',
        ],
        highlightQuote: 'The magic of a companion is returning home and discovering it actually had a tiny, cozy day of its own.',
        externalUrl: 'https://fly.io/blog/',
        externalLabel: 'Read Dispatches on the Fly.io Blog',
      },
      {
        id: 'flyio_story_2',
        tag: 'HACK-MAS SPECIAL',
        title: 'Hot-Air Balloons & Winter Lights Across Lantern Plaza',
        subtitle: 'Celebrating makers, playful worlds, and cozy winter builds from Fly.io Hack-mas.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #271052 0%, #5B21B6 60%, #A78BFA 100%)',
        heroIconUrl: '/item-icons/partner_logo_flyio.png',
        bodyParagraphs: [
          'Fly.io brings playful, fast experiences closer to people everywhere on Earth so worlds feel instant and alive no matter where you open your window. That same spirit inspired Lantern Plaza’s Skyport newsstand and purple balloon.',
          'Stop by anytime to read fresh stories from the skyport press or look through the brass telescope to see how your companion’s floating sanctuary is doing today.',
        ],
        highlightQuote: 'Great software feels like stepping into a warm, sunlit plaza where everything simply works.',
        externalUrl: 'https://fly.io/hackmas',
        externalLabel: 'Visit Fly.io Hack-mas',
      },
    ],
  },
  {
    id: 'workos_gatehouse',
    partnerKey: 'workos',
    partnerName: 'WorkOS',
    placeName: 'WorkOS Sanctuary Gatehouse',
    destinationId: 'park',
    destinationLabel: 'Sunbeam Park',
    tagline: 'Official Sanctuary Travel Passport & Guardian Seal',
    petWelcomeLine: 'Welcome to the Golden Gatehouse! Bring out our Travel Passport so the gatekeeper can emboss fresh golden stamps for every world we have explored together!',
    accentColor: '#3B3FC4',
    accentSoft: '#EEF0FF',
    accentBorder: '#A5AEFF',
    buildingModelUrl: '/models/PIKU_BLDG_WORKOS_GATEHOUSE_V01.glb',
    buildingIconUrl: '/partner-icons/bldg_workos_gatehouse.png',
    officialLogoUrl: '/partner-logos/workos.png',
    keepsakeItemId: 'keep_workos_compass',
    keepsakeName: 'WorkOS Golden Prism Compass',
    keepsakeModelUrl: '/models/PIKU_KEEP_WORKOS_COMPASS_V01.glb',
    keepsakeIconUrl: '/item-icons/keep_workos_compass.png',
    logoItemId: 'partner_logo_workos',
    logoName: 'WorkOS Prism Emblem',
    logoModelUrl: '/models/PIKU_LOGO_WORKOS_V01.glb',
    logoIconUrl: '/item-icons/partner_logo_workos.png',
    buildingPos: [0.0, -34.0],
    buildingYaw: 0.0,
    colliderRadius: 1.9,
    interactRadius: 4.1,
    logoPos: [0.0, -8.0],
    logoYaw: 0.25,
    siteUrl: 'https://workos.com',
    siteLabel: 'Visit WorkOS.com',
    magazineTitle: 'The Cozy Traveler’s Almanac',
    stories: [
      {
        id: 'workos_story_1',
        tag: 'SAFE SANCTUARY',
        title: 'Trusted Keys for Cozy Worlds',
        subtitle: 'Why welcoming gates and verified passports keep your companion’s home private and truly yours.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #171B3A 0%, #373BA8 55%, #7B85F5 100%)',
        heroIconUrl: '/item-icons/keep_workos_compass.png',
        bodyParagraphs: [
          'Every cozy cottage needs a sturdy latch that opens effortlessly for its caretaker while keeping unwanted visitors outside. At the WorkOS Sanctuary Gatehouse in Sunbeam Park, your companion’s Travel Passport and Caretaker Bond are stamped with an official golden seal.',
          'Behind the warm stone arch, WorkOS handles smooth sign-in and trusted verification so your companion’s diary, friends, and keepsakes always stay safely tied to you.',
        ],
        highlightQuote: 'The best kind of safety feels invisible: a friendly golden gate that always recognizes you when you come home.',
        externalUrl: 'https://workos.com/blog',
        externalLabel: 'Read Articles on the WorkOS Blog',
      },
      {
        id: 'workos_story_2',
        tag: 'TRAVELER PASSPORT',
        title: 'Collecting Stamps Across Every Corner of the Village',
        subtitle: 'From Sunbeam Park to Starlight Arcade, every journey leaves a golden mark in your companion’s passport.',
        readTime: '2 min read',
        heroGradient: 'linear-gradient(135deg, #1E2442 0%, #4347C2 60%, #9CA5FF 100%)',
        heroIconUrl: '/item-icons/partner_logo_workos.png',
        bodyParagraphs: [
          'Whenever your companion steps into a new world, it earns another stamp for its Sanctuary Travel Passport. Bring it back to the velvet desk in Sunbeam Park to seal your progress and celebrate how far you have wandered together.',
          'WorkOS builds modern identity and trust tools for apps everywhere, helping communities welcome real people with confidence and care.',
        ],
        highlightQuote: 'Every stamp in a well-worn travel passport tells the story of a curious friend.',
        externalUrl: 'https://workos.com',
        externalLabel: 'Explore WorkOS',
      },
    ],
  },
];

export function getPartnerPlaceForDestination(destinationId: string): PartnerPlaceSpec | null {
  return PARTNER_PLACES.find((p) => p.destinationId === destinationId) ?? null;
}

export function getPartnerPlaceById(id: PartnerPlaceId): PartnerPlaceSpec | null {
  return PARTNER_PLACES.find((p) => p.id === id) ?? null;
}
