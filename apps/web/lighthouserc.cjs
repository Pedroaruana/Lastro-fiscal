module.exports = {
  ci: {
    collect: {
      startServerCommand: 'pnpm preview --port 4174 --host 127.0.0.1 --strictPort',
      startServerReadyPattern: 'Local:',
      url: ['http://127.0.0.1:4174/', 'http://127.0.0.1:4174/entrar', 'http://127.0.0.1:4174/legal'],
      numberOfRuns: 3,
      settings: { preset: 'desktop', chromeFlags: '--headless=new --no-sandbox' }
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 0.95 }]
      }
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' }
  }
}
