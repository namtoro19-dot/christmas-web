const desktopCount = 720;
const mobileCount = 300;
const groundY = 0.05;
const topY = 7;
const windSpeed = 0.17;

const near = { halfWidth: 5.2, minZ: 4, maxZ: 8 };
const middle = { halfWidth: 10, minZ: -3, maxZ: 4 };
const far = { halfWidth: 13, minZ: -14, maxZ: -3 };

function wrap(value, min, max) {
    if (value >= min && value < max) return value;
    const span = max - min;
    return min + ((value - min) % span + span) % span;
}

function createSnowTexture(THREE) {
    const image = document.createElement("canvas");
    image.width = image.height = 32;
    const brush = image.getContext("2d");
    const edge = brush.createRadialGradient(16, 16, 0, 16, 16, 15);
    edge.addColorStop(0, "rgba(255, 255, 255, 1)");
    edge.addColorStop(0.46, "rgba(255, 255, 255, 0.6)");
    edge.addColorStop(1, "rgba(255, 255, 255, 0)");
    brush.fillStyle = edge;
    brush.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(image);
}

export function createSnow(THREE) {
    const capacity = Math.max(desktopCount, mobileCount);
    const positions = new Float32Array(capacity * 3);
    const fallSpeeds = new Float32Array(capacity);
    const windSpeeds = new Float32Array(capacity);
    const halfWidths = new Float32Array(capacity);
    let seed = 3303;

    function between(min, max) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return min + (max - min) * (seed / 4294967296);
    }

    for (let index = 0; index < capacity; index++) {
        // Xen kẽ ba lớp để khi giảm số hạt trên mobile vẫn thấy tuyết gần và xa.
        const band = index % 10;
        const { halfWidth, minZ, maxZ } = band < 2 ? near : band < 6 ? middle : far;
        const offset = index * 3;
        positions[offset] = between(-halfWidth, halfWidth);
        positions[offset + 1] = between(groundY, topY);
        positions[offset + 2] = between(minZ, maxZ);
        fallSpeeds[index] = between(0.42, 0.83);
        windSpeeds[index] = windSpeed * between(0.45, 1.55);
        halfWidths[index] = halfWidth;
    }

    const geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", position);
    const material = new THREE.PointsMaterial({
        color: 0xe3f3ff,
        size: 0.065,
        map: createSnowTexture(THREE),
        opacity: 0.64,
        transparent: true,
        depthWrite: false,
    });
    const points = new THREE.Points(geometry, material);
    points.name = "Falling snow";
    points.renderOrder = 2;
    // Các hạt trải khắp cảnh. Không cần tính lại hộp bao mỗi khi chúng di chuyển.
    points.frustumCulled = false;

    function setDensity(compact) {
        geometry.setDrawRange(0, compact ? mobileCount : desktopCount);
    }

    function update(deltaSeconds) {
        if (deltaSeconds <= 0) return;
        for (let index = 0; index < geometry.drawRange.count; index++) {
            const offset = index * 3;
            const x = positions[offset] + windSpeeds[index] * deltaSeconds;
            const y = positions[offset + 1] - fallSpeeds[index] * deltaSeconds;
            positions[offset] = wrap(x, -halfWidths[index], halfWidths[index]);
            // Giữ phần quãng đường vượt biên để bước thời gian dài và ngắn cho kết quả tương đương.
            positions[offset + 1] = wrap(y, groundY, topY);
        }
        position.needsUpdate = true;
    }

    setDensity(false);
    return { points, setDensity, update };
}
