const fullTurn = 2 * Math.PI;

const ornamentSettings = {
    perLayer: 8,
    radii: [0.048, 0.055, 0.062],
    colors: [0x9d1738, 0xffc454, 0xffefd2],
    roughness: 0.42,
    metalness: 0.18,
};

const bulbSettings = {
    perLayer: 20,
    radius: 0.026,
    turnsPerLayer: 1.3,
    brightness: 0.82,
    variation: 0.12,
    cycleSeconds: 5,
};

function getFoliageLayers(tree) {
    const cones = tree.children.filter((mesh) => mesh.geometry?.type === "ConeGeometry");
    return cones.map((mesh, index) => {
        const { radius, height, radialSegments } = mesh.geometry.parameters;
        const bottom = mesh.position.y - height / 2;
        const top = mesh.position.y + height / 2;
        const next = cones[index + 1];
        const nextBottom = next ? next.position.y - next.geometry.parameters.height / 2 : top;
        return { radius, height, radialSegments, bottom, top, visibleTop: Math.min(top, nextBottom) };
    });
}

function placeOnFoliage(THREE, layer, y, angle, radius) {
    const faceWidth = fullTurn / layer.radialSegments;
    const faceAngle = (Math.floor(angle / faceWidth) + 0.5) * faceWidth;
    const faceFactor = Math.cos(faceWidth / 2);
    const radiusAtY = layer.radius * (layer.top - y) / layer.height;
    // Tính khoảng cách đến mặt phẳng của nón đa giác tại góc đang xét.
    const surfaceRadius = radiusAtY * faceFactor / Math.cos(angle - faceAngle);
    const slope = layer.radius * faceFactor / layer.height;
    // Tâm quả cầu nhô ra theo pháp tuyến, còn đáy quả cầu chạm vào tán.
    const offset = 0.83 * radius / Math.hypot(1, slope);
    const position = new THREE.Vector3(
        surfaceRadius * Math.sin(angle) + offset * Math.sin(faceAngle),
        y + offset * slope,
        surfaceRadius * Math.cos(angle) + offset * Math.cos(faceAngle),
    );
    return { position, radius };
}

function createStar(THREE, tipHeight) {
    const outerRadius = 0.24;
    const innerRadius = 0.11;
    const depth = 0.105;
    const outline = new THREE.Shape();

    for (let point = 0; point < 10; point++) {
        const angle = Math.PI / 2 + point * Math.PI / 5;
        const radius = point % 2 === 0 ? outerRadius : innerRadius;
        const x = radius * Math.cos(angle);
        const y = radius * Math.sin(angle);
        if (point === 0) outline.moveTo(x, y);
        else outline.lineTo(x, y);
    }
    outline.closePath();

    const geometry = new THREE.ExtrudeGeometry(outline, {
        depth,
        bevelThickness: 0.013,
        bevelSize: 0.011,
        bevelSegments: 2,
    });
    geometry.translate(0, 0, -depth / 2);
    const material = new THREE.MeshStandardMaterial({
        color: 0xffc64a,
        emissive: 0xffa52e,
        emissiveIntensity: 0.32,
        roughness: 0.36,
        metalness: 0.15,
    });
    const star = new THREE.Mesh(geometry, material);
    // Phần lõm ở giữa cạnh dưới chồng nhẹ lên ngọn cây.
    star.position.y = tipHeight + innerRadius - 0.04;
    return star;
}

function createSphereInstances(THREE, geometry, material, placements) {
    const spheres = new THREE.InstancedMesh(geometry, material, placements.length);
    const transform = new THREE.Object3D();

    placements.forEach(({ position, radius, color }, index) => {
        transform.position.copy(position);
        transform.scale.setScalar(radius);
        transform.updateMatrix();
        spheres.setMatrixAt(index, transform.matrix);
        if (color !== undefined) spheres.setColorAt(index, new THREE.Color(color));
    });
    spheres.instanceMatrix.needsUpdate = true;
    if (spheres.instanceColor) spheres.instanceColor.needsUpdate = true;
    return spheres;
}

function createOrnaments(THREE, layers) {
    const { perLayer, radii, colors, roughness, metalness } = ornamentSettings;
    const placements = [];

    layers.forEach((layer, layerIndex) => {
        for (let index = 0; index < perLayer; index++) {
            const fraction = index % 2 === 0 ? 0.28 : 0.53;
            const y = layer.bottom + fraction * (layer.visibleTop - layer.bottom);
            const angle = 0.13 + layerIndex * 0.52 + index * fullTurn / perLayer;
            const variant = index + layerIndex;
            const radius = radii[variant % radii.length];
            const placement = placeOnFoliage(THREE, layer, y, angle, radius);
            placements.push({ ...placement, color: colors[variant % colors.length] });
        }
    });

    const geometry = new THREE.SphereGeometry(1, 12, 8);
    const material = new THREE.MeshStandardMaterial({ roughness, metalness });
    const mesh = createSphereInstances(THREE, geometry, material, placements);
    return { mesh, placements };
}

function hasClearance(placement, others, gap) {
    return others.every((other) =>
        placement.position.distanceTo(other.position) >= placement.radius + other.radius + gap
    );
}

function createFairyLights(THREE, layers, ornaments) {
    const { perLayer, radius, turnsPerLayer, brightness } = bulbSettings;
    const placements = [];

    layers.forEach((layer, layerIndex) => {
        const bottom = layer.bottom + 0.071;
        const topClearance = layerIndex === layers.length - 1 ? 0.22 : 0.075;
        const height = layer.visibleTop - topClearance - bottom;
        const samples = perLayer * 12;
        const available = [];

        // Góc và chiều cao cùng tăng. Lấy mẫu dày để có thể bỏ qua chỗ vướng quả châu.
        for (let sample = 0; sample < samples; sample++) {
            const progress = (sample + 0.5) / samples;
            const y = bottom + progress * height;
            const angle = 0.24 + (layerIndex + progress) * fullTurn * turnsPerLayer;
            const placement = placeOnFoliage(THREE, layer, y, angle, radius);
            if (hasClearance(placement, ornaments, 0.012)) available.push(placement);
        }

        for (let index = 0; index < perLayer && available.length > 0; index++) {
            const placement = available[Math.floor((index + 0.5) * available.length / perLayer)];
            if (hasClearance(placement, placements, 0.002)) placements.push(placement);
        }
    });

    const geometry = new THREE.SphereGeometry(1, 8, 5);
    const material = new THREE.MeshStandardMaterial({
        color: 0xffbf67,
        emissive: 0xffb650,
        emissiveIntensity: brightness,
        roughness: 0.55,
    });
    return createSphereInstances(THREE, geometry, material, placements);
}

export function decorateTree(THREE, tree) {
    const layers = getFoliageLayers(tree);
    const star = createStar(THREE, layers[layers.length - 1].top);
    const { mesh: ornaments, placements } = createOrnaments(THREE, layers);
    const bulbs = createFairyLights(THREE, layers, placements);
    tree.add(star, ornaments, bulbs);
    return bulbs;
}

export function setFairyLightBrightness(bulbs, elapsedSeconds) {
    const { brightness, variation, cycleSeconds } = bulbSettings;
    bulbs.material.emissiveIntensity = brightness + variation * Math.sin(fullTurn * elapsedSeconds / cycleSeconds);
}
