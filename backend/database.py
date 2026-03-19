import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool
from config import Config

# Initialize the Connection Pool globally
# minconn=1, maxconn=20 (adjust based on your server resources)
try:
    pool = ThreadedConnectionPool(
        1, 20,
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        database=Config.DB_NAME,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        cursor_factory=RealDictCursor
    )
    print("✅ Database connection pool created successfully")
except Exception as e:
    print(f"❌ Error creating connection pool: {e}")
    pool = None

def execute_query(query, params=None, fetch_one=False, fetch_all=False, commit=False, get_id=False):
    conn = None
    cursor = None
    try:
        if pool is None:
            raise Exception("Database pool is not initialized")

        # Get a connection from the pool instead of creating a new one
        conn = pool.getconn()
        cursor = conn.cursor()
        
        cursor.execute(query, params)
        
        result = None
        if commit:
            if get_id:
                row = cursor.fetchone()
                if row:
                    # Explicitly get the 'id' key
                    result = row.get('id') 
            
            conn.commit()
            return result if get_id else True
        if fetch_one:
            result = cursor.fetchone()
        elif fetch_all:
            result = cursor.fetchall()
        
        return result
        
    except Exception as e:
        if conn:
            conn.rollback()
        print(f"❌ Query execution error: {e}")
        print(f"Failed Query: {query}") 
        raise
    finally:
        if cursor:
            cursor.close()
        if conn:
            # Put the connection back into the pool for the next request
            pool.putconn(conn)