import { createChristmasTree, setupLighting } from "./christmas-scene.js";
import { decorateTree, setFairyLightBrightness } from "./tree-decorations.js";

const cameraTarget = [0, 1.55, 0];
const previewPosition = [3, 2.25, 5.7];

function addSnowGround(THREE, scene) {
    const geometry = new THREE.PlaneGeometry(28, 30, 1, 3);
    const uv = geometry.getAttribute("uv");
    const colors = [];
    // Three.js nội suy độ trong suốt giữa hàng đỉnh xa nhất và phần tuyết còn lại.
    for (let index = 0; index < uv.count; index++) {
        colors.push(1, 1, 1, uv.getY(index) === 1 ? 0 : 1);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    const ground = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color: 0xa3bed8, roughness: 0.95, vertexColors: true, transparent: true }),
    );
    // PlaneGeometry nằm trong mặt phẳng XY. Xoay để nền nằm trên XZ và mặt trước hướng lên.
    ground.rotation.x = -Math.PI / 2;
    // Căn mép xa theo góc nhìn để hai góc của nền nằm ngoài khung.
    ground.rotation.z = Math.atan2(previewPosition[0], previewPosition[2]);
    scene.add(ground);

    // Bóng tiếp xúc là một lớp màu chuyển mềm, nhấc nhẹ lên để tránh hai mặt trùng nhau.
    const image = document.createElement("canvas");
    image.width = image.height = 64;
    const brush = image.getContext("2d");
    const gradient = brush.createRadialGradient(32, 32, 3, 32, 32, 31);
    gradient.addColorStop(0, "rgba(19, 38, 67, 0.48)");
    gradient.addColorStop(1, "rgba(19, 38, 67, 0)");
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 64, 64);

    const shadowMap = new THREE.CanvasTexture(image);
    shadowMap.colorSpace = THREE.SRGBColorSpace;
    const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.95),
        new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    contactShadow.renderOrder = 1;
    scene.add(contactShadow);
}

function frameTree(THREE, camera, bounds, aspect) {
    const target = new THREE.Vector3(...cameraTarget);
    const backward = new THREE.Vector3(...previewPosition).sub(target);
    let distance = backward.length();
    backward.normalize();

    // Giữ FOV dọc tối đa 36° và FOV ngang tối đa 60° cho khung rất rộng.
    const halfVertical = Math.min(Math.PI / 10, Math.atan(Math.tan(Math.PI / 6) / aspect));
    const vertical = Math.tan(halfVertical) * 0.86;
    const horizontal = vertical * aspect;
    const right = new THREE.Vector3(0, 1, 0).cross(backward).normalize();
    const up = new THREE.Vector3().crossVectors(backward, right);
    const corner = new THREE.Vector3();

    // Lùi camera theo góc nào của hộp bao cần nhiều chỗ nhất, kể cả khi màn hình hẹp.
    for (const x of [bounds.min.x, bounds.max.x]) {
        for (const y of [bounds.min.y, bounds.max.y]) {
            for (const z of [bounds.min.z, bounds.max.z]) {
                corner.set(x, y, z).sub(target);
                const depth = corner.dot(backward);
                const fit = Math.max(Math.abs(corner.dot(right)) / horizontal, Math.abs(corner.dot(up)) / vertical);
                distance = Math.max(distance, depth + fit);
            }
        }
    }

    camera.fov = THREE.MathUtils.radToDeg(2 * halfVertical);
    camera.aspect = aspect;
    camera.position.copy(target).addScaledVector(backward, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
}

function disposeScene(scene) {
    const resources = new Set();
    scene.traverse((object) => {
        if (!object.isMesh) return;
        if (object.isInstancedMesh) resources.add(object);
        resources.add(object.geometry);
        // Mỗi mesh trong cảnh này dùng một material, chỉ bóng tiếp xúc có texture.
        resources.add(object.material);
        if (object.material.map) resources.add(object.material.map);
    });
    for (const resource of resources) resource.dispose();
    scene.clear();
}

let disposeActiveExperience;

export function mountExperience(canvas, status) {
    disposeActiveExperience?.();
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const stage = canvas.parentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    let THREE, scene, camera, renderer, bounds, bulbs, observer;
    let contextLost = false;
    let pageSuspended = false;
    let previousFrameTime = null;
    let elapsedSeconds = 0;
    let renderWidth = 0;
    let renderHeight = 0;

    function showStatus(state, message) {
        status.dataset.state = state;
        status.textContent = message;
        canvas.hidden = state !== "ready";
    }

    function canRender() {
        return !document.hidden && !pageSuspended && !contextLost;
    }

    function draw() {
        if (canRender()) renderer.render(scene, camera);
    }

    function resize() {
        if (!renderer || !canRender()) return;
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return;
        const dpr = Math.min(window.devicePixelRatio, mobile.matches ? 1.25 : 1.5);
        if (width !== renderWidth || height !== renderHeight || dpr !== renderer.getPixelRatio()) {
            renderer.setDrawingBufferSize(width, height, dpr);
            frameTree(THREE, camera, bounds, width / height);
            renderWidth = width;
            renderHeight = height;
        }
        draw();
    }

    function animate(time) {
        if (!canRender()) return;
        // Khung đầu sau khi quay lại tab giữ nguyên pha sáng của đèn.
        const delta = previousFrameTime === null ? 0 : Math.min((time - previousFrameTime) / 1000, 0.1);
        previousFrameTime = time;
        elapsedSeconds += delta;
        setFairyLightBrightness(bulbs, elapsedSeconds);
        draw();
    }

    function syncRendering() {
        if (!renderer) return;
        previousFrameTime = null;
        renderer.setAnimationLoop(canRender() && !reducedMotion.matches ? animate : null);
    }

    function resume() {
        resize();
        syncRendering();
    }

    function dispose() {
        if (signal.aborted) return;
        lifetime.abort();
        observer?.disconnect();
        renderer?.setAnimationLoop(null);
        if (scene) disposeScene(scene);
        renderer?.dispose();
        canvas.hidden = true;
        disposeActiveExperience = undefined;
    }

    function showReady() {
        showStatus("ready", `Cảnh 3D đã sẵn sàng (Three.js r${THREE.REVISION}).`);
    }

    async function initialize() {
        try {
            THREE = await import("three");
        } catch {
            if (!signal.aborted) {
                dispose();
                showStatus("error", "Không tải được Three.js. Hãy kiểm tra kết nối rồi tải lại trang.");
            }
            return;
        }
        if (signal.aborted) return;

        try {
            const context = canvas.getContext("webgl2", { antialias: true });
            if (!context) {
                dispose();
                showStatus("error", "Trình duyệt hoặc thiết bị này không thể mở WebGL 2.");
                return;
            }

            renderer = new THREE.WebGLRenderer({ canvas, context });
            scene = new THREE.Scene();
            scene.background = new THREE.Color(0x0b1630);
            camera = new THREE.PerspectiveCamera(36, 1, 0.1, 45);

            const tree = createChristmasTree(THREE);
            bulbs = decorateTree(THREE, tree);
            scene.add(tree); // Gốc của nhóm cây là (0, 0, 0), trùng với mặt tuyết.
            bounds = new THREE.Box3().setFromObject(tree);
            setupLighting(THREE, scene);
            addSnowGround(THREE, scene);
            setFairyLightBrightness(bulbs, 0);

            canvas.addEventListener("webglcontextlost", (event) => {
                event.preventDefault();
                contextLost = true;
                syncRendering();
                showStatus("loading", "WebGL bị gián đoạn. Đang chờ trình duyệt khôi phục cảnh…");
            }, { signal });
            canvas.addEventListener("webglcontextrestored", () => {
                contextLost = false;
                renderWidth = 0; // Đồng bộ lại drawing buffer sau khi renderer vừa khôi phục.
                showReady();
                resume();
            }, { signal });
            reducedMotion.addEventListener("change", () => {
                if (reducedMotion.matches) {
                    elapsedSeconds = 0;
                    setFairyLightBrightness(bulbs, 0);
                    draw();
                }
                syncRendering();
            }, { signal });
            document.addEventListener("visibilitychange", resume, { signal });
            window.addEventListener("resize", resize, { signal });
            observer = new ResizeObserver(resize);
            observer.observe(stage);
            showReady();
            resume();
        } catch {
            dispose();
            showStatus("error", "Không khởi tạo được cảnh 3D. Hãy thử tải lại trang.");
        }
    }

    disposeActiveExperience = dispose;
    window.addEventListener("pagehide", (event) => {
        if (event.persisted) {
            pageSuspended = true;
            syncRendering();
        } else {
            dispose();
        }
    }, { signal });
    window.addEventListener("pageshow", () => {
        pageSuspended = false;
        resume();
    }, { signal });
    showStatus("loading", "Đang tải cảnh 3D…");
    initialize();
    return dispose;
}

mountExperience(document.querySelector("#experience-canvas"), document.querySelector("#experience-status"));
