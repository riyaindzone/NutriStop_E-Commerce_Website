from flask import Blueprint, request, jsonify, current_app
from database import execute_query
import bcrypt
import jwt
import random
import requests
import secrets
from datetime import datetime, timedelta
from flask_mail import Message
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from utils.auth_middleware import token_required

auth_bp = Blueprint('auth', __name__)

# =====================================================
# SHARED LOGIN LOGIC
# =====================================================
def verify_user_and_create_token(email, password, require_admin=False):
    user = execute_query("SELECT * FROM users WHERE LOWER(email) = LOWER(%s)", (email,), fetch_one=True)
    
    if not user:
        return None

    try:
        stored_hash = user['password'].strip().encode('utf-8')
        input_password = password.encode('utf-8')
        if not bcrypt.checkpw(input_password, stored_hash):
            return None
    except Exception as e:
        print(f"Auth Error (Bcrypt): {e}")
        return None

    is_admin = bool(user.get('is_admin'))
    if require_admin and not is_admin:  
        return "NOT_ADMIN"
    
    # --- UPDATE PAYLOAD TO INCLUDE IS_ADMIN ---
    payload = {
        "user_id": user['id'],
        "is_admin": is_admin, # Add this line!
        "exp": datetime.utcnow() + timedelta(hours=current_app.config['JWT_EXPIRATION_HOURS'])
    }
    
    token = jwt.encode(payload, current_app.config['JWT_SECRET'], algorithm=current_app.config['JWT_ALGORITHM'])
    return {"token": token, "user": user}

# =====================================================
# CORE AUTH ROUTES
# =====================================================

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    login_id = data.get('email') or data.get('identifier')
    password = data.get('password')

    if not login_id or not password:
        return jsonify({"message": "Credentials required"}), 400

    result = verify_user_and_create_token(login_id, password)
    if not result:
        return jsonify({"message": "Invalid credentials"}), 401
    if result == "NOT_ADMIN":
        return jsonify({"message": "Admin access required"}), 403
    
    return jsonify({
        "token": result['token'],
        "user": {
            "id": result['user']['id'],
            "name": result['user']['name'], 
            "email": result['user']['email'],
            "is_admin": bool(result['user']['is_admin'])
        }
    }), 200

@auth_bp.route('/register', methods=['POST'])
def register():
    try:
        data = request.get_json()
        name, email, phone, password = data.get('name'), data.get('email'), data.get('phone'), data.get('password')
        
        is_admin_flag = False
        if data.get('role') == 'admin' and data.get('admin_key') == 'NUTRI_SECRET_2024':
            is_admin_flag = True

        if not all([name, email, phone, password]):
            return jsonify({"message": "All fields are required"}), 400

        existing_user = execute_query(
            "SELECT id FROM users WHERE LOWER(email) = LOWER(%s) OR phone = %s", 
            (email, phone), fetch_one=True
        )
        if existing_user:
            return jsonify({"message": "Email or Phone already registered"}), 409

        hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        
        new_user_id = execute_query(
            "INSERT INTO users (name, email, phone, password, is_admin) VALUES (%s, %s, %s, %s, %s) RETURNING id",
            (name, email, phone, hashed_pw, is_admin_flag),
            commit=True, get_id=True
        )
        
        return jsonify({"message": "Registration successful", "user_id": new_user_id, "is_admin": is_admin_flag}), 201
    except Exception as e:
        return jsonify({"message": "Internal Server Error"}), 500

# =====================================================
# OTP LOGIN (Keep Only One Copy)
# =====================================================

@auth_bp.route('/request-otp', methods=['POST'])
def request_otp():
    try:
        data = request.get_json()
        identifier, id_type = data.get('identifier'), data.get('type')
        user = execute_query("SELECT id, email, phone FROM users WHERE LOWER(email) = LOWER(%s) OR phone = %s", (identifier, identifier), fetch_one=True)
        if not user: return jsonify({"message": "Account not found"}), 404

        otp = str(random.randint(100000, 999999))
        expiry = datetime.utcnow() + timedelta(minutes=10)
        execute_query("UPDATE users SET otp = %s, otp_expiry = %s WHERE id = %s", (otp, expiry, user['id']), commit=True)

        if id_type == 'phone':
            mobile = identifier if identifier.startswith('91') else f"91{identifier}"
            requests.get("https://api.msg91.com/api/v5/otp", params={"template_id": current_app.config['MSG91_TEMPLATE_ID'], "mobile": mobile, "authkey": current_app.config['MSG91_AUTH_KEY'], "otp": otp}, timeout=5)
            return jsonify({"message": "OTP sent via SMS"}), 200
        elif id_type == 'email':
            msg = Message("Login Code", recipients=[user['email']])
            msg.body = f"Your code is: {otp}"
            current_app.extensions.get('mail').send(msg)
            return jsonify({"message": "OTP sent via Email"}), 200
    except Exception as e:
        return jsonify({"message": "Failed to send OTP", "details": str(e)}), 500

@auth_bp.route('/verify-otp', methods=['POST'])
def verify_otp():
    data = request.get_json()
    id_val, submitted_otp = data.get('identifier'), data.get('otp')
    user = execute_query("SELECT * FROM users WHERE (email = %s OR phone = %s) AND otp = %s AND otp_expiry > %s", (id_val, id_val, submitted_otp, datetime.utcnow()), fetch_one=True)

    if user:
        execute_query("UPDATE users SET otp = NULL, otp_expiry = NULL WHERE id = %s", (user['id'],), commit=True)
        payload = {"user_id": user['id'], "exp": datetime.utcnow() + timedelta(hours=current_app.config['JWT_EXPIRATION_HOURS'])}
        token = jwt.encode(payload, current_app.config['JWT_SECRET'], algorithm=current_app.config['JWT_ALGORITHM'])
        return jsonify({"token": token, "user": {"id": user['id'], "name": user['name'], "is_admin": bool(user.get('is_admin'))}}), 200
    return jsonify({"message": "Invalid OTP"}), 401

# =====================================================
# GOOGLE & PROFILE
# =====================================================

@auth_bp.route('/google', methods=['POST'])
def google_login():
    data = request.get_json()
    try:
        idinfo = id_token.verify_oauth2_token(data.get('token'), google_requests.Request(), current_app.config['GOOGLE_CLIENT_ID'])
        email, name = idinfo['email'], idinfo['name']
        user = execute_query("SELECT * FROM users WHERE email = %s", (email,), fetch_one=True)
        if not user:
            execute_query("INSERT INTO users (name, email, password, is_admin, phone) VALUES (%s, %s, 'google_user', FALSE, NULL)", (name, email), commit=True)
            user = execute_query("SELECT * FROM users WHERE email = %s", (email,), fetch_one=True)

        payload = {"user_id": user['id'], "exp": datetime.utcnow() + timedelta(hours=current_app.config['JWT_EXPIRATION_HOURS'])}
        token = jwt.encode(payload, current_app.config['JWT_SECRET'], algorithm=current_app.config['JWT_ALGORITHM'])
        return jsonify({"token": token, "user": {"id": user['id'], "name": user['name'], "is_admin": bool(user.get('is_admin'))}}), 200
    except Exception as e:
        return jsonify({"message": "Google Login Failed"}), 400

@auth_bp.route('/user/profile', methods=['GET'])
@token_required()
def get_user_profile(current_user):
    try:
        u_id = current_user['id'] if isinstance(current_user, dict) else current_user[0]
        user_data = execute_query("SELECT name, email, phone, address, city, pincode FROM users WHERE id = %s", (u_id,), fetch_one=True)
        db_addresses = execute_query("SELECT id, label, street, city, pincode FROM user_addresses WHERE user_id = %s ORDER BY created_at DESC", (u_id,), fetch_all=True)
        
        formatted_addresses = []
        if user_data.get('address'):
            formatted_addresses.append({"id": "primary", "label": "Main Profile", "street": user_data['address'], "city": user_data['city'], "pincode": user_data['pincode']})
        if db_addresses:
            for addr in db_addresses:
                formatted_addresses.append({"id": addr['id'], "label": addr['label'], "street": addr['street'], "city": addr['city'], "pincode": addr['pincode']})

        return jsonify({"name": user_data.get('name'), "email": user_data.get('email'), "phone": user_data.get('phone'), "addresses": formatted_addresses}), 200
    except Exception:
        return jsonify({"message": "Error loading profile"}), 500

@auth_bp.route('/admin-login', methods=['POST'])
def admin_login():
    data = request.get_json()
    result = verify_user_and_create_token(data.get('email'), data.get('password'), require_admin=True)
    
    if result == "NOT_ADMIN": 
        return jsonify({"message": "Unauthorized: Admin access required"}), 403
    if not result: 
        return jsonify({"message": "Invalid credentials"}), 401

    # Return full user info so the dashboard can show the name/avatar
    return jsonify({
        "token": result['token'], 
        "user": {
            "id": result['user']['id'], 
            "name": result['user']['name'],
            "email": result['user']['email'],
            "is_admin": True
        }
    }), 200 