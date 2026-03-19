/**
 * NutriStop - Admin Products Management (v2.1)
 * Features: CRUD, 5-Image Gallery, Best Seller & New Arrival Flags, 
 * Category Filtering, and Real-time Search.
 */

const API_BASE_URL = "http://127.0.0.1:5000/api";
const PLACEHOLDER = 'https://placehold.co/100x100?text=NutriStop';
let allProducts = [];

// 1. Load the Logo from CONFIG
    const sidebarLogo = document.getElementById("adminLogo");
    if (sidebarLogo && typeof CONFIG !== 'undefined' && CONFIG.LOGO_URL) {
        sidebarLogo.src = CONFIG.LOGO_URL;
        sidebarLogo.style.display = 'block';
    }

// --- 1. FETCH ALL PRODUCTS ---
export async function loadProducts() {
    try {
        const res = await fetch(`${API_BASE_URL}/products/`);
        const data = await res.json();
        // Normalize: handle both {products: []} and direct array []
        allProducts = Array.isArray(data) ? data : (data.products || []);
        console.log("Products Loaded:", allProducts.length);
        return allProducts;
    } catch (err) {
        console.error("Fetch error:", err);
        return [];
    }
}

// --- 2. RENDER PRODUCT CARDS ---
/**
 * Renders the product grid in the Admin Dashboard.
 * Includes support for primary image and gallery count.
 */
export function renderProducts(products) {
    const container = document.getElementById("productsGrid");
    if (!container) return;
    
    container.innerHTML = "";

    // Handle empty state
    if (!products || products.length === 0) {
        container.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 50px; background: #fff; border-radius: 12px;">
                <p style="color: #666; font-size: 1.1rem;">No products found in this category.</p>
            </div>`;
        return;
    }

    const backendUrl = "http://127.0.0.1:5000/uploads/";

    products.forEach(p => {
        const card = document.createElement("div");
        card.className = "product-card"; 

        // 1. PRIMARY IMAGE HANDLING
        const filename = p.image_url || p.image;
        let displayImage = PLACEHOLDER;
        
        if (filename && filename !== 'default.jpg' && filename !== 'null') {
            displayImage = filename.startsWith('http') ? filename : backendUrl + filename;
        }

        // 2. GALLERY HANDLING (Post-processing the JSON string from DB)
        let galleryCount = 0;
        try {
            if (p.images) {
                // If it's a string from the DB, parse it; if already an array, use length
                const galleryArray = typeof p.images === 'string' ? JSON.parse(p.images) : p.images;
                galleryCount = Array.isArray(galleryArray) ? galleryArray.length : 0;
            }
        } catch (e) {
            console.warn("Gallery parse error for product:", p.id, e);
            galleryCount = 0;
        }

        // 3. GENERATE HTML
        card.innerHTML = `
            <div class="product-image-container" style="position: relative; overflow: hidden;">
                <img src="${displayImage}" 
                     alt="${p.name}" 
                     class="product-image"
                     style="width: 100%; aspect-ratio: 1/1; object-fit: cover;"
                     onerror="this.onerror=null;this.src='${PLACEHOLDER}';">
                
                ${galleryCount > 0 ? `
                    <div style="position: absolute; top: 10px; right: 10px; background: rgba(0,0,0,0.6); color: white; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: bold;">
                        📸 +${galleryCount}
                    </div>
                ` : ''}
            </div>

            <div class="product-details" style="padding: 15px;">
                <h4 class="product-name" style="margin: 0 0 5px 0; font-size: 1.1rem; color: #1a1a1a;">${p.name}</h4>
                <p class="product-category" style="margin: 0 0 10px 0; font-size: 0.85rem; color: #388E3C; font-weight: 600;">
                    ${p.category || 'Uncategorized'}
                </p>
                
                <div class="product-info" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <div class="product-price-wrapper">
    ${p.discount_price && parseFloat(p.discount_price) > parseFloat(p.price) ? `
        <span class="old-price" style="text-decoration: line-through; color: #9ca3af; font-size: 0.9rem; margin-right: 5px;">₹${p.discount_price}</span>
        <span class="product-price" style="font-size: 1.2rem; font-weight: 700; color: #dc2626;">₹${p.price}</span>
    ` : `
        <span class="product-price" style="font-size: 1.2rem; font-weight: 700; color: #1a1a1a;">₹${p.price}</span>
    `}
</div>
                    <span class="product-stock ${p.stock < 10 ? 'low' : ''}" 
                          style="font-size: 0.8rem; padding: 2px 8px; border-radius: 20px; background: ${p.stock < 10 ? '#fee2e2' : '#f3f4f6'}; color: ${p.stock < 10 ? '#b91c1c' : '#4b5563'};">
                        Stock: ${p.stock}
                    </span>
                </div>

                <div style="margin-bottom: 15px; display: flex; gap: 6px; flex-wrap: wrap;">
                    ${p.is_bestseller ? '<span style="background:#fef3c7; color:#92400e; font-size:10px; padding:3px 8px; border-radius:4px; font-weight:bold; text-transform: uppercase;">Best Seller</span>' : ''}
                    ${p.is_new_arrival ? '<span style="background:#dcfce7; color:#166534; font-size:10px; padding:3px 8px; border-radius:4px; font-weight:bold; text-transform: uppercase;">New Arrival</span>' : ''}
                </div>

                <div class="product-actions" style="display: flex; gap: 8px;">
                    <button class="btn btn-edit edit-btn" data-id="${p.id}" style="flex: 1; padding: 8px; cursor: pointer; border: 1px solid #ddd; background: #fff; border-radius: 6px; transition: 0.2s;">
                        ✏️ Edit
                    </button>
                    <button class="btn btn-delete delete-btn" data-id="${p.id}" style="flex: 1; padding: 8px; cursor: pointer; border: none; background: #fee2e2; color: #b91c1c; border-radius: 6px; transition: 0.2s;">
                        🗑️ Delete
                    </button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    // Re-attach edit/delete listeners to the new DOM elements
    attachListeners();
}

// --- 3. ATTACH LISTENERS (EDIT MODE) ---
function attachListeners() {
    const token = localStorage.getItem("token");

    document.querySelectorAll(".edit-btn").forEach(btn => {
        btn.onclick = () => {
            const productId = btn.getAttribute("data-id");
            const product = allProducts.find(p => p.id == productId);
            
            if (!product) return;

            // Helper to safely set values in the modal
            const safeSetVal = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.value = val || "";
            };

            // Populate Modal Fields
            safeSetVal("productId", product.id);
            safeSetVal("productName", product.name);
            safeSetVal("productCategory", product.category);
            safeSetVal("productPrice", product.price);
            safeSetVal("productDiscountPrice", product.discount_price);     
            safeSetVal("productStock", product.stock);
            
            // --- MATCHING THE NEW FIELDS ---
            safeSetVal("productDesc", product.description);
            safeSetVal("productIngredients", product.ingredients);
            safeSetVal("productBenefits", product.benefits);
            safeSetVal("productHowToUse", product.how_to_use); // Admin stores both in one field for now

            // Checkboxes
            if (document.getElementById("isBestseller")) 
                document.getElementById("isBestseller").checked = !!product.is_bestseller;
            if (document.getElementById("isNewArrival")) 
                document.getElementById("isNewArrival").checked = !!product.is_new_arrival;

            // Update UI Labels
            document.getElementById("modalTitle").textContent = "Edit Product";
            const currentImgLabel = document.getElementById("currentMainImage");
            if (currentImgLabel) currentImgLabel.textContent = product.image_url ? `Current: ${product.image_url}` : "";

            document.getElementById("productModal").classList.add("active");
        };
    });

    // Delete Button Logic
    document.querySelectorAll(".delete-btn").forEach(btn => {
        btn.onclick = async () => {
            if (!confirm("Are you sure you want to delete this product?")) return;
            try {
                const res = await fetch(`${API_BASE_URL}/products/${btn.dataset.id}`, {
                    method: "DELETE",
                    headers: { "Authorization": `Bearer ${token}` }
                });
                if (res.ok) { 
                    await loadProducts(); 
                    renderProducts(allProducts); 
                } else {
                    alert("Delete failed.");
                }
            } catch (err) {
                alert("Server error during deletion.");
            }
        };
    });
}

// --- 4. FORM SUBMIT (SAVING TO DATABASE) ---
const productForm = document.getElementById("productForm");
if (productForm) {
    productForm.onsubmit = async (e) => {
        e.preventDefault();
        const token = localStorage.getItem("token");
        const id = document.getElementById("productId").value;

        const formData = new FormData();

        // Basic Info
        formData.append("name", document.getElementById("productName").value);
        formData.append("category", document.getElementById("productCategory").value);
        formData.append("price", document.getElementById("productPrice").value);
        formData.append("discount_price", document.getElementById("productDiscountPrice").value || "");
        formData.append("stock", document.getElementById("productStock").value);
        
        // --- THE CRITICAL FIELDS ---
        formData.append("description", document.getElementById("productDesc").value);
        formData.append("ingredients", document.getElementById("productIngredients").value);
        formData.append("benefits", document.getElementById("productBenefits").value);
        formData.append("how_to_use", document.getElementById("productHowToUse").value);
        
        // Flags
        formData.append("is_bestseller", document.getElementById("isBestseller")?.checked ? 1 : 0);
        formData.append("is_new_arrival", document.getElementById("isNewArrival")?.checked ? 1 : 0);

        // Image 1 (Main)
        const mainImageInput = document.getElementById("productImage1");
        if (mainImageInput && mainImageInput.files[0]) {
            formData.append("productImage1", mainImageInput.files[0]);
        } else if (id) {
            const product = allProducts.find(p => p.id == id);
            if (product?.image_url) formData.append("existing_image", product.image_url);
        }

        // Images 2-5 (Gallery)
        for (let i = 2; i <= 5; i++) {
            const galleryInput = document.getElementById(`productImage${i}`);
            if (galleryInput && galleryInput.files[0]) {
                formData.append("gallery", galleryInput.files[0]);
            }
        }

        const method = id ? "PUT" : "POST";
        const url = id ? `${API_BASE_URL}/products/${id}` : `${API_BASE_URL}/products/`;

        try {
            const res = await fetch(url, {
                method: method,
                headers: { "Authorization": `Bearer ${token}` },
                body: formData 
            });

            if (res.ok) {
                document.getElementById("productModal").classList.remove("active");
                productForm.reset();
                alert("Product saved successfully!");
                location.reload(); // Refresh to show new data
            } else {
                const err = await res.json();
                alert("Save failed: " + (err.error || "Check backend console"));
            }
        } catch (err) {
            alert("Connection error: " + err.message);
        }
    };
}

// --- 5. FILTER & SEARCH LOGIC (NEW UPDATES) ---
function applyAdminFilters() {
    const searchTerm = document.getElementById("searchInput")?.value.toLowerCase() || "";
    const categoryTerm = document.getElementById("categoryFilter")?.value || "all";

    const filtered = allProducts.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchTerm) || 
                              (p.category && p.category.toLowerCase().includes(searchTerm));
        const matchesCategory = (categoryTerm === "all") || (p.category === categoryTerm);
        
        return matchesSearch && matchesCategory;
    });

    renderProducts(filtered);
}

// --- 6. INITIALIZATION ---
document.addEventListener("DOMContentLoaded", async () => {
    // Add Product Btn
    const addBtn = document.getElementById("addProductBtn");
    if (addBtn) {
        addBtn.onclick = () => {
            if (productForm) productForm.reset();
            document.getElementById("productId").value = "";
            document.getElementById("modalTitle").textContent = "Add New Product";
            document.getElementById("productModal").classList.add("active");
        };
    }

    // Cancel Btn
    const cancelBtn = document.getElementById("cancelBtn");
    if (cancelBtn) {
        cancelBtn.onclick = () => {
            document.getElementById("productModal").classList.remove("active");
        };
    }

    // Category Filter Listener
    const categoryFilter = document.getElementById("categoryFilter");
    if (categoryFilter) {
        categoryFilter.onchange = applyAdminFilters;
    }

    // Search Input Listener
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
        searchInput.oninput = applyAdminFilters;
    }

    // Initial Load
    await loadProducts();
    renderProducts(allProducts);
});