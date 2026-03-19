    -- =============================================
    -- Nutristop E-commerce Final Schema (PostgreSQL)
    -- =============================================

    -- 1. USERS TABLE
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        phone VARCHAR(20) UNIQUE,           
        role VARCHAR(10) DEFAULT 'user',    
        is_admin BOOLEAN DEFAULT FALSE,
        otp VARCHAR(10),                   
        otp_expiry TIMESTAMP,              
        address TEXT,                       
        city VARCHAR(100),
        pincode CHARACTER VARYING(10),      
        reset_token VARCHAR(255),
        token_expiry TIMESTAMP WITHOUT TIME ZONE,            
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT users_role_check CHECK (role::text = ANY (ARRAY['user'::character varying, 'admin'::character varying]::text[]))
    );

    -- 2. PRODUCTS TABLE
    CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        description TEXT,
        ingredients TEXT,
        benefits TEXT,
        how_to_use TEXT,
        storage TEXT,
        price NUMERIC(10,2) NOT NULL,
        discount_price NUMERIC(10,2),
        stock INT NOT NULL DEFAULT 0,
        category VARCHAR(100),
        image_url TEXT, -- Primary Image
        images TEXT,    -- Gallery Images (Stored as JSON string)
        is_bestseller BOOLEAN DEFAULT FALSE,
        is_new_arrival BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- 3. ORDERS TABLE
    CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        total_amount NUMERIC(10,2) NOT NULL,
        status VARCHAR(20) DEFAULT 'pending', -- pending, processing, shipped, delivered, cancelled
        address TEXT NOT NULL,
        city VARCHAR(100) NOT NULL,
        pincode VARCHAR(20) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        coupon_applied VARCHAR(50),
        payment_method VARCHAR(20) DEFAULT 'COD',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- 4. ORDER ITEMS TABLE
    CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        quantity INT NOT NULL,
        price NUMERIC(10,2) NOT NULL -- Price at the time of purchase
    );

    -- 5. COUPONS TABLE
    CREATE TABLE IF NOT EXISTS coupons (
        id SERIAL PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        discount_type VARCHAR(20) NOT NULL, -- 'percentage' or 'fixed'
        discount_value NUMERIC(10,2) NOT NULL,
        usage_limit INT DEFAULT 100,
        used_count INT DEFAULT 0,
        min_order_value NUMERIC(10,2) DEFAULT 0,
        target_item VARCHAR(255),
        expiry_date DATE,
        is_active BOOLEAN DEFAULT TRUE
    );

    -- 6. COUPON REDEMPTIONS
    CREATE TABLE IF NOT EXISTS coupon_redemptions (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id),
        coupon_id INT NOT NULL REFERENCES coupons(id),
        order_id INT NOT NULL REFERENCES orders(id),
        savings NUMERIC(10,2),
        used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_user_coupon UNIQUE (user_id, coupon_id)
    );

    -- 7. WISHLIST TABLE
    CREATE TABLE IF NOT EXISTS wishlist (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, product_id)
    );

    -- 8. USER ADDRESS BOOK (Saved Addresses)
    CREATE TABLE IF NOT EXISTS user_addresses (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label VARCHAR(50) DEFAULT 'Home', -- Home, Office, etc.
        street TEXT NOT NULL,
        city VARCHAR(100) NOT NULL,
        pincode VARCHAR(20) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- 9. STORE SETTINGS
    CREATE TABLE IF NOT EXISTS store_settings (
        key VARCHAR(50) PRIMARY KEY,
        value TEXT
    );

    -- 10. BANNERS 
    CREATE TABLE IF NOT EXISTS banners (
        id SERIAL PRIMARY KEY,
        image_url TEXT NOT NULL,
        title VARCHAR(255),
        subtitle TEXT
    );