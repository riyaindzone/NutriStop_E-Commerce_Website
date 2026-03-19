// --- 1. Configuration & Global State ---
const API_BASE_URL = "http://127.0.0.1:5000/api";
const SHIPPING_THRESHOLD = 500;
const SHIPPING_COST = 50;
const TAX_RATE = 0.05;

let appliedCoupon = null;
let USER_ADDRESSES = []; 

// --- 2. Initialization ---
document.addEventListener("DOMContentLoaded", async () => {
    // Mobile Menu Setup
    initMobileMenu();
    
    // Checkout Setup
    renderOrderSummary();
    await fetchUserProfile();
});

// --- 3. Navigation Features ---

function initMobileMenu() {
    const menuToggle = document.getElementById('menu-toggle');
    const mainNav = document.getElementById('main-nav');

    if (menuToggle && mainNav) {
        menuToggle.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevents immediate closing from the document listener
            mainNav.classList.toggle('active');
            menuToggle.classList.toggle('active');
        });

        // Close menu if user clicks outside of it
        document.addEventListener('click', (e) => {
            if (mainNav.classList.contains('active') && 
                !mainNav.contains(e.target) && 
                !menuToggle.contains(e.target)) {
                mainNav.classList.remove('active');
                menuToggle.classList.remove('active');
            }
        });

        // Close menu when a link is clicked (useful for single-page feel)
        mainNav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                mainNav.classList.remove('active');
                menuToggle.classList.remove('active');
            });
        });
    }
}

// --- 4. User & Address Features ---

async function fetchUserProfile() {
    const token = localStorage.getItem("nutristop_token") || localStorage.getItem("token");
    if (!token) return;

    try {
        // Change /user/profile to /auth/user/profile
        const res = await fetch(`${API_BASE_URL}/auth/user/profile`, { 
            headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await res.json();

        if (res.ok) {
            // Fill basic info
            if(document.getElementById("firstname")) document.getElementById("firstname").value = data.name || "";
            if(document.getElementById("email")) document.getElementById("email").value = data.email || "";
            if(document.getElementById("delivery-phone")) document.getElementById("delivery-phone").value = data.phone || "";

            // Handle Addresses
            if (data.addresses && data.addresses.length > 0) {
                USER_ADDRESSES = data.addresses; 
                renderAddressOptions(); // This makes the dropdown visible
            }
        }
    } catch (err) {
        console.error("Profile fetch error:", err);
    }
}

function renderAddressOptions() {
    const container = document.getElementById("saved-address-container");
    const select = document.getElementById("saved-address-select");
    
    if (Array.isArray(USER_ADDRESSES) && USER_ADDRESSES.length > 0) {
        container.style.display = "block";
        select.innerHTML = '<option value="new">-- Use a different address --</option>';

        USER_ADDRESSES.forEach((addr, index) => {
            const opt = document.createElement("option");
            opt.value = index;
            let labelText = addr.label || "Saved Address";
            let streetText = addr.street || "";
            opt.textContent = `📍 ${labelText} - ${streetText.substring(0, 20)}...`;
            select.appendChild(opt);
        });
    } else {
        container.style.display = "none";
    }
}

function handleAddressSelect() {
    const val = document.getElementById("saved-address-select").value;
    const saveCheckbox = document.getElementById("save-address-checkbox");
    const labelField = document.getElementById("address-label");

    if (val === "new") {
        document.getElementById("address").value = "";
        document.getElementById("city").value = "";
        document.getElementById("zip").value = "";
        labelField.value = "";
        saveCheckbox.disabled = false;
        saveCheckbox.parentElement.style.opacity = "1";
    } else {
        const addr = USER_ADDRESSES[val];
        document.getElementById("address").value = addr.street || "";
        document.getElementById("city").value = addr.city || "";
        document.getElementById("zip").value = addr.pincode || "";
        labelField.value = addr.label || "";
        
        // --- FIX: Allow user to re-save if they want to modify it ---
        saveCheckbox.checked = false; // Start unchecked
        saveCheckbox.disabled = false; // ENABLE IT
        saveCheckbox.parentElement.style.opacity = "1";
    }
}

async function deleteSelectedAddress() {
    const selectEl = document.getElementById("saved-address-select");
    const val = selectEl.value;
    
    // Check if a valid address is selected
    if (val === "new") return alert("Please select a saved address to delete.");

    const addr = USER_ADDRESSES[val];
    if (!addr || !addr.id) return alert("Invalid address selection.");

    // IMPORTANT: Use the correct token key "nutristop_token"
    const token = localStorage.getItem("nutristop_token");

    if (confirm(`Are you sure you want to delete the address "${addr.label}"?`)) {
        try {
            const res = await fetch(`${API_BASE_URL}/user/addresses/${addr.id}`, {
                method: 'DELETE',
                headers: { 
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            });

            if (res.ok) {
                alert("Address deleted successfully.");
                
                // Clear the form fields
                selectEl.value = "new";
                handleAddressSelect();
                
                // Refresh the list from the server
                await fetchUserProfile(); 
            } else {
                const errorData = await res.json();
                alert("Failed to delete: " + (errorData.message || "Server error"));
            }
        } catch (err) {
            console.error("Delete error:", err);
            alert("Network error. Could not delete address.");
        }
    }
}
// --- 5. Checkout Logic ---

async function submitOrder() {
    const form = document.getElementById("checkout-form");
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const cart = getCart();
    const totals = calculateTotals(cart);
    const token = localStorage.getItem("nutristop_token") || localStorage.getItem("token");

    if (!token) return alert("Please login again.");

    const btn = document.querySelector(".place-order-btn");
    btn.disabled = true;
    btn.innerHTML = "Processing...";

    const orderData = {
    total_price: totals.total,
    savings: totals.discount || 0,
    email: document.getElementById("email").value,
    customer_name: document.getElementById("firstname").value,
    address: document.getElementById("address").value,
    city: document.getElementById("city").value,
    pincode: document.getElementById("zip").value,
    phone: document.getElementById("delivery-phone").value, 
    label: document.getElementById("address-label").value || "Home",
    save_address: document.getElementById("save-address-checkbox").checked,
    coupon_used: appliedCoupon ? appliedCoupon.code : null,
    payment_method: "COD",
    items: cart.map(item => ({
        id: item.id,
        quantity: item.quantity,
        price: item.price
    }))
};

    try {
        const response = await fetch(`${API_BASE_URL}/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`,
            },
            body: JSON.stringify(orderData),
        });

        if (response.ok) {
            localStorage.removeItem("nutristop_cart");
            document.getElementById("success-modal").style.display = "flex";
        } else {
            const result = await response.json();
            alert("Error: " + result.message);
            btn.disabled = false;
            btn.innerHTML = "Place Order";
        }
    } catch (error) {
        alert("Server error.");
        btn.disabled = false;
        btn.innerHTML = "Place Order";
    }
}

// --- 6. Helper Functions ---

function getCart() {
    const cart = localStorage.getItem("nutristop_cart");
    return cart ? JSON.parse(cart) : [];
}

function calculateTotals(cart) {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discount = 0;
    if (appliedCoupon) {
        const val = parseFloat(appliedCoupon.discount_value);
        discount = appliedCoupon.discount_type === 'percentage' ? (subtotal * val) / 100 : val;
    }
    if (discount > subtotal) discount = subtotal;
    const discountedSubtotal = subtotal - discount;
    const isFreeShip = appliedCoupon && appliedCoupon.discount_type === 'free_shipping';
    const shipping = (subtotal === 0 || discountedSubtotal > SHIPPING_THRESHOLD || isFreeShip) ? 0 : SHIPPING_COST;
    const tax = discountedSubtotal * TAX_RATE;
    const total = discountedSubtotal + shipping + tax;
    return { subtotal, discount, shipping, tax, total };
}

function renderOrderSummary() {
    const cart = getCart();
    const totals = calculateTotals(cart);
    const itemListEl = document.getElementById("order-items-list");
    if (cart.length === 0) {
        itemListEl.innerHTML = "<p>Your cart is empty.</p>";
        return;
    }
    itemListEl.innerHTML = cart.map(item => `
        <div class="summary-line" style="font-size: 0.9rem;">
            <span>${item.name} (x${item.quantity})</span>
            <span>₹${(item.price * item.quantity).toFixed(2)}</span>
        </div>
    `).join("");
    document.getElementById("co-subtotal").textContent = `₹${totals.subtotal.toFixed(2)}`;
    document.getElementById("co-shipping").textContent = totals.shipping === 0 ? "FREE" : `₹${totals.shipping.toFixed(2)}`;
    document.getElementById("co-tax").textContent = `₹${totals.tax.toFixed(2)}`;
    document.getElementById("co-total").textContent = `₹${totals.total.toFixed(2)}`;
    const discRow = document.getElementById("discount-row");
    if (totals.discount > 0) {
        discRow.style.display = "flex";
        document.getElementById("co-discount").textContent = `- ₹${totals.discount.toFixed(2)}`;
    } else {
        discRow.style.display = "none";
    }
}

async function applyCoupon() {
    const input = document.getElementById("coupon-input").value.toUpperCase().trim();
    const msg = document.getElementById("coupon-msg");
    const cart = getCart();
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const now = new Date(); // Moved up

    try {
        const response = await fetch(`${API_BASE_URL}/coupons/`);
        const coupons = await response.json();
        
        // Comprehensive check: Code + Active + Expiry + Min Order
        const found = coupons.find(c => 
            c.code === input && 
            c.is_active && 
            (c.expiry_date ? new Date(c.expiry_date) >= now : true)
        );

        if (found && (subtotal >= (found.min_order_value || 0))) {
            appliedCoupon = found;
            msg.textContent = "✅ Coupon Applied!";
            msg.style.color = "green";
        } else {
            msg.textContent = found ? `❌ Min order ₹${found.min_order_value} required.` : "❌ Invalid or expired coupon.";
            msg.style.color = "red";
            appliedCoupon = null;
        }
        renderOrderSummary();
        msg.style.display = "block";
    } catch (err) { 
        console.error(err); 
    }
}

async function useCurrentLocation() {
    if (!navigator.geolocation) return alert("Location not supported");
    navigator.geolocation.getCurrentPosition(async (pos) => {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
        const data = await res.json();
        if(data.address) {
            document.getElementById("address").value = data.display_name;
            document.getElementById("city").value = data.address.city || data.address.town || "";
            document.getElementById("zip").value = data.address.postcode || "";
        }
    });
}

async function toggleCouponList() {
    const listDisplay = document.getElementById("coupon-list-display");
    
    if (listDisplay.style.display === "block") { 
        listDisplay.style.display = "none"; 
        return; 
    }
    
    listDisplay.style.display = "block";
    listDisplay.innerHTML = "Searching...";
    
    try {
        const response = await fetch(`${API_BASE_URL}/coupons/`);
        const coupons = await response.json();
        
        // --- THE FILTER LOGIC ---
        const now = new Date();
        
        const activeAndValidCoupons = coupons.filter(c => {
            // Check if manually deactivated
            if (!c.is_active) return false;
            
            // If there is no expiry date, assume it's valid
            if (!c.expiry_date) return true; 
            
            // Check if current date is before or equal to expiry date
            const expiry = new Date(c.expiry_date);
            return expiry >= now;
        });

        if (activeAndValidCoupons.length === 0) {
            listDisplay.innerHTML = "<div style='padding:8px; font-size:0.8rem; color:#666;'>No offers available right now.</div>";
            return;
        }

        listDisplay.innerHTML = activeAndValidCoupons.map(c => `
            <div style="border-bottom: 1px solid #eee; padding: 10px 0; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <strong style="color: #2e7d32;">${c.code}</strong>
                    <br>
                    <small style="color: #555;">
                        ${c.discount_value}${c.discount_type === 'percentage' ? '%' : '₹'} OFF
                    </small>
                    <br>
                    <small style="font-size: 0.7rem; color: #999;">
                        Exp: ${new Date(c.expiry_date).toLocaleDateString()}
                    </small>
                </div>
                <button type="button" onclick="copyAndApply('${c.code}')" 
                    style="background: #388e3c; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-weight: bold;">
                    Apply
                </button>
            </div>
        `).join('');
    } catch (err) { 
        listDisplay.innerHTML = "<div style='color:red; padding:8px;'>Error loading offers.</div>"; 
    }
}

function copyAndApply(code) {
    document.getElementById("coupon-input").value = code;
    applyCoupon();
    document.getElementById("coupon-list-display").style.display = "none";
}

function closeModalAndRedirect() { window.location.href = "index.html"; }

