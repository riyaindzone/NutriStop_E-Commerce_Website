import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # --- 1. Database ---
    DB_HOST = os.getenv('DB_HOST', 'localhost')
    DB_PORT = int(os.getenv('DB_PORT', 5433)) # Standard is 5432
    DB_NAME = os.getenv('DB_NAME', 'nutristop')
    DB_USER = os.getenv('DB_USER', 'postgres')
    DB_PASSWORD = os.getenv('DB_PASSWORD', 'postgres')
    
    # --- 2. Security & JWT ---
    SECRET_KEY = os.getenv('SECRET_KEY', 'flask-secret-key-change-in-production')
    JWT_SECRET = os.getenv('JWT_SECRET', 'your-secret-key-change-in-production')
    JWT_ALGORITHM = 'HS256'
    JWT_EXPIRATION_HOURS = int(os.getenv('JWT_EXPIRATION_HOURS', 24))
    DEBUG = os.getenv('DEBUG', 'False') == 'True'

    # --- 3. Google Auth ---
    GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID', '534348101352-sfno410f6u289lkrkb0tflpi80sa1k6f.apps.googleusercontent.com')

    # --- 4. Payment Gateway (PayU) ---
    PAYU_MERCHANT_KEY = os.getenv('PAYU_MERCHANT_KEY', 'YOUR_ACTUAL_KEY_HERE')
    PAYU_MERCHANT_SALT = os.getenv('PAYU_MERCHANT_SALT', 'YOUR_ACTUAL_SALT_HERE')

    # --- 5. SMS Gateway (MSG91) ---
    MSG91_AUTH_KEY = os.getenv('MSG91_AUTH_KEY', 'YOUR_MSG91_AUTH_KEY_HERE')
    MSG91_TEMPLATE_ID = os.getenv('MSG91_TEMPLATE_ID', 'YOUR_MSG91_TEMPLATE_ID_HERE')

    # --- 6. Email (Flask-Mail) ---
    MAIL_SERVER = os.getenv('MAIL_SERVER', 'smtp.gmail.com')
    MAIL_PORT = int(os.getenv('MAIL_PORT', 587))
    MAIL_USE_TLS = os.getenv('MAIL_USE_TLS', 'True') == 'True'
    MAIL_USERNAME = os.getenv('MAIL_USERNAME', 'riya.indzone@gmail.com') 
    MAIL_PASSWORD = os.getenv('MAIL_PASSWORD', 'hvsw fvps girn pgos') 
    MAIL_DEFAULT_SENDER = (os.getenv('MAIL_DEFAULT_NAME', 'NutriStop'), MAIL_USERNAME)