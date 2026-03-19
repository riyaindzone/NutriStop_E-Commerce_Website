/**
 * NutriStop - Unified Frontend Logic
 * Features: Auth, Cart, Independent Hero Slider, Testimonials, and Wishlist
 */
const BACKEND_UPLOADS = "http://127.0.0.1:5000/uploads/";
const API_URL = 'http://127.0.0.1:5000/api';
const PLACEHOLDER = 'https://placehold.co/400x400?text=NutriStop';

let ACTIVE_PRODUCTS = [];

// ===== 1. DATA SYNC & INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
    // 1. Always check for mobile menu (exists on all pages)
    initMobileMenu(); 
    updateAuthUI();
    updateCartCount();

    // 2. Page-Specific Logic: Only run if on Home or Shop pages
    const isStorePage = document.getElementById('bestsellers-grid') || 
                        document.getElementById('home-offers-grid');

    if (isStorePage) {
        initHeroSlider(); 
        loadDynamicContent(); 
        fetchUserWishlist();
    }
});

async function loadDynamicContent() {
    try {
        const [prodRes, offerRes] = await Promise.all([
            fetch(`${API_URL}/products/`),
            fetch(`${API_URL}/settings/offers`).catch(() => null) 
        ]);

        const prodData = await prodRes.json();
        
        if (prodRes.ok) {
            ACTIVE_PRODUCTS = Array.isArray(prodData) ? prodData : (prodData.products || []);
            renderAllGrids();
        }

        if (offerRes && offerRes.ok) {
            const offerData = await offerRes.json();
            renderOfferSection(offerData);
        }

    } catch (error) {
        console.error("Initialization failed:", error);
    }
    
    initTestimonialSlider();
}

// ===== 2. LOWER OFFER SECTION LOGIC =====
function renderOfferSection(offers) {
    const offerSection = document.getElementById('home-offers-grid');
    if (!offerSection || !offers || offers.length === 0) return;

    offerSection.innerHTML = offers.map(o => {
        // Build correct image path
        const imgSrc = o.image_url.startsWith('http') ? o.image_url : `${BACKEND_UPLOADS}${o.image_url}`;
        
        return `
            <div class="offer-card" style="background: linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.5)), url('${imgSrc}') center/cover no-repeat;">
                <div class="offer-card-content">
                    <span class="offer-badge">${o.badge_text || 'Special Deal'}</span>
                    <h3>${o.title}</h3>
                    <p>${o.description}</p>
                    <a href="shop.html?category=${o.category_slug}" class="offer-link">Shop Collection →</a>
                </div>
            </div>
        `;
    }).join('');
}

// ===== 3. PRODUCT RENDERING (FIXED) =====
function renderAllGrids() {
    // Helper to handle 1, "1", true, "true"
    const isTrue = (val) => val === true || val === 1 || val === "1" || val === "true";

    // 1. Filter and Render Best Sellers
    const bestSellers = ACTIVE_PRODUCTS.filter(p => isTrue(p.is_bestseller));
    const bsSection = document.getElementById('bestsellers-section');
    
    if (bestSellers.length > 0) {
        if (bsSection) bsSection.style.display = 'block';
        renderGrid(bestSellers, 'bestsellers-grid');
    } else {
        if (bsSection) bsSection.style.display = 'none';
    }

    // 2. Filter and Render New Arrivals
    const newArrivals = ACTIVE_PRODUCTS.filter(p => isTrue(p.is_new_arrival));
    const naSection = document.getElementById('new-arrivals-section');
    
    if (newArrivals.length > 0) {
        if (naSection) naSection.style.display = 'block';
        renderGrid(newArrivals, 'new-arrivals-grid');
    } else {
        if (naSection) naSection.style.display = 'none';
    }
}

function renderGrid(products, elementId) {
    const grid = document.getElementById(elementId);
    if (!grid) return;

    const wishlist = JSON.parse(localStorage.getItem('nutristop_wishlist') || '[]');

    grid.innerHTML = products.map(p => {
        const isLiked = wishlist.some(id => id.toString() === p.id.toString());
        
        // --- FIX: Build the correct Image URL ---
        const rawFilename = p.image_url || p.image;
        let displayImage = PLACEHOLDER;

        if (rawFilename) {
            if (rawFilename.startsWith('http')) {
                displayImage = rawFilename;
            } else {
                // Remove 'uploads/' from the start if the DB already has it
                const cleanFilename = rawFilename.replace(/^uploads\//, '');
                displayImage = `${BACKEND_UPLOADS}${cleanFilename}`;
            }
        }

        return `
        <div class="product-card card">
            <div class="product-image-container" style="position: relative;">
                <button class="wishlist-btn ${isLiked ? 'active' : ''}" 
                        onclick="toggleWishlist(${p.id}, this)" 
                        style="position: absolute; top: 10px; right: 10px; z-index: 5; background: rgba(255,255,255,0.9); border-radius: 50%; border: none; width: 32px; height: 32px; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">
                    <i class="${isLiked ? 'fas' : 'far'} fa-heart" style="color: ${isLiked ? '#dc2626' : '#666'}; font-size: 16px;"></i>
                </button>

               ${p.discount_price && parseFloat(p.discount_price) > parseFloat(p.price) ? `
    <div style="position: absolute; top: 10px; left: 10px; background: #dc2626; color: white; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; z-index: 5; text-transform: uppercase;">
        Save ₹${Math.abs(parseFloat(p.discount_price) - parseFloat(p.price)).toFixed(0)}
    </div>
` : ''}

                <a href="product.html?id=${p.id}">
                    <img src="${displayImage}" class="product-img" alt="${p.name}" 
                         style="width: 100%; height: 200px; object-fit: contain; background: white;"
                         onerror="this.onerror=null;this.src='${PLACEHOLDER}';">
                </a>
            </div>
            <div class="product-info">
                <h3>${p.name}</h3>
                <div class="price-container" style="margin: 5px 0 10px 0;">
    ${p.discount_price && parseFloat(p.discount_price) > parseFloat(p.price) ? `
        <span class="old-price" style="text-decoration: line-through; color: #94a3b8; font-size: 0.85rem; margin-right: 8px;">₹${p.discount_price}</span>
        <span class="price-tag" style="color: #dc2626; font-weight: 700; font-size: 1.1rem;">₹${p.price}</span>
    ` : `
        <span class="price-tag" style="font-weight: 700; font-size: 1.1rem;">₹${p.price}</span>
    `}
</div>
                <div class="product-actions">
                    <button class="btn-add-cart" onclick="addToCart(${p.id})">🛒 Add</button>
                    <button class="btn-buy-now" onclick="buyNow(${p.id})">⚡ Buy Now</button>
                </div>
            </div>
        </div>
    `}).join('');
}

// ===== 4. WISHLIST LOGIC (FIXED) =====
window.toggleWishlist = async function(productId, btn) {
    const token = localStorage.getItem('nutristop_token');
    
    if (!token) {
        alert("Please login to add items to your wishlist!");
        window.location.href = 'login.html';
        return;
    }

    const icon = btn.querySelector('i');
    const isAdding = icon.classList.contains('far'); 

    try {
        // FIXED: Removed the extra "/api" from the strings below
        const endpoint = isAdding ? '/wishlist/add' : `/wishlist/remove/${productId}`;
        const method = isAdding ? 'POST' : 'DELETE';
        const body = isAdding ? JSON.stringify({ product_id: productId }) : null;

        // API_URL is 'http://127.0.0.1:5000/api', so this becomes .../api/wishlist/add
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: body
        });

        if (response.ok) {
            if (isAdding) {
                icon.classList.replace('far', 'fas');
                icon.style.color = '#dc2626';
                showNotification("Added to wishlist! ❤️");
            } else {
                icon.classList.replace('fas', 'far');
                icon.style.color = '#666';
                showNotification("Removed from wishlist");
            }
            syncLocalWishlist(productId, isAdding);
        } else {
            const errorData = await response.json();
            alert(errorData.message || "Failed to update wishlist");
        }
    } catch (error) {
        console.error("Wishlist sync error:", error);
    }
};

function syncLocalWishlist(productId, isAdding) {
    let localWishlist = JSON.parse(localStorage.getItem('nutristop_wishlist') || '[]');
    const pid = productId.toString(); // Force string for consistency

    if (isAdding) {
        if (!localWishlist.includes(pid)) {
            localWishlist.push(pid);
        }
    } else {
        localWishlist = localWishlist.filter(id => id.toString() !== pid);
    }
    localStorage.setItem('nutristop_wishlist', JSON.stringify(localWishlist));
}

// ===== 5. HERO SLIDER LOGIC =====
function initHeroSlider() {
    const slides = document.querySelectorAll('.hero-banner');
    const dotsContainer = document.getElementById('hero-banner-dots');
    let currentSlide = 0;
    
    if (slides.length === 0 || !dotsContainer) return;

    dotsContainer.innerHTML = '';
    slides.forEach((_, i) => {
        const dot = document.createElement('span');
        if (i === 0) dot.classList.add('active');
        dot.onclick = () => {
            slides[currentSlide].classList.remove('active');
            dotsContainer.children[currentSlide].classList.remove('active');
            currentSlide = i;
            slides[currentSlide].classList.add('active');
            dotsContainer.children[currentSlide].classList.add('active');
        };
        dotsContainer.appendChild(dot);
    });

    setInterval(() => {
        if (slides.length < 2) return;
        slides[currentSlide].classList.remove('active');
        dotsContainer.children[currentSlide].classList.remove('active');
        currentSlide = (currentSlide + 1) % slides.length;
        slides[currentSlide].classList.add('active');
        dotsContainer.children[currentSlide].classList.add('active');
    }, 5000);
}

// ===== 6. CART & AUTH (UPDATED KEYS) =====
window.addToCart = function(productId) {
    const product = ACTIVE_PRODUCTS.find(p => p.id == productId);
    if (!product) return;
    const cart = getCart();
    const existing = cart.find(item => item.id === product.id);
    
    // Use only the filename for storage
    const imgFilename = product.image_url || product.image || 'default.jpg';

    if (existing) { 
        existing.quantity += 1; 
    } else { 
        cart.push({ 
            id: product.id, 
            name: product.name, 
            price: product.price, 
            old_price: product.discount_price,
            image: imgFilename, 
            quantity: 1 
        }); 
    }
    saveCart(cart);
    showNotification(`🛒 ${product.name} added to cart!`);
};

window.buyNow = function(productId) {
    const product = ACTIVE_PRODUCTS.find(p => p.id == productId);
    if (!product) return;
    
    const imgFilename = product.image_url || product.image || 'default.jpg';

    const item = { 
        id: product.id, 
        name: product.name, 
        price: product.price, 
        old_price: product.discount_price,
        image: imgFilename, 
        quantity: 1 
    };
    localStorage.setItem('nutristop_cart', JSON.stringify([item]));
    window.location.href = "checkout.html";
};

function getCart() { return JSON.parse(localStorage.getItem('nutristop_cart') || '[]'); }
function saveCart(cart) { localStorage.setItem('nutristop_cart', JSON.stringify(cart)); updateCartCount(); }

function updateCartCount() {
    const cart = getCart();
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const counter = document.getElementById('cart-counter') || document.querySelector('.cart-count');
    
    if (counter) {
        counter.textContent = totalItems;
        // CHANGE: Always show it, even if totalItems is 0
        counter.style.display = 'inline-block'; 
    }
}

// UPDATED: Corrected logic to fetch name from user object
function updateAuthUI() {
    const userJson = localStorage.getItem("nutristop_user");
    const token = localStorage.getItem("nutristop_token");
    
    const loginLink = document.getElementById("login-link");
    const registerLink = document.getElementById("register-link");
    const userWrapper = document.getElementById("user-account-wrapper");
    const usernameDisplay = document.getElementById("username-display");

    if (token && userJson) {
        try {
            const userData = JSON.parse(userJson);
            const firstName = userData.name ? userData.name.split(' ')[0] : 'Account';

            // 1. Hide Login and Register
            if (loginLink) loginLink.style.setProperty('display', 'none', 'important');
            if (registerLink) registerLink.style.setProperty('display', 'none', 'important');
            
            // 2. Show User Menu
            if (userWrapper) {
                userWrapper.style.setProperty('display', 'inline-block', 'important');
                if (usernameDisplay) usernameDisplay.textContent = firstName;
            }
            
        } catch (e) {
            console.error("Error parsing user data:", e);
            clearAuth(); 
        }
    } else {
        // Logged out state
        if (loginLink) loginLink.style.display = "inline-flex";
        if (registerLink) registerLink.style.display = "inline-flex";
        if (userWrapper) userWrapper.style.display = "none";
    }
}

function showNotification(msg) {
    const note = document.createElement('div');
    note.style.cssText = `position: fixed; bottom: 20px; right: 20px; background: #166534; color: white; padding: 15px 25px; border-radius: 8px; z-index: 2000; font-weight: bold; box-shadow: 0 4px 12px rgba(0,0,0,0.15); transition: opacity 0.5s;`;
    note.textContent = msg;
    document.body.appendChild(note);
    setTimeout(() => {
        note.style.opacity = '0';
        setTimeout(() => note.remove(), 500);
    }, 3000);
}

function initTestimonialSlider() {
    const inner = document.getElementById('testimonial-inner');
    const prev = document.getElementById('slider-prev');
    const next = document.getElementById('slider-next');
    let index = 0;
    if (!inner) return;
    const updateSlide = () => {
        const slides = document.querySelectorAll('.testimonial-slide');
        if (slides.length === 0) return;
        if (index >= slides.length) index = 0;
        if (index < 0) index = slides.length - 1;
        inner.style.transform = `translateX(-${index * 100}%)`;
    };
    next?.addEventListener('click', () => { index++; updateSlide(); });
    prev?.addEventListener('click', () => { index--; updateSlide(); });
}

function clearAuth() {
    localStorage.removeItem('nutristop_token');
    localStorage.removeItem('nutristop_user');
    localStorage.removeItem('nutristop_wishlist');
    updateAuthUI();
}

// Global Event listener for Logout
document.addEventListener('click', function(e) {
    if (e.target && (e.target.id === 'logout-link' || e.target.closest('#logout-link'))) {
        e.preventDefault();
        // Clear all possible keys
        localStorage.removeItem('nutristop_token');
        localStorage.removeItem('nutristop_user');
        localStorage.removeItem('nutristop_cart'); // Optional: Clear cart on logout
        alert("Logged out successfully!");
        window.location.href = 'index.html'; 
    }
});

// Automatically refresh grids if localStorage changes in another tab
window.addEventListener('storage', (e) => {
    if (e.key === 'nutristop_wishlist') {
        renderAllGrids();
    }
}); 

// ===== 8. RESPONSIVE MENU LOGIC (NEW SECTION) =====
function initMobileMenu() {
    const menuToggle = document.getElementById('menu-toggle');
    const mainNav = document.getElementById('main-nav');
    const mobileAuthPlaceholder = document.getElementById('mobile-auth-placeholder');

    if (!menuToggle || !mainNav) return;

    // Toggle Menu on Click
    menuToggle.addEventListener('click', () => {
        mainNav.classList.toggle('active');
        
        // Change icon between Bars and X
        const icon = menuToggle.querySelector('i');
        if (icon) {
            icon.classList.toggle('fa-bars');
            icon.classList.toggle('fa-times');
        }
    });

    // Populate the Mobile-Specific Auth Links
    const token = localStorage.getItem('nutristop_token');
    const userJson = localStorage.getItem("nutristop_user");

    if (mobileAuthPlaceholder) {
        if (token && userJson) {
            const userData = JSON.parse(userJson);
            const firstName = userData.name ? userData.name.split(' ')[0] : 'Account';
            mobileAuthPlaceholder.innerHTML = `
                <a href="profile.html">👤 ${firstName}'s Profile</a>
                <a href="wishlist.html">❤️ Wishlist</a>
                <a href="my-orders.html">📦 My Orders</a>
                <a href="#" id="logout-link" class="logout-text">🚪 Logout</a>
            `;
        } else {
            mobileAuthPlaceholder.innerHTML = `
                <a href="login.html">👤 Login</a>
                <a href="register.html">👤 Register</a>
            `;
        }
    }

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
        if (!mainNav.contains(e.target) && !menuToggle.contains(e.target)) {
            mainNav.classList.remove('active');
            const icon = menuToggle.querySelector('i');
            if (icon) {
                icon.classList.add('fa-bars');
                icon.classList.remove('fa-times');
            }
        }
    });
}

async function fetchUserWishlist() {
    const token = localStorage.getItem('nutristop_token');
    if (!token) return;
    try {
        const response = await fetch(`${API_URL}/wishlist/`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
            const data = await response.json();
            const ids = data.map(item => item.product_id.toString());
            localStorage.setItem('nutristop_wishlist', JSON.stringify(ids));
            renderAllGrids(); // Refresh the hearts
        }
    } catch (err) { console.error("Wishlist sync failed", err); }
}