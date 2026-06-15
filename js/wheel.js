/**
 * Wheel module - canvas-based spinning wheel with animation
 */
const Wheel = (() => {
    // Vibrant segment colors (will cycle)
    const SEGMENT_COLORS = [
        '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
        '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
        '#BB8FCE', '#85C1E9', '#F8C471', '#82E0AA',
        '#F1948A', '#85929E', '#AED6F1', '#F9E79F',
        '#A3E4D7', '#F5B7B1', '#7FB3D8', '#D5F5E3',
        '#EDBB99', '#AEB6BF', '#D2B4DE', '#A9DFBF',
    ];

    let canvas, ctx;
    let items = [];
    let currentAngle = 0;          // current rotation in radians
    let isSpinning = false;
    let animationId = null;
    let onCompleteCallback = null;

    // Audio context for tick sound
    let audioCtx = null;

    function getAudioCtx() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        return audioCtx;
    }

    function playTick() {
        if (!Storage.getSound()) return;
        try {
            const ctx = getAudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = 800 + Math.random() * 400;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.05);
        } catch (e) { /* ignore audio errors */ }
    }

    function playWinSound() {
        if (!Storage.getSound()) return;
        try {
            const ctx = getAudioCtx();
            const notes = [523, 659, 784, 1047]; // C5 E5 G5 C6
            notes.forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.frequency.value = freq;
                osc.type = 'triangle';
                const t = ctx.currentTime + i * 0.12;
                gain.gain.setValueAtTime(0.12, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
                osc.start(t);
                osc.stop(t + 0.3);
            });
        } catch (e) { /* ignore */ }
    }

    // --- Initialization ---
    function init(canvasEl) {
        canvas = canvasEl;
        ctx = canvas.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
    }

    function resize() {
        if (!canvas) return;
        const container = canvas.parentElement;
        const size = container.clientWidth;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        draw(currentAngle);
    }

    // --- Drawing ---
    function setItems(newItems) {
        items = [...newItems];
        draw(currentAngle);
    }

    function draw(angle) {
        if (!ctx || !canvas) return;
        const size = canvas.clientWidth;
        const cx = size / 2;
        const cy = size / 2;
        const radius = size / 2 - 4;

        ctx.clearRect(0, 0, size, size);

        const n = items.length;
        if (n === 0) {
            // draw empty wheel
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fillStyle = '#e5e7eb';
            ctx.fill();
            ctx.fillStyle = '#9ca3af';
            ctx.font = `${size * 0.05}px ${getComputedStyle(document.body).fontFamily}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('请添加名单', cx, cy);
            return;
        }

        const segmentAngle = (Math.PI * 2) / n;

        for (let i = 0; i < n; i++) {
            const startAngle = angle + i * segmentAngle;
            const endAngle = startAngle + segmentAngle;

            // Draw segment
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, radius, startAngle, endAngle);
            ctx.closePath();

            const color = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
            ctx.fillStyle = color;
            ctx.fill();

            // Segment border
            ctx.strokeStyle = 'rgba(255,255,255,0.3)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Draw text
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(startAngle + segmentAngle / 2);

            const textRadius = radius * 0.65;
            const fontSize = Math.max(11, Math.min(16, radius * 0.12));
            ctx.font = `bold ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
            ctx.fillStyle = getContrastColor(color);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            const text = items[i];
            const maxWidth = radius * 0.5;
            const displayText = truncateText(ctx, text, maxWidth);

            ctx.fillText(displayText, textRadius, 0);
            ctx.restore();
        }

        // Draw center circle
        const centerRadius = radius * 0.15;
        ctx.beginPath();
        ctx.arc(cx, cy, centerRadius, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(cx, cy, centerRadius * 0.3, cx, cy, centerRadius);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#e0e0e0');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Outer ring
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 4;
        ctx.stroke();
    }

    function truncateText(ctx, text, maxWidth) {
        if (ctx.measureText(text).width <= maxWidth) return text;
        let truncated = text;
        while (truncated.length > 2 && ctx.measureText(truncated + '…').width > maxWidth) {
            truncated = truncated.slice(0, -1);
        }
        return truncated + '…';
    }

    function getContrastColor(hex) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.55 ? '#1a1a2e' : '#ffffff';
    }

    // --- Spinning ---
    function spin(onComplete) {
        if (isSpinning || items.length < 2) return;
        isSpinning = true;
        onCompleteCallback = onComplete;

        // Random target: 5-8 full rotations + random offset
        const fullRotations = 5 + Math.random() * 4;
        const randomOffset = Math.random() * Math.PI * 2;
        const targetAngle = currentAngle + fullRotations * Math.PI * 2 + randomOffset;

        const startAngle = currentAngle;
        const totalRotation = targetAngle - startAngle;
        const duration = 4000 + Math.random() * 1500; // 4-5.5 seconds
        const startTime = performance.now();

        let lastTickSegment = -1;

        function animate(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Easing: custom deceleration curve
            const eased = 1 - Math.pow(1 - progress, 3.5);

            currentAngle = startAngle + totalRotation * eased;
            draw(currentAngle);

            // Tick sound on segment boundary
            if (items.length > 0) {
                const segmentAngle = (Math.PI * 2) / items.length;
                const normalizedAngle = ((currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
                const currentSegment = Math.floor(normalizedAngle / segmentAngle);
                if (currentSegment !== lastTickSegment) {
                    lastTickSegment = currentSegment;
                    playTick();
                }
            }

            if (progress < 1) {
                animationId = requestAnimationFrame(animate);
            } else {
                // Ensure final angle is exactly the target
                currentAngle = targetAngle % (Math.PI * 2);
                draw(currentAngle);
                isSpinning = false;
                animationId = null;

                // Determine winner
                const winner = getSelectedItem();
                playWinSound();

                if (onCompleteCallback) {
                    onCompleteCallback(winner);
                    onCompleteCallback = null;
                }
            }
        }

        animationId = requestAnimationFrame(animate);
    }

    function getSelectedItem() {
        if (items.length === 0) return null;
        const segmentAngle = (Math.PI * 2) / items.length;
        // Pointer is at top (12 o'clock = -PI/2 or 3*PI/2)
        // Normalize the angle
        let pointerAngle = -Math.PI / 2; // top of wheel
        // The angle under the pointer
        let normalized = ((pointerAngle - currentAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const index = Math.floor(normalized / segmentAngle) % items.length;
        return items[index];
    }

    function stop() {
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
        isSpinning = false;
    }

    function getIsSpinning() {
        return isSpinning;
    }

    function getItems() {
        return items;
    }

    return {
        init,
        setItems,
        draw,
        spin,
        stop,
        getIsSpinning,
        getSelectedItem,
        getItems,
        resize,
    };
})();
