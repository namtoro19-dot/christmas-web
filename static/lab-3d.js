import { createChristmasTree, setupLighting } from "./christmas-scene.js";
import { decorateTree, setFairyLightBrightness } from "./tree-decorations.js";
import { setupLabCamera } from "./lab-camera.js";

const canvas = document.querySelector("#lab-canvas");
const status = document.querySelector("#lab-status");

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

    const readyStatus = `Cảnh 3D đã sẵn sàng (Three.js r${THREE.REVISION}).`;
    let contextLost = false;
    let previousFrameTime = null;
    let elapsedSeconds = 0;

    function render() {
        if (!document.hidden && !contextLost) renderer.render(scene, camera);
    }

    const { controls, applyMotionPreference } = setupLabCamera(THREE, OrbitControls, {
        camera, canvas, tree, reducedMotion, render,
    });

    function resizeScene() {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (contextLost || width === 0 || height === 0) return;

        renderer.setDrawingBufferSize(width, height, Math.min(window.devicePixelRatio, 2));
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        render();
    }

    function animate(time) {
        // OrbitControls nhận delta theo giây. Giới hạn bước nhảy nếu một khung bị chậm.
        const deltaSeconds = previousFrameTime === null ? 0 : Math.min((time - previousFrameTime) / 1000, 0.1);
        previousFrameTime = time;
        elapsedSeconds += deltaSeconds;
        controls.update(deltaSeconds);
        setFairyLightBrightness(bulbs, elapsedSeconds);
        render();
    }

    function syncAnimationLoop() {
        // Khung đầu tiên khi tiếp tục có delta bằng 0 và giữ lại pha đèn đang có.
        previousFrameTime = null;
        const canAnimate = !document.hidden && !contextLost && !reducedMotion.matches;
        renderer.setAnimationLoop(canAnimate ? animate : null);
    }

    function updateMotion() {
        elapsedSeconds = 0;
        applyMotionPreference();
        syncAnimationLoop();
        if (reducedMotion.matches) {
            setFairyLightBrightness(bulbs, 0);
            render();
        }
    }

    document.addEventListener("visibilitychange", () => {
        syncAnimationLoop();
        if (reducedMotion.matches) render();
    });
    canvas.addEventListener("webglcontextlost", () => {
        contextLost = true;
        syncAnimationLoop();
        status.textContent = "WebGL bị gián đoạn. Đang chờ trình duyệt khôi phục cảnh…";
    });
    canvas.addEventListener("webglcontextrestored", () => {
        contextLost = false;
        status.textContent = readyStatus;
        resizeScene();
        syncAnimationLoop();
    });

    resizeScene();
    updateMotion();
    window.addEventListener("resize", resizeScene);
    reducedMotion.addEventListener("change", updateMotion);
    canvas.hidden = false;
    document.querySelector("#lab-controls").hidden = false;
    status.textContent = readyStatus;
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
