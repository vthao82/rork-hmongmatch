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
  ['Who can join?', 'Hmong Date is for adults 18 and older. It’s built around Hmong culture, with space to share your dialect, interests and relationship goals.'],
  ['How do I meet Hmong singles near me?', 'Explore profiles and try these <a href="/hmong-singles">ideas for meeting Hmong singles nearby</a>. Look at <a href="/hmong-events">community events</a> for another way to meet people in your area. Available matches vary by location.'],
  ['Is there a dating app for Hmong singles?', 'Yes. Hmong Date is built around Hmong culture. You can share your dialect, hometown and interests on your profile. See <a href="/how-it-works">how the app works</a>.'],
  ['How do I create a profile?', '<a href="/login?mode=signup">Join free</a> and complete enrollment. Add photos, write a short bio and answer prompts about your interests and what you hope to find.'],
  ['Can I meet people in other countries?', 'You can select Search worldwide during enrollment. Who you meet depends on where other members live. Read our <a href="/hmong-dating-worldwide">long-distance dating guide</a>.'],
  ['Is Hmong Date for serious relationships?', 'You can share your relationship goals and see what others are looking for. Try our <a href="/hmong-dating-guide">conversation starters</a> to talk about commitment and timing.'],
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
  '': ['Hmong Date – Hmong Dating App & Website for Singles',
    'Meet Hmong singles who share your culture, values and relationship goals. Join Hmong Date for free, discover community events and chat with your matches.',
    template('home.html').replace('{{phones}}', phones).replace('{{questions}}', questions(4))],
  'hmong-singles': ['How to Meet Hmong Singles Near You | Hmong Date',
    'Meet Hmong singles through shared interests and local events. Try a profile prompt, a first message and an invitation that leaves room to say yes or no.',
    `<p class="over">Meeting nearby</p><h1>How to meet <em>Hmong singles near you.</em></h1>
    <p class="intro">Start with something you would enjoy doing even if you went on your own. A weekend market, a volleyball game or a New Year celebration gives you something specific to invite someone to.</p>
    <h2>Give a local detail someone can reply to</h2>
    <p>When you <a href="/how-it-works">create your profile</a>, mention a favorite outing without sharing your home address or regular schedule. Try “I’ll travel across town for a good bowl of khaub poob. What dish is worth the trip for you?”</p>
    <h2>Look beyond the distance on a profile</h2>
    <p>Ask what a comfortable trip looks like. A short drive for one person might take two bus rides for another. If you live in different towns, pick a public place both of you can reach easily.</p>
    <h2>Make the invitation easy to answer</h2>
    <p>Browse <a href="/hmong-events">Hmong community events</a> and check the date with the organizer. After matching, try “You mentioned live music. Would you like to catch the opening performance on Saturday? We could meet at the main entrance.”</p>
    <p>If they want to keep chatting, try a question from our <a href="/hmong-dating-guide">first conversation guide</a>. If you make plans, review our <a href="/safety">first date tips</a> together.</p>`],
  'hmong-dating-worldwide': ['Long-Distance Dating for Hmong Singles Worldwide | Hmong Date',
    'Explore long-distance Hmong dating with practical ideas for time zones, language preferences, virtual dates and planning a first visit.',
    `<p class="over">Across the world</p><h1>Hmong dating <em>across time zones.</em></h1>
    <p class="intro">A good morning message might arrive just as someone is heading to bed. When you live far apart, a little planning helps both of you know when to expect a reply.</p>
    <h2>Find a time that works both ways</h2>
    <p>Share your time zone and two windows when you usually have time to talk. Write the time in both places when you agree on a date. If one person always has to stay up late, take turns choosing the time.</p>
    <h2>Try a date you can do hours apart</h2>
    <p>Each choose a song you grew up hearing. Listen when you have time, then tell each other where the song takes you. If you grew up speaking different dialects, ask which language feels easiest for texting.</p>
    <h2>Talk about what comes next</h2>
    <p>Before either of you books a trip, ask “How often could we realistically visit?” and “What would moving mean for work and family?” Discuss <a href="/hmong-dating-traditions">family introductions</a> separately so a first visit comes with expectations you both understand.</p>
    <p>Arrange your own travel and lodging. Meet in a public place and read our <a href="/safety">dating safety guide</a> before you go. Prefer a shorter trip? Explore <a href="/hmong-singles">ways to meet Hmong singles nearby</a>.</p>`],
  'hmong-dating-traditions': ['Hmong Dating Traditions, Family and Clan Customs | Hmong Date',
    'Find ways to discuss Hmong dating traditions, family introductions and clan customs with a partner while respecting different experiences.',
    `<p class="over">Our traditions</p><h1>Talking about <em>Hmong dating traditions.</em></h1>
    <p class="intro">Two people can celebrate the same holiday and have very different ideas about when a partner should meet the family. Start with a story from your own home and invite theirs.</p>
    <h2>What does a family introduction mean?</h2>
    <p>For one person, joining a family meal might be casual. For another, it could signal a serious commitment. Before extending an invitation, try “My cousins are having dinner together. I’d love for you to meet them. What would that mean to you?”</p>
    <h2>How do clan customs matter to each of you?</h2>
    <p>A clan name on a profile cannot tell you which traditions someone follows. If clan matters in your family, explain how it affects your own dating choices. Give the other person time to decide what they want to share.</p>
    <h2>What would make a celebration feel welcoming?</h2>
    <p>Before attending <a href="/hmong-events">Hmong New Year</a> together, talk about who will be there, how you would like to be introduced and what language you feel most comfortable speaking. Agree before sharing photos with relatives.</p>
    <p>For a first message, see our <a href="/hmong-dating-guide">conversation starters</a>. For couples in different countries, read about <a href="/hmong-dating-worldwide">planning a first visit</a>.</p>`],
  'hmong-dating-guide': ['A Guide to Hmong Dating and First Conversations | Hmong Date',
    'Explore ways to ask about family, clan traditions, language and relationship goals while dating in the Hmong community.',
    `<p class="over">Hmong dating guide</p><h1>Getting to know someone <em>on your terms.</em></h1>
    <p class="intro">A shared background can give you plenty to talk about. Leave room for the ways your stories differ, too.</p>
    <h2>Start with something you noticed</h2>
    <p>If a profile mentions volleyball, ask “Do you prefer playing or cheering from the sidelines?” Follow up with a detail of your own. “I’m usually the one keeping score at family games” gives them a way into the conversation.</p>
    <h2>Let the other person choose the language</h2>
    <p>Open with a greeting you like, then ask what feels natural for them. Someone who speaks Hmong with family may prefer to write in English or another language. A simple “What language do you like to text in?” takes away the guesswork.</p>
    <h2>Talk about family without making assumptions</h2>
    <p>If clan traditions matter to you, explain your own experience first. Try “My family usually asks about clan early on. How does your family approach that?” Respect a decision to keep details private. Our <a href="/hmong-dating-traditions">guide to Hmong dating traditions</a> covers introductions and family expectations.</p>
    <h2>Say what you hope to find</h2>
    <p>“I would love a long-term relationship, but I prefer to take introductions slowly. How do you feel about that?” A conversation about timing can help you understand each other before bringing family into the picture.</p>
    <h2>Plan a low-pressure meeting</h2>
    <p>For a <a href="/hmong-singles">first date nearby</a>, suggest a short visit to a public <a href="/hmong-events">community event</a>. Agree on a meeting place, plan your own ride and read our <a href="/safety">safety tips</a>. If either person would rather keep chatting, leave the invitation open.</p>`],
  'how-it-works': ['How Hmong Date Works – Dating App, Matching and Free Chat',
    'Learn how to join Hmong Date in your browser, complete enrollment, match with Hmong singles and chat for free after a mutual like.',
    `<p class="over">How it works</p><h1>Meet someone who <em>gets you.</em></h1>
    <p class="intro">First, create your profile and complete enrollment to start browsing and matching. Choose photos, share what you’re looking for and give someone a reason to ask a question.</p>
    ${phones}
    <h2>Write a profile someone can answer</h2><p>Instead of just “I love food,” try “My family debates who makes the best pepper dip. What’s always on your table?” Add the languages you speak and the interests you’d love to share.</p>
    <h2>How does a match happen?</h2><p>When you and another member like each other, you match. Read about <a href="/hmong-singles">meeting singles nearby</a> or <a href="/hmong-dating-worldwide">dating across time zones</a>. You can also <a href="/pricing">compare free and paid features</a> before you join.</p>
    <h2>After you match</h2><p>Chat for free with no daily message limit. Take your time getting to know each other. If you both want to meet, choose a public spot or a <a href="/hmong-events">community event</a>. Read our <a href="/safety">first date tips</a> before you go.</p>`],
  about: ['About Hmong Date – Dating With Hmong Culture in Mind',
    'Discover how Hmong Date brings culture, dialect, family traditions and personal choice into online dating.',
    `<p class="over">About Hmong Date</p><h1>Made by Hmong, <em>for Hmong.</em></h1>
    <p class="intro">Sometimes a shared dialect makes a first conversation feel familiar. Sometimes it’s a song you grew up with or the New Year celebration you both remember.</p>
    <img class="banner" src="/landing/hero-2.jpg" alt="A couple wearing traditional Hmong clothing in the mountains">
    <h2>Room for different traditions</h2><p>Family expectations and clan customs vary. Your profile shows your clan, dialect and hometown. You decide what those details mean for your relationships.</p>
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
    'Answers about free membership, finding Hmong singles nearby, dating safety and managing your subscription.',
    `<p class="over">Hmong Date FAQ</p><h1>Questions about <em>joining?</em></h1>${questions(faq.length)}
    <p>Still need help? <a href="/support">Contact support</a>.</p>`]
};

const guides = new Set(['hmong-singles','hmong-dating-guide','hmong-dating-worldwide','hmong-dating-traditions']);
const site = { '@type':'WebSite', '@id':origin+'/#website', url:origin+'/', name:'Hmong Date' };
const metadata = (slug,title,description) => {
  const url = origin + '/' + slug;
  const traditional = ['hmong-dating-traditions','about','hmong-events'].includes(slug);
  const image = origin + (traditional ? '/landing/hero-2.jpg' : '/landing/hero-1.jpg');
  const imageAlt = traditional ? 'A couple in traditional Hmong clothing in the mountains' : 'A couple overlooking the city at sunset';
  const article = guides.has(slug);
  const schema = { '@context':'https://schema.org', description, inLanguage:'en', image,
    ...(slug ? { '@type':article ? 'Article' : 'WebPage', url, name:title, isPartOf:site } : site) };
  if (article) Object.assign(schema, { headline:title, author:{ '@type':'Organization', name:'Hmong Date', url:origin+'/' } });
  return `<link rel="canonical" href="${url}">
<meta property="og:type" content="${article ? 'article' : 'website'}">
<meta property="og:site_name" content="Hmong Date">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:alt" content="${imageAlt}">
<meta name="twitter:image:alt" content="${imageAlt}">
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
// Explicit opt-in for public editorial pages only. Exclude the member shell, legal and support pages.
const measured = Object.fromEntries(Object.entries(pages).map(([slug,[title]]) => ['/'+slug,title]));
write('audience-frame.html',template('audience-frame.html').replace('{{pages}}',()=>JSON.stringify(measured)));
write('analytics.js',template('analytics.js'));
const choices = `<section id="hd-analytics" aria-label="Analytics cookies" hidden>
<div>May we use Google Analytics cookies to understand visits to public pages?
<a href="/cookies">Cookie settings</a> <output aria-live="polite"></output></div>
<div><button type="button" value="no">Decline</button><button type="button" value="yes">Allow</button></div>
</section><script defer src="/analytics.js"></script>`;
const choiceStyle = `<style>
#hd-analytics:not([hidden]){display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;color:#fff5ec;background:#300e22;border:1px solid #b28b58;border-radius:16px;padding:16px 20px;font:14px/1.5 system-ui,sans-serif}
#hd-analytics>div:first-child{flex:1 1 300px}
#hd-analytics a,#hd-analytics output{color:#ffda93}
#hd-analytics button{font:600 14px system-ui;padding:10px 18px;min-height:44px;border-radius:24px;border:1px solid #e7c280;color:#ffdfaa;background:#300e22;cursor:pointer;margin:0 6px 0 0}
#hd-analytics button:hover,#hd-analytics button:focus-visible{color:#300e22;background:#ffda93}
.hd #hd-analytics{position:fixed;bottom:16px;inset-inline:0;margin-inline:auto;width:min(92%,760px);z-index:60;box-shadow:0 6px 30px #14051780}
</style>`;
const page = (slug,title,desc,content) => {
  const main = slug ? `<article class="bound article">${content}</article>` : content;
  const html = `<div class="hd" id="hd-public">${header}<main id="main">${main}${closing}</main>${footer}${choices}</div>`;
  const head = `<title>${title}</title><meta name="description" content="${desc}">
${metadata(slug,title,desc)}${choiceStyle}${slug ? '' : '<link rel="preload" as="image" href="/landing/hero-1.jpg" fetchpriority="high">'}<style>${css}</style>`;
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
  if (slug === 'cookies') {
    write('cookies.html',raw.replace('</head>',()=>extra+choiceStyle+'</head>')
      .replace('<!-- analytics-choice -->',()=>choices));
  } else if (slug === 'pricing' || slug === 'support') {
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
