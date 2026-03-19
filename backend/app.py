from werkzeug.utils import secure_filename
import os
import hashlib
from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
from flask_mail import Mail
from database import execute_query 
from twilio.rest import Client
from routes.wishlist import wishlist_bp

# --- 1. SETUP PATHS ---
base_dir = os.path.abspath(os.path.dirname(__file__))

# Create a path for the uploads folder inside the backend directory
UPLOAD_FOLDER = os.path.join(base_dir, 'uploads')

# Ensure the directory exists so the app doesn't crash
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

admin_frontend = os.path.normpath(os.path.join(base_dir, '..', 'nutristop-admin-frontend', 'admin'))
user_frontend = os.path.normpath(os.path.join(base_dir, '..', 'nutristop-user-frontend'))

app = Flask(__name__)
app.url_map.strict_slashes = False

# --- 2. CORS CONFIGURATION ---
CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)


# --- 3. MAIL CONFIGURATION ---
from config import Config
app.config.from_object(Config) # This loads EVERYTHING from your config.py
mail = Mail(app)


# # --- 4. PAYU CONFIGURATION ---
# PAYU_MERCHANT_KEY = "YOUR_MERCHANT_KEY"
# PAYU_MERCHANT_SALT = "YOUR_MERCHANT_SALT"
# app.config['GOOGLE_CLIENT_ID'] = "534348101352-sfno410f6u289lkrkb0tflpi80sa1k6f.apps.googleusercontent.com"

# # --- 4. TWILIO & OTP CONFIGURATION 
# TWILIO_SID = "your_actual_twilio_sid"
# TWILIO_AUTH_TOKEN = "your_actual_auth_token"
# TWILIO_PHONE = "your_twilio_phone_number"
# twilio_client = Client(TWILIO_SID, TWILIO_AUTH_TOKEN)

# otp_store = {}

# --- 5. REGISTER BLUEPRINTS & IMPORT DECORATOR ---
from routes.auth import auth_bp
from utils.auth_middleware import token_required
from routes.products import products_bp
from routes.orders import orders_bp
from routes.admin import admin_bp
from routes.settings import settings_bp
from routes.coupons import coupons_bp

app.register_blueprint(auth_bp, url_prefix='/api/auth') 
app.register_blueprint(products_bp, url_prefix='/api/products')
app.register_blueprint(orders_bp, url_prefix='/api/orders')
app.register_blueprint(admin_bp, url_prefix='/api/admin')
app.register_blueprint(settings_bp, url_prefix='/api/settings')
app.register_blueprint(coupons_bp, url_prefix='/api/coupons')
app.register_blueprint(wishlist_bp, url_prefix='/api/wishlist')

# --- 6. USER PROFILE & ADDRESS BOOK ---

@app.route('/api/user/profile', methods=['GET'])
@token_required()
def get_user_profile(current_user):
    try:
        # Optimization: current_user already contains name, email, and id from the decorator
        user_id = current_user.get('id')

        # 1. Fetch Addresses
        addr_query = "SELECT id, label, street, city, pincode FROM user_addresses WHERE user_id = %s"
        addresses = execute_query(addr_query, (user_id,), fetch_all=True)

        # 2. Fetch Wishlist Count
        wishlist_query = "SELECT COUNT(*) as count FROM wishlist WHERE user_id = %s"
        wishlist_res = execute_query(wishlist_query, (user_id,), fetch_one=True)
        
        wishlist_count = wishlist_res.get('count', 0) if isinstance(wishlist_res, dict) else (wishlist_res[0] if wishlist_res else 0)

        # 3. Construct Final Response using current_user data
        response = {
            "name": current_user.get('name', 'N/A'),
            "email": current_user.get('email', 'N/A'),
            "phone": current_user.get('phone', 'N/A'),
            "addresses": addresses if addresses else [],
            "wishlist_count": wishlist_count
        }
        
        return jsonify(response), 200

    except Exception as e:
        print(f"ERROR in get_user_profile: {str(e)}")
        return jsonify({"error": "Failed to load profile"}), 500
    
# --- 7. HOME OFFERS (BANNERS) ---

@app.route('/api/settings/offers', methods=['GET'])
def get_home_offers():
    """Public route for index.html to show banners"""
    offers = execute_query("SELECT * FROM home_offers ORDER BY id ASC", fetch_all=True)
    return jsonify(offers if offers else []), 200

@app.route('/api/admin/offers', methods=['POST'])
@token_required(admin_only=True)
def update_offer(current_user):
    """Admin route to update banners from admin-offers.html"""
    try:
        data = request.get_json()
        query = """
            UPDATE home_offers 
            SET title=%s, description=%s, badge_text=%s, category_slug=%s, image_url=%s
            WHERE id=%s
        """
        params = (
            data['title'], data['description'], data['badge_text'], 
            data['category_slug'], data['image_url'], data['id']
        )
        execute_query(query, params, commit=True)
        return jsonify({"message": "Offer updated successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- 8. ADMIN: COUPON REDEMPTION LOGS ---

@app.route('/api/admin/coupon-usage', methods=['GET'])
@token_required(admin_only=True) # Added protection
def get_coupon_usage_history(current_user):
    try:
        query = """
            SELECT r.order_id, r.savings, r.used_at, u.name as customer_name, c.code as coupon_code
            FROM coupon_redemptions r
            JOIN users u ON r.user_id = u.id
            JOIN coupons c ON r.coupon_id = c.id
            ORDER BY r.used_at DESC
        """
        logs = execute_query(query, fetch_all=True)
        return jsonify(logs if logs else []), 200
    except Exception as e:
        return jsonify({"error": "Could not fetch history"}), 500

# --- 9. PAYMENT HASH ROUTE ---

@app.route('/api/payment/hash', methods=['POST'])
def generate_payment_hash():
    try:
        data = request.get_json()
        
        # Pulling keys from config to prevent crashes
        key = app.config.get('PAYU_MERCHANT_KEY')
        salt = app.config.get('PAYU_MERCHANT_SALT')
        
        txnid = data.get('txnid', '')
        amount = data.get('amount', '0.00')
        p_info = data.get('productinfo', '')
        fname = data.get('firstname', '')
        email = data.get('email', '')

        # Construct the hash string using the config values
        hash_string = f"{key}|{txnid}|{amount}|{p_info}|{fname}|{email}|||||||||||{salt}"
        generated_hash = hashlib.sha512(hash_string.encode('utf-8')).hexdigest().lower()
        
        return jsonify({"hash": generated_hash, "key": key}), 200
    except Exception as e:
        return jsonify({"error": "Hash generation failed"}), 400
     
# --- 10. STATIC ASSETS & SERVING ---

@app.route('/uploads/<path:filename>')
def serve_uploads(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

@app.route('/assets/<path:filename>')
def serve_assets(filename):
    return send_from_directory(os.path.join(user_frontend, 'assets'), filename)

@app.route('/admin')
def serve_admin_login():
    return send_from_directory(admin_frontend, 'login.html')

@app.route('/admin/<path:filename>')
def serve_admin_files(filename):
    return send_from_directory(admin_frontend, filename)

@app.route('/')
def serve_user_home():
    return send_from_directory(user_frontend, 'index.html')

@app.route('/<path:filename>')
def serve_user_files(filename):
    if filename.startswith('api/'):
        return jsonify({"error": "API Route Not Found"}), 404
    return send_from_directory(user_frontend, filename)

# --- 11. RUN APP ---
if __name__ == '__main__':
    print("\n" + "="*40)
    print("      NUTRISTOP BACKEND RUNNING")
    print("="*40)
    app.run(host='0.0.0.0', port=5000, debug=True)