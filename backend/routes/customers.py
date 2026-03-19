from flask import Blueprint, jsonify
from database import execute_query
from utils.auth_middleware import token_required

customers_bp = Blueprint('customers', __name__)

@customers_bp.route('/', methods=['GET'])
@token_required(admin_only=True)
def get_customers(current_user):
    try:
        # 1. Changed u.role = 'user' to u.is_admin = FALSE
        # 2. Added COALESCE to total_spent to ensure it returns 0 instead of NULL
        # 3. Expanded GROUP BY for strict PostgreSQL compatibility
        query = '''
            SELECT 
                u.id, 
                u.name, 
                u.email, 
                COUNT(o.id) as total_orders,
                COALESCE(SUM(o.total_amount), 0) as total_spent,
                MAX(o.created_at) as last_order
            FROM users u
            LEFT JOIN orders o ON u.id = o.user_id
            WHERE u.is_admin = FALSE
            GROUP BY u.id, u.name, u.email
            ORDER BY last_order DESC NULLS LAST
        '''
        customers = execute_query(query, fetch_all=True)
        
        # Ensure total_spent is sent as a float/number for frontend charts
        for c in customers:
            if isinstance(c, dict):
                c['total_spent'] = float(c['total_spent'])

        return jsonify({'customers': customers or []}), 200
    except Exception as e:
        print(f"Error fetching customers: {e}")
        return jsonify({'error': "Failed to retrieve customer list"}), 500