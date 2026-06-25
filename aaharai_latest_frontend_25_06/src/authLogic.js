// ============================================================
// AAHAR-AI — Authentication & user storage (Backend Integrated)
// ============================================================

export async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + '_aaharai_salt_2025');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

(function migrateOldData() {
  const oldUsers = localStorage.getItem('safegrub_users');
  const oldSession = localStorage.getItem('safegrub_session');
  if (oldUsers && !localStorage.getItem('aaharai_users')) {
    localStorage.setItem('aaharai_users', oldUsers);
    localStorage.removeItem('safegrub_users');
  }
  if (oldSession && !localStorage.getItem('aaharai_session')) {
    localStorage.setItem('aaharai_session', oldSession);
    localStorage.removeItem('safegrub_session');
  }
})();

export function getAllUsers() {
  try {
    return JSON.parse(localStorage.getItem('aaharai_users') || '{}');
  } catch {
    return {};
  }
}

export function saveAllUsers(users) {
  localStorage.setItem('aaharai_users', JSON.stringify(users));
}

export function getUserByEmail(email) {
  const users = getAllUsers();
  return Object.values(users).find((u) => u.email === email.toLowerCase().trim());
}

export function getUserById(id) {
  return getAllUsers()[id] || null;
}

export function getCurrentSession() {
  return localStorage.getItem('aaharai_session') || null;
}

export function getAuthToken() {
  return localStorage.getItem('aaharai_token') || null;
}

export function getServerUserId() {
  const id = localStorage.getItem('aaharai_server_user_id');
  return id ? parseInt(id, 10) : null;
}

export function setSession(userId) {
  localStorage.setItem('aaharai_session', userId);
}

export function setAuthToken(token) {
  localStorage.setItem('aaharai_token', token);
}

export function setServerUserId(id) {
  localStorage.setItem('aaharai_server_user_id', String(id));
}

export function clearSession() {
  localStorage.removeItem('aaharai_session');
  localStorage.removeItem('aaharai_token');
  localStorage.removeItem('aaharai_server_user_id');
}

export function logoutUser() {
  clearSession();
}

export function isLoggedIn() {
  const sid = getCurrentSession();
  if (!sid) return false;
  return !!getUserById(sid) || !!getAuthToken();
}

export function getCurrentUser() {
  const sid = getCurrentSession();
  if (!sid) return null;
  return getUserById(sid);
}

export function getAuthHeaders() {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function syncUserFromServer() {
  const token = getAuthToken();
  const serverUserId = getServerUserId();
  if (!token || !serverUserId) return null;

  try {
    const profRes = await fetch('/api/profile', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    if (!profRes.ok) {
      if (profRes.status === 401) {
        clearSession();
        return null;
      }
      throw new Error('Failed to fetch profile');
    }
    const profData = await profRes.json();

    const histRes = await fetch(`/api/scan/history?userId=${serverUserId}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    let scanHistory = [];
    if (histRes.ok) {
      const histData = await histRes.json();
      scanHistory = histData.map(h => {
        let resultJson = {};
        try {
          resultJson = typeof h.result_json === 'string' ? JSON.parse(h.result_json) : h.result_json;
        } catch (e) {
          resultJson = h.result_json || {};
        }
        return {
          id: h.id,
          date: h.created_at,
          ingredients: h.input_text || '',
          allergens: resultJson.allergens || [],
          overallRisk: h.risk_score || 0,
          decision: h.risk_score > 0.7 ? 'UNSAFE' : h.risk_score > 0.3 ? 'CAUTION' : 'SAFE',
          productSummary: resultJson.productSummary || '',
          feedback: resultJson.feedback || null
        };
      });
    }

    const userId = 'user_' + serverUserId;
    const user = {
      id: userId,
      serverId: serverUserId,
      name: profData.name,
      email: profData.email,
      allergies: profData.allergies || [],
      sensitivityLevel: profData.preferences?.sensitivityLevel || 'moderate',
      dietPreferences: profData.preferences?.dietPreferences || [],
      alertPreference: profData.preferences?.alertPreference || 'strict_warning',
      customAllergens: profData.preferences?.customAllergens || [],
      medicalConditions: profData.preferences?.medicalConditions || [],
      emergencyContact: profData.preferences?.emergencyContact || { name: '', phone: '' },
      scanHistory: scanHistory,
      geminiApiKey: ''
    };

    const users = getAllUsers();
    users[userId] = user;
    saveAllUsers(users);
    setSession(userId);
    return user;
  } catch (e) {
    console.error('Failed to sync user from server:', e);
    return getCurrentUser();
  }
}

export async function updateCurrentUser(updates) {
  const sid = getCurrentSession();
  if (!sid) return;
  const users = getAllUsers();
  if (users[sid]) {
    users[sid] = { ...users[sid], ...updates, updatedAt: new Date().toISOString() };
    saveAllUsers(users);

    try {
      const token = getAuthToken();
      if (token) {
        const body = {
          name: users[sid].name,
          allergies: users[sid].allergies,
          preferences: {
            sensitivityLevel: users[sid].sensitivityLevel,
            alertPreference: users[sid].alertPreference,
            dietPreferences: users[sid].dietPreferences,
            medicalConditions: users[sid].medicalConditions,
            customAllergens: users[sid].customAllergens,
            emergencyContact: users[sid].emergencyContact
          }
        };
        await fetch('/api/profile', {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(body)
        });
      }
    } catch (e) {
      console.warn('Profile sync to server failed:', e.message);
    }
  }
}

export async function registerUser(data) {
  const { name, email, password } = data;

  if (!name || !email || !password) {
    throw new Error('All fields are required');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Invalid email address');
  }

  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name.trim(), email: email.toLowerCase().trim(), password })
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'Registration failed');
  }

  setAuthToken(result.token);
  setServerUserId(result.user.id);

  const userId = 'user_' + result.user.id;
  const user = {
    id: userId,
    serverId: result.user.id,
    name: name.trim(),
    email: email.toLowerCase().trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    allergies: [],
    sensitivityLevel: 'moderate',
    dietPreferences: [],
    alertPreference: 'strict_warning',
    customAllergens: [],
    scanHistory: [],
    medicalConditions: [],
    emergencyContact: { name: '', phone: '', relation: '' },
    geminiApiKey: ''
  };

  const users = getAllUsers();
  users[userId] = user;
  saveAllUsers(users);
  setSession(userId);

  return user;
}

export async function loginUser(email, password) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.toLowerCase().trim(), password })
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'Login failed');
  }

  setAuthToken(result.token);
  setServerUserId(result.user.id);

  const userId = 'user_' + result.user.id;
  let users = getAllUsers();
  if (!users[userId]) {
    users[userId] = {
      id: userId,
      serverId: result.user.id,
      name: result.user.name,
      email: result.user.email,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      allergies: [],
      sensitivityLevel: 'moderate',
      dietPreferences: [],
      alertPreference: 'strict_warning',
      customAllergens: [],
      scanHistory: [],
      medicalConditions: [],
      emergencyContact: { name: '', phone: '', relation: '' },
      geminiApiKey: ''
    };
    saveAllUsers(users);
  }

  setSession(userId);

  // Sync profile details from server if existing
  await syncUserFromServer();

  return getAllUsers()[userId];
}

export function deleteAccount() {
  const sid = getCurrentSession();
  if (!sid) return;
  const users = getAllUsers();
  delete users[sid];
  saveAllUsers(users);
  clearSession();
}

export function getProfile() {
  const user = getCurrentUser();
  if (!user)
    return {
      allergies: [],
      customAllergens: [],
      dietPreferences: [],
      medicalConditions: [],
      scanHistory: [],
      sensitivityLevel: 'moderate',
      alertPreference: 'strict_warning',
      name: ''
    };
  return user;
}

export function getAdminConfig() {
  try {
    return JSON.parse(localStorage.getItem('aaharai_admin_config') || '{}');
  } catch {
    return {};
  }
}

export function saveAdminConfig(config) {
  localStorage.setItem('aaharai_admin_config', JSON.stringify(config));
}

export function getApiKey() {
  return getAdminConfig().geminiApiKey || '';
}

export function saveAdminApiKey(key) {
  const config = getAdminConfig();
  config.geminiApiKey = key.trim();
  saveAdminConfig(config);
}

export function hasApiKey() {
  const key = getApiKey();
  return key && key.length > 10;
}

export async function hashAdminPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + '_aaharai_admin_salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyAdminPassword(password) {
  const config = getAdminConfig();
  const storedHash = config.adminPasswordHash || '';
  const inputHash = await hashAdminPassword(password);
  if (!storedHash) {
    return password === 'aaharai_admin';
  }
  return inputHash === storedHash;
}

export async function setAdminPassword(newPassword) {
  if (!newPassword || newPassword.length < 6) {
    console.error('Admin password must be at least 6 characters');
    return;
  }
  const config = getAdminConfig();
  config.adminPasswordHash = await hashAdminPassword(newPassword);
  saveAdminConfig(config);
}

export async function persistAdminSettings({ apiKey, adminPassword, newAdminPassword }) {
  saveAdminApiKey(apiKey);
  try {
    await fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adminPassword: adminPassword || 'aaharai_admin',
        geminiApiKey: apiKey
      })
    });
  } catch (e) {
    console.warn('Could not save API key to server:', e.message);
  }
  if (newAdminPassword && newAdminPassword.length >= 6) {
    await setAdminPassword(newAdminPassword);
  }
}

export const SEVERITY_WEIGHTS = { high: 1.0, medium: 0.6, low: 0.3 };

export function getSeverityWeight(severity) {
  return SEVERITY_WEIGHTS[(severity || 'medium').toLowerCase()] || 0.6;
}

export function addToScanHistory(ingredientText, analysis) {
  const user = getCurrentUser();
  if (!user) return;

  const entry = {
    id: analysis.scanId || Date.now(),
    date: new Date().toISOString(),
    ingredients: ingredientText ? ingredientText.substring(0, 300) : 'Barcode scan',
    allergens: analysis.allergens
      ? analysis.allergens.map((a) => ({ name: a.name, risk: a.risk, riskScore: a.riskScore || 0 }))
      : [],
    overallRisk: analysis.overallRiskScore || 0,
    decision:
      analysis.overallRiskScore > 0.7 ? 'UNSAFE' : analysis.overallRiskScore > 0.3 ? 'CAUTION' : 'SAFE',
    productSummary: analysis.productSummary || '',
    feedback: null
  };

  const history = user.scanHistory || [];
  if (!history.some(h => h.id === entry.id)) {
    history.unshift(entry);
    if (history.length > 50) history.length = 50;
    updateCurrentUser({ scanHistory: history });
  }
  return entry;
}

export function updateScanFeedback(scanId, feedback) {
  const user = getCurrentUser();
  if (!user) return;
  const history = user.scanHistory || [];
  const scan = history.find((h) => h.id === scanId);
  if (scan) {
    scan.feedback = feedback;
    updateCurrentUser({ scanHistory: history });
  }
}

export function getProfileContextForPrompt() {
  const p = getProfile();
  const parts = [];

  if (p.name) parts.push(`User's name: ${p.name}`);

  if (p.allergies && p.allergies.length > 0) {
    const allergyLines = p.allergies.map(
      (a) => `- ${a.allergen} (Severity: ${a.severity}, Weight: ${getSeverityWeight(a.severity)})`
    );
    parts.push(`Known allergies:\n${allergyLines.join('\n')}`);
  }

  if (p.customAllergens && p.customAllergens.length > 0) {
    parts.push(`Custom allergens: ${p.customAllergens.join(', ')}`);
  }

  parts.push(`Sensitivity level: ${p.sensitivityLevel || 'moderate'}`);
  parts.push(
    `Alert preference: ${p.alertPreference === 'soft_suggestion' ? 'Soft suggestion' : 'Strict warning'}`
  );

  if (p.dietPreferences && p.dietPreferences.length > 0) {
    parts.push(`Dietary restrictions: ${p.dietPreferences.join(', ')}`);
  }

  if (p.medicalConditions && p.medicalConditions.length > 0) {
    parts.push(`Medical conditions: ${p.medicalConditions.join(', ')}`);
  }

  const history = (p.scanHistory || []).slice(0, 5);
  if (history.length > 0) {
    const histLines = history.map((h) => {
      const date = new Date(h.date).toLocaleDateString();
      const risk = h.overallRisk ? ` (Risk: ${(h.overallRisk * 100).toFixed(0)}%)` : '';
      return `- ${date}: ${h.productSummary || h.ingredients.substring(0, 50)} → ${h.decision}${risk}`;
    });
    parts.push(`Recent scan history:\n${histLines.join('\n')}`);
  }

  return parts.length > 0 ? parts.join('\n') : 'No user profile configured.';
}

export function getScanHistory() {
  return getProfile().scanHistory || [];
}

export function clearScanHistory() {
  updateCurrentUser({ scanHistory: [] });
}

