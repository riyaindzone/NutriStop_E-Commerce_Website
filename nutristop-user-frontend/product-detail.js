document.addEventListener("DOMContentLoaded", async () => {
    const API_BASE_URL = "http://127.0.0.1:5000/api";
    const BACKEND_UPLOADS = "http://127.0.0.1:5000/uploads/";
    const PLACEHOLDER = 'https://placehold.co/400x400?text=NutriStop';
    
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id');
    const token = localStorage.getItem("nutristop_token");

    // Initialize UI
    updateProductPageAuth();
    updateCartBadge();

    if (!productId) return;

    try {
        const response = await fetch(`${API_BASE_URL}/products/${productId}`);
        if (!response.ok) throw new Error("Product not found");
        const product = await response.json();

        // 1. DATA CALCULATION
        const hasDiscount = product.discount_price && parseFloat(product.discount_price) > parseFloat(product.price);

        // 2. IMAGE & SALE BADGE
        const slider = document.getElementById('slider');
        if (slider) {
            slider.innerHTML = ''; 
            const rawImg = product.image_url || product.image;
            const mainImgSrc = (rawImg && !rawImg.startsWith('http')) ? `${BACKEND_UPLOADS}${rawImg}` : (rawImg || PLACEHOLDER);

            const imgEl = document.createElement('img');
            imgEl.src = mainImgSrc;
            imgEl.alt = product.name;
            imgEl.id = "slide-1";
            imgEl.onerror = () => imgEl.src = PLACEHOLDER;
            slider.appendChild(imgEl);

            if (hasDiscount) {
                const badge = document.createElement('div');
                badge.textContent = 'SALE';
                badge.style.cssText = `position:absolute; top:20px; left:20px; background:#dc2626; color:white; padding:5px 15px; border-radius:5px; font-weight:bold; z-index:10;`;
                slider.parentElement.style.position = 'relative';
                slider.parentElement.appendChild(badge);
            }
        }

        // 3. TEXT & PRICE (Strikethrough)
        document.getElementById('product-name').textContent = product.name;
        const priceEl = document.getElementById('product-price');
        if (hasDiscount) {
            priceEl.innerHTML = `
                <span style="text-decoration: line-through; color: #94a3b8; font-size: 1.2rem; margin-right: 10px;">₹${product.discount_price}</span>
                <span style="color: #dc2626;">₹${product.price}</span>
                <div style="font-size: 0.9rem; color: #16a34a; margin-top: 5px;">Save ₹${(parseFloat(product.discount_price) - parseFloat(product.price)).toFixed(0)}</div>`;
        } else {
            priceEl.textContent = `₹${product.price}`;
        }
        document.getElementById('product-short-desc').textContent = product.description || "";

        // 4. TABBED CONTENT (Ingredients, Benefits, etc.)
        const fillTab = (contentId, data) => {
            const el = document.getElementById(contentId);
            if (el) {
                if (data && data !== "null") {
                    el.innerHTML = data.replace(/\r\n/g, '<br>').replace(/\n/g, '<br>');
                } else {
                    el.innerHTML = "Not specified.";
                }
            }
        };

        fillTab('ingredients-content', product.ingredients);
        fillTab('benefits-content', product.benefits);
        fillTab('howToUse-content', product.how_to_use);
        fillTab('storage-content', product.how_to_use);

        // 5. TAB SWITCHING LOGIC
        const tabs = document.querySelectorAll('.tab-btn');
        const contents = document.querySelectorAll('.tab-content');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetId = tab.id.replace('-btn', '-content');
                tabs.forEach(t => t.classList.remove('active'));
                contents.forEach(c => c.style.display = 'none');
                
                tab.classList.add('active');
                document.getElementById(targetId).style.display = 'block';
            });
        });
        // Default click first tab
        if(tabs[0]) tabs[0].click();

        // 6. WISHLIST CHECK
        if (token) checkWishlistStatus(productId);

        // 7. BUTTONS
        const qtyInput = document.getElementById('qty-input');
        document.getElementById('qty-plus').onclick = () => qtyInput.value = parseInt(qtyInput.value) + 1;
        document.getElementById('qty-minus').onclick = () => {
            if (parseInt(qtyInput.value) > 1) qtyInput.value = parseInt(qtyInput.value) - 1;
        };

        document.getElementById('main-add-to-cart').onclick = () => addToCartLocal(product, parseInt(qtyInput.value));
        document.getElementById('main-wishlist-btn').onclick = function() {
            if (!token) { alert("Please login!"); return; }
            toggleWishlistDetail(productId, this);
        };

    } catch (error) { console.error("Error:", error); }

    // --- HELPER FUNCTIONS ---

    function syncWishlistLocal(pId, isAdding) {
        let list = JSON.parse(localStorage.getItem('nutristop_wishlist') || '[]');
        pId = pId.toString();
        if (isAdding) { if (!list.includes(pId)) list.push(pId); }
        else { list = list.filter(id => id !== pId); }
        localStorage.setItem('nutristop_wishlist', JSON.stringify(list));
    }

    async function toggleWishlistDetail(pId, btn) {
        const isActive = btn.classList.contains('active');
        const method = isActive ? 'DELETE' : 'POST';
        const url = isActive ? `${API_BASE_URL}/wishlist/remove/${pId}` : `${API_BASE_URL}/wishlist/add`;

        try {
            const res = await fetch(url, {
                method: method,
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: !isActive ? JSON.stringify({ product_id: pId }) : null
            });
            if (res.ok) {
                btn.classList.toggle('active');
                const icon = btn.querySelector('i');
                icon.classList.toggle('fas'); icon.classList.toggle('far');
                btn.style.color = btn.classList.contains('active') ? "#dc2626" : "#388E3C";
                syncWishlistLocal(pId, !isActive); // Sync with other pages
            }
        } catch (e) { console.error(e); }
    }

    async function checkWishlistStatus(pId) {
        const res = await fetch(`${API_BASE_URL}/wishlist/`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.wishlist || []);
        if (list.some(item => item.product_id == pId)) {
            const btn = document.getElementById('main-wishlist-btn');
            btn.classList.add('active');
            btn.querySelector('i').classList.replace('far', 'fas');
            btn.style.color = "#dc2626";
        }
    }

    function addToCartLocal(product, qty) {
        let cart = JSON.parse(localStorage.getItem("nutristop_cart") || "[]");
        const existing = cart.find(item => item.id == product.id);
        if (existing) existing.quantity += qty;
        else cart.push({ id: product.id, name: product.name, price: product.price, image: product.image, quantity: qty });
        localStorage.setItem("nutristop_cart", JSON.stringify(cart));
        updateCartBadge();
        alert("Added to cart!");
    }

    function updateCartBadge() {
        const cart = JSON.parse(localStorage.getItem("nutristop_cart") || "[]");
        const total = cart.reduce((sum, item) => sum + item.quantity, 0);
        document.querySelectorAll('.cart-count').forEach(el => el.textContent = total);
    }

    function updateProductPageAuth() {
        const userJson = localStorage.getItem("nutristop_user");
        if (token && userJson) {
            const userData = JSON.parse(userJson);
            document.getElementById("login-link").style.display = "none";
            document.getElementById("user-account-wrapper").style.display = "inline-block";
            document.getElementById("username-display").textContent = userData.name.split(' ')[0];
        }
    }
});