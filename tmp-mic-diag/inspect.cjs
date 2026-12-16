const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await ctx.newPage();
  page.on('console', (m) => console.log('[c]', m.type(), m.text().slice(0, 200)));
  await page.goto('http://localhost:3100/gate/audio', { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForTimeout(2500);
  console.log(
    await page.evaluate(() => ({
      SR: typeof window.SpeechRecognition,
      wSR: typeof window.webkitSpeechRecognition,
      secure: window.isSecureContext,
      mics: !!navigator.mediaDevices,
      gum: typeof (navigator.mediaDevices || {}).getUserMedia,
      micSection: document.querySelector('[data-testid="pre-chat-mic-section"]')?.innerText,
      outcome: document.querySelector('[data-testid="pre-chat-mic-result"]')?.getAttribute('data-outcome'),
      hasBtn: !!document.querySelector('[data-testid="pre-chat-mic-allow"]'),
      lang: document.querySelector('[data-testid="pre-chat-lang-chips"]')?.innerText?.slice(0, 40),
    })),
  );
  await browser.close();
})();
