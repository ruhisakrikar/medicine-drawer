const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.goto('file://' + process.cwd() + '/icon.html');
  await p.waitForTimeout(300);
  await p.screenshot({
    path: 'icon-1024.png',
    omitBackground: true,
    clip: { x: 0, y: 0, width: 1024, height: 1024 },
  });
  await b.close();
})();
