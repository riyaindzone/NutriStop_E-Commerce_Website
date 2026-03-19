from flask import Blueprint, request, jsonify, current_app
from database import execute_query
from utils.auth_middleware import token_required
import json
import os
from werkzeug.utils import secure_filename

def to_bool(val):
    if val is None: return False
    return str(val).lower() in ['true', 'on', '1', 'yes']

products_bp = Blueprint('products', __name__)

# ===============================
# PUBLIC: Get all products
# ===============================
@products_bp.route('/', methods=['GET'])
def get_products():
    try:
        products = execute_query(
            '''
            SELECT 
                id, name, price, discount_price, stock, image_url, 
                category, description, ingredients, benefits, 
                how_to_use, storage, is_bestseller, is_new_arrival, images
            FROM products 
            ORDER BY id DESC
            ''',
            fetch_all=True
        )
        
        for p in products:
            # Standardize image lists for the frontend
            primary = p.get('image_url')
            if p.get('images'):
                try:
                    p['images'] = json.loads(p['images'])
                except:
                    p['images'] = [primary] if primary else []
            else:
                p['images'] = [primary] if primary else []

        return jsonify({'products': products or []}), 200
    except Exception as e:
        return jsonify({'error': 'Failed to fetch products'}), 500

# ===============================
# ADMIN: Add product
# ===============================
@products_bp.route('/', methods=['POST'])
@token_required(admin_only=True)
def add_product(current_user):
    try:
        data = request.form
        files = request.files
        upload_path = current_app.config.get('UPLOAD_FOLDER', 'uploads')

        # 1. Primary Image
        image_file = files.get('productImage1')
        image_filename = 'default.jpg'
        if image_file and image_file.filename != '':
            image_filename = secure_filename(image_file.filename)
            image_file.save(os.path.join(upload_path, image_filename))

        # 2. Gallery Images
        gallery = []
        for i in range(2, 6):
            g_file = files.get(f'productImage{i}')
            if g_file and g_file.filename != '':
                g_name = secure_filename(g_file.filename)
                g_file.save(os.path.join(upload_path, g_name))
                gallery.append(g_name)

        # 3. DB Insertion
        execute_query(
            '''
            INSERT INTO products 
            (name, price, discount_price, stock, category, image_url, description, 
             ingredients, benefits, how_to_use, storage, is_bestseller, is_new_arrival, images)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ''',
            (
                data.get('name'), 
                float(data.get('price', 0)),
                float(data.get('discount_price')) if data.get('discount_price') else None,
                int(data.get('stock', 0)),
                data.get('category'),
                image_filename,
                data.get('description'),
                data.get('ingredients'),
                data.get('benefits'),
                data.get('how_to_use'),
                data.get('storage'),
                to_bool(data.get('is_bestseller')),
                to_bool(data.get('is_new_arrival')),
                json.dumps(gallery)
            ),
            commit=True
        )
        return jsonify({'message': 'Product added successfully'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ===============================
# ADMIN: Edit product
# ===============================
@products_bp.route('/<int:product_id>', methods=['PUT'])
@token_required(admin_only=True)
def edit_product(current_user, product_id):
    try:
        data = request.form
        files = request.files
        upload_path = current_app.config.get('UPLOAD_FOLDER', 'uploads')

        # Update Text Fields
        execute_query(
            '''
            UPDATE products 
            SET name=%s, price=%s, discount_price=%s, stock=%s, category=%s, 
                description=%s, ingredients=%s, benefits=%s, 
                how_to_use=%s, storage=%s, is_bestseller=%s, is_new_arrival=%s
            WHERE id=%s
            ''',
            (
                data.get('name'), float(data.get('price', 0)),
                float(data.get('discount_price')) if data.get('discount_price') else None,
                int(data.get('stock', 0)), data.get('category'),
                data.get('description'), data.get('ingredients'), data.get('benefits'),
                data.get('how_to_use'), data.get('storage'),
                to_bool(data.get('is_bestseller')), to_bool(data.get('is_new_arrival')),
                product_id
            ),
            commit=True
        )

        # Update Primary Image if provided
        if 'productImage1' in files:
            img = files['productImage1']
            if img.filename != '':
                fname = secure_filename(img.filename)
                img.save(os.path.join(upload_path, fname))
                execute_query("UPDATE products SET image_url=%s WHERE id=%s", (fname, product_id), commit=True)

        return jsonify({'message': 'Product updated successfully'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@products_bp.route('/<int:product_id>', methods=['DELETE'])
@token_required(admin_only=True)
def delete_product(current_user, product_id):
    execute_query('DELETE FROM products WHERE id = %s', (product_id,), commit=True)
    return jsonify({'message': 'Product deleted'}), 200