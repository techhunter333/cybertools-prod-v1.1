from app import create_app

app = create_app()

if __name__ == '__main__':
    # In production, this block is usually ignored because Gunicorn/WSGI runs 'app' directly.
    # But if you run it manually, this ensures it starts.
    app.run(port=7000)