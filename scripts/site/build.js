// Generate directly readable public pages after Expo exports the member app.
const fs = require('node:fs');
const path = require('node:path');
const dist = path.resolve(__dirname, '../../expo/dist');
const read = name => fs.readFileSync(path.join(dist, name), 'utf8');
const template = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const write = (name, contents) => fs.writeFileSync(path.join(dist, name), contents);
const origin = 'https://hmongdate.com';
const nav = {
  'how-it-works':'How it works', 'hmong-events':'Events', safety:'Safety',
  pricing:'Pricing', faq:'FAQ', about:'About'
};
const resources = {
  'hmong-dating-guide':'Dating guide', support:'Support', 'refund-policy':'Refunds', privacy:'Privacy', terms:'Terms',
  'acceptable-use':'Acceptable use', cookies:'Cookies', 'delete-account':'Delete account',
  'child-safety':'Child safety', 'law-enforcement':'Law enforcement'
};
const links = items => Object.entries(items).map(([page,label])=>`<a href="/${page}">${label}</a>`).join('\n');
const logo = '<a href="/" class="brand"><img src="/landing/logo.webp" width="245" height="60" alt="Hmong Date home"></a>';
const signup = '<a class="gold" href="/login?mode=signup">Join free</a>';
const header = `<a class="skip" href="#main">Skip to content</a>
<header class="mast"><div class="bound row">${logo}
<nav aria-label="Main">${links(nav)}</nav>
<a class="login" href="/login">Log in</a>${signup}
<details class="menu"><summary aria-label="Menu"><span></span></summary>
<nav aria-label="Mobile">${links(nav)}<a href="/support">Support</a></nav></details>
</div></header>`;
const destinations = { ...nav, ...resources };
const footerGroup = (label, pages) => `<nav aria-label="${label}">
<strong>${label}</strong>${links(Object.fromEntries(pages.map(page => [page, destinations[page]])))}</nav>`;
const footer = `<footer class="base">
<div class="bound foot-grid">
<div class="identity">${logo}<a href="mailto:support@hmongdate.com">support@hmongdate.com</a></div>
${footerGroup('Discover', ['about','how-it-works','hmong-events','hmong-dating-guide'])}
${footerGroup('Membership', ['pricing','faq','support','refund-policy'])}
${footerGroup('Safety', ['safety','child-safety','delete-account','law-enforcement'])}
${footerGroup('Legal', ['terms','privacy','cookies','acceptable-use'])}
</div>
<div class="bound signature"><small>&copy; ${new Date().getFullYear()} Hmong Date</small></div>
</footer>`;
const closing = `<section class="closing"><div class="bound">
<p class="over">Made by Hmong, for Hmong</p><h2>Start with a hello.</h2>
${signup}<p>Available on the web today. Android and iPhone apps coming soon.</p></div></section>`;
const faq = [
  ['Can I join Hmong Date without downloading an app?', 'Yes. <a href="/login?mode=signup">Create a free account</a> from a phone or computer. Create your profile and complete enrollment. Then you can browse profiles, match and chat in your browser.'],
  ['How many messages can I send?', 'Once you match, you can send each other as many texts and photos as you like for free. With Unlimited, you can also message someone before you match.'],
  ['Is Hmong Date free?', 'Yes. The free plan includes daily likes and unlimited chat with matches, profile browsing and community events. <a href="/pricing">Compare plans</a> for exact limits and Unlimited features.'],
  ['Do I have to show my clan?', 'You can keep your clan private. If family background matters to you, ask about it respectfully when you both feel comfortable.'],
  ['Who can join?', 'Hmong Date is for adults 18 and older. It’s built around Hmong culture, with space to share your dialect, interests and relationship goals.'],
  ['How do I meet Hmong singles near me?', 'Set your preferred distance and explore profiles. Look at <a href="/hmong-events">community events</a> for another way to meet people in your area. Available matches vary by location.'],
  ['What should I do if a message worries me?', 'Stop replying. Use the menu on the profile or chat to report the member. You can also block them. See the <a href="/safety">safety guide</a> for help.'],
  ['How do I manage an existing subscription?', 'Use the provider on your receipt. <a href="/refund-policy">Follow the cancellation steps</a> before deleting your account. New website purchases are paused.'],
  ['How do I delete my account?', 'Open Settings and choose Delete Account. If you can’t sign in, follow the <a href="/delete-account">email instructions</a>.']
];
const questions = count => faq.slice(0,count).map(([q,a]) => `<details class="answer"><summary>${q}</summary><p>${a}</p></details>`).join('\n');
const steps = [
  [1, 'Discover', 'Browse profiles', 'Start with a photo, then read what someone enjoys and what they hope to find.'],
  [4, 'Match', 'Find common ground', 'Check your daily compatible pick or explore shared interests. Add a comment to a like.'],
  [3, 'Connect', 'Start a conversation', 'Ask about an interest you share. A New Year celebration can be a natural first topic.']
];
const phones = `<div class="phones">${steps.map(([id,title,alt,body],i)=>`<figure>
<div class="phone"><img src="/store/shot-${id}.jpg" loading="lazy" width="540" height="960" alt="${alt} in Hmong Date"></div>
<figcaption><h3><span>0${i+1}</span>${title}</h3><p>${body}</p></figcaption></figure>`).join('')}</div>`;

const pages = {
  '': ['Hmong Date – Hmong Dating App to Meet Hmong Singles',
    'Meet Hmong singles who share your culture and values. Explore profiles, find community events and start a conversation. Join free on the web.',
    template('home.html').replace('{{phones}}', phones).replace('{{questions}}', questions(4))],
  'hmong-dating-guide': ['A Guide to Hmong Dating and First Conversations | Hmong Date',
    'Explore ways to ask about family, clan traditions, language and relationship goals while dating in the Hmong community.',
    `<p class="over">Hmong dating guide</p><h1>Getting to know someone <em>on your terms.</em></h1>
    <p class="intro">A shared background can give you plenty to talk about. Leave room for the ways your stories differ, too.</p>
    <h2>Let the other person choose the language</h2>
    <p>Open with a greeting you like, then ask what feels natural for them. Someone who speaks Hmong with family may prefer to write in English or another language. A simple “What language do you like to text in?” takes away the guesswork.</p>
    <h2>Talk about family without making assumptions</h2>
    <p>If clan traditions matter to you, explain your own experience first. Try “My family usually asks about clan early on. How does your family approach that?” Respect a decision to keep details private. You can also keep your own clan hidden on your profile.</p>
    <h2>Say what you hope to find</h2>
    <p>“I would love a long-term relationship, but I prefer to take introductions slowly. How do you feel about that?” A conversation about timing can help you understand each other before bringing family into the picture.</p>
    <h2>Plan a low-pressure meeting</h2>
    <p>Suggest a short visit to a public <a href="/hmong-events">community event</a>. Agree on a meeting place, plan your own ride and read our <a href="/safety">safety tips</a>. If either person would rather keep chatting, leave the invitation open.</p>`],
  'how-it-works': ['How Hmong Date Works – Profiles, Matches and Chat',
    'Learn how to meet Hmong singles, personalize your profile and start a conversation on Hmong Date.',
    `<p class="over">How it works</p><h1>Meet someone who <em>gets you.</em></h1>
    <p class="intro">First, create your profile and complete enrollment to start browsing and matching. Choose photos, share what you’re looking for and give someone a reason to ask a question.</p>
    ${phones}
    <h2>Write a profile someone can answer</h2><p>Instead of just “I love food,” try “My family debates who makes the best pepper dip. What’s always on your table?” Add the languages you speak and the interests you’d love to share.</p>
    <h2>After you match</h2><p>Chat for free with no daily message limit. Take your time getting to know each other. If you both want to meet, choose a public spot or a <a href="/hmong-events">community event</a>. Read our <a href="/safety">first date tips</a> before you go.</p>`],
  about: ['About Hmong Date – Dating With Hmong Culture in Mind',
    'Discover how Hmong Date brings culture, dialect, family traditions and personal choice into online dating.',
    `<p class="over">About Hmong Date</p><h1>Made by Hmong, <em>for Hmong.</em></h1>
    <p class="intro">Sometimes a shared dialect makes a first conversation feel familiar. Sometimes it’s a song you grew up with or the New Year celebration you both remember.</p>
    <img class="banner" src="/landing/hero-2.jpg" alt="">
    <h2>Room for different traditions</h2><p>Family expectations and clan customs vary. We give you space to share your clan, dialect and hometown, or keep your clan private. You decide what those details mean for your relationships.</p>
    <p>Read our <a href="/hmong-dating-guide">guide to Hmong dating and first conversations</a>.</p><h2>Beyond a profile</h2><p>A shared interest can start a conversation. Local celebrations can give it a place to grow. Explore <a href="/hmong-events">Hmong community events</a> or see <a href="/how-it-works">how matching works</a>.</p>`],
  'hmong-events': ['Hmong Community Events – New Year, Festivals and Meetups',
    'Find Hmong New Year celebrations, festivals and local meetups through Hmong Date. Learn how to discover events and RSVP.',
    `<p class="over">Community events</p><h1>Meet at <em>Hmong New Year</em> and beyond.</h1>
    <p class="intro">From the ball toss to a favorite food stand, a shared plan can make a first hello feel easier.</p>
    <img class="banner" src="/landing/hero-4.jpg" alt="">
    <h2>Find a gathering</h2><p><a href="/login">Log in</a> and open Events to browse approved gatherings. Check the city, venue and local time, then confirm the details with the organizer before traveling.</p>
    <h2>Choose how you RSVP</h2><p>Mark yourself as going and choose whether to show your profile to other members. If you know of a celebration that’s missing, suggest it for review in Events.</p>
    <h2>Make a plan together</h2><p>Ask before arranging a meeting. Try “I’m stopping by the festival Saturday. Would you like to meet near the main stage?” Choose a busy public spot and follow our <a href="/safety">dating safety tips</a>.</p>`],
  safety: ['Online Dating Safety – Hmong Date',
    'Learn how to protect your privacy, recognize possible scams, plan a first date and report concerns on Hmong Date.',
    `<p class="over">Dating safety</p><h1>Your comfort <em>comes first.</em></h1>
    <p class="intro">You decide what to share, when to meet and when to end a conversation.</p>
    <h2>Protect your privacy</h2><p>Keep your home address, work schedule, passwords and sign-in codes private. Selfie verification can help you assess a profile, but it cannot guarantee anyone’s intentions.</p>
    <h2>Watch for pressure</h2><p>Pause if someone quickly asks for money, gift cards, investments or a private photo. Don’t send money or financial information. You can stop replying and block the person. Read the <a href="https://consumer.ftc.gov/articles/what-know-about-romance-scams">FTC guide to romance scams</a>.</p>
    <h2>Plan your first date</h2><p>Choose a busy public location, arrange your own transportation and tell someone you trust where you’re going. Leave if you feel uncomfortable.</p>
    <h2>Report a concern</h2><p>Open the menu on the profile or chat and choose Report. For help, <a href="/support">contact support</a>. In immediate danger, contact local emergency services.</p>`],
  faq: ['Hmong Date FAQ – Joining, Privacy and Subscriptions',
    'Answers about free membership, clan privacy, finding Hmong singles nearby, dating safety and managing your subscription.',
    `<p class="over">Hmong Date FAQ</p><h1>Questions about <em>joining?</em></h1>${questions(faq.length)}
    <p>Still need help? <a href="/support">Contact support</a>.</p>`]
};

const metadata = (slug,title,description) => {
  const url = origin + '/' + slug;
  const image = origin + '/landing/hero-1.jpg';
  const schema = { '@context':'https://schema.org', '@type': slug ? 'WebPage':'WebSite',
    url, name: slug ? title : 'Hmong Date', description, inLanguage:'en' };
  return `<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Hmong Date">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1376">
<meta property="og:image:height" content="768">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
};
const base = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="/favicon.ico">';
const css = template('public.css');
const page = (slug,title,desc,content) => {
  const main = slug ? `<article class="bound article">${content}</article>` : content;
  const html = `<div class="hd" id="hd-public">${header}<main id="main">${main}${closing}</main>${footer}</div>`;
  const head = `<title>${title}</title><meta name="description" content="${desc}">
${metadata(slug,title,desc)}<style>${css}</style>`;
  if (slug) return `${base}${head}</head><body style="margin:0">${html}</body></html>`;
  return expo.replace(/<meta name="description"[^>]*>/,'')
    .replace(/<title>.*?<\/title>/,()=>head)
    .replace(/<noscript>[\s\S]*?<\/noscript>/,'')
    .replace('<body>',()=>`<body>${html}`);
};

// Repeated predeploy runs start from the untouched Expo shell.
const original = read('index.html');
const shell = original.includes('id="hd-public"') ? read('member-shell.html') : original;
const marker = '<meta name="robots" content="noindex,nofollow">';
const expo = shell.replace(marker,'').replace('<meta name="hd-member-shell" content="true">','');
if (!expo.includes('<div id="root">') || !expo.includes('<body>') || !expo.includes('<title>')) throw Error('Check Expo template before publishing');
write('member-shell.html',expo.replace('</head>',marker+'<meta name="hd-member-shell" content="true"></head>'));
for (const [slug,fields] of Object.entries(pages)) {
  write((slug || 'index')+'.html',page(slug,...fields));
}
const info = ['pricing', ...Object.keys(resources).filter(s=>!pages[s]), 'legal'];
for (const slug of [...info, 'testers']) {
  const raw = fs.readFileSync(path.resolve(__dirname,'../../expo/public',slug+'.html'),'utf8');
  const title = raw.match(/<title>(.*?)<\/title>/)?.[1];
  const desc = raw.match(/<meta name="description" content="([^"]+)"/)?.[1] || title;
  if (!title) throw Error('Missing page title on '+slug);
  const extra = slug === 'testers' ? marker : metadata(slug,title,desc);
  if (slug === 'pricing' || slug === 'support') {
    const content = raw.split('</header>')[1]?.split('<footer>')[0];
    if (!content?.includes('<h1>')) throw Error('Check layout for '+slug);
    const styled = raw.split('</head>')[0] + extra + '<style>' + css + '</style></head>';
    write(slug+'.html', styled+'<body><div class="hd">'+header+
      '<main id="main" class="wrap reference">'+content+'</main>'+footer+'</div></body></html>');
  } else {
    write(slug+'.html',raw.replace('</head>',()=>extra+'</head>'));
  }
}
const routes = [...Object.keys(pages), ...info];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map(s=>`  <url><loc>${origin}/${s}</loc></url>`).join('\n')}
</urlset>\n`);
write('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
write('404.html',`${base}${marker}<title>Page not found – Hmong Date</title><style>${css}</style></head>
<body style="margin:0"><div class="hd">${header}<main class="bound article" id="main"><h1>Page not found</h1><a class="more" href="/">Return to Hmong Date →</a></main>${footer}</div></body></html>`);
console.log('Public site generated with',routes.length,'sitemap entries.');
