// config.js - Shared configuration for NutriStop Frontends

const CONFIG = {
    // The logo path that Flask serves
    LOGO_URL: '/assets/logo.jpeg',
    
    // Dynamically set the base URL to match your Flask server
    API_BASE_URL: 'http://127.0.0.1:5000/api',
    
    // Shorthand used in your login page scripts
    API_URL: 'http://127.0.0.1:5000/api', 
    
    // Separate keys for Admin and User
    TOKEN_KEY: window.location.pathname.includes('/admin') ? 'admin_token' : 'user_token',
    USER_KEY: window.location.pathname.includes('/admin') ? 'admin_data' : 'user_data'
};

/**
 * Get the appropriate token from localStorage
 */
function getToken() {
    return localStorage.getItem(CONFIG.TOKEN_KEY);
}

/**
 * Returns standard headers with the Bearer token for protected routes
 */
function getAuthHeaders() {
    const token = getToken();
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
}

/**
 * Centralized response handler for fetch requests
 * Automatically handles JSON parsing and error throwing
 */
async function handleResponse(response) {
    let data;
    try {
        data = await response.json();
    } catch (e) {
        data = { error: 'Failed to parse server response' };
    }

    if (!response.ok) {
        // If the token is invalid (401), we might want to force a logout
        if (response.status === 401) {
            console.warn("Session expired or unauthorized. Clearing local storage.");
            localStorage.removeItem(CONFIG.TOKEN_KEY);
            localStorage.removeItem(CONFIG.USER_KEY);
        }
        throw new Error(data.error || data.message || 'Something went wrong');
    }
    
    return data;
}

/**
 * Helper to get the logged-in user's info
 */
function getUserInfo() {
    const user = localStorage.getItem(CONFIG.USER_KEY);
    return user ? JSON.parse(user) : null;
}