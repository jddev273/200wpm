const email =
  document.querySelector('meta[name="feedback-email"]')?.content?.trim() || 'feedback@200wpm.com';
const replyEmail = document.getElementById('reply-email');
const report = document.getElementById('report');
const includeEnv = document.getElementById('include-env');
const statusEl = document.getElementById('report-status');

function buildBody() {
  const text = report.value.trim();
  if (!text) return '';
  const parts = [];
  const reply = replyEmail?.value.trim();
  if (reply) parts.push('Reply email: ' + reply);
  parts.push(text);
  if (includeEnv?.checked) {
    parts.push(
      [
        '---',
        'Page: ' + location.origin,
        'Viewport: ' + window.innerWidth + 'x' + window.innerHeight,
        'Theme: ' + (document.documentElement.dataset.siteTheme || 'light'),
        'Browser: ' + navigator.userAgent
      ].join('\n')
    );
  }
  return parts.join('\n\n');
}

document.getElementById('email-report')?.addEventListener('click', () => {
  const body = buildBody();
  if (!body) {
    statusEl.textContent = 'Enter a message first.';
    report.focus();
    return;
  }
  const href =
    'mailto:' +
    email +
    '?subject=' +
    encodeURIComponent('200 WPM Feedback') +
    '&body=' +
    encodeURIComponent(body.slice(0, 1800));
  statusEl.textContent = 'Opening your email app for ' + email + '…';
  window.location.href = href;
});

document.getElementById('copy-report')?.addEventListener('click', async () => {
  const body = buildBody();
  if (!body) {
    statusEl.textContent = 'Enter a message first.';
    report.focus();
    return;
  }
  try {
    await navigator.clipboard.writeText(body);
    statusEl.textContent = 'Copied — paste into an email to ' + email + '.';
  } catch {
    report.focus();
    report.select();
    statusEl.textContent = 'Select and copy your message, then email ' + email + '.';
  }
});
