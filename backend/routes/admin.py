from flask import Blueprint, jsonify, request
from database import execute_query
from utils.auth_middleware import token_required

# Define the admin blueprint
admin_bp = Blueprint('admin', __name__)

@admin_bp.route('/stats', methods=['GET'])
@token_required(admin_only=True)
def get_dashboard_stats(current_user):
    try:
        # 1. Fetch Summary Stats - Updated to use is_admin boolean
        sales_data = execute_query("SELECT SUM(total_amount) as total FROM orders", fetch_one=True)
        orders_count = execute_query("SELECT COUNT(*) as count FROM orders", fetch_one=True)
        customers_count = execute_query("SELECT COUNT(*) as count FROM users WHERE is_admin = FALSE", fetch_one=True)
        
        # Handle dict or tuple return types for safety
        def get_val(res, key, index=0):
            if not res: return 0
            return res.get(key) if isinstance(res, dict) else res[index]

        # 2. Trend Data for Sales Chart
        graph_data = execute_query("""
            SELECT date, amount FROM (
                SELECT TO_CHAR(created_at, 'Mon DD') as date, SUM(total_amount) as amount, MIN(created_at) as sort_date
                FROM orders 
                GROUP BY date 
                ORDER BY sort_date DESC 
                LIMIT 7
            ) AS recent_sales
            ORDER BY sort_date ASC
        """, fetch_all=True)

        # 3. Category Distribution Data
        category_data = execute_query("""
            SELECT category, COUNT(*) as count 
            FROM products 
            GROUP BY category
        """, fetch_all=True)

        return jsonify({
            "totalSales": float(get_val(sales_data, 'total') or 0),
            "totalOrders": get_val(orders_count, 'count'),
            "totalCustomers": get_val(customers_count, 'count'),
            "graphData": graph_data or [],
            "categoryData": category_data or []
        }), 200
    except Exception as e:
        print(f"Stats Error: {e}")
        return jsonify({"error": "Failed to fetch stats"}), 500

@admin_bp.route('/customers', methods=['GET'])
@token_required(admin_only=True)
def get_customers(current_user):
    try:
        # Updated to use is_admin boolean instead of role string
        query = """
            SELECT 
                u.id, 
                u.name, 
                u.email, 
                u.created_at, 
                COALESCE(u.is_active, TRUE) as is_active,
                COUNT(o.id) as total_orders,
                COALESCE(SUM(o.total_amount), 0) as total_spent
            FROM users u
            LEFT JOIN orders o ON u.id = o.user_id
            WHERE u.is_admin = FALSE
            GROUP BY u.id, u.name, u.email, u.created_at, u.is_active
            ORDER BY u.created_at DESC
        """
        users = execute_query(query, fetch_all=True)
        return jsonify({"customers": users}), 200
    except Exception as e:
        print(f"Admin Customers Error: {e}")
        return jsonify({"error": "Failed to fetch customers"}), 500

@admin_bp.route('/customers/<int:user_id>/toggle', methods=['POST'])
@token_required(admin_only=True)
def toggle_customer_status(current_user, user_id):
    try:
        # Toggle user active status using is_active column
        execute_query("UPDATE users SET is_active = NOT COALESCE(is_active, TRUE) WHERE id = %s", (user_id,), commit=True)
        return jsonify({"message": "Status toggled successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500