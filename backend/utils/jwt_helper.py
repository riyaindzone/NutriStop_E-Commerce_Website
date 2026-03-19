import jwt
from datetime import datetime, timedelta, timezone
from flask import current_app

def generate_token(user_id, email, is_admin):
    """Generates a JWT token for a specific user."""
    payload = {
        "id": user_id,
        "email": email,
        "is_admin": bool(is_admin), # Ensure it's a boolean
        "exp": datetime.now(timezone.utc) + timedelta(hours=24)
    }
    
    # Generate the token
    token = jwt.encode(payload, current_app.config["SECRET_KEY"], algorithm="HS256")
    
    # For PyJWT compatibility across versions
    if isinstance(token, bytes):
        return token.decode('utf-8')
    return token

def decode_token(token):
    """Decodes the JWT token and returns the payload or None if invalid."""
    try:
        return jwt.decode(
            token, 
            current_app.config["SECRET_KEY"], 
            algorithms=["HS256"]
        )
    except jwt.ExpiredSignatureError:
        print("Token has expired")
        return None
    except jwt.InvalidTokenError as e:
        print(f"Invalid token: {e}")
        return None

def verify_token(token):
    """Simple check to see if a token is valid."""
    return decode_token(token) is not None