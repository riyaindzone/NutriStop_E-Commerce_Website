/**
 * Admin Authentication Guard
 * This script ensures the user is logged in and has admin privileges.
 */

function checkAuth() {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    const currentPage = window.location.pathname;

    // 1. If we are ALREADY on the login page, don't run the guard
    // This prevents the "kick back" loop
    if (currentPage.includes("login.html") || currentPage.includes("register.html")) {
        return; 
    }

    if (!token || !userStr) {
        window.location.replace("/admin/login.html");
        return;
    }

    try {
        const user = JSON.parse(userStr);
        // The console showed is_admin: true (boolean), so this check is perfect:
        if (user.is_admin !== true) {
            console.error("Not an admin");
            window.location.replace("/admin/login.html");
        }
    } catch (e) {
        window.location.replace("/admin/login.html");
    }
}

checkAuth();
function handleAuthFailure() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    // Using "/" because app.py serves login.html at the root URL
    window.location.replace("/"); 
}

/**
 * Logout Function
 */
function logout() {
    localStorage.clear();
    window.location.replace("/");
}

// Execute check immediately upon script load
checkAuth();

// Make logout available globally for the sidebar button
window.logout = logout;