// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';

// Helper function to get token from localStorage
function getToken() {
    return localStorage.getItem('token');
}

// Helper function to get headers with auth token
function getAuthHeaders() {
    const token = getToken();
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
}

// Helper function to handle API responses
async function handleResponse(response) {
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
    }
    
    return data;
}

// Check if user is logged in
function isLoggedIn() {
    return !!getToken();
}

// Get current user info
function getCurrentUser() {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
}