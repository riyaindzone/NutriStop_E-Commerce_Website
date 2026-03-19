const API_BASE_URL = "http://127.0.0.1:5000/api";
const token = localStorage.getItem("token");

// --- Initialization ---
async function init() {
    // 1. Auth Check
    if (!token) { 
        window.location.href = '/admin'; 
        return; 
    }

    // 2. Load Logo from CONFIG
    const sidebarLogo = document.getElementById("adminLogo");
    if (sidebarLogo && typeof CONFIG !== 'undefined' && CONFIG.LOGO_URL) {
        sidebarLogo.src = CONFIG.LOGO_URL;
        sidebarLogo.style.display = 'block';
    }

    // 3. Set Admin Info
    const userData = JSON.parse(localStorage.getItem("user"));
    if (userData) {
        if(document.getElementById('adminName')) document.getElementById('adminName').textContent = userData.name;
        if(document.getElementById('adminAvatar')) document.getElementById('adminAvatar').textContent = userData.name.charAt(0).toUpperCase();
    }

    // 4. Attach UI Listeners
    setupEventListeners();

    // 5. Initial Data Fetch
    await fetchCoupons();
    await fetchUsageHistory();
}

// --- Setup Form & UI Listeners ---
function setupEventListeners() {
    const discountTypeSelect = document.getElementById('discountType');
    const conditionalSection = document.getElementById('conditionalSection');
    const minOrderGroup = document.getElementById('minOrderGroup');
    const targetItemGroup = document.getElementById('targetItemGroup');
    const couponForm = document.getElementById("couponForm");

    // UI Logic for Conditional Fields
    if (discountTypeSelect) {
        discountTypeSelect.addEventListener('change', function() {
            const val = this.value;
            conditionalSection.style.display = 'none';
            minOrderGroup.style.display = 'none';
            targetItemGroup.style.display = 'none';

            if (['min_cart', 'free_shipping', 'bank_offer'].includes(val)) {
                conditionalSection.style.display = 'block';
                minOrderGroup.style.display = 'block';
            } else if (['product_specific', 'category_specific', 'bogo'].includes(val)) {
                conditionalSection.style.display = 'block';
                targetItemGroup.style.display = 'block';
            }
        });
    }

    // Handle Form Submit
    if (couponForm) {
        couponForm.onsubmit = async (e) => {
            e.preventDefault();

            const payload = {
                code: document.getElementById("couponCode").value.toUpperCase().trim(),
                discount_type: document.getElementById("discountType").value,
                discount_value: parseFloat(document.getElementById("discountValue").value),
                usage_limit: parseInt(document.getElementById("usageLimit").value),
                expiry_date: document.getElementById("expiryDate").value,
                min_order_value: parseFloat(document.getElementById("minOrderValue").value) || 0,
                target_item: document.getElementById("targetItem").value || null,
                is_active: true
            };

            try {
                const res = await fetch(`${API_BASE_URL}/coupons/`, {
                    method: "POST",
                    headers: { 
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    alert("✅ Coupon Activated Successfully!");
                    couponForm.reset();
                    conditionalSection.style.display = 'none';
                    fetchCoupons(); // Refresh list
                } else {
                    const errorData = await res.json();
                    alert("❌ Error: " + (errorData.message || "Failed to create coupon"));
                }
            } catch (err) {
                console.error("Submit Error:", err);
                alert("📡 Server connection failed. Is the Flask API running?");
            }
        };
    }
}

// --- Fetch & Display Coupons ---
async function fetchCoupons() {
    try {
        const res = await fetch(`${API_BASE_URL}/coupons/`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        const coupons = await res.json();
        const container = document.getElementById("couponList");
        if (!container) return;
        
        container.innerHTML = "";

        if (!coupons || coupons.length === 0) {
            container.innerHTML = '<tr><td colspan="7" style="text-align:center">No coupons found</td></tr>';
            return;
        }

        coupons.forEach(c => {
            const isExpired = new Date(c.expiry_date) < new Date();
            const isLimitReached = c.used_count >= c.usage_limit;
            const statusClass = (isExpired || isLimitReached) ? 'status-cancelled' : 'status-completed';
            const statusText = isLimitReached ? 'Limit Reached' : (isExpired ? 'Expired' : 'Active');

            container.innerHTML += `
                <tr>
                    <td><strong>${c.code}</strong></td>
                    <td><small>${c.discount_type.replace('_', ' ').toUpperCase()}</small></td>
                    <td>${c.discount_type === 'percentage' ? c.discount_value + '%' : '₹' + c.discount_value}</td>
                    <td><span class="usage-badge">${c.used_count || 0} / ${c.usage_limit}</span></td>
                    <td>${new Date(c.expiry_date).toLocaleDateString('en-IN')}</td>
                    <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                    <td>
                        <button onclick="removeCoupon(${c.id})" class="btn-delete">🗑️</button>
                    </td>
                </tr>
            `;
        });
    } catch (err) { console.error("Fetch Coupons Error:", err); }
}

// --- Fetch Redemption History ---
async function fetchUsageHistory() {
    try {
        const res = await fetch(`${API_BASE_URL}/admin/coupon-usage`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        const logs = await res.json();
        const tbody = document.getElementById("usageHistoryBody");
        if (!tbody) return;

        if (!logs || logs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center">No usage records yet</td></tr>';
            return;
        }

        tbody.innerHTML = logs.map(log => `
            <tr>
                <td>${log.customer_name}</td>
                <td><span class="usage-badge">${log.coupon_code}</span></td>
                <td>#ORD-${log.order_id}</td>
                <td>₹${parseFloat(log.savings || 0).toFixed(2)}</td>
                <td>${new Date(log.used_at).toLocaleDateString('en-IN')}</td>
            </tr>
        `).join("");
    } catch (err) { console.error("Usage fetch error:", err); }
}

// --- Delete Coupon ---
window.removeCoupon = async (id) => {
    if (!confirm("Are you sure? This will disable this offer for all customers.")) return;
    try {
        const res = await fetch(`${API_BASE_URL}/coupons/${id}`, { 
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) fetchCoupons();
    } catch (err) { console.error("Delete Error:", err); }
};

// Start the page
document.addEventListener("DOMContentLoaded", init);