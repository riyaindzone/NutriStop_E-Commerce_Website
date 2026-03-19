from flask import Blueprint, jsonify, request, current_app
from database import execute_query
from utils.auth_middleware import token_required
from flask_mail import Message

orders_bp = Blueprint('orders', __name__)

# ==========================================
# ADMIN: Get all orders for Dashboard
# ==========================================
@orders_bp.route('/', methods=['GET'])
@token_required(admin_only=True)
def get_all_orders(current_user):
    try:
        query = """
            SELECT 
                o.id, o.total_amount, o.status, o.created_at, o.coupon_applied,
                o.address, o.city, o.pincode, o.phone, o.payment_method,
                u.name AS customer_name,
                u.email AS customer_email,
                (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count
            FROM orders o
            JOIN users u ON o.user_id = u.id
            ORDER BY o.created_at DESC
        """
        orders = execute_query(query, fetch_all=True)
        return jsonify({"orders": orders or []}), 200
    except Exception as e:
        return jsonify({"message": "Failed to load orders", "error": str(e)}), 500

# ==========================================
# USER: Place Order (Strict COD)
# ==========================================
@orders_bp.route('/', methods=['POST'])
@token_required(admin_only=False)
def place_order(current_user):
    try:
        # 1. Standardize data source (We'll use 'data')
        data = request.get_json()
        
        # Extract fields
        items = data.get('items', [])
        address = data.get('address')
        city = data.get('city')
        pincode = data.get('pincode')
        phone = data.get('phone')
        total_amount = data.get('total_price')
        savings = data.get('savings', 0)
        checkout_email = data.get('email') or current_user.get('email')
        customer_name = data.get('firstname') or current_user.get('name')
        coupon_used = data.get('coupon_used')
        save_address_flag = data.get('save_address', False)
        
        # --- CHANGE 1: Get the label from 'data', not 'request_data' ---
        address_label = data.get('label', 'Home') 

        if not items or not address:
            return jsonify({"message": "Missing items or delivery address"}), 400

        # --- STEP 1: Insert Order & Get ID ---
        order_query = """
            INSERT INTO orders 
            (user_id, total_amount, status, address, city, pincode, phone, coupon_applied, payment_method) 
            VALUES (%s, %s, 'pending', %s, %s, %s, %s, %s, 'COD')
            RETURNING id
        """
        params = (current_user['id'], total_amount, address, city, pincode, phone, coupon_used)
        order_id = execute_query(order_query, params, commit=True, get_id=True)

        if not order_id:
            raise Exception("Failed to retrieve order ID from database")
        
        # --- STEP 1.5: Save Address to separate table ---
        if save_address_flag:
            # 1. Add to the Address Book (Multiple addresses)
            save_query = """
                INSERT INTO user_addresses (user_id, label, street, city, pincode)
                VALUES (%s, %s, %s, %s, %s)
            """
            execute_query(save_query, (current_user['id'], address_label, address, city, pincode), commit=True)

            # 2. ALSO Update the main users table (Latest address as primary)
            # This ensures the VERY FIRST load of the profile works too
            update_user_query = """
                UPDATE users SET address = %s, city = %s, pincode = %s 
                WHERE id = %s
            """
            execute_query(update_user_query, (address, city, pincode, current_user['id']), commit=True)

        # --- STEP 2: Insert Items & Update Stock ---
        for item in items:
            item_query = "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (%s, %s, %s, %s)"
            execute_query(item_query, (order_id, item['id'], item['quantity'], item['price']), commit=True)

            stock_query = """
                UPDATE products 
                SET stock = stock - %s 
                WHERE id = %s AND stock >= %s
            """
            execute_query(stock_query, (item['quantity'], item['id'], item['quantity']), commit=True)

        # Remaining steps (Coupons, Email, etc.) stay the same...
        # ...

        return jsonify({"message": "Order placed successfully!", "order_id": order_id}), 201

    except Exception as e:
        print(f"Order error: {e}")
        return jsonify({"message": "Server error placing order"}), 500

# ==========================================
# USER: View My Orders
# ==========================================
@orders_bp.route('/my-orders', methods=['GET'])
@token_required(admin_only=False)
def get_user_orders(current_user):
    try:
        # Standardize User ID extraction
        user_id = current_user['id'] if isinstance(current_user, dict) else current_user[0]

        query = """
            SELECT id, total_amount, status, created_at, address, city 
            FROM orders 
            WHERE user_id = %s 
            ORDER BY created_at DESC
        """
        raw_orders = execute_query(query, (user_id,), fetch_all=True)
        
        # 1. Safety Check: Ensure we have a list to iterate over
        orders = raw_orders if raw_orders is not None else []
        
        # 2. Attach items to each order
        for order in orders:
            item_query = """
                SELECT p.name, oi.quantity, oi.price 
                FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = %s
            """
            # Ensure items is at least an empty list if no items found
            order['items'] = execute_query(item_query, (order['id'],), fetch_all=True) or []

        return jsonify(orders), 200
        
    except Exception as e:
        print(f"Error fetching user orders: {e}")
        return jsonify({"error": "Could not retrieve orders"}), 500