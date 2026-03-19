from werkzeug.security import generate_password_hash
from database import execute_query

def create_admin():
    # Admin Credentials
    name = "Super Admin"
    email = "nutristop@gmail.com"
    password = "admin123"
    
    # We use pbkdf2:sha256 or let Werkzeug choose the safest default (scrypt)
    hashed_pw = generate_password_hash(password)
    
    # Updated to use 'is_admin' (Boolean) instead of 'role' (String)
    # This matches the schema we used in auth.py and customers.py
    query = """
    INSERT INTO users (name, email, password, is_admin) 
    VALUES (%s, %s, %s, TRUE) 
    ON CONFLICT (email) 
    DO UPDATE SET 
        password = EXCLUDED.password, 
        is_admin = TRUE,
        name = EXCLUDED.name;
    """
    
    try:
        # We only need to pass the values for the INSERT portion; 
        # EXCLUDED handles the UPDATE portion automatically in Postgres
        execute_query(query, (name, email, hashed_pw), commit=True)
        
        print("-" * 40)
        print("✅ SUCCESS: Admin Account Ready")
        print(f"📧 Email:    {email}")
        print(f"🔑 Password: {password}")
        print("-" * 40)
        print("Note: If the user already existed, their password has been reset.")
        
    except Exception as e:
        print(f"❌ Error creating admin: {e}")

if __name__ == "__main__":
    create_admin()