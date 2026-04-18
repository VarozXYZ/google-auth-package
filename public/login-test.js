const statusNode = document.getElementById('status');
const outputNode = document.getElementById('output');
const loginButton = document.getElementById('login-button');
const refreshButton = document.getElementById('refresh-button');
const meButton = document.getElementById('me-button');
const logoutButton = document.getElementById('logout-button');

let accessToken = null;

function setStatus(message) {
  statusNode.textContent = message;
  console.log('[login-test] status:', message);
}

function render(label, payload) {
  const serialized = JSON.stringify(payload, null, 2);
  outputNode.textContent = `${label}\n\n${serialized}`;
  console.log(`[login-test] ${label}`, payload);
}

async function parseJson(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return { raw: text };
  }
}

async function refreshSession() {
  setStatus('Refreshing session...');
  const response = await fetch('/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin'
  });
  const data = await parseJson(response);

  if (!response.ok) {
    accessToken = null;
    render('Refresh error', { status: response.status, data });
    setStatus('Refresh failed');
    return null;
  }

  accessToken = data.accessToken;
  render('Refresh response', data);
  setStatus('Session refreshed');
  return data;
}

async function fetchMe() {
  if (!accessToken) {
    setStatus('No access token in memory. Refresh session first.');
    return;
  }

  setStatus('Fetching /auth/me...');
  const response = await fetch('/auth/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
  const data = await parseJson(response);

  render('Me response', { status: response.status, data });
  setStatus(response.ok ? '/auth/me loaded' : '/auth/me failed');
}

async function logout() {
  setStatus('Logging out...');
  const response = await fetch('/auth/logout', {
    method: 'POST',
    credentials: 'same-origin'
  });

  accessToken = null;
  render('Logout response', { status: response.status });
  setStatus(response.ok ? 'Logged out' : 'Logout failed');
}

loginButton.addEventListener('click', () => {
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  window.location.assign(`/auth/google?redirectTo=${encodeURIComponent(redirectTo)}`);
});

refreshButton.addEventListener('click', async () => {
  try {
    await refreshSession();
  } catch (error) {
    render('Refresh exception', {
      message: error instanceof Error ? error.message : String(error)
    });
    setStatus('Refresh threw an exception');
  }
});

meButton.addEventListener('click', async () => {
  try {
    await fetchMe();
  } catch (error) {
    render('Me exception', {
      message: error instanceof Error ? error.message : String(error)
    });
    setStatus('/auth/me threw an exception');
  }
});

logoutButton.addEventListener('click', async () => {
  try {
    await logout();
  } catch (error) {
    render('Logout exception', {
      message: error instanceof Error ? error.message : String(error)
    });
    setStatus('Logout threw an exception');
  }
});

async function bootstrap() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('status');
  const error = params.get('error');

  if (status === 'error') {
    render('OAuth callback error', { status, error });
    setStatus(`OAuth failed: ${error ?? 'unknown_error'}`);
    return;
  }

  if (status === 'success') {
    history.replaceState({}, '', window.location.pathname);
    try {
      const refreshData = await refreshSession();
      if (refreshData) {
        await fetchMe();
      }
      return;
    } catch (authError) {
      render('Post-login exception', {
        message: authError instanceof Error ? authError.message : String(authError)
      });
      setStatus('Post-login flow failed');
      return;
    }
  }

  setStatus('Ready');
}

bootstrap();
