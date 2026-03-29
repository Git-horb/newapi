/* ── Bootstrap ──────────────────────────────────────────────────── */
const allEndpoints = CATEGORIES.flatMap(c => c.endpoints);
let currentEndpoint = allEndpoints[0];
const $ = id => document.getElementById(id);

/* ── Badge HTML ─────────────────────────────────────────────────── */
function badgeHtml(badge) {
    const map = {
        v2:   '<span class="badge badge-v2">V2</span>',
        v3:   '<span class="badge badge-v3">V3</span>',
        fast: '<span class="badge badge-fast">FAST</span>',
        AI:   '<span class="badge badge-ai">AI</span>',
        new:  '<span class="badge badge-new">NEW</span>',
    };
    return map[badge] || '';
}

/* ── Sidebar render (accordion) ─────────────────────────────────── */
const openCategories = new Set(CATEGORIES.map(c => c.label)); // all open by default

function renderSidebar(filter = '') {
    const list  = $('endpointList');
    const lower = filter.toLowerCase();
    let total   = 0;

    list.innerHTML = '';

    CATEGORIES.forEach(cat => {
        const filtered = cat.endpoints.filter(ep =>
            ep.name.toLowerCase().includes(lower) ||
            ep.path.toLowerCase().includes(lower)
        );
        if (filtered.length === 0) return;

        total += filtered.length;
        const isOpen = openCategories.has(cat.label);

        const group = document.createElement('div');
        group.className = `cat-group cat-color-${cat.color} ${isOpen ? 'open' : ''}`;

        // header
        const header = document.createElement('button');
        header.className = 'cat-header';
        header.innerHTML = `
            <span class="cat-icon">${cat.icon}</span>
            <span class="cat-label">${cat.label}</span>
            <span class="cat-count">${filtered.length}</span>
            <svg class="cat-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        `;
        header.onclick = () => {
            if (openCategories.has(cat.label)) openCategories.delete(cat.label);
            else openCategories.add(cat.label);
            group.classList.toggle('open');
        };

        // items wrapper
        const itemsWrap = document.createElement('div');
        itemsWrap.className = 'cat-items';

        filtered.forEach(ep => {
            const btn = document.createElement('button');
            btn.className = `ep-btn ${ep.path === currentEndpoint.path ? 'active' : ''}`;
            const adultTag = ep.adult ? '<span class="adult-tag">18+</span>' : '';
            btn.innerHTML = `<span class="ep-name">${ep.name}</span>${adultTag}${badgeHtml(ep.badge)}`;
            btn.onclick = () => selectEndpoint(ep);
            itemsWrap.appendChild(btn);
        });

        group.appendChild(header);
        group.appendChild(itemsWrap);
        list.appendChild(group);
    });

    $('endpointCount').textContent = `${total} endpoint${total !== 1 ? 's' : ''} available`;
    $('totalEndpoints').textContent = `${allEndpoints.length} total endpoints`;
}

/* ── Show/hide input sections ───────────────────────────────────── */
const INPUT_SECTIONS = ['urlInputContainer','lyricsInputs','aiSessionInputs','upscaleInputs','aiImageInputs','twoUrlInputs'];

function hideAllInputs() {
    INPUT_SECTIONS.forEach(id => $(id).classList.add('hidden'));
}

/* ── Select an endpoint ─────────────────────────────────────────── */
function selectEndpoint(ep) {
    currentEndpoint = ep;
    $('selectedEndpointPath').textContent = ep.path;
    $('selectedEndpointBadges').innerHTML = badgeHtml(ep.badge);

    hideAllInputs();

    switch (ep.type) {
        case 'lyrics':
            $('lyricsInputs').classList.remove('hidden');
            break;

        case 'ai_session':
            $('aiSessionInputs').classList.remove('hidden');
            if (ep.path.includes('/gemini/')) {
                $('bbPromptWrap').classList.add('hidden');
            } else {
                $('bbPromptWrap').classList.remove('hidden');
            }
            break;

        case 'upscale':
            $('upscaleInputs').classList.remove('hidden');
            break;

        case 'aiedit':
            $('aiImageInputs').classList.remove('hidden');
            $('aiImageLabel1').innerHTML = 'Image URL <span>(image to edit)</span>';
            $('aiImageUrl').classList.remove('hidden');
            $('aiImageUrl').placeholder = ep.placeholder || 'https://example.com/image.jpg';
            $('aiImagePrompt').placeholder = 'e.g. add sunglasses, make it a painting…';
            break;

        case 'aigen':
            $('aiImageInputs').classList.remove('hidden');
            $('aiImageLabel1').innerHTML = 'Prompt';
            $('aiImageUrl').classList.add('hidden');
            $('aiImagePrompt').placeholder = ep.placeholder || 'Describe the image you want to create…';
            break;

        case 'faceswap':
            $('twoUrlInputs').classList.remove('hidden');
            $('twoUrlLabel1').textContent = 'Target Image URL (body)';
            $('twoUrl1').placeholder = 'https://example.com/target.jpg';
            $('twoUrlLabel2').textContent = 'Face Image URL';
            $('twoUrl2').placeholder = 'https://example.com/face.jpg';
            $('genderSelect').classList.add('hidden');
            break;

        case 'videoswap':
            $('twoUrlInputs').classList.remove('hidden');
            $('twoUrlLabel1').textContent = 'Video URL';
            $('twoUrl1').placeholder = 'https://example.com/video.mp4';
            $('twoUrlLabel2').textContent = 'Face Image URL';
            $('twoUrl2').placeholder = 'https://example.com/face.jpg';
            $('genderSelect').classList.add('hidden');
            break;

        case 'baby':
            $('twoUrlInputs').classList.remove('hidden');
            $('twoUrlLabel1').textContent = 'Father Image URL';
            $('twoUrl1').placeholder = 'https://example.com/father.jpg';
            $('twoUrlLabel2').textContent = 'Mother Image URL';
            $('twoUrl2').placeholder = 'https://example.com/mother.jpg';
            $('genderSelect').classList.remove('hidden');
            break;

        default:
            $('urlInputContainer').classList.remove('hidden');
            $('targetUrl').placeholder = ep.placeholder || 'Paste a URL here…';
            $('urlLabel').textContent =
                ep.type === 'search'  ? 'Search Query' :
                ep.type === 'shazam'  ? 'Audio / Video URL' :
                ep.type === 'imgurl'  ? 'Image URL' :
                'Target URL';
    }

    updateExamples(ep);
    renderSidebar($('searchEndpoints').value);
}

/* ── Code examples ──────────────────────────────────────────────── */
function updateExamples(ep) {
    const host = window.location.origin;
    const full = `${host}${ep.path}`;

    const generators = {
        lyrics:         () => genLyrics(full),
        ai_session:     () => genAiSession(full, ep, host),
        faceswap:       () => genFaceswap(full),
        videoswap:      () => genVideoswap(full),
        baby:           () => genBaby(full),
        shazam:         () => genShazam(full),
        upscale:        () => genUpscale(full),
        aiedit:         () => genAiEdit(full),
        aigen:          () => genAiGen(full),
        imgurl:         () => genImgUrl(full, ep),
        search:         () => genSearch(full, ep),
    };

    (generators[ep.type] || (() => genDefault(full, ep)))();

    // re-highlight after DOM settles
    requestAnimationFrame(() => {
        ['jsExample','pyExample','curlExample'].forEach(id => {
            if (typeof Prism !== 'undefined') Prism.highlightElement($(id));
        });
    });
}

const AK = 'YOUR_API_KEY';

function genLyrics(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?artist=Adele&song=Hello&apikey=${AK}");\nconsole.log(await res.json());`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"artist":"Adele","song":"Hello","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?artist=Adele&song=Hello&apikey=${AK}"`;
}

function genAiSession(full, ep, host) {
    const isGemini = ep.path.includes('/gemini/');
    const sid = isGemini ? 'session' : 'id';
    const clearPath = isGemini ? null : ep.path.replace('/chat', '/clear');
    $('jsExample').textContent = `const res = await fetch("${full}?q=" + encodeURIComponent("Hello") + "&${sid}=user123&apikey=${AK}");\nconsole.log(await res.json());${clearPath ? `\n\n// Clear session:\n// fetch("${host}${clearPath}?id=user123&apikey=${AK}")` : ''}`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"q":"Hello","${sid}":"user123","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?q=Hello&${sid}=user123&apikey=${AK}"${clearPath ? `\n\n# Clear session:\n# curl "${host}${clearPath}?id=user123&apikey=${AK}"` : ''}`;
}

function genFaceswap(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?target=" + encodeURIComponent("TARGET_IMG") + "&face=" + encodeURIComponent("FACE_IMG") + "&apikey=${AK}");\nconsole.log(await res.json());`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"target":"TARGET_IMG","face":"FACE_IMG","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?target=TARGET_IMG&face=FACE_IMG&apikey=${AK}"`;
}

function genVideoswap(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?video=" + encodeURIComponent("VIDEO_URL") + "&face=" + encodeURIComponent("FACE_IMG") + "&apikey=${AK}");\nconsole.log(await res.json());`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"video":"VIDEO_URL","face":"FACE_IMG","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?video=VIDEO_URL&face=FACE_IMG&apikey=${AK}"`;
}

function genBaby(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?father=" + encodeURIComponent("FATHER_IMG") + "&mother=" + encodeURIComponent("MOTHER_IMG") + "&gender=boy&apikey=${AK}");\nconsole.log(await res.json());`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"father":"FATHER_IMG","mother":"MOTHER_IMG","gender":"boy","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?father=FATHER_IMG&mother=MOTHER_IMG&gender=boy&apikey=${AK}"`;
}

function genShazam(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?url=" + encodeURIComponent("https://example.com/audio.mp3") + "&apikey=${AK}");\nconst data = await res.json();\nconsole.log(data.data.title, "-", data.data.artist);`;
    $('pyExample').textContent = `import requests\ndata = requests.get("${full}", params={"url":"https://example.com/audio.mp3","apikey":"${AK}"}).json()\nprint(data["data"]["title"])`;
    $('curlExample').textContent = `curl "${full}?url=https://example.com/audio.mp3&apikey=${AK}"`;
}

function genUpscale(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?url=" + encodeURIComponent("https://example.com/img.jpg") + "&scale=4&apikey=${AK}");\nconsole.log((await res.json()).data.url);`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"url":"https://example.com/img.jpg","scale":"4","apikey":"${AK}"}).json()["data"]["url"])`;
    $('curlExample').textContent = `curl "${full}?url=https://example.com/img.jpg&scale=4&apikey=${AK}"`;
}

function genAiEdit(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?url=" + encodeURIComponent("https://example.com/img.jpg") + "&prompt=" + encodeURIComponent("add sunglasses") + "&apikey=${AK}");\nconsole.log((await res.json()).data.image);`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"url":"https://example.com/img.jpg","prompt":"add sunglasses","apikey":"${AK}"}).json()["data"]["image"])`;
    $('curlExample').textContent = `curl "${full}?url=https://example.com/img.jpg&prompt=add%20sunglasses&apikey=${AK}"`;
}

function genAiGen(full) {
    $('jsExample').textContent = `const res = await fetch("${full}?prompt=" + encodeURIComponent("a cat in space") + "&apikey=${AK}");\nconsole.log((await res.json()).data.image);`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"prompt":"a cat in space","apikey":"${AK}"}).json()["data"]["image"])`;
    $('curlExample').textContent = `curl "${full}?prompt=a%20cat%20in%20space&apikey=${AK}"`;
}

function genImgUrl(full, ep) {
    const action = ep.name.includes('Remove') ? 'Remove background from' : 'Enhance';
    $('jsExample').textContent = `// ${action} an image\nconst res = await fetch("${full}?url=" + encodeURIComponent("https://example.com/img.jpg") + "&apikey=${AK}");\nconsole.log((await res.json()).data.image);`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"url":"https://example.com/img.jpg","apikey":"${AK}"}).json()["data"]["image"])`;
    $('curlExample').textContent = `curl "${full}?url=https://example.com/img.jpg&apikey=${AK}"`;
}

function genSearch(full, ep) {
    const q = ep.path.includes('/shazam/') || ep.path.includes('/yt/') ? 'Never Gonna Give You Up' : 'cute cats';
    $('jsExample').textContent = `const res = await fetch("${full}?q=" + encodeURIComponent("${q}") + "&apikey=${AK}");\nconsole.log(await res.json());`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"q":"${q}","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?q=${encodeURIComponent(q)}&apikey=${AK}"`;
}

function genDefault(full, ep) {
    const ex = ep.placeholder || 'YOUR_URL';
    $('jsExample').textContent = `const res = await fetch("${full}?url=" + encodeURIComponent("${ex}") + "&apikey=${AK}");\nconsole.log(await res.json());`;
    $('pyExample').textContent = `import requests\nprint(requests.get("${full}", params={"url":"${ex}","apikey":"${AK}"}).json())`;
    $('curlExample').textContent = `curl "${full}?url=${encodeURIComponent(ex)}&apikey=${AK}"`;
}

/* ── Build fetch URL ────────────────────────────────────────────── */
function buildFetchUrl() {
    const ep = currentEndpoint;

    if (ep.type === 'lyrics') {
        const a = $('artistName').value.trim(), s = $('songName').value.trim();
        if (!a || !s) { showToast('Enter both Artist and Song'); return null; }
        return `${ep.path}?artist=${encodeURIComponent(a)}&song=${encodeURIComponent(s)}`;
    }
    if (ep.type === 'ai_session') {
        const msg = $('bbMessage').value.trim();
        if (!msg) { showToast('Enter a message'); return null; }
        let url = `${ep.path}?q=${encodeURIComponent(msg)}`;
        const sid = $('bbSessionId').value.trim();
        const isGemini = ep.path.includes('/gemini/');
        if (sid) url += `&${isGemini ? 'session' : 'id'}=${encodeURIComponent(sid)}`;
        const prompt = $('bbPrompt').value.trim();
        if (prompt && !isGemini) url += `&prompt=${encodeURIComponent(prompt)}`;
        return url;
    }
    if (ep.type === 'faceswap') {
        const u1 = $('twoUrl1').value.trim(), u2 = $('twoUrl2').value.trim();
        if (!u1 || !u2) { showToast('Enter both image URLs'); return null; }
        return `${ep.path}?target=${encodeURIComponent(u1)}&face=${encodeURIComponent(u2)}`;
    }
    if (ep.type === 'videoswap') {
        const u1 = $('twoUrl1').value.trim(), u2 = $('twoUrl2').value.trim();
        if (!u1 || !u2) { showToast('Enter both URLs'); return null; }
        return `${ep.path}?video=${encodeURIComponent(u1)}&face=${encodeURIComponent(u2)}`;
    }
    if (ep.type === 'baby') {
        const u1 = $('twoUrl1').value.trim(), u2 = $('twoUrl2').value.trim();
        if (!u1 || !u2) { showToast('Enter both image URLs'); return null; }
        return `${ep.path}?father=${encodeURIComponent(u1)}&mother=${encodeURIComponent(u2)}&gender=${$('babyGender').value}`;
    }
    if (ep.type === 'upscale') {
        const imgUrl = $('upscaleUrl').value.trim();
        if (!imgUrl) { showToast('Enter an image URL'); return null; }
        return `${ep.path}?url=${encodeURIComponent(imgUrl)}&scale=${$('upscaleScale').value}`;
    }
    if (ep.type === 'aiedit') {
        const imgUrl = $('aiImageUrl').value.trim(), prompt = $('aiImagePrompt').value.trim();
        if (!imgUrl)  { showToast('Enter an image URL'); return null; }
        if (!prompt)  { showToast('Enter an edit prompt'); return null; }
        return `${ep.path}?url=${encodeURIComponent(imgUrl)}&prompt=${encodeURIComponent(prompt)}`;
    }
    if (ep.type === 'aigen') {
        const prompt = $('aiImagePrompt').value.trim();
        if (!prompt) { showToast('Enter a prompt'); return null; }
        return `${ep.path}?prompt=${encodeURIComponent(prompt)}`;
    }
    if (ep.type === 'shazam') {
        const audioUrl = $('targetUrl').value.trim();
        if (!audioUrl) { showToast('Enter an audio URL'); return null; }
        return `${ep.path}?url=${encodeURIComponent(audioUrl)}`;
    }
    if (ep.type === 'search' || ep.type === 'imgurl') {
        const q = $('targetUrl').value.trim();
        if (!q) { showToast('Enter a search query'); return null; }
        return `${ep.path}?q=${encodeURIComponent(q)}`;
    }

    const url = $('targetUrl').value.trim();
    if (!url) { showToast('Enter a URL'); return null; }
    return `${ep.path}?url=${encodeURIComponent(url)}`;
}

/* ── Send request ───────────────────────────────────────────────── */
const SEND_BTNS = ['testBtn','testBtnLyrics','testBtnBB','testBtnTwo','testBtnUpscale','testBtnAiImage'];
const ICON_SEND = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>Send`;
const ICON_LOAD = `<svg class="spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="9" stroke-dasharray="32" stroke-dashoffset="8"/></svg>Sending…`;

function setLoading(on) {
    SEND_BTNS.forEach(id => { const b = $(id); if (b) { b.disabled = on; b.innerHTML = on ? ICON_LOAD : ICON_SEND; } });
}

function showResult(text, statusCode, statusText, ms) {
    let formatted;
    try { formatted = JSON.stringify(JSON.parse(text), null, 2); } catch { formatted = text; }

    const badge = $('statusBadge');
    badge.className = `status-badge ${statusCode < 400 ? 'status-ok' : 'status-err'}`;
    badge.textContent = `${statusCode} ${statusText}`;
    badge.classList.remove('hidden');

    $('timeLabel').textContent = `${ms}ms`;
    const bytes = new TextEncoder().encode(text).length;
    $('sizeLabel').textContent = bytes > 1024 ? `${(bytes/1024).toFixed(1)} KB` : `${bytes} B`;

    $('responseBody').textContent = formatted;
    $('responseBlock').className = 'fade-in m-0';
    $('emptyState').classList.add('hidden');
    $('responseBlock').classList.remove('hidden');
    requestAnimationFrame(() => { if (typeof Prism !== 'undefined') Prism.highlightElement($('responseBody')); });
}

async function sendRequest() {
    const ep = currentEndpoint;

    let fetchUrl = buildFetchUrl();
    if (!fetchUrl) return;

    setLoading(true);
    $('emptyState').classList.add('hidden');
    $('responseBlock').classList.remove('hidden');
    $('responseBody').textContent = 'Loading…';
    $('statusBadge').classList.add('hidden');
    $('timeLabel').textContent = '';
    $('sizeLabel').textContent = '';

    const t0 = performance.now();
    if (window.PLAYGROUND_API_KEY) {
        fetchUrl += (fetchUrl.includes('?') ? '&' : '?') + 'apikey=' + encodeURIComponent(window.PLAYGROUND_API_KEY);
    }

    try {
        const res  = await fetch(fetchUrl);
        const text = await res.text();
        showResult(text, res.status, res.statusText, Math.round(performance.now() - t0));
    } catch (err) {
        showResult(JSON.stringify({ error: err.message }), 500, 'Error', Math.round(performance.now() - t0));
    } finally {
        setLoading(false);
    }
}

/* ── Toast ──────────────────────────────────────────────────────── */
function showToast(msg) {
    let t = document.getElementById('__toast');
    if (!t) {
        t = document.createElement('div');
        t.id = '__toast';
        Object.assign(t.style, {
            position:'fixed', bottom:'28px', left:'50%', transform:'translateX(-50%) translateY(16px)',
            background:'rgba(30,30,60,0.95)', border:'1px solid rgba(255,255,255,.12)',
            backdropFilter:'blur(12px)', color:'#e2e8f0', fontSize:'13px', fontWeight:'500',
            padding:'10px 20px', borderRadius:'10px', zIndex:'9999',
            transition:'opacity .25s, transform .25s', opacity:'0', pointerEvents:'none',
            boxShadow:'0 8px 32px rgba(0,0,0,.4)',
        });
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = '1';
    t.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(t._timer);
    t._timer = setTimeout(() => {
        t.style.opacity = '0';
        t.style.transform = 'translateX(-50%) translateY(16px)';
    }, 2200);
}

/* ── Send buttons ───────────────────────────────────────────────── */
SEND_BTNS.forEach(id => {
    const b = $(id);
    if (b) b.onclick = sendRequest;
});

/* ── Copy button ────────────────────────────────────────────────── */
$('copyBtn').onclick = () => {
    const text = $('responseBody').textContent;
    if (!text || text === 'Loading…') return;
    navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard'));
};

/* ── Code tab switching ─────────────────────────────────────────── */
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
    };
});

/* ── Search filter ──────────────────────────────────────────────── */
$('searchEndpoints').oninput = e => renderSidebar(e.target.value);

/* ── Keyboard shortcuts ─────────────────────────────────────────── */
['targetUrl','upscaleUrl','bbMessage','artistName'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('keydown', e => { if (e.key === 'Enter') sendRequest(); });
});
$('songName').addEventListener('keydown', e => {
    if (e.key === 'Enter') sendRequest();
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); $('songName').focus(); }
});

/* ── Init ───────────────────────────────────────────────────────── */
function init() {
    renderSidebar();
    selectEndpoint(allEndpoints[0]);
}

// wait for Prism to load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
