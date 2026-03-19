from flask import Blueprint, request, jsonify
from database import execute_query
from utils.auth_middleware import token_required
from datetime import datetime

coupons_bp = Blueprint('coupons', __name__)

# ===============================
# ADMIN: Create a New Coupon
# ===============================
@coupons_bp.route('/', methods=['POST'])
@token_required(admin_only=True)
def add_coupon(current_user):
    try:
        data = request.get_json()
        
        code = data.get('code', '').upper().strip()
        discount_type = data.get('discount_type')
        discount_value = data.get('discount_value')
        usage_limit = data.get('usage_limit', 100)
        # Convert empty string to None for SQL NULL
        expiry_date = data.get('expiry_date') if data.get('expiry_date') else None
        min_order_value = data.get('min_order_value', 0)
        target_item = data.get('target_item')

        if not code or not discount_type:
            return jsonify({'error': 'Coupon code and type are required'}), 400

        existing = execute_query('SELECT id FROM coupons WHERE code = %s', (code,), fetch_one=True)
        if existing:
            return jsonify({'error': f'Code "{code}" already exists'}), 400

        query = '''
            INSERT INTO coupons 
            (code, discount_type, discount_value, usage_limit, min_order_value, target_item, expiry_date, is_active)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        '''
        params = (code, discount_type, discount_value, usage_limit, min_order_value, target_item, expiry_date, True)
        execute_query(query, params, commit=True)
        
        return jsonify({'message': f'Coupon {code} activated'}), 201

    except Exception as e:
        print(f"Coupon Add Error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

# ===============================
# LIST COUPONS (Public/Admin Mixed)
# ===============================
@coupons_bp.route('/', methods=['GET'])
def get_coupons():
    try:
        # Check if user is admin via headers (optional) or just default to active
        # Usually, for the user-frontend, we only want valid, non-expired coupons
        query = '''
            SELECT id, code, discount_type, discount_value, 
                   usage_limit, used_count, min_order_value, 
                   target_item, expiry_date, is_active 
            FROM coupons 
            WHERE is_active = TRUE 
            AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
            ORDER BY id DESC
        '''
        coupons = execute_query(query, fetch_all=True)
        return jsonify(coupons if coupons else []), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ===============================
# ADMIN: Soft Delete
# ===============================
@coupons_bp.route('/<int:coupon_id>', methods=['DELETE'])
@token_required(admin_only=True)
def delete_coupon(current_user, coupon_id):
    try:
        # Check existence
        check = execute_query("SELECT id FROM coupons WHERE id = %s", (coupon_id,), fetch_one=True)
        if not check:
            return jsonify({'error': 'Coupon not found'}), 404

        # Soft delete is better to maintain order history
        execute_query('UPDATE coupons SET is_active = FALSE WHERE id = %s', (coupon_id,), commit=True)
        
        return jsonify({'message': 'Coupon deactivated successfully'}), 200
    except Exception as e:
        return jsonify({'error': 'Database error'}), 500