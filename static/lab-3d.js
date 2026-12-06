import { decorateTree, setFairyLightBrightness } from "./tree-decorations.js";
import { setupLabCamera } from "./lab-camera.js";

const canvas = document.querySelector("#lab-canvas");
const status = document.querySelector("#lab-status");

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

function setupLighting(THREE, scene) {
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

function showTree(THREE, OrbitControls, context) {
    const stage = document.querySelector("#lab-stage");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1018);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ canvas, context });
    const tree = createChristmasTree(THREE);
    const bulbs = decorateTree(THREE, tree);
    // Đèn thuộc scene nên hướng chiếu giữ nguyên khi nhóm cây xoay.
    setupLighting(THREE, scene);
    scene.add(tree);

    const render = () => renderer.render(scene, camera);
    const { controls, applyMotionPreference } = setupLabCamera(THREE, OrbitControls, {
        camera, canvas, tree, reducedMotion, render,
    });

    function resizeScene() {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (width === 0 || height === 0) return;

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        render();
    }

    let previousFrameTime = null;
    let elapsedSeconds = 0;

    function animate(time) {
        // OrbitControls nhận delta theo giây. Giới hạn một bước dài khi quay lại tab.
        const deltaSeconds = previousFrameTime === null ? 0 : Math.min((time - previousFrameTime) / 1000, 0.1);
        previousFrameTime = time;
        elapsedSeconds += deltaSeconds;
        controls.update(deltaSeconds);
        setFairyLightBrightness(bulbs, elapsedSeconds);
        render();
    }

    function updateMotion() {
        previousFrameTime = null;
        elapsedSeconds = 0;
        applyMotionPreference();
        renderer.setAnimationLoop(reducedMotion.matches ? null : animate);
        if (reducedMotion.matches) {
            setFairyLightBrightness(bulbs, 0);
            render();
        }
    }

    resizeScene();
    updateMotion();
    window.addEventListener("resize", resizeScene);
    reducedMotion.addEventListener("change", updateMotion);
    canvas.hidden = false;
    document.querySelector("#lab-controls").hidden = false;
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

        let OrbitControls;
        try {
            ({ OrbitControls } = await import("three/addons/controls/OrbitControls.js"));
        } catch {
            status.textContent = "Không tải được điều khiển camera (OrbitControls). Hãy kiểm tra kết nối rồi tải lại trang.";
            return;
        }

        showTree(THREE, OrbitControls, context);
    } catch {
        status.textContent = "Không khởi tạo được cảnh 3D. Hãy thử tải lại trang.";
    }
}

startLab();
