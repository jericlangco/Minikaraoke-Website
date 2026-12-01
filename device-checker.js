
(() => {
  const results = document.getElementById('mkDeviceResults');
  const status = document.getElementById('mkDeviceStatus');
  const checkButton = document.getElementById('mkRunDeviceCheck');
  const download = document.getElementById('mkDeviceDownload');

  if (!results || !status || !checkButton || !download) return;

  const getDeviceInfo = () => {
    const ua = navigator.userAgent || '';
    const platform = navigator.platform || 'Unknown';

    let os = 'Unknown operating system';
    let android = false;

    if (/Android/i.test(ua)) {
      android = true;
      const match = ua.match(/Android\s([\d.]+)/i);
      os = 'Android' + (match ? ' ' + match[1] : '');
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      os = 'iOS';
    } else if (/Windows NT/i.test(ua)) {
      os = 'Windows';
    } else if (/Mac OS X/i.test(ua)) {
      os = 'macOS';
    } else if (/Linux/i.test(ua)) {
      os = 'Linux';
    }

    let browser = 'Unknown browser';

    if (/Edg\//i.test(ua)) {
      browser = 'Microsoft Edge';
    } else if (/OPR\//i.test(ua)) {
      browser = 'Opera';
    } else if (/SamsungBrowser/i.test(ua)) {
      browser = 'Samsung Internet';
    } else if (/Firefox\//i.test(ua)) {
      browser = 'Mozilla Firefox';
    } else if (/CriOS/i.test(ua)) {
      browser = 'Google Chrome (iOS)';
    } else if (/Chrome\//i.test(ua)) {
      browser = 'Google Chrome';
    } else if (/Safari\//i.test(ua)) {
      browser = 'Safari';
    }

    return {
      os,
      android,
      browser,
      platform,
      width: screen.width || 0,
      height: screen.height || 0,
      mobile: /Android|iPhone|iPad|iPod|Mobile/i.test(ua)
    };
  };

  const addRow = (label, value) => {
    const row = document.createElement('div');

    row.style.cssText =
      'display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.08);';

    const name = document.createElement('span');
    name.textContent = label;
    name.style.opacity = '.7';

    const detail = document.createElement('strong');
    detail.textContent = value;
    detail.style.textAlign = 'right';

    row.append(name, detail);
    results.appendChild(row);
  };

  const runCheck = () => {
    checkButton.disabled = true;
    checkButton.textContent = 'Checking your device...';

    const device = getDeviceInfo();
    const checkedAt = new Date().toLocaleTimeString();

    let storage = false;

    try {
      const key = '__mk_device_test__';
      localStorage.setItem(key, 'ok');
      localStorage.removeItem(key);
      storage = true;
    } catch (error) {}

    results.replaceChildren();

    addRow('Operating System', device.os);
    addRow('Device Type', device.mobile ? 'Mobile / Tablet' : 'Desktop / Laptop');
    addRow('Browser', device.browser);
    addRow('Screen Resolution', device.width + ' × ' + device.height);
    addRow('Platform', device.platform);
    addRow('JavaScript', 'Available');
    addRow('Local Storage', storage ? 'Available' : 'Unavailable');
    addRow('Secure Connection', window.isSecureContext ? 'Yes' : 'No');
    addRow('Last Checked', checkedAt);

    status.replaceChildren();

    const heading = document.createElement('strong');
    const message = document.createElement('p');

    message.style.margin = '7px 0 0';

    if (device.android) {
      heading.textContent = '✓ Android device detected';
      heading.style.color = '#55e6ff';

      message.textContent =
        'Your device is using Android. You can proceed to the latest Mini Karaoke APK release page.';

      download.style.display = 'block';
    } else {
      heading.textContent = 'ℹ Android device not detected';

      message.textContent =
        'Mini Karaoke is distributed as an Android APK. Open this website on an Android device to download and install the app.';

      download.style.display = 'none';
    }

    status.append(heading, message);

    if (!storage) {
      const warning = document.createElement('p');
      warning.style.cssText = 'margin:10px 0 0;color:#fbbf24;';
      warning.textContent =
        'Some browser storage features are restricted.';
      status.appendChild(warning);
    }

    checkButton.textContent = '✓ Checked at ' + checkedAt + ' — Check Again';
    checkButton.disabled = false;
  };

  checkButton.addEventListener('click', runCheck);
  runCheck();
})();
