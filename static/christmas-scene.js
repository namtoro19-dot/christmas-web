export function createChristmasTree(THREE) {
    const tree = new THREE.Group();
    const radialSegments = 10;
    const trunkHeight = 0.8;
    const surface = { roughness: 0.9, metalness: 0, flatShading: true };
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.20, trunkHeight, radialSegments),
        new THREE.MeshStandardMaterial({ ...surface, color: 0x8c5032 }),
    );
    trunk.position.y = trunkHeight / 2;
    tree.add(trunk);

    // Mỗi nón có tâm ở centerY. Các khoảng chiều cao chồng lên nhau.
    const foliageLayers = [
        { radius: 0.95, height: 1.15, centerY: 1.19, color: 0x156b39 },
        { radius: 0.72, height: 1.06, centerY: 1.79, color: 0x198247 },
        { radius: 0.49, height: 0.94, centerY: 2.34, color: 0x26a65b },
    ];

    for (const { radius, height, centerY, color } of foliageLayers) {
        const foliage = new THREE.Mesh(
            new THREE.ConeGeometry(radius, height, radialSegments),
            new THREE.MeshStandardMaterial({ ...surface, color }),
        );
        foliage.position.y = centerY;
        tree.add(foliage);
    }

    return tree;
}

export function setupLighting(THREE, scene) {
    // Phía trên nhận màu trời, phía dưới nhận màu đất.
    const hemisphereLight = new THREE.HemisphereLight(0xd6e8ff, 0x827060, 1.05);
    scene.add(hemisphereLight);

    // Đèn chính màu ấm chiếu từ cao phía trước, hướng về gốc tọa độ.
    const keyLight = new THREE.DirectionalLight(0xffe2bf, 2.1);
    keyLight.position.set(-3, 5, 4);
    scene.add(keyLight);

    // Đèn bù màu lạnh làm dịu phần tối ở phía đối diện đèn chính.
    const fillLight = new THREE.DirectionalLight(0xc0d8ff, 0.55);
    fillLight.position.set(4, 2, 2);
    scene.add(fillLight);

    // Đèn từ phía sau làm sáng các mặt gần đường viền.
    const rimLight = new THREE.DirectionalLight(0xeee8ff, 0.9);
    rimLight.position.set(-2, 3, -5);
    scene.add(rimLight);
}
