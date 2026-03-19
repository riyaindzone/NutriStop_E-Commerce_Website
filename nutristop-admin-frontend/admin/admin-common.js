/**
 * NutriStop Admin - Common Utilities & Auth Guard
 * Handling: Session, Sidebar, and Global UI
 */

// ============================================
// 1. Admin Auth & Session Handling
// ============================================
function checkAuth() {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    // If no token or data, send back to admin login
    if (!token || !userData) {
        console.warn('No session found, redirecting to login...');
        window.location.href = '/admin'; 
        return false;
    }

    try {
        const user = JSON.parse(userData);
        
        // Verify admin status from the Flask backend payload
        if (user.is_admin !== true) {
            console.error('Access denied: User is not an admin');
            localStorage.clear();
            window.location.href = '/'; // Send non-admins to the public shop
            return false;
        }

        // Update UI with admin name if element exists
        const adminDisplay = document.getElementById('admin-name-display');
        if (adminDisplay) adminDisplay.textContent = user.name || 'Admin';
        
        return true;
    } catch (e) {
        console.error('Session parsing error:', e);
        localStorage.clear();
        window.location.href = '/admin';
        return false;
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/admin';
}

// ============================================
// 2. Sidebar & Responsive UI Handling
// ============================================
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('mainContent');

    if (!sidebar) return;

    // Mobile Logic: Toggle 'open' class
    if (window.innerWidth <= 1024) {
        sidebar.classList.toggle('open');
    } 
    // Desktop Logic: Toggle 'closed' for sidebar and 'expanded' for content
    else {
        sidebar.classList.toggle('closed');
        if (mainContent) {
            mainContent.classList.toggle('expanded');
        }
    }
}

// ============================================
// 3. Initialization & Event Listeners
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    // A. Check Auth Status (Except on the login page itself)
    if (!window.location.pathname.endsWith('login.html') && window.location.pathname !== '/admin') {
        checkAuth();
    }

    // B. Sidebar Menu Toggle
    const menuBtn = document.getElementById('menuBtn');
    if (menuBtn) {
        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleSidebar();
        });
    }

    // C. Global Logout Handler
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (confirm('Are you sure you want to logout from the Admin Panel?')) {
                logout();
            }
        });
    }

    // D. Auto-close Mobile Sidebar when clicking outside
    document.addEventListener('click', (e) => {
        const sidebar = document.getElementById('sidebar');
        const menuBtn = document.getElementById('menuBtn');
        
        if (window.innerWidth <= 1024 && sidebar && sidebar.classList.contains('open')) {
            if (!sidebar.contains(e.target) && !menuBtn.contains(e.target)) {
                sidebar.classList.remove('open');
            }
        }
    });

    // E. Keep active link highlighted based on URL
    const currentPath = window.location.pathname;
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        if (item.getAttribute('href') && currentPath.includes(item.getAttribute('href'))) {
            item.classList.add('active');
        }
    });
});

// Attach to window so HTML 'onclick' can find it
window.toggleSidebar = toggleSidebar;
window.logout = logout;