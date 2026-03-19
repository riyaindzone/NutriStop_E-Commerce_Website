/**
 * NutriStop - Unified Shop Logic (v2.0)
 * Features: API Sync, Category Filtering, Sorting, Cart, Buy Now, Image Slider, and Wishlist
 */
const BACKEND_UPLOADS = "http://127.0.0.1:5000/uploads/";
const API_URL = 'http://127.0.0.1:5000/api'; 
const PLACEHOLDER = 'https://placehold.co/400x400?text=NutriStop';

let ALL_PRODUCTS = [];
let activeCategory = "all";
let sliderInterval = null;

// --- 1. AUTHENTICATION UI (Synced with Index Logic) ---
function updateAuthUI() {
    // Get user data and token from local storage
    const userJson = localStorage.getItem("nutristop_user");
    const token = localStorage.getItem("nutristop_token");
    
    // Get the HTML elements
    const loginLink = document.getElementById("login-link");
    const registerLink = document.getElementById("register-link");
    const userWrapper = document.getElementById("user-account-wrapper");
    const usernameDisplay = document.getElementById("username-display");

    if (token && userJson) {
        try {
            const userData = JSON.parse(userJson);
            // Use only the first name for the display (e.g., "Riya")
            const firstName = userData.name ? userData.name.split(' ')[0] : 'Account';

            // Show user menu, hide login/register
            if (loginLink) loginLink.style.display = "none";
            if (registerLink) registerLink.style.display = "none";
            if (userWrapper) userWrapper.style.display = "inline-block";
            if (usernameDisplay) usernameDisplay.textContent = firstName;
            
        } catch (e) {
            console.error("Error parsing user data:", e);
            clearAuth(); 
        }
    } else {
        // Logged out state: Show login/register, hide user menu
        if (loginLink) loginLink.style.display = "inline-flex";
        if (registerLink) registerLink.style.display = "inline-flex";
        if (userWrapper) userWrapper.style.display = "none";
    }
}

function clearAuth() {
    localStorage.removeItem("nutristop_token");
    localStorage.removeItem("nutristop_user");
    localStorage.removeItem("nutristop_user_name");
    window.location.href = 'index.html'; // Send back to home on logout
}

// Global click listener for Logout
document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'logout-link') {
        e.preventDefault();
        clearAuth();
    }
});

// --- 2. PRODUCT DATA ---
async function loadProducts() {
    try {
        const response = await fetch(`${API_URL}/products/`);
        const data = await response.json();

        // Add this inside loadProducts() before rendering
const token = localStorage.getItem("nutristop_token");
if (token) {
    const res = await fetch(`${API_URL}/wishlist`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
        const data = await res.json(); // Array of wishlist objects
        const ids = data.map(item => item.product_id.toString());
        localStorage.setItem('nutristop_wishlist', JSON.stringify(ids));
    }
}
        
        if (response.ok) {
            ALL_PRODUCTS = Array.isArray(data) ? data : (data.products || []);
            renderProducts(ALL_PRODUCTS);
        } else {
            console.error("Database error:", data.error);
        }
    } catch (error) {
        console.error("Could not connect to database:", error);
        const grid = document.getElementById("product-grid");
        if (grid) grid.innerHTML = `<p style="color:red; grid-column:1/-1; text-align:center;">Server connection failed.</p>`;
    }
}

// --- 3. RENDER ENGINE ---
function renderProducts(productsToDisplay) {
    const productGrid = document.getElementById("product-grid");
    const productCountEl = document.getElementById("product-count");

    if (!productGrid) return;

    if (productsToDisplay.length === 0) {
        productGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 50px;">
                                    <h3>No products found in this category.</h3>
                                 </div>`;
        if (productCountEl) productCountEl.textContent = "0";
        return;
    }

    // NEW: Get current wishlist from LocalStorage to check against
    const wishlist = JSON.parse(localStorage.getItem('nutristop_wishlist') || '[]');

    productGrid.innerHTML = productsToDisplay.map((product) => {
        // --- 1. DISCOUNT & PRICE LOGIC ---
        const hasDiscount = product.discount_price && parseFloat(product.discount_price) > parseFloat(product.price);
        
        const priceHTML = hasDiscount 
            ? `<div class="price-wrapper">
                <span class="original-price" style="text-decoration: line-through; color: #94a3b8; font-size: 0.85rem; margin-right: 5px;">₹${product.discount_price}</span>
                <span class="price" style="color: #dc2626; font-weight: bold;">₹${product.price}</span>
               </div>`
            : `<span class="price">₹${product.price}</span>`;

        const saleBadge = hasDiscount 
            ? `<span class="sale-badge" style="position: absolute; top: 10px; left: 10px; background: #dc2626; color: white; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; z-index: 5;">SALE</span>` 
            : "";

        // --- 2. IMAGE LOGIC (Sliding Gallery) ---
        let imageList = [];
        const mainImg = product.image_url || product.image;
        if (mainImg) imageList.push(mainImg);
        if (product.images) {
            try {
                const extra = typeof product.images === 'string' ? JSON.parse(product.images) : product.images;
                if (Array.isArray(extra)) {
                    const uniqueExtra = extra.filter(img => img !== mainImg);
                    imageList = [...imageList, ...uniqueExtra];
                }
            } catch (e) { console.warn("Gallery error:", e); }
        }
        if (imageList.length === 0) imageList = ['default.jpg'];

        const slidingImagesHTML = imageList.map((imgName, index) => {
            let src = (!imgName || imgName === 'default.jpg') ? PLACEHOLDER : 
                      (imgName.startsWith('http') ? imgName : `${BACKEND_UPLOADS}${imgName}`);
            return `<img src="${src}" class="product-card-img ${index === 0 ? 'active' : 'hidden'}" alt="${product.name}" onerror="this.src='${PLACEHOLDER}';">`;
        }).join("");

        // --- 3. WISHLIST CHECK ---
        const isLiked = wishlist.some(id => id.toString() === product.id.toString());

        return `
            <div class="product-card">
                <div class="product-image-container" style="position: relative;">
                    ${saleBadge}
                    <button class="wishlist-btn ${isLiked ? 'active' : ''}" 
                            onclick="toggleWishlist(${product.id}, this)" title="Save for later">
                        <i class="${isLiked ? 'fas' : 'far'} fa-heart" 
                           style="color: ${isLiked ? '#dc2626' : '#666'};"></i>
                    </button>

                    <a href="product.html?id=${product.id}">
                        ${slidingImagesHTML}
                    </a>
                </div>
                <div class="product-info">
                    <div class="product-category">${product.category || 'General'}</div>
                    <h3>${product.name}</h3>
                    <div class="product-price-row">
                        ${priceHTML}
                        <div class="qty-controls">
                            <button onclick="updateQty(${product.id}, -1)">−</button>
                            <input type="number" id="qty-${product.id}" value="1" readonly>
                            <button onclick="updateQty(${product.id}, 1)">+</button>
                        </div>
                    </div>
                    <div class="product-actions">
                        <button class="btn-add-cart" onclick="handleAddToCartClick(${product.id})">🛒 Add</button>
                        <button class="btn-buy-now" onclick="handleBuyNowClick(${product.id})">⚡ Buy Now</button>
                    </div>
                </div>
            </div>`;
    }).join("");

    if (productCountEl) productCountEl.textContent = productsToDisplay.length;
    startImageCycling();
}

// --- 4. IMAGE SLIDER LOGIC ---
function startImageCycling() {
    if (sliderInterval) clearInterval(sliderInterval);
    sliderInterval = setInterval(() => {
        const containers = document.querySelectorAll('.product-image-container');
        containers.forEach(container => {
            const images = container.querySelectorAll('.product-card-img');
            if (images.length <= 1) return;
            let currentIndex = Array.from(images).findIndex(img => img.classList.contains('active'));
            images[currentIndex].classList.remove('active');
            images[currentIndex].classList.add('hidden');
            let nextIndex = (currentIndex + 1) % images.length;
            images[nextIndex].classList.remove('hidden');
            images[nextIndex].classList.add('active');
        });
    }, 3000);
}

// --- 5. WISHLIST LOGIC (NEW) ---
window.toggleWishlist = async function(productId, btn) {
    const token = localStorage.getItem("nutristop_token");
    if (!token) {
        showNotification("Please login to save favorites!");
        return;
    }

    const icon = btn.querySelector('i');
    const isAdding = !btn.classList.contains('active'); 

    try {
        // Match the routes used in your index script
        const endpoint = isAdding ? '/wishlist/add' : `/wishlist/remove/${productId}`;
        const method = isAdding ? 'POST' : 'DELETE';
        
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: isAdding ? JSON.stringify({ product_id: productId }) : null
        });

        if (response.ok) {
            // Update UI State
            btn.classList.toggle('active');
            if (isAdding) {
                icon.classList.replace('far', 'fas');
                icon.style.color = '#dc2626';
                showNotification("Added to wishlist! ❤️");
            } else {
                icon.classList.replace('fas', 'far');
                icon.style.color = '#666';
                showNotification("Removed from wishlist");
            }
            
            // SYNC LOCAL STORAGE: This is what index.html looks at
            syncLocalWishlist(productId, isAdding);
        }
    } catch (error) {
        console.error("Wishlist Error:", error);
    }
};

// Helper function to keep localStorage updated
function syncLocalWishlist(productId, isAdding) {
    let localWishlist = JSON.parse(localStorage.getItem('nutristop_wishlist') || '[]');
    const pid = productId.toString();

    if (isAdding) {
        if (!localWishlist.includes(pid)) localWishlist.push(pid);
    } else {
        localWishlist = localWishlist.filter(id => id !== pid);
    }
    localStorage.setItem('nutristop_wishlist', JSON.stringify(localWishlist));
}

// --- 6. CART & BUY NOW ---
window.updateQty = (productId, change) => {
    const input = document.getElementById(`qty-${productId}`);
    if (input) {
        let val = parseInt(input.value) + change;
        input.value = val < 1 ? 1 : val;
    }
};

window.handleAddToCartClick = function(productId) {
    const qtyInput = document.getElementById(`qty-${productId}`);
    const product = ALL_PRODUCTS.find(p => p.id == productId);
    if (!product || !qtyInput) return;

    const quantity = parseInt(qtyInput.value);
    const cart = JSON.parse(localStorage.getItem("nutristop_cart") || "[]");
    const existing = cart.find(item => item.id === productId);

    if (existing) { 
        existing.quantity += quantity; 
    } else { 
        cart.push({ 
            id: product.id, 
            name: product.name, 
            price: product.price, 
            old_price: product.discount_price,
            image: product.image_url || product.image || 'default.jpg', 
            quantity: quantity 
        }); 
    }

    localStorage.setItem("nutristop_cart", JSON.stringify(cart));
    updateCartBadge();
    showNotification(`${quantity} ${product.name} added to cart!`);
};

window.handleBuyNowClick = function(productId) {
    const product = ALL_PRODUCTS.find(p => p.id == productId);
    const qtyInput = document.getElementById(`qty-${productId}`);
    if (!product) return;

    const quantity = qtyInput ? parseInt(qtyInput.value) : 1;
    const item = {
        id: product.id,
        name: product.name,
        price: product.price,
        old_price: product.discount_price,
        image: product.image_url || product.image || 'default.jpg',
        quantity: quantity
    };

    localStorage.setItem("nutristop_cart", JSON.stringify([item]));
    window.location.href = "checkout.html";
};

function updateCartBadge() {
    const cart = JSON.parse(localStorage.getItem("nutristop_cart") || "[]");
    const total = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll('.cart-count').forEach(el => {
        el.textContent = total;
    });
}

function showNotification(msg) {
    const existing = document.querySelector('.toast-notification');
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.className = "toast-notification";
    toast.style.cssText = `position: fixed; bottom: 20px; right: 20px; background: #166534; color: white; padding: 15px 25px; border-radius: 8px; z-index: 1000; box-shadow: 0 4px 12px rgba(0,0,0,0.2); font-weight: bold;`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// --- 7. INITIALIZATION ---
document.addEventListener("DOMContentLoaded", () => {
    updateAuthUI();
    updateCartBadge();
    loadProducts();

    document.querySelectorAll(".category-list a").forEach(link => {
    link.addEventListener("click", (e) => {
        e.preventDefault();
        
        // UI Updates
        document.querySelectorAll(".category-list a").forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        
        // Smooth scroll for mobile responsive bar
        link.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        
        // Data Updates
        activeCategory = link.getAttribute("data-category");
        applyFiltersAndSort();
    });
});

    const sortSelect = document.getElementById("sort-select");
    if (sortSelect) {
        sortSelect.addEventListener("change", applyFiltersAndSort);
    }

    function applyFiltersAndSort() {
    const sortBy = sortSelect ? sortSelect.value : "featured";
    
    // 1. Filter Logic
    let filtered = [...ALL_PRODUCTS];
    
    if (activeCategory !== "all" && activeCategory) {
        filtered = ALL_PRODUCTS.filter(p => {
            const prodCat = (p.category || "").trim().toLowerCase();
            const selectedCat = activeCategory.trim().toLowerCase();
            
            // Special Logic: If user clicks "Amla Candy", show all products containing "Candy"
            if (selectedCat === "amla candy") {
                return prodCat.includes("candy");
            }
            
            // Default: Exact match
            return prodCat === selectedCat;
        });
    }

    // 2. Sorting Logic
    if (sortBy === "price-asc") {
        filtered.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    } else if (sortBy === "price-desc") {
        filtered.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    }
    
    renderProducts(filtered);
}
});