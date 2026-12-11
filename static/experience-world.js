const forestSeed = 3202;
const clearingRadius = 5;
const orbitClearance = 9;
const giftSite = { x: 1.3, z: 1.4, radius: 0.65 };
const cabins = [
    { name: "Cabin A", x: -8, z: -7, yaw: 0.28, scale: 1 },
    { name: "Cabin B", x: 8.5, z: -6, yaw: -0.36, scale: 0.93 },
];
const forestBands = [
    { count: 3, x: [-12.6, -10.2], z: [-2.6, 7.3], height: [2.7, 4], shade: [0.82, 0.97] },
    { count: 3, x: [10.2, 12.6], z: [-2.6, 7.3], height: [2.7, 4], shade: [0.82, 0.97] },
    { count: 12, x: [-12.2, 12.2], z: [-10.9, -4.3], height: [2.5, 4.1], shade: [0.69, 0.92] },
    { count: 14, x: [-12.3, 12.3], z: [-13.9, -10.2], height: [2.1, 3.7], shade: [0.52, 0.76] },
];

function addSnowGround(THREE, world) {
    const geometry = new THREE.PlaneGeometry(28, 30, 8, 3);
    const uv = geometry.getAttribute("uv");
    const colors = [];
    // Mép xa và hai bên mờ dần để góc nhìn hẹp không lộ đường cắt của nền.
    for (let index = 0; index < uv.count; index++) {
        const u = uv.getX(index);
        const atEdge = u === 0 || u === 1 || uv.getY(index) === 1;
        colors.push(1, 1, 1, atEdge ? 0 : 1);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    const ground = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color: 0xa3bed8, roughness: 0.95, vertexColors: true, transparent: true }),
    );
    ground.name = "Snow ground";
    ground.rotation.x = -Math.PI / 2;
    world.add(ground);

    // Một texture tự vẽ dùng chung cho bóng tiếp xúc của cây chính và hai căn nhà.
    const image = document.createElement("canvas");
    image.width = image.height = 64;
    const brush = image.getContext("2d");
    const gradient = brush.createRadialGradient(32, 32, 3, 32, 32, 31);
    gradient.addColorStop(0, "rgba(19, 38, 67, 0.48)");
    gradient.addColorStop(1, "rgba(19, 38, 67, 0)");
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 64, 64);

    const map = new THREE.CanvasTexture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    const shadowGeometry = new THREE.PlaneGeometry(1, 1);
    const shadows = [
        { x: 0, z: 0, yaw: 0, width: 1.2, depth: 0.95 },
        ...cabins.map((cabin) => ({ ...cabin, width: 3.2 * cabin.scale, depth: 2.7 * cabin.scale })),
    ];
    for (const { x, z, yaw, width, depth } of shadows) {
        const shadow = new THREE.Mesh(shadowGeometry, material);
        shadow.name = "Contact shadow";
        shadow.rotation.set(-Math.PI / 2, 0, -yaw);
        shadow.scale.set(width, depth, 1);
        shadow.position.set(x, 0.005, z);
        shadow.renderOrder = 1;
        world.add(shadow);
    }
}

function placePines() {
    let seed = forestSeed;
    function between([min, max]) {
        // Cùng seed và cùng các bước sẽ cho cùng một bố cục.
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return min + (max - min) * (seed / 4294967296);
    }

    const pines = [];
    for (const band of forestBands) {
        const end = pines.length + band.count;
        for (let attempt = 0; attempt < 350 && pines.length < end; attempt++) {
            const x = between(band.x);
            const z = between(band.z);
            const height = between(band.height);
            const radius = height * between([0.22, 0.27]);
            const yaw = between([0, Math.PI * 2]);
            const shade = between(band.shade);
            if (Math.abs(x) + radius > 13.8 || Math.abs(z) + radius > 14.8) continue;
            if (Math.hypot(x, z) - radius < orbitClearance) continue;
            // Khoảng trống cho đường camera mở đầu ở phía trước cây chính.
            if (Math.abs(x) - radius < 4.25 && z + radius > 2 && z - radius < 14) continue;
            if (cabins.some((cabin) => Math.hypot(x - cabin.x, z - cabin.z) < radius + 1.6 * cabin.scale + 0.3)) continue;
            if (pines.some((pine) => Math.hypot(x - pine.x, z - pine.z) < radius + pine.radius + 0.25)) continue;
            pines.push({ x, z, height, radius, yaw, shade });
        }
    }
    return pines;
}

function addForest(THREE, world) {
    const pines = placePines();
    const layers = [
        { bottom: 0.17, length: 0.53, radius: 1 },
        { bottom: 0.41, length: 0.43, radius: 0.76 },
        { bottom: 0.62, length: 0.38, radius: 0.55 },
    ];
    const forest = new THREE.Group();
    forest.name = "Winter forest";
    const wood = new THREE.MeshStandardMaterial({ color: 0x533d3c, roughness: 1 });
    const needles = new THREE.MeshStandardMaterial({ color: 0x2b5258, roughness: 1, flatShading: true });
    const powder = new THREE.MeshStandardMaterial({ color: 0x9bb4c6, roughness: 1, flatShading: true });
    const cone = new THREE.ConeGeometry(1, 1, 7);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 1, 1, 6), wood, pines.length);
    const crowns = new THREE.InstancedMesh(cone, needles, pines.length * layers.length);
    const snowCaps = new THREE.InstancedMesh(cone, powder, pines.length * layers.length);
    trunks.name = "Pine trunks";
    crowns.name = "Pine foliage";
    snowCaps.name = "Pine snow caps";

    const transform = new THREE.Object3D();
    const tint = new THREE.Color();
    pines.forEach(({ x, z, height, radius, yaw, shade }, pineIndex) => {
        tint.setScalar(shade);
        transform.rotation.y = yaw;
        transform.position.set(x, height * 0.15, z);
        transform.scale.set(radius * 0.14, height * 0.3, radius * 0.14);
        transform.updateMatrix();
        trunks.setMatrixAt(pineIndex, transform.matrix);
        trunks.setColorAt(pineIndex, tint);

        layers.forEach((layer, layerIndex) => {
            const index = pineIndex * layers.length + layerIndex;
            const length = height * layer.length;
            const width = radius * layer.radius;
            const peak = height * layer.bottom + length;
            transform.position.y = peak - length / 2;
            transform.scale.set(width, length, width);
            transform.updateMatrix();
            crowns.setMatrixAt(index, transform.matrix);
            crowns.setColorAt(index, tint);

            // Nón tuyết nông và rộng hơn mặt nón bên dưới ở cùng độ cao.
            const capLength = length * 0.47;
            transform.position.y = peak + 0.022 - capLength / 2;
            transform.scale.set(width * 0.49, capLength, width * 0.49);
            transform.updateMatrix();
            snowCaps.setMatrixAt(index, transform.matrix);
            snowCaps.setColorAt(index, tint);
        });
    });
    forest.add(trunks, crowns, snowCaps);
    world.add(forest);
}

function addCabins(THREE, world) {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const gableOutline = new THREE.Shape();
    gableOutline.moveTo(-1.06, 0);
    gableOutline.lineTo(1.06, 0);
    gableOutline.lineTo(0, 0.63);
    gableOutline.closePath();
    const gable = new THREE.ExtrudeGeometry(gableOutline, { depth: 1.74, bevelEnabled: false });
    gable.translate(0, 0, -0.87);
    const wood = new THREE.MeshStandardMaterial({ color: 0x805543, roughness: 0.92 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x4a332f, roughness: 0.93 });
    const roofSnow = new THREE.MeshStandardMaterial({ color: 0xb0c7d9, roughness: 0.95 });
    const windowGlass = new THREE.MeshStandardMaterial({
        color: 0xf5b96d, emissive: 0xffa642, emissiveIntensity: 0.72, roughness: 0.67,
    });

    for (const spec of cabins) {
        const cabin = new THREE.Group();
        cabin.name = spec.name;
        cabin.position.set(spec.x, 0, spec.z);
        cabin.rotation.y = spec.yaw;
        cabin.scale.setScalar(spec.scale);

        function addBox(name, material, size, position) {
            const mesh = new THREE.Mesh(cube, material);
            mesh.name = name;
            mesh.scale.set(...size);
            mesh.position.set(...position);
            cabin.add(mesh);
            return mesh;
        }

        addBox("Timber walls", wood, [2.12, 1.14, 1.7], [0, 0.57, 0]);
        const attic = new THREE.Mesh(gable, trim);
        attic.position.y = 1.14;
        cabin.add(attic);

        const halfRoof = 1.22;
        const rise = 0.72;
        const slope = Math.atan2(rise, halfRoof);
        for (const side of [-1, 1]) {
            const roof = addBox("Snowy roof", roofSnow,
                [Math.hypot(halfRoof, rise), 0.12, 2.02], [side * halfRoof / 2, 1.47, 0]);
            roof.rotation.z = -side * slope;
            const x = side * 0.65;
            addBox("Window frame", trim, [0.47, 0.43, 0.07], [x, 0.70, 0.87]);
            addBox("Window", windowGlass, [0.35, 0.31, 0.025], [x, 0.70, 0.915]);
            addBox("Window divider", trim, [0.033, 0.31, 0.026], [x, 0.70, 0.928]);
        }

        addBox("Door", trim, [0.48, 0.79, 0.075], [0, 0.40, 0.88]);
        const inward = -Math.sign(spec.x);
        addBox("Side window frame", trim, [0.065, 0.43, 0.52], [inward * 1.074, 0.7, 0.07]);
        addBox("Side window", windowGlass, [0.035, 0.31, 0.4], [inward * 1.115, 0.7, 0.07]);
        addBox("Chimney", trim, [0.27, 0.59, 0.28], [-0.63, 1.63, -0.26]);
        addBox("Chimney snow", roofSnow, [0.33, 0.08, 0.34], [-0.63, 1.96, -0.26]);
        world.add(cabin);
    }
}

function addPath(THREE, world) {
    const y = 0.012;
    const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(0.5, y, 12.7), new THREE.Vector3(6.4, y, 8.55),
        new THREE.Vector3(4.4, y, 4.55), new THREE.Vector3(0.4, y, 2.65),
    );
    const positions = [];
    const colors = [];
    const indices = [];
    const segments = 28;
    const across = [-1, -0.60, 0, 0.60, 1];
    for (let segment = 0; segment <= segments; segment++) {
        const t = segment / segments;
        const point = curve.getPoint(t);
        const direction = curve.getTangent(t);
        const halfWidth = 0.93 - t * 0.20;
        const alpha = Math.min(1, (1 - t) * 6) * 0.72;
        for (const offset of across) {
            positions.push(point.x - direction.z * offset * halfWidth, y, point.z + direction.x * offset * halfWidth);
            colors.push(1, 1, 1, Math.abs(offset) === 1 ? 0 : alpha);
        }
        if (segment < segments) {
            for (let column = 0; column < across.length - 1; column++) {
                const i = segment * across.length + column;
                const next = i + across.length;
                indices.push(i, i + 1, next, i + 1, next + 1, next);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const path = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        color: 0xc3d7e8, roughness: 1, vertexColors: true, transparent: true, depthWrite: false,
    }));
    path.name = "Snow path";
    path.renderOrder = 1;
    world.add(path);
}

export function createWinterWorld(THREE) {
    const world = new THREE.Group();
    world.name = "Winter world";
    // Metadata bố cục cho mốc camera và quà. Các vùng này không có mesh.
    world.userData = { clearingRadius, orbitClearance, giftSite };
    addSnowGround(THREE, world);
    addForest(THREE, world);
    addCabins(THREE, world);
    addPath(THREE, world);
    return world;
}
