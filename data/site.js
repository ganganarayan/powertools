'use strict';

/**
 * Single source of truth for site content.
 * Fields containing markup (lede, tileLines, whatItDoes, versus.*) are rendered
 * with EJS unescaped tags <%- %> in the templates.
 */

const contact = {
  // For WhatsApp messages only, not for calls: never print it as a phone number.
  wa: '93568 19176',
  waLink: 'https://wa.me/919356819176',
  email: 'support@divineleads.io'
};

/** Who runs the site: printed under every policy page and, as one line, in the footer. */
const company = {
  trade: 'Divine Leads SaaS',
  entity: 'GND APPLY GITA WISDOM EDUCATION (OPC) PRIVATE LIMITED',
  address: '306/55, 3RD LINE EXTENSION, BRAJA NAGAR, Brahampur, Dist: Ganjam, Odisha, 760001',
  gstin: '21AALCG0546R1ZB',
  cin: 'U85499OD2024OPC045092'
};
company.statement = `${company.trade} is operated by ${company.entity}.`;

const site = {
  name: 'Divine Leads',
  suite: 'Power Tools for Business',
  domain: 'divineleads.io',
  brandline: "Power Tools for Business: five tools that do what the popular apps can't, built for growing businesses by Divine Leads.",
  assetVersion: '8'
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
    symptom: 'Half your calls were dead before they booked, and you found out too late.',
    cure: 'Scores and segments leads <b>before</b> they ever reach your calendar.',
    tileLines: [
      'Build scored, multi-section <b>assessments</b> that segment leads automatically.',
      '<b>Reduces lead cost &amp; qualifies</b>: filters out the leads that would waste your calendar.',
      'Delivers a <b>personalised result page &amp; PDF report</b> the instant someone finishes.',
      "What Google Forms, JotForm, Typeform, AppSheet &amp; even ScoreApp <b>can't</b> do, done here."
    ],
    lede: 'Scored, multi-dimensional assessments that <b>segment every lead automatically</b> and hand them a personalised result the instant they finish. This is where form builders stop and Assess360 begins.',
    heroNote: '14-day trial · No card needed · Plans from ₹999 a month + GST',
    startNote: '14-day trial, no card',
    startLabel: 'Start the 14-day trial',
    pricing: {
      url: 'https://assess360.divineleads.io/pricing',
      start: 'A 14-day trial of the full Signal plan, no card needed.',
      plans: [['Gate', '₹999 a month + 18% GST'], ['Signal', '₹3,999 a month + 18% GST'], ['Agency', '₹22,999 a month + 18% GST'], ['Enterprise', 'from ₹79,999 a month + 18% GST']]
    },
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Multi-dimensional scoring</b>: weight answers, build categories, and produce a real diagnostic, not just a form response.',
      '<b>Result tiers</b>: map score ranges to tailored outcomes, so each band gets its own message.',
      '<b>Qualification gate</b>: people who do not fit are turned away before they take a slot in your calendar.',
      '<b>Instant personalised report</b>: a tailored result page and downloadable PDF the moment they submit.',
      '<b>Auto-segmentation &amp; lead scoring</b>: respondents are tagged and prioritised for follow-up automatically.'
    ],
    versus: {
      title: "What the others can't do",
      intro: "You've tried to force this into the usual tools. They break exactly where it matters:",
      named: ['Google Forms', 'JotForm', 'Typeform', 'AppSheet', 'ScoreApp'],
      points: [
        'They <b>collect answers</b>. Assess360 <b>diagnoses and segments</b>.',
        'They give a "thank you" screen. Assess360 gives a <b>personalised report</b>.',
        'No gate that turns away the wrong leads. No weighted, category-based scoring that you can actually act on.'
      ],
      punch: 'That gap is the reason Assess360 exists.'
    },
    ctaTitle: 'Turn a quiz into a qualified, segmented pipeline.',
    ctaText: 'Build your first scored assessment in the 14-day trial and see the personalised report your leads receive.'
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
    symptom: 'Your best recording failed at 92%, and sessions rot in a folder.',
    cure: 'One-move route Zoom / Fathom / disk → YouTube / LMS / cloud, <b>big files included</b>.',
    tileLines: [
      'Pull a recording from <b>Zoom / Fathom / local disk</b> → publish to <b>YouTube, your LMS, cloud</b> in one move.',
      '<b>Set the YouTube title &amp; description</b> and <b>delete the Zoom copy</b> without opening either.',
      'No heavy locked-in subscription, no big files dropping midway, no juggling five steps.'
    ],
    lede: 'A big recording, and then the grind: a pricey locked-in tool, uploads that <b>drop midway</b> on large files, and five manual steps across Zoom, YouTube and your LMS. AVideoRouter does the whole hop in one move: <b>pull the video, publish it, set the YouTube title &amp; description, and delete the Zoom copy</b>, without you ever opening Zoom or YouTube.',
    heroNote: 'First GB free · Then from ₹40 to ₹50 per GB · No subscription needed',
    startNote: 'First GB free',
    startLabel: 'Start with the first GB free',
    pricing: {
      url: 'https://avr.divineleads.io/#pricing',
      start: 'The first GB is free. After that you pay for the data you move.',
      plans: [['10 GB', '₹500 (₹50 per GB)'], ['50 GB', '₹2,250 (₹45 per GB)'], ['100 GB', '₹4,000 (₹40 per GB)'], ['Always-On, with the daily scheduler', '₹999 a month, transfers extra']]
    },
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Pull from the source</b>: Zoom &amp; Fathom recordings, local disk, cloud drives, direct links.',
      '<b>Publish to any destination</b>: YouTube, your LMS, cloud storage, and more.',
      '<b>Edit metadata in-flow</b>: set or change the YouTube title &amp; description right from here.',
      '<b>Clean up automatically</b>: delete the recording from Zoom once it is safely routed.',
      '<b>Handles big files</b>: large videos that drop midway elsewhere go through in one pass.'
    ],
    versus: {
      title: "What the others can't do",
      intro: "The pain isn't moving a file once. It's the locked-in cost, the drop-offs, and the endless tab-juggling.",
      named: ['Heavy locked-in subscriptions', 'n8n / Pabbly / Zapier', 'Manual download + re-upload'],
      points: [
        "They can't <b>delete the recording from Zoom</b> for you, so you go back and do it by hand.",
        "They can't <b>set or edit the YouTube title &amp; description</b> without you opening YouTube.",
        "Big files drop midway, and you're left juggling Zoom, YouTube and your LMS across tabs."
      ],
      punch: 'AVideoRouter owns the whole hop end to end: one move, no tab-juggling.'
    },
    ctaTitle: 'One move: recorded → published → cleaned up.',
    ctaText: 'Route a Zoom recording to YouTube and your LMS, set its title, and clear the Zoom copy in one go. The first GB is free.'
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
    symptom: 'Your VSL loses them at the same second, and you\'ve never seen which one.',
    cure: 'Second-by-second drop-off, <b>mapped to your pitch</b>.',
    tileLines: [
      'Second-by-second <b>VSL drop-off &amp; attention</b> mapped to your pitch and CTA.',
      '<b>Download the sec-by-sec CSV</b> to analyse with your trained AI and pinpoint where the sale slips.',
      'The conversion layer missing from Wistia &amp; Vidyard.'
    ],
    lede: "Your VSL is doing the selling, so why are you flying blind on it? VidaPulse shows the <b>exact second the sale slips away</b>, second by second, mapped to your hook, pitch and CTA. It's the missing conversion layer that Wistia and Vidyard never gave you.",
    heroNote: 'Free forever on 1 video · No card needed · Plans from ₹1,499 a month + GST',
    startNote: 'Free for 1 video',
    startLabel: 'Start free on 1 video',
    pricing: {
      url: 'https://vidapulse.io/#pricing',
      start: 'Free forever on 1 video, no card needed.',
      plans: [['Free', '₹0, 1 video'], ['Starter', '₹1,499 a month + 18% GST'], ['Growth', '₹3,999 a month + 18% GST'], ['Scale', '₹9,999 a month + 18% GST']]
    },
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>Second-by-second retention</b>: see the precise drop-off curve of your VSL, not vague averages.',
      '<b>Drop-off point and heatmap</b>: hold them against your script and you know which line loses viewers.',
      '<b>Traffic sources</b>: which ad or page sent the people who stayed until the offer.',
      '<b>Conversion correlation</b>: tie watch-behaviour to who actually bought.',
      '<b>Video comparison</b>: put two versions side by side and see which one holds attention longer.',
      '<b>Download second-by-second CSV</b>: export the raw retention data and analyse it with your own trained AI.'
    ],
    versus: {
      title: "What the others can't do",
      intro: 'General video hosts measure "views". A VSL lives or dies on <b>where attention breaks against the pitch</b>.',
      named: ['Wistia', 'Vidyard', 'YouTube analytics'],
      points: [
        'They show plays and heatmaps. VidaPulse shows <b>drop-off tied to your sales beats</b>.',
        'No link between watching and buying, and no side-by-side comparison of two sales videos.',
        'You end up guessing which line to fix. VidaPulse points at it.'
      ],
      punch: 'That missing layer is exactly what VidaPulse is.'
    },
    ctaTitle: "Find the line that's costing you sales.",
    ctaText: 'Add VidaPulse to one VSL free and read the retention curve against your pitch.'
  },

  {
    slug: 'cloud-copyz',
    name: 'Cloudz Copy',
    icon: '☁️',
    kicker: 'Cloud-to-Cloud Transfer',
    eyebrow: '☁️ Cloud-to-Cloud Transfer',
    subject: 'Cloudz%20Copy%20-%20question',
    appUrl: 'https://cloudzcopy.divineleads.io',
    metaTitle: 'Cloudz Copy: move files between MEGA and Google Drive',
    metaDesc: 'Cloudz Copy copies files and folders directly between MEGA and Google Drive, with no downloading or re-uploading.',
    faq: { q: 'How does Cloudz Copy move files?', a: 'Cloudz Copy copies files and folders directly between MEGA and Google Drive on our server, so nothing is downloaded to or re-uploaded from your computer.' },
    symptom: 'Your whole library is stuck in the wrong cloud, and moving it feels like surgery.',
    cure: 'Direct cloud-to-cloud, <b>no download / re-upload</b>.',
    tileLines: [
      'Copy files and folders between <b>MEGA and Google Drive</b>.',
      'No downloading, no re-uploading: <b>a direct transfer</b>.',
      'Migrate a whole content library in a few clicks.'
    ],
    lede: 'Move your files between <b>MEGA and Google Drive</b> with no downloading to your laptop, no dragging files, no waiting on your home internet. Point source, point destination, and Cloudz Copy carries it cloud-to-cloud.',
    heroNote: 'No paid plan at present · We approve each new account',
    startNote: 'Account on approval',
    startLabel: 'Ask for an account',
    pricing: {
      url: 'https://cloudzcopy.divineleads.io',
      start: 'There is no paid plan at present. We approve each new account before it can be used.',
      plans: []
    },
    whatTitle: 'What it does',
    whatItDoes: [
      '<b>MEGA and Google Drive</b>: pick files or folders on one side and a folder on the other.',
      '<b>Direct cloud-to-cloud</b>: data moves between providers, not through your device.',
      '<b>Carries on by itself</b>: an interrupted copy continues where it stopped, and a daily limit only pauses it.',
      '<b>Bulk &amp; folders</b>: whole trees, not one file at a time.',
      '<b>No local bandwidth</b>: big content libraries move without pinning your connection.'
    ],
    versus: {
      title: 'Why it beats the manual way',
      intro: 'The usual "download everything, then re-upload" costs hours, bandwidth and disk space.',
      named: ['Download + re-upload', 'Provider-locked transfers', 'Manual drag &amp; drop'],
      points: [
        'No round-trip through your laptop and no filling your drive.',
        'Folders and original dates come across, and each copy is checked.',
        'Set it, let it run, come back to a moved library.'
      ],
      punch: 'Seamless is the whole point.'
    },
    ctaTitle: 'Switch clouds without the download marathon.',
    ctaText: 'Ask for an account, connect MEGA and Google Drive, and pick the folder to copy.'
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
    heroNote: 'From ₹969 a month, GST and AI included · Priced in rupees · Cancel in one click',
    startNote: 'From ₹969 a month',
    startLabel: 'See plans and get started',
    pricing: {
      url: 'https://contentnonstop.divineleads.io/pricing',
      start: 'You pick a plan and your workspace is ready the moment you pay.',
      plans: [['Clip Studio', '₹969 a month, GST and AI included'], ['Always-On Brand', '₹1,999 a month + 18% GST'], ['Always-On Pro', '₹3,999 a month + 18% GST'], ['Agency, per client', '₹2,799 a month + 18% GST']]
    },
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
    ctaText: 'Cancel in one click, with no notice period. A 30-minute setup call connects your channels with you.'
  }
];

const policies = [
  { slug: 'privacy',    label: 'Privacy Policy',         title: 'Privacy Policy',              metaTitle: 'Privacy Policy | Divine Leads',              metaDesc: 'Privacy Policy for the Power Tools for Business suite by Divine Leads.' },
  { slug: 'terms',      label: 'Terms & Conditions',     title: 'Terms & Conditions',          metaTitle: 'Terms & Conditions | Divine Leads',          metaDesc: 'Terms and Conditions for the Power Tools for Business suite by Divine Leads.' },
  { slug: 'refund',     label: 'Refund & Cancellation',  title: 'Refund & Cancellation Policy', metaTitle: 'Refund & Cancellation Policy | Divine Leads', metaDesc: 'Payments are not refunded. Cancel any time and keep your plan until the end of the period you paid for.' },
  { slug: 'delivery',   label: 'Delivery Policy',        title: 'Service Delivery Policy',      metaTitle: 'Delivery Policy | Divine Leads',             metaDesc: 'Service Delivery Policy for the Power Tools for Business suite by Divine Leads. All products are digital and delivered electronically.' },
  { slug: 'cookies',    label: 'Cookie Policy',          title: 'Cookie Policy',               metaTitle: 'Cookie Policy | Divine Leads',               metaDesc: 'Cookie Policy for the Power Tools for Business suite by Divine Leads.' },
  { slug: 'disclaimer', label: 'Disclaimer',             title: 'Disclaimer',                  metaTitle: 'Disclaimer | Divine Leads',                  metaDesc: 'Disclaimer for the Power Tools for Business suite by Divine Leads.' }
];

/** Pages about the business itself. Payment companies ask for these links on the main domain. */
const infoPages = [
  { slug: 'pricing', label: 'Pricing', title: 'Pricing', metaTitle: 'Pricing of every Divine Leads product', metaDesc: 'What Assess360, AVideoRouter, VidaPulse, Cloudz Copy and ContentNonstop cost, in rupees, with a link to the full price page of each product.' },
  { slug: 'about', label: 'About us', title: 'About Divine Leads', metaTitle: 'About us | Divine Leads', metaDesc: 'Divine Leads makes web software for growing businesses: Assess360, AVideoRouter, VidaPulse, Cloudz Copy and ContentNonstop.' },
  { slug: 'contact', label: 'Contact us', title: 'Contact us', metaTitle: 'Contact us | Divine Leads', metaDesc: 'Email, WhatsApp and address of Divine Leads, for every product.' }
];

module.exports = { infoPages, contact, company, site, tools, policies };
