from functools import wraps
from flask import request, jsonify, current_app
import jwt
from database import execute_query

def token_required(admin_only=False):
    """
    Decorator to protect routes. 
    Checks for a valid JWT and verifies admin status.
    """
    def decorator(f):
        @wraps(f)
        def wrapped(*args, **kwargs):
            token = None

            # 1. Check if Authorization header exists
            if 'Authorization' in request.headers:
                auth_header = request.headers['Authorization']
                parts = auth_header.split()
                if len(parts) == 2 and parts[0].lower() == 'bearer':
                    token = parts[1]

            if not token:
                return jsonify({"message": "Token is missing. Please log in."}), 401

            try:
                # 2. Decode the JWT token
                payload = jwt.decode(
                    token,
                    current_app.config['JWT_SECRET'],
                    algorithms=[current_app.config.get('JWT_ALGORITHM', 'HS256')]
                )

                # 3. Fetch user from database
                user = execute_query(
                    "SELECT id, name, email, is_admin FROM users WHERE id=%s",
                    (payload['user_id'],),
                    fetch_one=True
                )

                if not user:
                    return jsonify({"message": "User not found"}), 404

                # 4. Role-based access control
                # Converts DB value (1/0 or True/False) to boolean
                is_admin_user = bool(user.get('is_admin'))
                
                if admin_only and not is_admin_user:
                    return jsonify({"message": "Access denied. Admins only."}), 403

                # 5. Success - Pass the user object to the route
                return f(user, *args, **kwargs)

            except jwt.ExpiredSignatureError:
                return jsonify({"message": "Session expired. Please log in again."}), 401
            except jwt.InvalidTokenError:
                return jsonify({"message": "Invalid token. Access denied."}), 401
            except Exception as e:
                # This catches any other errors (like DB connection issues)
                return jsonify({"message": f"Auth error: {str(e)}"}), 500

        return wrapped
    return decorator