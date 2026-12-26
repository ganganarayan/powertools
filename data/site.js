'use strict';

/**
 * Single source of truth for site content.
 * Fields containing markup (lede, tileLines, whatItDoes, versus.*) are rendered
 * with EJS unescaped tags <%- %> in the templates.
 */

const contact = {
  wa: '9356819176',
  waLink: 'https://wa.me/919356819176',
  email: 'support@divineleads.io'
};

/** Who runs the site: printed under every policy page and, as one line, in the footer. */
const company = {
  trade: 'Divine Leads SaaS',
  entity: 'GND APPLY GITA WISDOM EDUCATION (OPC) PRIVATE LIMITED',
  address: '306/55, 3RD LINE EXTENSION, BRAJA NAGAR, Brahampur, Dist: Ganjam, Odisha, 760001',
  gstin: '21AALCG0546R1ZB'
};
company.statement = `${company.trade} is operated by ${company.entity}.`;

const site = {
  name: 'Power Tools for Business',
  domain: 'powertools.divineleads.io',
  brandline: "Six tools that do what the popular apps can't — built for growing businesses by DivineLeads.",
  assetVersion: '7'
};

const tools = [
  {
    slug: 'assess360',
    name: 'Assess360',
    icon: '🎯',
    kicker: 'Lead Qualification Engine',
    eyebrow: '🎯 Lead Qualification Engine',
    subtitle: 'Lead qualification software',
    subject: 'Assess360%20-%20question',
    appUrl: 'https://assess360.divineleads.io',
    metaTitle: 'Assess360: lead qualification software that scores leads',
    metaDesc: 'Assess360 is lead qualification software: scored assessments segment every lead and send an instant personalised report, beyond Typeform and ScoreApp.',
    faq: { q: 'What is Assess360?', a: 'Assess360 is lead qualification software for businesses that sell through calls. It scores every lead with a multi-section assessment, segments them automatically and sends each one a personalised report the moment they finish.' },
    symptom: 'Half your calls were dead before they booked — and you found out too late.',
    cure: 'Scores and segments leads <b>before</b> they ever reach your calendar.',
    tileLines: [
      'Build scored, multi-section <b>360° assessments</b> that segment leads automatically.',
      '<b>Reduces lead cost &amp; qualifies</b> — filters out the leads that would waste your calendar.',
      'Delivers a <b>personalised result page &amp; PDF report</b> the instant someone finishes.',
      "What Google Forms, JotForm, Typeform, AppSheet &amp; even ScoreApp <b>can't</b> do — done here."
    ],
    lede: 'Scored, multi-dimensional 360° assessments that <b>segment every lead automatically</b> and hand them a personalised result the instant they finish. This is where form builders stop and Assess360 begins.',
    heroNote: 'Free to start · No credit card',
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Multi-dimensional scoring</b> — weight answers, build categories, and produce a real diagnostic, not just a form response.',
      '<b>Result tiers</b> — map score ranges to tailored outcomes, so each band gets its own message.',
      '<b>360° / multi-rater</b> — collect self + peer + manager input and roll it into one picture.',
      '<b>Instant personalised report</b> — a tailored result page and downloadable PDF the moment they submit.',
      '<b>Auto-segmentation &amp; lead scoring</b> — respondents are tagged and prioritised for follow-up automatically.'
    ],
    versus: {
      title: "What the others can't do",
      intro: "You've tried to force this into the usual tools. They break exactly where it matters:",
      named: ['Google Forms', 'JotForm', 'Typeform', 'AppSheet', 'ScoreApp'],
      points: [
        'They <b>collect answers</b>. Assess360 <b>diagnoses and segments</b>.',
        'They give a "thank you" screen. Assess360 gives a <b>personalised report</b>.',
        'No true 360° multi-rater roll-up. No weighted, category-based scoring that you can actually act on.'
      ],
      punch: 'That gap is the reason Assess360 exists.'
    },
    ctaTitle: 'Turn a quiz into a qualified, segmented pipeline.',
    ctaText: 'Build your first scored assessment free and see the personalised report your leads receive.'
  },

  {
    slug: 'a-video-router',
    name: 'AVideoRouter',
    alternateName: ['A Video Router', 'AVR'],
    icon: '🔀',
    kicker: 'Intelligent Video Routing',
    eyebrow: '🔀 Intelligent Video Routing',
    subject: 'A%20Video%20Router%20-%20question',
    appUrl: 'https://avr.divineleads.io',
    metaTitle: 'AVideoRouter: Zoom and Fathom recordings to YouTube and LMS',
    metaDesc: 'AVideoRouter sends Zoom and Fathom recordings to YouTube, your LMS or cloud in one move, sets the title and description, and deletes the Zoom copy.',
    faq: { q: 'What does AVideoRouter do?', a: 'AVideoRouter moves recordings from Zoom, Fathom or local disk to YouTube, your LMS or cloud storage in one step. It sets the YouTube title and description and can delete the Zoom copy, large files included.' },
    symptom: 'Your best recording failed at 92% — and sessions rot in a folder.',
    cure: 'One-move route Zoom / Fathom / disk → YouTube / LMS / cloud, <b>big files included</b>.',
    tileLines: [
      'Pull a recording from <b>Zoom / Fathom / local disk</b> → publish to <b>YouTube, your LMS, cloud</b> in one move.',
      '<b>Set the YouTube title &amp; description</b> and <b>delete the Zoom copy</b> — without opening either.',
      'No heavy locked-in subscription, no big files dropping midway, no juggling five steps.'
    ],
    lede: 'A big recording, and then the grind: a pricey locked-in tool, uploads that <b>drop midway</b> on large files, and five manual steps across Zoom, YouTube and your LMS. AVideoRouter does the whole hop in one move: <b>pull the video, publish it, set the YouTube title &amp; description, and delete the Zoom copy</b>, without you ever opening Zoom or YouTube.',
    heroNote: 'Free to start · No credit card',
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Pull from the source</b> — Zoom &amp; Fathom recordings, local disk, cloud drives, direct links.',
      '<b>Publish to any destination</b> — YouTube, your LMS, cloud storage, and more.',
      '<b>Edit metadata in-flow</b> — set or change the YouTube title &amp; description right from here.',
      '<b>Clean up automatically</b> — delete the recording from Zoom once it is safely routed.',
      '<b>Handles big files</b> — large videos that drop midway elsewhere go through in one pass.'
    ],
    versus: {
      title: "What the others can't do",
      intro: "The pain isn't moving a file once — it's the locked-in cost, the drop-offs, and the endless tab-juggling.",
      named: ['Heavy locked-in subscriptions', 'n8n / Pabbly / Zapier', 'Manual download + re-upload'],
      points: [
        "They can't <b>delete the recording from Zoom</b> for you — you go back and do it by hand.",
        "They can't <b>set or edit the YouTube title &amp; description</b> without you opening YouTube.",
        "Big files drop midway, and you're left juggling Zoom, YouTube and your LMS across tabs."
      ],
      punch: 'AVideoRouter owns the whole hop end to end: one move, no tab-juggling.'
    },
    ctaTitle: 'One move: recorded → published → cleaned up.',
    ctaText: 'Route a Zoom recording to YouTube and your LMS, set its title, and clear the Zoom copy — automatically. Free to start.'
  },

  {
    slug: 'vidapulse',
    name: 'VidaPulse',
    icon: '📈',
    kicker: 'VSL Analytics',
    eyebrow: '📈 VSL Analytics',
    subject: 'VidaPulse%20-%20question',
    appUrl: 'https://vidapulse.io',
    metaTitle: 'VidaPulse: VSL analytics that show where the sale is lost',
    metaDesc: 'VidaPulse maps second-by-second VSL drop-off to your pitch and CTA, so you see exactly where your sales video loses the buyer.',
    faq: { q: 'What is VidaPulse for?', a: 'VidaPulse is VSL analytics for teams that sell with a video. It maps second-by-second drop-off to your pitch and call to action, and exports a CSV so you can see exactly where the sale slips.' },
    symptom: 'Your VSL loses them at the same second — and you\'ve never seen which one.',
    cure: 'Second-by-second drop-off, <b>mapped to your pitch</b>.',
    tileLines: [
      'Second-by-second <b>VSL drop-off &amp; attention</b> mapped to your pitch and CTA.',
      '<b>Download the sec-by-sec CSV</b> to analyse with your trained AI — pinpoint where the sale slips.',
      'The conversion layer missing from Wistia &amp; Vidyard.'
    ],
    lede: "Your VSL is doing the selling — so why are you flying blind on it? VidaPulse shows the <b>exact second the sale slips away</b>, second by second, mapped to your hook, pitch and CTA. It's the missing conversion layer that Wistia and Vidyard never gave you.",
    heroNote: 'Free to start · No credit card',
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Second-by-second retention</b> — see the precise drop-off curve of your VSL, not vague averages.',
      '<b>Pitch &amp; CTA markers</b> — overlay your key moments so you know which line loses viewers.',
      '<b>Per-viewer engagement</b> — who watched, who re-watched, who bailed before the offer.',
      '<b>Conversion correlation</b> — tie watch-behaviour to who actually bought.',
      '<b>A/B VSL testing</b> — run two versions and let the retention curve pick the winner.',
      '<b>Download second-by-second CSV</b> — export the raw retention data and analyse it with your own trained AI.'
    ],
    versus: {
      title: "What the others can't do",
      intro: 'General video hosts measure "views". A VSL lives or dies on <b>where attention breaks against the pitch</b>.',
      named: ['Wistia', 'Vidyard', 'YouTube analytics'],
      points: [
        'They show plays and heatmaps. VidaPulse shows <b>drop-off tied to your sales beats</b>.',
        'No CTA-aware analysis, no conversion correlation, no VSL A/B built for operators.',
        'You end up guessing which line to fix. VidaPulse points at it.'
      ],
      punch: 'That missing layer is exactly what VidaPulse is.'
    },
    ctaTitle: "Find the line that's costing you sales.",
    ctaText: 'Add VidaPulse to your VSL free and read the retention curve against your pitch.'
  },

  {
    slug: 'revenue-os',
    name: 'Revenue OS',
    icon: '💰',
    logo: '/logos/revenue-os.svg',
    kicker: 'Revenue Operating System',
    eyebrow: '💰 Revenue Operating System',
    subject: 'Revenue%20OS%20-%20question',
    appUrl: 'https://revenueos.divineleads.io',
    metaTitle: 'Revenue OS: the revenue operating system for businesses',
    metaDesc: 'Revenue OS runs lead capture, nurture, booking, payments with 0 transaction fee, upsells and LMS delivery in one revenue operating system.',
    faq: { q: 'Is Revenue OS a CRM?', a: 'Revenue OS is a revenue operating system: lead capture, nurture, calendar booking, payments with 0 transaction fee, order bumps, upsells and LMS delivery run as one flow.' },
    symptom: 'Your revenue lives in six disconnected apps — and nobody owns the number.',
    cure: 'One system: capture → nurture → calendar → payment → LMS, <b>0 transaction fee</b>.',
    tileLines: [
      'You think "CRM." <b>It\'s not — it\'s your revenue operating system.</b>',
      '<b>Lead-gen → nurture → calendar → payment → LMS delivery</b>, one flow — <b>0 transaction fee</b>.',
      '<b>Revenue-generating systems built in</b> — order bumps, upsells, follow-up and one revenue dashboard.'
    ],
    lede: 'You hear "CRM" and tune out — <b>so let\'s be clear: this isn\'t a CRM, it\'s your revenue operating system.</b> Revenue OS carries a stranger from <b>lead-gen → nurture → calendar → payment → course delivery in your LMS</b> — with order bumps, upsells and <b>zero transaction fees</b>. Capture to cash to classroom, on one number.',
    heroNote: 'Free to start · No credit card · The most-demanded tool by growing businesses',
    whatTitle: 'The revenue engine, one system',
    whatItDoes: [
      '<b>Lead generation</b> — capture pages, forms and quiz hand-offs feed leads straight in.',
      '<b>AI nurture</b> — follow-ups that qualify and warm leads without you babysitting a pipeline.',
      '<b>Calendar &amp; booking</b> — leads book the call in-flow, no separate scheduler bolted on.',
      '<b>Payment, 0 transaction fee</b> — take the sale in-flow, with order bumps and upsells built in.',
      '<b>LMS delivery</b> — the course unlocks automatically the moment payment clears.',
      '<b>One revenue dashboard</b> — every lead from first click to paying, enrolled student, on one number.'
    ],
    versus: {
      title: 'Why not "just a CRM"?',
      intro: "A CRM stores contacts and stops. You don't need a filing cabinet — you need the <b>system that makes the revenue</b> to run itself.",
      named: ['Generic CRMs', 'Spreadsheets', 'Checkout + LMS glued together'],
      points: [
        'No more stitching a form tool, a payment tool and an LMS with fragile automations.',
        'Payment, upsells and course access are <b>one continuous revenue flow</b>, not three logins.',
        'Built around how you actually make money — not generic sales teams.'
      ],
      punch: "It's not a CRM — it's the system that makes the revenue."
    },
    ctaTitle: 'Run your whole revenue on one system.',
    ctaText: 'Spin up Revenue OS free and connect lead-gen, payment and delivery — with zero transaction fees.'
  },

  {
    slug: 'cloud-copyz',
    name: 'Cloudz Copy',
    icon: '☁️',
    kicker: 'Cloud-to-Cloud Transfer',
    eyebrow: '☁️ Cloud-to-Cloud Transfer',
    subject: 'Cloudz%20Copy%20-%20question',
    appUrl: 'https://cloudzcopy.divineleads.guru',
    metaTitle: 'Cloudz Copy: move data between any two clouds, seamlessly',
    metaDesc: 'Cloudz Copy transfers and syncs data directly between any two clouds — Google Drive, Dropbox, OneDrive, S3 and more — with no downloading or re-uploading.',
    faq: { q: 'How does Cloudz Copy move files?', a: 'Cloudz Copy transfers and syncs data directly between two clouds such as Google Drive, Dropbox, OneDrive and S3, so nothing is downloaded to or re-uploaded from your computer.' },
    symptom: 'Your whole library is stuck in the wrong cloud — and moving it feels like surgery.',
    cure: 'Direct cloud-to-cloud, <b>no download / re-upload</b>.',
    tileLines: [
      'Move &amp; sync data between <b>any two clouds</b> — Drive, Dropbox, OneDrive, S3 and more.',
      'No downloading, no re-uploading — <b>seamless direct transfer</b>.',
      'Migrate a whole content library in a few clicks.'
    ],
    lede: 'Move your cloud data between <b>any two clouds, seamlessly</b> — no downloading to your laptop, no dragging files, no waiting on your home internet. Point source, point destination, and Cloudz Copy carries it cloud-to-cloud.',
    heroNote: 'Free to start · No credit card',
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Any-to-any transfer</b> — Google Drive, Dropbox, OneDrive, S3 and more, in any direction.',
      '<b>Direct cloud-to-cloud</b> — data moves between providers, not through your device.',
      '<b>Migrate or sync</b> — a one-time move of a whole library, or keep two clouds mirrored.',
      '<b>Bulk &amp; folders</b> — whole trees, not one file at a time.',
      '<b>No local bandwidth</b> — big content libraries move without pinning your connection.'
    ],
    versus: {
      title: 'Why it beats the manual way',
      intro: 'The usual "download everything, then re-upload" costs hours, bandwidth and disk space.',
      named: ['Download + re-upload', 'Provider-locked transfers', 'Manual drag &amp; drop'],
      points: [
        'No round-trip through your laptop and no filling your drive.',
        "Not locked to one vendor's ecosystem — bridge <b>across</b> providers.",
        'Set it, let it run, come back to a moved library.'
      ],
      punch: 'Seamless is the whole point.'
    },
    ctaTitle: 'Switch clouds without the download marathon.',
    ctaText: 'Bridge your first transfer free and move a folder between two providers in minutes.'
  },

  {
    slug: 'content-engine',
    name: 'ContentNonstop',
    alternateName: ['Content360', 'Content Engine'],
    icon: '📣',
    kicker: 'Always-On Social Media Engine',
    eyebrow: '📣 Always-On Social Media Engine',
    subtitle: 'A post every day on every channel, made and published for you',
    subject: 'ContentNonstop%20-%20question',
    appUrl: 'https://contentnonstop.divineleads.io',
    email: 'support@divineleads.io',
    metaTitle: 'ContentNonstop: a post every day on every channel',
    metaDesc: 'ContentNonstop makes a post every day from your videos or from nothing, publishes it to every channel after you approve, and turns comments into leads.',
    faq: { q: 'What does ContentNonstop do?', a: 'ContentNonstop is a social media engine for brands and agencies. It makes a finished post every day from your videos or from nothing, publishes it after you approve, and turns keyword comments into leads.' },
    symptom: 'You know you should post every day, but it is 11 PM and there is still no post.',
    cure: 'Makes the post, you press <b>Approve</b>, it goes out <b>everywhere</b>.',
    tileLines: [
      'Turns your videos, <b>or nothing at all</b>, into finished posts: copy, thumbnails, voice and music.',
      'You approve once, it publishes to <b>8 channels</b> every day: Instagram, Facebook, YouTube, TikTok, LinkedIn, Threads, X and Pinterest.',
      'Every keyword comment gets a <b>DM with a personal link</b>, so comments turn into leads.'
    ],
    lede: 'Set it up once a month. ContentNonstop makes a finished post every day from your own videos, or from nothing at all, with copy, thumbnails in every size, voice and music. You press <b>Approve</b>. It publishes to every channel, reports what went live and turns comments into leads.',
    heroNote: '7-day free trial · Priced in rupees · Cancel in one click',
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Three lanes, never a missed day</b>: your ready video first, then an AI video, then an image post.',
      '<b>Makes the whole post</b>: AI copy, pictures, thumbnails in 16:9, 9:16 and 4:5, end card, voice and music.',
      '<b>You stay in control</b>: Approve from the app or the daily email, or Disapprove with a reason and Remake.',
      '<b>Publishes everywhere</b>: Instagram, Facebook, YouTube, TikTok, LinkedIn, Threads, X, Pinterest, with your link as the first comment.',
      '<b>Comments become leads</b>: a keyword comment gets a DM with a personal link, and the Leads page shows who opened it.',
      '<b>Fix mistakes fast</b>: retry only the failed channels, or take a post down from every platform at once.'
    ],
    versus: {
      title: "What the others can't do",
      intro: 'Most social tools schedule the post <b>you</b> made. You still write, design, resize and upload every single one.',
      named: ['Buffer', 'Hootsuite', 'Later', 'ManyChat'],
      points: [
        'Schedulers queue your posts. ContentNonstop <b>makes</b> them, then posts every day, even when you add nothing.',
        'DM tools reply to comments but never make or post anything. ContentNonstop does both.',
        'Take a live post down from every channel in one click, and see the real AI cost of every post.'
      ],
      punch: 'Stop making posts. Start revenue from posts.'
    },
    ctaTitle: 'Your brand, posting every day, everywhere.',
    ctaText: 'Try every feature for 7 days before the first charge. A 30-minute setup call connects your channels with you.'
  }
];

const policies = [
  { slug: 'privacy',    label: 'Privacy Policy',         title: 'Privacy Policy',              metaTitle: 'Privacy Policy | Power Tools for Business',              metaDesc: 'Privacy Policy for the Power Tools for Business suite by DivineLeads.' },
  { slug: 'terms',      label: 'Terms & Conditions',     title: 'Terms & Conditions',          metaTitle: 'Terms & Conditions | Power Tools for Business',          metaDesc: 'Terms and Conditions for the Power Tools for Business suite by DivineLeads.' },
  { slug: 'refund',     label: 'Refund & Cancellation',  title: 'Refund & Cancellation Policy', metaTitle: 'Refund & Cancellation Policy | Power Tools for Business', metaDesc: 'Refund and Cancellation Policy for the Power Tools for Business suite by DivineLeads.' },
  { slug: 'delivery',   label: 'Delivery Policy',        title: 'Service Delivery Policy',      metaTitle: 'Delivery Policy | Power Tools for Business',             metaDesc: 'Service Delivery Policy for the Power Tools for Business suite by DivineLeads. All products are digital and delivered electronically.' },
  { slug: 'cookies',    label: 'Cookie Policy',          title: 'Cookie Policy',               metaTitle: 'Cookie Policy | Power Tools for Business',               metaDesc: 'Cookie Policy for the Power Tools for Business suite by DivineLeads.' },
  { slug: 'disclaimer', label: 'Disclaimer',             title: 'Disclaimer',                  metaTitle: 'Disclaimer | Power Tools for Business',                  metaDesc: 'Disclaimer for the Power Tools for Business suite by DivineLeads.' }
];

module.exports = { contact, company, site, tools, policies };
