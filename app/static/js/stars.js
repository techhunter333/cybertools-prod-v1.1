document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.createElement('canvas');
    canvas.id = 'starfield-canvas';

    // Fixed behind everything
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.zIndex = '-1';
    canvas.style.pointerEvents = 'none';

    document.body.prepend(canvas);

    const ctx = canvas.getContext('2d');

    let width, height;
    let stars = [];
    let shootingStars = [];

    // Configuration
    const numStars = 20; // Increased star density slightly
    const baseSpeed = 0.1; // Slightly slower, more majestic drift

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.scale(dpr, dpr);
        // Only re-init if the array is empty to prevent resetting on mobile scroll
        if (stars.length === 0) initStars();
    }

    class Star {
        constructor() {
            // Initialize stars randomly across the ENTIRE screen initially
            this.x = Math.random() * width;
            this.y = Math.random() * height;
            this.size = Math.random() * 1.5 + 0.5;
            this.alpha = Math.random() * 0.8 + 0.2;

            // Give each star a unique, constant speed for depth (parallax)
            this.speedMult = Math.random() * 1.5 + 0.5;
            this.vx = (Math.random() - 0.5) * baseSpeed * this.speedMult;
            this.vy = (Math.random() * 0.5 + 0.1) * baseSpeed * this.speedMult;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            // Twinkle effect
            this.alpha += (Math.random() - 0.5) * 0.02;
            this.alpha = Math.max(0.1, Math.min(1, this.alpha));

            // [THE FIX] Seamless Wrapping
            // Instead of resetting to 0, if a star goes off the bottom,
            // it wraps to the top, keeping its X position.
            if (this.y > height) {
                this.y = 0 - this.size;
                this.x = Math.random() * width; // Randomize X when it comes back
            }
            if (this.x < 0) {
                this.x = width + this.size;
            }
            if (this.x > width) {
                this.x = 0 - this.size;
            }
        }

        draw() {
            ctx.globalAlpha = this.alpha;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    class ShootingStar {
        constructor() {
            this.reset();
        }

        reset() {
            this.x = Math.random() * width * 1.5;
            this.y = -50; // Start slightly off-screen top
            this.len = Math.random() * 80 + 30;
            this.speed = Math.random() * 10 + 10;
            this.size = Math.random() * 1.5 + 0.5;
            this.waitTime = Math.random() * 300 + 100; // Increased delay so they are rare
            this.active = false;
            this.angle = Math.PI / 4 + (Math.random() * 0.2);
        }

        update() {
            if (this.active) {
                this.x -= Math.cos(this.angle) * this.speed;
                this.y += Math.sin(this.angle) * this.speed;

                if (this.x < -this.len || this.y > height + this.len) {
                    this.reset();
                }
            } else {
                this.waitTime--;
                if (this.waitTime <= 0) {
                    this.active = true;
                }
            }
        }

        draw() {
            if (!this.active) return;

            ctx.globalAlpha = 1;
            const endX = this.x + Math.cos(this.angle) * this.len;
            const endY = this.y - Math.sin(this.angle) * this.len;

            const grad = ctx.createLinearGradient(this.x, this.y, endX, endY);
            grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(endX, endY);
            ctx.lineWidth = this.size;
            ctx.strokeStyle = grad;
            ctx.stroke();
        }
    }

    function initStars() {
        stars = [];
        for (let i = 0; i < numStars; i++) {
            stars.push(new Star());
        }
        shootingStars = [];
        for (let i = 0; i < 2; i++) {
            shootingStars.push(new ShootingStar());
        }
    }

    function animate() {
        // Use full clear to prevent smearing
        ctx.clearRect(0, 0, width, height);

        const isDark = document.documentElement.getAttribute('data-theme') === 'dark' || document.body.classList.contains('auth-body');

        // Only toggle display when theme changes (avoid style mutations every frame)
        const wantDisplay = isDark ? 'block' : 'none';
        if (canvas.style.display !== wantDisplay) {
            canvas.style.display = wantDisplay;
        }

        if (isDark) {
            stars.forEach(star => {
                star.update();
                star.draw();
            });

            shootingStars.forEach(sstar => {
                sstar.update();
                sstar.draw();
            });
        }

        requestAnimationFrame(animate);
    }

    // Initialize
    window.addEventListener('resize', resize);
    resize();
    animate();
});