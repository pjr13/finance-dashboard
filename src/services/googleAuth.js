// Google Identity Services (GIS) authentication manager
import { GOOGLE_CLIENT_ID, SCOPES } from './config';

let tokenClient = null;
let accessToken = null;
let onAuthChangeCallbacks = [];

/**
 * Initialize Google Identity Services
 * Must be called after the GIS script has loaded
 */
export function initGoogleAuth() {
  return new Promise((resolve) => {
    // Check if GIS is already loaded
    if (window.google?.accounts?.oauth2) {
      _setupTokenClient();
      resolve();
      return;
    }
    // Wait for GIS script to load
    const checkInterval = setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        clearInterval(checkInterval);
        _setupTokenClient();
        resolve();
      }
    }, 100);
    // Timeout after 10s
    setTimeout(() => {
      clearInterval(checkInterval);
      resolve(); // resolve anyway, auth just won't work
    }, 10000);
  });
}

function _setupTokenClient() {
  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: SCOPES,
    callback: (response) => {
      if (response.error) {
        console.error('Auth error:', response.error);
        return;
      }
      accessToken = response.access_token;
      // Store token with expiry
      const expiresAt = Date.now() + (response.expires_in * 1000);
      localStorage.setItem('gapi_token', JSON.stringify({
        token: accessToken,
        expiresAt,
      }));
      _notifyAuthChange(true);
    },
  });

  // Try to restore saved token
  const saved = localStorage.getItem('gapi_token');
  if (saved) {
    try {
      const { token, expiresAt } = JSON.parse(saved);
      if (Date.now() < expiresAt) {
        accessToken = token;
        _notifyAuthChange(true);
      } else {
        localStorage.removeItem('gapi_token');
      }
    } catch {
      localStorage.removeItem('gapi_token');
    }
  }
}

/**
 * Request the user to sign in
 */
export function signIn() {
  if (!tokenClient) {
    console.error('Google Auth not initialized');
    return;
  }
  if (accessToken) {
    // Already have a token, request with prompt=none for silent refresh
    tokenClient.requestAccessToken({ prompt: '' });
  } else {
    tokenClient.requestAccessToken({ prompt: 'consent' });
  }
}

/**
 * Sign out and revoke the token
 */
export function signOut() {
  if (accessToken) {
    window.google.accounts.oauth2.revoke(accessToken, () => {
      accessToken = null;
      localStorage.removeItem('gapi_token');
      _notifyAuthChange(false);
    });
  }
}

/**
 * Get the current access token
 */
export function getAccessToken() {
  // Check if token is still valid
  const saved = localStorage.getItem('gapi_token');
  if (saved) {
    try {
      const { expiresAt } = JSON.parse(saved);
      if (Date.now() >= expiresAt) {
        accessToken = null;
        localStorage.removeItem('gapi_token');
        _notifyAuthChange(false);
        return null;
      }
    } catch {
      return null;
    }
  }
  return accessToken;
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated() {
  return !!getAccessToken();
}

/**
 * Subscribe to auth state changes
 */
export function onAuthChange(callback) {
  onAuthChangeCallbacks.push(callback);
  return () => {
    onAuthChangeCallbacks = onAuthChangeCallbacks.filter(cb => cb !== callback);
  };
}

function _notifyAuthChange(isAuthed) {
  onAuthChangeCallbacks.forEach(cb => cb(isAuthed));
}
