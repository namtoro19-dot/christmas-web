const canvas = document.querySelector("#lab-canvas");
const status = document.querySelector("#lab-status");

function showCube(THREE, context) {
    const stage = document.querySelector("#lab-stage");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ canvas, context });
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const cube = new THREE.Mesh(geometry, material);
    scene.add(cube);

    // Nhìn từ một góc để thấy cùng lúc nhiều mặt của khối lập phương.
    camera.position.set(2, 1.5, 3);
    camera.lookAt(0, 0, 0);

    function resizeScene() {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (width === 0 || height === 0) return;

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
    }

    let previousFrameTime = null;

    function animate(time) {
        // Đổi thời gian giữa hai khung hình sang giây để giữ tốc độ xoay ổn định.
        const deltaSeconds = previousFrameTime === null ? 0 : (time - previousFrameTime) / 1000;
        previousFrameTime = time;
        cube.rotation.x += 0.55 * deltaSeconds;
        cube.rotation.y += 0.85 * deltaSeconds;
        renderer.render(scene, camera);
    }

    function updateMotion() {
        previousFrameTime = null;
        renderer.setAnimationLoop(reducedMotion.matches ? null : animate);
    }

    resizeScene();
    updateMotion();
    window.addEventListener("resize", resizeScene);
    reducedMotion.addEventListener("change", updateMotion);
    canvas.hidden = false;
    status.textContent = `Cảnh 3D đã sẵn sàng (Three.js r${THREE.REVISION}).`;
}

async function startLab() {
    try {
        const context = canvas.getContext("webgl2", { antialias: true });
        if (!context) {
            status.textContent = "Trình duyệt hoặc thiết bị này không thể mở WebGL 2.";
            return;
        }

        let THREE;
        try {
            THREE = await import("three");
        } catch {
            status.textContent = "Không tải được Three.js. Hãy kiểm tra kết nối rồi tải lại trang.";
            return;
        }

        showCube(THREE, context);
    } catch {
        status.textContent = "Không khởi tạo được cảnh 3D. Hãy thử tải lại trang.";
    }
}

startLab();
