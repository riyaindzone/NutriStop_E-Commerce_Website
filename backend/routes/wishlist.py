from flask import Blueprint, jsonify, request
from database import execute_query
from utils.auth_middleware import token_required 

wishlist_bp = Blueprint('wishlist', __name__)

# ===============================
# GET ALL ITEMS
# ===============================
@wishlist_bp.route('/', methods=['GET'])
@token_required()
def get_wishlist(current_user):
    """Fetch all products in the user's wishlist."""
    try:
        query = """
            SELECT 
                w.id AS wishlist_id,
                p.id AS product_id,
                p.name,
                p.price,
                p.discount_price,
                p.image_url,
                p.stock,
                p.category
            FROM wishlist w
            JOIN products p ON w.product_id = p.id
            WHERE w.user_id = %s
            ORDER BY w.created_at DESC
        """
        items = execute_query(query, (current_user['id'],), fetch_all=True)
        return jsonify(items if items else []), 200
    except Exception as e:
        print(f"Wishlist Fetch Error: {e}")
        return jsonify({"message": "Error loading wishlist"}), 500

# ===============================
# ADD ITEM
# ===============================
@wishlist_bp.route('/add', methods=['POST'])
@token_required()
def add_to_wishlist(current_user):
    """Add a product to the wishlist if it doesn't already exist."""
    try:
        data = request.get_json()
        product_id = data.get('product_id')

        if not product_id:
            return jsonify({"message": "Product ID is required"}), 400

        # Prevent duplicate rows for the same user/product combo
        check_query = "SELECT id FROM wishlist WHERE user_id = %s AND product_id = %s"
        exists = execute_query(check_query, (current_user['id'], product_id), fetch_one=True)

        if not exists:
            query = "INSERT INTO wishlist (user_id, product_id, created_at) VALUES (%s, %s, NOW())"
            execute_query(query, (current_user['id'], product_id), commit=True)
            return jsonify({"message": "Added to wishlist"}), 201
        
        return jsonify({"message": "Item already in wishlist"}), 200
    except Exception as e:
        return jsonify({"message": "Failed to add item"}), 500

# ===============================
# REMOVE ITEM
# ===============================
@wishlist_bp.route('/remove/<int:product_id>', methods=['DELETE'])
@token_required()
def remove_from_wishlist(current_user, product_id):
    """Remove a specific product from the user's wishlist."""
    try:
        query = "DELETE FROM wishlist WHERE user_id = %s AND product_id = %s"
        execute_query(query, (current_user['id'], product_id), commit=True)
        return jsonify({"message": "Removed from wishlist"}), 200
    except Exception as e:
        return jsonify({"message": "Failed to remove item"}), 500

# ===============================
# CHECK STATUS
# ===============================
@wishlist_bp.route('/check/<int:product_id>', methods=['GET'])
@token_required()
def check_wishlist_status(current_user, product_id):
    """Check if a specific product is in the wishlist."""
    try:
        query = "SELECT id FROM wishlist WHERE user_id = %s AND product_id = %s"
        item = execute_query(query, (current_user['id'], product_id), fetch_one=True)
        return jsonify({"in_wishlist": bool(item)}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500