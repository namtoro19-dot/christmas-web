import { createChristmasTree, setupLighting } from "./christmas-scene.js";
import { decorateTree, setFairyLightBrightness } from "./tree-decorations.js";
import { createWinterWorld } from "./experience-world.js";
import { createSnow } from "./experience-snow.js";

const cameraTarget = [0, 1.55, 0];
const landscapePosition = [-0.32, 2.63, 11.18];
const portraitPosition = [6.1, 2.48, 7.65];

function frameTree(THREE, camera, bounds, aspect) {
    const target = new THREE.Vector3(...cameraTarget);
    // Khung ngang mở ra cả hai nhà. Khung dọc nhìn chéo để Nhà A vẫn thấy bên cây.
    const portraitWeight = 1 - THREE.MathUtils.smoothstep(aspect, 0.66, 1.36);
    const backward = new THREE.Vector3(...landscapePosition)
        .lerp(new THREE.Vector3(...portraitPosition), portraitWeight).sub(target);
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
        if (!object.isMesh && !object.isPoints) return;
        if (object.isInstancedMesh) resources.add(object);
        resources.add(object.geometry);
        // Một geometry, material hoặc texture có thể thuộc nhiều mesh trong cùng cảnh.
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
    const bloomToggle = document.querySelector("#experience-bloom");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    let THREE, scene, camera, renderer, bounds, bulbs, snow, observer;
    let contextLost = false;
    let pageSuspended = false;
    let previousFrameTime = null;
    let elapsedSeconds = 0;
    let renderWidth = 0;
    let renderHeight = 0;
    let effects;
    let loadingEffects = false;
    let autoBloom = true;
    let manualBloom = false;
    let sampledFrames = 0;
    let fastFrames = 0;

    function showStatus(state, message) {
        status.dataset.state = state;
        status.textContent = message;
        canvas.hidden = state !== "ready";
    }

    function canRender() {
        return !document.hidden && !pageSuspended && !contextLost;
    }

    function releaseEffects() {
        const activeEffects = effects;
        effects = undefined;
        activeEffects?.dispose();
    }

    function disableUnavailableBloom() {
        releaseEffects();
        autoBloom = false;
        bloomToggle.checked = false;
        showStatus("ready", `Three.js r${THREE.REVISION} · Bloom không khả dụng. Cảnh đang hiển thị ở chế độ thường.`);
    }

    async function loadEffects() {
        if (effects || loadingEffects || !bloomToggle.checked || contextLost) return;
        loadingEffects = true;
        try {
            if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) {
                throw new Error("Bloom requires a renderable floating-point color buffer");
            }
            const { createEffects } = await import("./experience-effects.js");
            if (signal.aborted || !bloomToggle.checked || contextLost) return;
            effects = createEffects(THREE, renderer, scene, camera);
            showReady();
            draw();
        } catch {
            if (!signal.aborted && bloomToggle.checked) disableUnavailableBloom();
        } finally {
            loadingEffects = false;
        }
    }

    function sampleDefaultBloom(delta) {
        if (!autoBloom || mobile.matches || delta === 0 || loadingEffects) return;
        sampledFrames++;
        if (delta <= 0.025) fastFrames++;
        if (sampledFrames < 18) return;

        // So nhịp khung trước và sau khi thử bloom. Lựa chọn thủ công luôn được ưu tiên.
        const fastEnough = fastFrames >= 14;
        sampledFrames = fastFrames = 0;
        if (effects || !fastEnough) {
            autoBloom = false;
            if (!fastEnough) {
                bloomToggle.checked = false;
                releaseEffects();
            }
        } else {
            bloomToggle.checked = true;
            loadEffects();
        }
    }

    function draw() {
        if (!canRender()) return;
        // Giữ thống kê của cả RenderPass, UnrealBloomPass và OutputPass trong một khung.
        renderer.info.reset();
        if (effects) {
            try {
                effects.render();
                return;
            } catch {
                disableUnavailableBloom();
                renderer.setRenderTarget(null);
                renderer.autoClear = true;
                renderer.info.reset();
            }
        }
        renderer.render(scene, camera);
    }

    function resize() {
        if (!renderer || !canRender()) return;
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return;
        const compact = mobile.matches;
        const dpr = Math.min(window.devicePixelRatio, compact ? 1.25 : 1.5);
        if (compact && !manualBloom && bloomToggle.checked) {
            bloomToggle.checked = false;
            releaseEffects();
        }
        snow.setDensity(compact);
        if (width !== renderWidth || height !== renderHeight || dpr !== renderer.getPixelRatio()) {
            renderer.setDrawingBufferSize(width, height, dpr);
            frameTree(THREE, camera, bounds, width / height);
            effects?.resize();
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
        snow.update(delta);
        sampleDefaultBloom(delta);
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
        releaseEffects();
        if (scene) disposeScene(scene);
        renderer?.dispose();
        bloomToggle.checked = false;
        bloomToggle.disabled = true;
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
            renderer.toneMapping = THREE.ReinhardToneMapping;
            renderer.toneMappingExposure = 1.03;
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            renderer.info.autoReset = false;
            scene = new THREE.Scene();
            scene.background = new THREE.Color(0x0b1630);
            scene.fog = new THREE.Fog(scene.background, 12, 34);
            camera = new THREE.PerspectiveCamera(36, 1, 0.1, 45);

            const tree = createChristmasTree(THREE);
            bulbs = decorateTree(THREE, tree);
            // Vật liệu thuộc phiên /experience này. Lab vẫn dùng màu và độ sáng gốc.
            const star = tree.children.find((mesh) => mesh.geometry.type === "ExtrudeGeometry");
            star.material.emissiveIntensity = 2.2;
            bulbs.material.emissive.multiplyScalar(2.2);
            scene.add(tree); // Gốc của nhóm cây là (0, 0, 0), trùng với mặt tuyết.
            bounds = new THREE.Box3().setFromObject(tree);
            setupLighting(THREE, scene);
            scene.add(createWinterWorld(THREE));
            snow = createSnow(THREE);
            snow.points.visible = !reducedMotion.matches;
            scene.add(snow.points);
            setFairyLightBrightness(bulbs, 0);

            canvas.addEventListener("webglcontextlost", (event) => {
                event.preventDefault();
                contextLost = true;
                syncRendering();
                releaseEffects();
                showStatus("loading", "WebGL bị gián đoạn. Đang chờ trình duyệt khôi phục cảnh…");
            }, { signal });
            canvas.addEventListener("webglcontextrestored", () => {
                contextLost = false;
                renderer.info.autoReset = false;
                renderWidth = 0; // Đồng bộ lại drawing buffer sau khi renderer vừa khôi phục.
                showReady();
                resume();
                loadEffects();
            }, { signal });
            reducedMotion.addEventListener("change", () => {
                snow.points.visible = !reducedMotion.matches;
                if (reducedMotion.matches) {
                    elapsedSeconds = 0;
                    setFairyLightBrightness(bulbs, 0);
                    draw();
                }
                syncRendering();
            }, { signal });
            document.addEventListener("visibilitychange", resume, { signal });
            window.addEventListener("resize", resize, { signal });
            mobile.addEventListener("change", resize, { signal });
            observer = new ResizeObserver(resize);
            observer.observe(stage);
            bloomToggle.addEventListener("change", () => {
                manualBloom = true;
                autoBloom = false;
                if (bloomToggle.checked) {
                    loadEffects();
                } else {
                    releaseEffects();
                    showReady();
                    draw();
                }
            }, { signal });
            bloomToggle.disabled = false;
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
