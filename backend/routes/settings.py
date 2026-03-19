from flask import Blueprint, request, jsonify
from database import execute_query
from utils.auth_middleware import token_required

settings_bp = Blueprint('settings', __name__)

# ==========================================
# ADMIN: Fetch Store Configuration
# ==========================================
@settings_bp.route('/', methods=['GET'])
@token_required(admin_only=True)
def get_settings(current_user):
    try:
        # Add fetch_all=True explicitly if not already there
        rows = execute_query("SELECT key, value FROM store_settings", fetch_all=True)
        
        # FIX: Check if rows exists before iterating
        if rows is None:
            return jsonify({}), 200
            
        settings_dict = {row['key']: row['value'] for row in rows}
        return jsonify(settings_dict), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ==========================================
# ADMIN: Save/Update Store Configuration
# ==========================================
@settings_bp.route('/', methods=['POST'])
@token_required(admin_only=True)
def save_settings(current_user):
    data = request.get_json() 
    
    if not data:
        return jsonify({"message": "No data provided"}), 400
    
    try:
        # Upsert pattern: Insert if new, update if key exists
        for key, value in data.items():
            execute_query("""
                INSERT INTO store_settings (key, value) 
                VALUES (%s, %s) 
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
            """, (key, str(value)), commit=True)
            
        return jsonify({"message": "Settings updated successfully"}), 200
    except Exception as e:
        print(f"Settings Update Error: {e}")
        return jsonify({"message": "Failed to save settings"}), 500