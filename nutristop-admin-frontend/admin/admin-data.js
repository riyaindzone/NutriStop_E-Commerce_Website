// admin-data.js
// Stores admin data
export let products = [];
export let orders = [];
export let customers = [];

/**
 * Fetch data from backend once
 */
export async function loadData() {
    try {
        // Fetch products
        const prodRes = await fetch('http://127.0.0.1:5000/api/products');
        if (!prodRes.ok) throw new Error('Failed to fetch products');
        products = await prodRes.json();

        // Fetch orders
        const orderRes = await fetch('http://127.0.0.1:5000/api/orders');
        if (!orderRes.ok) throw new Error('Failed to fetch orders');
        orders = await orderRes.json();

        // Fetch customers
        const custRes = await fetch('http://127.0.0.1:5000/api/admin/customers');
        if (!custRes.ok) throw new Error('Failed to fetch customers');
        customers = await custRes.json();

        // Optionally, save to localStorage for offline/fallback use
        localStorage.setItem('products', JSON.stringify(products));
        localStorage.setItem('orders', JSON.stringify(orders));
        localStorage.setItem('customers', JSON.stringify(customers));

        console.log('Admin data loaded successfully');

    } catch (err) {
        console.error('Failed to load admin data:', err);

        // Fallback: load from localStorage
        const savedProducts = localStorage.getItem('products');
        const savedOrders = localStorage.getItem('orders');
        const savedCustomers = localStorage.getItem('customers');

        if (savedProducts) products = JSON.parse(savedProducts);
        if (savedOrders) orders = JSON.parse(savedOrders);
        if (savedCustomers) customers = JSON.parse(savedCustomers);
    }
}
