/* ------------------------------------------------------------------
   Single source of truth: site config, projects, technologies.
   Every project stack below was checked against the live page, the
   repository manifest or the CDN scripts it loads. Anything the code
   does not prove is left out rather than guessed.
------------------------------------------------------------------- */

export const CONFIG = {
  name: 'Vishal V P',
  github: 'https://github.com/vip007vishal',
  /* Contact email. Left empty on purpose: it is published on a public
     site, so set it yourself, e.g. 'you@example.com'. While empty the
     form explains this instead of pretending to send. */
  email: '',
  /* The cut-out photograph used by the opening sequence (a 640px derivative of assets/portrait/vishal.png). */
  portrait: 'assets/portrait/vishal-640.webp',
  linkedin: '' // add a profile URL to show it in the footer and menu
};

export const STATUS = {
  live: { label: 'Live', tone: 'ok' },
  showcase: { label: 'Live showcase', tone: 'ok' },
  preview: { label: 'Live preview', tone: 'ok' },
  repo: { label: 'Repository only', tone: 'idle' },
  prototype: { label: 'Prototype', tone: 'warn' },
  progress: { label: 'In progress', tone: 'warn' },
  concept: { label: 'Concept', tone: 'warn' }
};

export const FILTERS = [
  { id: 'all', label: 'All work' },
  { id: 'fullstack', label: 'Full-stack' },
  { id: 'web', label: 'Web development' },
  { id: '3d', label: '3D / Interactive' },
  { id: 'creative', label: 'Creative websites' },
  { id: 'ecommerce', label: 'E-commerce' },
  { id: 'mobile', label: 'Mobile' }
];

const gh = (r) => `https://github.com/vip007vishal/${r}`;

export const PROJECTS = [
  {
    id: 'bmw', name: '3D BMW Website', kind: 'Interactive 3D showroom',
    cats: ['3d', 'web'], status: 'live', accent: '#35d6c8', tier: 'feature',
    tagline: 'A WebGL studio for a single car, with a synthesised engine note.',
    desc: 'A real-time showroom for the BMW M4 CS: a custom Three.js stage, a twelve-light studio rig, a paint customiser and an engine sound generated entirely in the browser.',
    objective: 'Find out how far a single 3D model can be pushed with lighting, camera choreography and sound before it feels like a product film.',
    features: [
      'Three.js render pipeline with ACES filmic tone mapping and soft shadow maps',
      'Twelve-light showroom rig tuned to the car’s body lines',
      'Scroll-driven camera timeline of 17 keyframes',
      'Paint customiser with factory colours and several lighting schemes',
      'Procedural engine audio built with the Web Audio API',
      'A lite mode for weaker devices'
    ],
    stack: ['threejs', 'webgl', 'webaudio', 'gsap', 'javascript'],
    live: 'https://vip007vishal.github.io/BMW_web/index.html', repo: gh('BMW_web'),
    images: ['bmw-1', 'bmw-2'], thumb: 'bmw-thumb'
  },
  {
    id: 'autosphere', name: 'AutoSphere', kind: 'Automotive archive in 3D',
    cats: ['3d', 'web'], status: 'live', accent: '#c4cad4', tier: 'feature',
    tagline: '185 vehicles, 12 categories, each one a model you can turn.',
    desc: 'An immersive automotive collection: a searchable, sortable archive of 185 vehicles from hypercars to motorcycles, each with specifications and an interactive 3D model.',
    objective: 'Make a large catalogue feel like a gallery instead of a database, without losing the speed of search and sort.',
    features: [
      'Catalogue of 185 vehicles across 12 categories',
      'Interactive 3D model viewer with an “Enter 3D Studio” mode',
      'Make, model and year search, with sorting and category filters',
      'Per-vehicle specification panels',
      'Light and dark themes'
    ],
    stack: ['threejs', 'webgl', 'javascript', 'html5', 'css3'],
    live: 'https://autosphere-lovat.vercel.app', repo: gh('AutoSphere'),
    images: ['autosphere-1', 'autosphere-2'], thumb: 'autosphere-thumb'
  },
  {
    id: 'pixtruct', name: 'PIXTRUCT', kind: 'Voxel architecture universe',
    cats: ['3d', 'creative'], status: 'live', accent: '#d9693a', tier: 'feature',
    tagline: 'A construction firm rendered one cube at a time.',
    desc: 'A voxel-inspired architecture and construction site. The whole visual language is pixel-based, driven by a custom Three.js voxel renderer written for the project.',
    objective: 'Give an architecture brand a distinctive, ownable look by treating the pixel as a building block instead of hiding it.',
    features: [
      'Custom voxel renderer: geometry factory, material library and scene builder',
      'Pixel-surface shader and a cursor that behaves like a block',
      'Isometric process model that explains each build stage',
      'Scroll choreography with GSAP, ScrollTrigger and Lenis'
    ],
    stack: ['threejs', 'webgl', 'gsap', 'scrolltrigger', 'lenis', 'javascript'],
    live: 'https://pixtruct.vercel.app', repo: gh('pixtruct'),
    images: ['pixtruct-1', 'pixtruct-2'], thumb: 'pixtruct-thumb'
  },
  {
    id: 'curalor', name: 'CURALOR', kind: 'Luxury beauty atelier concept',
    cats: ['creative', '3d'], status: 'concept', accent: '#9c78ff', tier: 'feature',
    tagline: 'Editorial restraint, with one slow sculpture breathing behind it.',
    desc: 'A ten-page concept site for a beauty atelier and bridal studio: high-fashion typography, cinematic imagery and an ambient Three.js sculpture that reacts to the pointer.',
    objective: 'Show that a service business can carry the pacing and typography of a fashion editorial while staying a plain static site.',
    features: [
      'Ten standalone pages: services, bridal, gallery, artists, offers, contact',
      'Pointer-reactive Three.js sculpture on the home page',
      'Accessible accordions and drawer navigation with jQuery',
      'Framework-free; deploys to any static host'
    ],
    stack: ['threejs', 'jquery', 'javascript', 'html5', 'css3'],
    live: 'https://curalor.vercel.app', repo: gh('curalor'),
    images: ['curalor-1', 'curalor-2'], thumb: 'curalor-thumb'
  },
  {
    id: 'sep', name: 'Smart Exam Planner', kind: 'AI examination platform',
    cats: ['fullstack', 'web'], status: 'showcase', accent: '#7ea6ff', tier: 'feature',
    tagline: 'Seating, timetables and reports, without the week of spreadsheets.',
    desc: 'A platform that automates examination timetable extraction, hall allocation and seating reports. Google Gemini reads the timetables; a Go and PostgreSQL backend does the allocating.',
    objective: 'Replace the days institutions spend arranging seating and resolving clashes by hand with something that takes seconds.',
    features: [
      'AI timetable importer: Gemini extracts exam timetables from documents',
      'Seating optimisation across halls and departments',
      'Multi-tenant isolation between institutions',
      'Seating and invigilation report generation'
    ],
    stack: ['react', 'typescript', 'go', 'postgresql', 'gemini'],
    live: 'https://vip007vishal.github.io/SEP_web/', repo: gh('SEP_web'),
    images: ['sep-1', 'sep-2'], thumb: 'sep-thumb',
    note: 'The live page is the project’s showcase site. The stack above is taken from that page (it names Go and PostgreSQL); the application source is not public, so it cannot be checked independently.'
  },
  {
    id: 'morrow', name: 'Morrow', kind: 'Café & kitchen website',
    cats: ['creative', 'web'], status: 'live', accent: '#d6b06a', tier: 'feature',
    tagline: 'A slow table-setting film that ends in a reservation.',
    desc: 'A premium café website told as a single unhurried morning: linen, plate, pour, share. Photography leads and the scroll sets the pace.',
    objective: 'Sell the feeling of a place before showing a menu, using nothing but scroll, light and type.',
    features: [
      'Cinematic scroll storytelling with GSAP, ScrollTrigger and Lenis',
      'Cut-out table objects composed over photography',
      'Skippable opening film, shown once per session',
      'Data-driven menu, hours and contact details'
    ],
    stack: ['gsap', 'scrolltrigger', 'lenis', 'javascript', 'html5', 'css3'],
    live: 'https://morrow-taupe.vercel.app', repo: gh('Morrow'),
    images: ['morrow-1', 'morrow-2'], thumb: 'morrow-thumb',
    note: 'Demo content: the reservation form does not connect to a booking service.'
  },
  {
    id: 'construct', name: 'Construct', kind: 'Architecture & real-estate experience',
    cats: ['creative', '3d'], status: 'progress', accent: '#e4dfd2', tier: 'archive',
    tagline: 'An Astro site for a builder, with placeholder company content.',
    desc: 'An immersive architecture, construction and real-estate website built with Astro, TypeScript, GSAP and Three.js. It is a work in progress and currently uses placeholder company content.',
    objective: 'Build a reusable, data-driven foundation for a construction company site that can take real projects, properties and journal articles.',
    features: [
      'Astro with typed data files for projects, properties and services',
      'Optional GLB model viewer for properties',
      'Markdown journal and an enquiry endpoint hook',
      'Unit tests, linting and browser capture scripts'
    ],
    stack: ['astro', 'typescript', 'gsap', 'lenis', 'threejs'],
    live: 'https://construct-pink.vercel.app', repo: gh('construct'),
    images: ['construct-1', 'construct-2'], thumb: 'construct-thumb',
    note: 'Placeholder company name and imagery. Presented as a concept.'
  },
  {
    id: 'seven', name: 'Seven’s Studios', kind: 'Creative technology studio site',
    cats: ['creative'], status: 'live', accent: '#8b5cf6', tier: 'archive',
    tagline: 'Ideas. Designed. Engineered. A studio site with its own emblem.',
    desc: 'The website for a creative technology studio: identity, 3D product visualisation, film key art and poster design, presented with a skippable intro and a Three.js emblem.',
    objective: 'Give a multidisciplinary studio one home that treats design, motion and engineering as the same craft.',
    features: [
      'Selected-work showcase across identity, 3D, film key art and posters',
      'Three.js scenes and a hero atmosphere layer',
      'GSAP, ScrollTrigger and Lenis motion system',
      'Skippable opening sequence'
    ],
    stack: ['gsap', 'scrolltrigger', 'lenis', 'threejs', 'javascript', 'html5', 'css3'],
    live: 'https://vip007vishal.github.io/seven-s-studios/', repo: gh('seven-s-studios'),
    images: ['seven-1', 'seven-2'], thumb: 'seven-thumb'
  },
  {
    id: 'fox', name: 'FOX Apparels', kind: 'Fashion commerce & retail admin',
    cats: ['fullstack', 'ecommerce'], status: 'repo', accent: '#c9a96e', tier: 'archive',
    tagline: 'Dress the whole look from three spinning reels.',
    desc: 'A full-stack fashion storefront with a FOX Style Studio that assembles a three-piece outfit, plus a complete administration application for products, inventory and orders.',
    objective: 'Combine an editorial storefront with the unglamorous machinery behind it: stock, variants, orders and an audit trail.',
    features: [
      'Storefront with collections, quick view, AJAX search, wishlist and slide-over bag',
      'Style Studio: three garment reels, shuffle, locks, moods and six backdrops',
      'Add or save a whole look in one action',
      'Admin: KPIs, variant-level inventory, order tracking, coupons and audit logs'
    ],
    stack: ['php', 'codeigniter', 'mysql', 'javascript', 'jquery', 'ajax', 'html5', 'css3'],
    live: '', repo: gh('fa'),
    images: ['fox'], thumb: 'fox', art: true,
    note: 'Orders are submitted without online payment, by design. No live deployment is currently available.'
  },
  {
    id: 'food', name: 'Chicken Dinner', kind: 'Restaurant site & ordering platform',
    cats: ['fullstack', 'ecommerce', 'creative'], status: 'live', accent: '#ff6a1a', tier: 'archive',
    tagline: 'Fire, type and a menu that orders back.',
    desc: 'A restaurant website with a Node and Express ordering backend: menu, cart, authentication and orders, with email and WhatsApp notification services.',
    objective: 'Take a restaurant from a poster-like landing page all the way to a working order flow.',
    features: [
      'Bold, poster-style landing page with scroll motion',
      'Express API: auth, menu, cart and orders routes',
      'Email and WhatsApp notification service modules',
      'Hosting guide for a shared-hosting deployment'
    ],
    stack: ['nodejs', 'express', 'restapi', 'jquery', 'gsap', 'scrolltrigger', 'lenis', 'javascript'],
    live: 'https://vip007vishal.github.io/Food/', repo: gh('Food'),
    images: ['food-1', 'food-2'], thumb: 'food-thumb',
    note: 'The live link serves the front end; the ordering backend needs its own hosting.'
  },
  {
    id: 'vcs', name: 'Virtual Company Simulator', kind: 'AI workplace simulation',
    cats: ['fullstack', 'web'], status: 'showcase', accent: '#f0b429', tier: 'archive',
    tagline: 'Work inside a company before you join one.',
    desc: 'A virtual workplace where learners act as employees: complete business tasks, attend meetings and get mentored by AI colleagues.',
    objective: 'Give students practical corporate exposure that theory-only learning cannot.',
    features: [
      'AI-generated corporate tasks across business departments',
      'Gemini-powered mentor feedback',
      'Workspace dashboard with tasks and sprint context',
      'Recruitment and interview practice flow'
    ],
    stack: ['react', 'nodejs', 'express', 'postgresql', 'gemini', 'javascript'],
    live: 'https://vip007vishal.github.io/VCS_web/', repo: gh('VCS_web'),
    images: ['vcs-1', 'vcs-2'], thumb: 'vcs-thumb',
    note: 'The live page is the project’s showcase site. The stack above is taken from that page (it names Go and PostgreSQL); the application source is not public, so it cannot be checked independently.'
  },
  {
    id: 'crm', name: 'Recruitment Management System', kind: 'Hiring pipeline platform',
    cats: ['fullstack', 'web'], status: 'showcase', accent: '#f08a24', tier: 'archive',
    tagline: 'From first résumé to final offer, in one place.',
    desc: 'A candidate relationship management platform that keeps applications, evaluations and hiring decisions in one structured pipeline.',
    objective: 'Replace scattered résumés and spreadsheets with one shared record of every candidate’s journey.',
    features: [
      'Candidate records and application tracking',
      'Pipeline stages from discovery to hiring',
      'Shared view for recruiters, evaluators and hiring managers',
      'Analytics and summary views'
    ],
    stack: ['php', 'mysql'],
    live: 'https://vip007vishal.github.io/CRM_web/', repo: gh('CRM_web'),
    images: ['crm-1', 'crm-2'], thumb: 'crm-thumb',
    note: 'The live page is the project’s showcase site. The stack above is taken from that page (it names Go and PostgreSQL); the application source is not public, so it cannot be checked independently.'
  },
  {
    id: 'jd365', name: 'Jeevan Dhara 365', kind: 'IoT smart-agriculture monitor',
    cats: ['web'], status: 'showcase', accent: '#5fbf6a', tier: 'archive',
    tagline: 'Sensors in the field, decisions in the cloud.',
    desc: 'An IoT smart-farming project: an ESP32 gathers readings from environmental sensors, syncs them to the cloud and helps decide when irrigation is actually needed.',
    objective: 'Cut water wastage by replacing manual field checks with continuous monitoring.',
    features: [
      'Multiple environmental sensors on an ESP32 microcontroller',
      'Real-time cloud sync of readings',
      'Irrigation guidance from live conditions',
      'Round-the-clock monitoring dashboard'
    ],
    stack: ['esp32', 'python', 'javascript'],
    live: 'https://vip007vishal.github.io/JD365_web/', repo: gh('JD365_web'),
    images: ['jd365-1', 'jd365-2'], thumb: 'jd365-thumb',
    note: 'The live page is the project’s showcase site. The stack above is taken from that page (it names Go and PostgreSQL); the application source is not public, so it cannot be checked independently.'
  },
  {
    id: 'docshield', name: 'DocShield / SecureDoc AI', kind: 'Document intelligence prototype',
    cats: ['fullstack'], status: 'prototype', accent: '#4fd1c5', tier: 'archive',
    tagline: 'Read the document, keep the secrets.',
    desc: 'A prototype for secure document intelligence and data extraction, using the Gemini API behind an Express server with a React interface.',
    objective: 'Explore how structured data can be pulled out of documents without leaving sensitive details exposed.',
    features: [
      'React 19 and TypeScript interface built with Vite and Tailwind',
      'Express server with a local SQLite database',
      'Gemini API for extraction',
      'Charts and dialog-driven review flow'
    ],
    stack: ['react', 'typescript', 'vite', 'tailwind', 'express', 'sqlite', 'gemini'],
    live: '', repo: gh('DocShield'),
    images: ['docshield'], thumb: 'docshield', art: true,
    note: 'Prototype started from an AI Studio template. Not deployed.'
  },
  {
    id: 'soulude', name: 'SoulLude', kind: '8D audio mobile app',
    cats: ['mobile'], status: 'prototype', accent: '#b085ff', tier: 'archive',
    tagline: 'Music that walks around your head.',
    desc: 'A native Android application written entirely in Kotlin, built around 8D audio: sound that appears to orbit the listener.',
    objective: 'Learn Android development by building something where audio is the interface.',
    features: [
      'Native Android app, written in Kotlin',
      'Built and run with Android Studio',
      '8D spatial-audio concept'
    ],
    stack: ['kotlin', 'android'],
    live: '', repo: gh('SoulLude'),
    images: ['soulude'], thumb: 'soulude', art: true,
    note: 'Prototype started from an AI Studio template. Not published to a store.'
  },
  {
    id: 'ringo', name: 'Ringo Music', kind: 'Music catalogue & streaming API',
    cats: ['fullstack'], status: 'repo', accent: '#ff5d8f', tier: 'archive',
    tagline: 'A streaming API whose database is a Git repository.',
    desc: 'A lightweight music catalogue and streaming API. Drop an MP3 into a folder and a script indexes it; a GitHub Action keeps the catalogue current and raw GitHub URLs serve the audio.',
    objective: 'Prove that a small music service can run with no database and no media server.',
    features: [
      'Express API: list songs, fetch one, stream with HTTP Range support',
      'Catalogue generated automatically from ID3 tags',
      'GitHub Action rebuilds the catalogue on every push',
      'File watcher for local development'
    ],
    stack: ['nodejs', 'express', 'restapi', 'githubactions', 'javascript'],
    live: '', repo: gh('ringo-music'),
    images: ['ringo'], thumb: 'ringo', art: true,
    note: 'Runs locally or on your own host; there is no public deployment.'
  }
];

/* This portfolio is a node in the ecosystem map (not in the archive). */
export const SELF = {
  id: 'portfolio', name: 'This portfolio', accent: '#9a78ff',
  stack: ['threejs', 'webgl', 'gsap', 'scrolltrigger', 'lenis', 'canvas', 'particles', 'javascript', 'html5', 'css3', 'git', 'github']
};

export const GROUPS = [
  { id: 'foundations', label: 'Foundations' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'backend', label: 'Backend & APIs' },
  { id: 'data', label: 'Data' },
  { id: 'creative', label: 'Creative development' },
  { id: 'tools', label: 'Tools & platforms' }
];

/* icon: key into window.ICONS (simple-icons). glyph: fallback text. */
export const TECH = [
  // Foundations
  { id: 'html5', label: 'HTML5', group: 'foundations', icon: 'html5', use: 'Semantic structure under every site in the archive, including this one.' },
  { id: 'css3', label: 'CSS3', group: 'foundations', icon: 'css', use: 'Layout, custom-property design systems and the transitions that carry most of the interface motion.' },
  { id: 'javascript', label: 'JavaScript', group: 'foundations', icon: 'javascript', use: 'The common language of the portfolio: interaction, 3D scenes, APIs and tooling.' },
  { id: 'typescript', label: 'TypeScript', group: 'foundations', icon: 'typescript', use: 'Typed components and data in the exam planner, DocShield and the Astro build.' },
  { id: 'python', label: 'Python', group: 'foundations', icon: 'python', use: 'Part of the sensor-to-cloud side of the IoT farming project.' },
  { id: 'php', label: 'PHP', group: 'foundations', icon: 'php', use: 'Server-side work for the recruitment system and the FOX Apparels storefront.' },
  { id: 'java', label: 'Java', group: 'foundations', icon: 'openjdk', use: 'Core computer-science foundation from coursework. It is not part of a published project yet.' },
  // Frontend
  { id: 'react', label: 'React', group: 'frontend', icon: 'react', use: 'Component interfaces for the exam planner, the company simulator and DocShield.' },
  { id: 'tailwind', label: 'Tailwind CSS', group: 'frontend', icon: 'tailwindcss', use: 'Utility-first styling in the DocShield prototype.' },
  { id: 'astro', label: 'Astro', group: 'frontend', icon: 'astro', use: 'Content-driven static build for the Construct architecture site.' },
  // Backend
  { id: 'nodejs', label: 'Node.js', group: 'backend', icon: 'nodedotjs', use: 'Runtime for the ordering backend, the music API and the simulator.' },
  { id: 'express', label: 'Express', group: 'backend', icon: 'express', use: 'Routing and middleware for Chicken Dinner, Ringo Music, DocShield and the simulator.' },
  { id: 'go', label: 'Go', group: 'backend', icon: 'go', use: 'The allocation backend of the Smart Exam Planner.' },
  { id: 'codeigniter', label: 'CodeIgniter 4', group: 'backend', icon: 'codeigniter', use: 'MVC framework behind the FOX Apparels storefront and admin application.' },
  { id: 'restapi', label: 'REST APIs', group: 'backend', glyph: 'API', use: 'Menu, cart and order endpoints; a range-aware audio streaming API.' },
  { id: 'jquery', label: 'jQuery', group: 'backend', icon: 'jquery', use: 'Interaction layer for FOX Apparels, Chicken Dinner and CURALOR.' },
  { id: 'ajax', label: 'AJAX', group: 'backend', glyph: 'Ax', use: 'Live search, filters, wishlist and bag updates in FOX Apparels.' },
  { id: 'gemini', label: 'Gemini API', group: 'backend', icon: 'googlegemini', use: 'The AI layer in the exam planner, the company simulator and DocShield.' },
  // Data
  { id: 'mysql', label: 'MySQL', group: 'data', icon: 'mysql', use: 'Relational data for the recruitment system and FOX Apparels inventory and orders.' },
  { id: 'postgresql', label: 'PostgreSQL', group: 'data', icon: 'postgresql', use: 'Multi-tenant data for the exam planner and the company simulator.' },
  { id: 'sqlite', label: 'SQLite', group: 'data', icon: 'sqlite', use: 'Embedded storage for the DocShield prototype.' },
  // Creative
  { id: 'gsap', label: 'GSAP', group: 'creative', icon: 'gsap', use: 'The animation engine behind most of the motion in the archive and in this site.' },
  { id: 'scrolltrigger', label: 'ScrollTrigger', group: 'creative', glyph: 'ST', use: 'Pinned scenes, scrubbed timelines and scroll-linked reveals.' },
  { id: 'lenis', label: 'Lenis', group: 'creative', glyph: 'Ls', use: 'Smooth scrolling that stays in step with ScrollTrigger.' },
  { id: 'threejs', label: 'Three.js', group: 'creative', icon: 'threedotjs', use: 'Showrooms, voxel worlds and ambient sculptures: the 3D layer of many projects.' },
  { id: 'webgl', label: 'WebGL & shaders', group: 'creative', icon: 'webgl', use: 'Custom GLSL: pixel-surface shaders and the particle morphing in this hero.' },
  { id: 'webaudio', label: 'Web Audio API', group: 'creative', glyph: 'Wa', use: 'Procedural engine sound in the BMW experience.' },
  { id: 'canvas', label: 'Canvas', group: 'creative', glyph: 'Cv', use: 'The constellation below and the experiments in the laboratory.' },
  { id: 'particles', label: 'Particle systems', group: 'creative', glyph: 'Pt', use: 'The morphing identity in the hero. GPU-driven, thousands of points.' },
  // Tools
  { id: 'git', label: 'Git', group: 'tools', icon: 'git', use: 'Version control for every project.' },
  { id: 'github', label: 'GitHub', group: 'tools', icon: 'github', use: 'Every project here lives in a public repository.' },
  { id: 'githubactions', label: 'GitHub Actions', group: 'tools', icon: 'githubactions', use: 'Rebuilds the Ringo Music catalogue on every push.' },
  { id: 'vite', label: 'Vite', group: 'tools', icon: 'vite', use: 'Build tooling for the React prototype.' },
  { id: 'kotlin', label: 'Kotlin', group: 'tools', icon: 'kotlin', use: 'Language of the SoulLude Android app.' },
  { id: 'android', label: 'Android Studio', group: 'tools', icon: 'androidstudio', use: 'Build and run environment for SoulLude.' },
  { id: 'esp32', label: 'ESP32', group: 'tools', icon: 'espressif', use: 'The microcontroller that reads the field sensors in Jeevan Dhara 365.' }
];

export const DISCIPLINES = [
  { id: 'fullstack', n: '01', title: 'Full-stack engineering', body: 'Databases, APIs and interfaces that agree with each other. I like owning the whole path from a row in PostgreSQL to the pixel that shows it.', proof: ['sep', 'fox', 'food', 'ringo'] },
  { id: 'frontend', n: '02', title: 'Creative frontend', body: 'Interfaces that are fast first and expressive second: custom scroll systems, typography that moves with intent, layouts with a point of view.', proof: ['morrow', 'seven', 'construct'] },
  { id: 'threed', n: '03', title: 'Interactive 3D', body: 'Three.js and WebGL where a scene has to earn its place: showrooms, voxel worlds, and particle systems that change shape.', proof: ['bmw', 'autosphere', 'pixtruct'] },
  { id: 'uiux', n: '04', title: 'UI / UX design', body: 'Flows before pixels. I sketch the journey, test it as a rough prototype, then give it a visual voice.', proof: ['curalor', 'fox', 'vcs'] },
  { id: 'visual', n: '05', title: 'Visual & graphic design', body: 'Identity, posters and typographic systems. Type, colour and grid decide most of what a page feels like.', proof: ['seven', 'curalor'] },
  { id: 'cgi', n: '06', title: 'CGI & VFX', body: 'Lighting, materials and compositing: the same instincts that shape a real-time scene, applied to rendered frames.', proof: ['seven', 'bmw'] },
  { id: 'motion', n: '07', title: 'Animation & motion', body: 'Easing, rhythm and hierarchy. Motion should explain the interface, not decorate it.', proof: ['morrow', 'pixtruct', 'seven'] },
  { id: 'video', n: '08', title: 'Video editing', body: 'Cutting for pace and story. It is where my sense of scroll timing comes from.', proof: ['morrow', 'seven'] },
  { id: 'photo', n: '09', title: 'Photo editing', body: 'Grading, retouching and composition. Image quality is half of a premium page.', proof: ['morrow', 'curalor'] }
];

export const PROCESS = [
  { n: '01', title: 'Discover', body: 'Who is it for, what must it do, what will make someone remember it? I read, sketch and collect references until the real problem is clear.', out: ['Problem statement', 'Reference board', 'Constraints'] },
  { n: '02', title: 'Concept', body: 'One strong idea, stated simply. A visual metaphor, a motion language and a structure the idea can live inside.', out: ['Core idea', 'Mood & type', 'Site map'] },
  { n: '03', title: 'Design', body: 'Layouts, type scale, colour tokens and key interactions, tried at real size before anything is built.', out: ['Design tokens', 'Key screens', 'Motion notes'] },
  { n: '04', title: 'Engineer', body: 'Clean structure first, then the 3D, the motion and the back end. Performance and accessibility are built in, not added later.', out: ['Working build', 'Data model', 'Test pass'] },
  { n: '05', title: 'Refine', body: 'Watch it on a real phone, find what drags, cut what does not earn its place, and polish the rest.', out: ['Performance budget', 'Accessibility checks', 'Final polish'] }
];
