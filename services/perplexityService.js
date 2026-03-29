const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const WS_URL = 'wss://www.perplexity.ai/socket.io/?EIO=4&transport=websocket';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  'Origin': 'https://www.perplexity.ai',
  'Cache-Control': 'no-cache',
  'Pragma': 'no-cache',
};

const VALID_MODES = ['concise', 'copilot', 'default'];
const VALID_FOCUS = ['internet', 'scholar', 'writing', 'wolfram', 'youtube', 'reddit'];

function ask(query, options = {}) {
  return new Promise((resolve, reject) => {
    const {
      mode = 'concise',
      search_focus = 'internet',
      timeout = 30000,
    } = options;

    const ws = new WebSocket(WS_URL, { headers: HEADERS });

    let fullText = '';
    let sources = [];
    let settled = false;
    let pingInterval = null;
    let preferredBlockUsage = null;

    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearInterval(pingInterval);
      try { ws.close(); } catch (_) {}
      if (err) return reject(err);
      resolve({ answer: fullText.trim(), sources });
    };

    const timer = setTimeout(() => finish(new Error('Perplexity request timed out')), timeout);

    ws.on('open', () => {
      ws.send('40');
    });

    ws.on('message', (raw) => {
      const msg = String(raw);

      if (msg === '2') {
        ws.send('3');
        return;
      }

      if (msg.startsWith('40{')) {
        pingInterval = setInterval(() => {
          try { ws.send('2'); } catch (_) {}
        }, 20000);

        const payload = {
          version: '2.9',
          source: 'default',
          attachments: [],
          language: 'en-GB',
          timezone: 'Europe/London',
          search_focus: VALID_FOCUS.includes(search_focus) ? search_focus : 'internet',
          frontend_uuid: uuidv4(),
          mode: VALID_MODES.includes(mode) ? mode : 'concise',
          is_incognito: false,
          query_source: 'home',
        };

        ws.send('42["perplexity_ask",' + JSON.stringify(query) + ',' + JSON.stringify(payload) + ']');
        return;
      }

      if (msg.startsWith('42')) {
        let parsed;
        try { parsed = JSON.parse(msg.slice(2)); } catch (_) { return; }

        if (!Array.isArray(parsed) || parsed[0] !== 'query_progress') return;
        const data = parsed[1];

        if (data.blocks && Array.isArray(data.blocks)) {
          if (!preferredBlockUsage) {
            if (data.blocks.find(b => b.intended_usage === 'ask_text_0_markdown')) {
              preferredBlockUsage = 'ask_text_0_markdown';
            } else if (data.blocks.find(b => b.intended_usage === 'ask_text')) {
              preferredBlockUsage = 'ask_text';
            }
          }

          const textBlock = preferredBlockUsage
            ? data.blocks.find(b => b.intended_usage === preferredBlockUsage)
            : null;

          if (textBlock && textBlock.markdown_block && Array.isArray(textBlock.markdown_block.chunks)) {
            fullText += textBlock.markdown_block.chunks.join('');
          }

          const webBlock = data.blocks.find(
            b => b.intended_usage === 'web_results' &&
              b.web_result_block && Array.isArray(b.web_result_block.web_results) &&
              b.web_result_block.web_results.length
          );
          if (webBlock) {
            sources = webBlock.web_result_block.web_results.map(s => ({
              title: s.name || s.title || '',
              url: s.url || '',
              snippet: s.snippet || '',
            }));
          }
        }

        if (data.final === true && data.text_completed === true) {
          clearTimeout(timer);
          finish(null);
        }

        if (data.status === 'failed' || data.status === 'FAILED') {
          clearTimeout(timer);
          finish(new Error('Perplexity query failed: ' + (data.error || 'unknown error')));
        }
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timer);
      finish(new Error('WebSocket error: ' + err.message));
    });

    ws.on('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        if (fullText.trim()) {
          finish(null);
        } else {
          finish(new Error('WebSocket closed unexpectedly (code ' + code + ')'));
        }
      }
    });
  });
}

module.exports = { ask };
