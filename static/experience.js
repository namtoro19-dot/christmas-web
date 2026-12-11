import { createChristmasTree, setupLighting } from "./christmas-scene.js";
import { decorateTree, setFairyLightBrightness } from "./tree-decorations.js";
import { createWinterWorld } from "./experience-world.js";
import { createSnow } from "./experience-snow.js";
import { createExperienceCamera } from "./experience-camera.js";

const transitions = {
    LOADING: ["WELCOME", "ERROR"],
    WELCOME: ["INTRO", "EXPLORE", "ERROR"],
    INTRO: ["EXPLORE"],
    EXPLORE: [],
    ERROR: [],
};

const messages = {
    LOADING: "Đang tải cảnh 3D…",
    WELCOME: "Cảnh 3D đã sẵn sàng.",
    INTRO: "Đang dẫn mình vào làng…",
    EXPLORE: "Mình có thể khám phá làng.",
};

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
    const startButton = document.querySelector("#experience-start");
    const skipButton = document.querySelector("#experience-skip");
    const resetButton = document.querySelector("#experience-reset");
    const retryButton = document.querySelector("#experience-retry");
    const inputHelp = document.querySelector("#experience-input");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    let THREE, scene, camera, renderer, cameraRig, bulbs, snow, observer;
    let phase = "LOADING";
    let errorMessage = "";
    let reloadOnRetry = false;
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
    let bloomUnavailable = false;

    function updateUI() {
        status.dataset.state = phase.toLowerCase();
        const ready = phase === "WELCOME" || phase === "INTRO" || phase === "EXPLORE";
        const exploring = phase === "EXPLORE";
        let message = phase === "ERROR" ? errorMessage : messages[phase];
        if (contextLost) message = "WebGL bị gián đoạn. Đang chờ khôi phục cảnh…";
        else if (ready && bloomUnavailable) message += " Quầng sáng không khả dụng.";
        if (status.textContent !== message) status.textContent = message;
        startButton.hidden = phase !== "WELCOME";
        skipButton.hidden = phase !== "WELCOME" && phase !== "INTRO";
        resetButton.hidden = inputHelp.hidden = !exploring;
        startButton.disabled = skipButton.disabled = resetButton.disabled = contextLost;
        retryButton.hidden = phase !== "ERROR" && !contextLost;
        bloomToggle.disabled = !ready || contextLost;
        canvas.hidden = !ready || contextLost;
        if (exploring) {
            canvas.tabIndex = 0;
            canvas.setAttribute("aria-describedby", inputHelp.id);
        } else {
            canvas.removeAttribute("tabindex");
            canvas.removeAttribute("aria-describedby");
        }
    }

    function transition(next) {
        if (!transitions[phase].includes(next)) return false;
        phase = next;
        updateUI();
        return true;
    }

    function explore() {
        if (phase !== "WELCOME" && phase !== "INTRO") return;
        cameraRig.enterExplore();
        transition("EXPLORE");
        cameraRig.setInputEnabled(canRender());
        if (!canvas.hidden && !document.hidden) canvas.focus({ preventScroll: true });
        if (reducedMotion.matches) draw();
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
        bloomUnavailable = true;
        updateUI();
    }

    async function loadEffects() {
        if (effects || loadingEffects || !bloomToggle.checked || contextLost) return;
        loadingEffects = true;
        try {
            if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) {
                throw new Error("Bloom requires a renderable floating-point color buffer");
            }
            const { createEffects } = await import("./experience-effects.js");
            if (signal.aborted || !renderer || !bloomToggle.checked || contextLost) return;
            effects = createEffects(THREE, renderer, scene, camera);
            bloomUnavailable = false;
            updateUI();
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
            cameraRig.resize(width / height, phase);
            effects?.resize();
            renderWidth = width;
            renderHeight = height;
        }
        draw();
    }

    function animate(time) {
        if (!canRender()) return;
        // Khung đầu sau khi quay lại tab giữ nguyên pha sáng của đèn.
        const frameDelta = previousFrameTime === null ? 0 : (time - previousFrameTime) / 1000;
        const delta = Math.min(frameDelta, 0.1);
        previousFrameTime = time;
        elapsedSeconds += delta;
        setFairyLightBrightness(bulbs, elapsedSeconds);
        snow.update(delta);
        if (phase === "INTRO" && cameraRig.updateIntro(frameDelta)) explore();
        sampleDefaultBloom(delta);
        draw();
    }

    function syncRendering() {
        if (!renderer) return;
        previousFrameTime = null;
        const visible = canRender();
        cameraRig?.setInputEnabled(phase === "EXPLORE" && visible);
        renderer.setAnimationLoop(visible && !reducedMotion.matches ? animate : null);
    }

    function resume() {
        resize();
        syncRendering();
    }

    function releaseScene() {
        observer?.disconnect();
        renderer?.setAnimationLoop(null);
        cameraRig?.dispose();
        releaseEffects();
        if (scene) disposeScene(scene);
        renderer?.dispose();
        renderer = scene = cameraRig = undefined;
    }

    function dispose() {
        if (signal.aborted) return;
        lifetime.abort();
        releaseScene();
        bloomToggle.checked = false;
        bloomToggle.disabled = true;
        canvas.hidden = true;
        disposeActiveExperience = undefined;
    }

    function showError(message, reload = false) {
        releaseScene();
        errorMessage = message;
        reloadOnRetry = reload;
        transition("ERROR");
        retryButton.focus({ preventScroll: true });
    }

    async function initialize() {
        try {
            THREE = await import("three");
        } catch {
            if (!signal.aborted) {
                showError("Không tải được Three.js. Kiểm tra kết nối rồi chọn Thử lại.", true);
            }
            return;
        }
        if (signal.aborted) return;
        let OrbitControls;
        try {
            ({ OrbitControls } = await import("three/addons/controls/OrbitControls.js"));
        } catch {
            if (!signal.aborted) showError("Không tải được điều khiển camera. Kiểm tra kết nối rồi chọn Thử lại.", true);
            return;
        }
        if (signal.aborted) return;

        try {
            const context = canvas.getContext("webgl2", { antialias: true });
            if (!context || context.isContextLost()) {
                showError("Trình duyệt hoặc thiết bị này không thể mở WebGL 2.", Boolean(context));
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
            const bounds = new THREE.Box3().setFromObject(tree);
            cameraRig = createExperienceCamera(THREE, OrbitControls, camera, canvas, bounds, () => {
                if (reducedMotion.matches) draw();
            });
            setupLighting(THREE, scene);
            scene.add(createWinterWorld(THREE));
            snow = createSnow(THREE);
            snow.points.visible = !reducedMotion.matches;
            scene.add(snow.points);
            setFairyLightBrightness(bulbs, 0);

            canvas.addEventListener("webglcontextlost", (event) => {
                if (!renderer) return;
                event.preventDefault();
                contextLost = true;
                syncRendering();
                releaseEffects();
                updateUI();
            }, { signal });
            canvas.addEventListener("webglcontextrestored", () => {
                if (!renderer) return;
                contextLost = false;
                renderer.info.autoReset = false;
                renderWidth = 0; // Đồng bộ lại drawing buffer sau khi renderer vừa khôi phục.
                updateUI();
                resume();
                loadEffects();
            }, { signal });
            reducedMotion.addEventListener("change", () => {
                if (!renderer) return;
                snow.points.visible = !reducedMotion.matches;
                if (reducedMotion.matches) {
                    elapsedSeconds = 0;
                    setFairyLightBrightness(bulbs, 0);
                    if (phase === "INTRO") explore();
                    else draw();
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
                    bloomUnavailable = false;
                    updateUI();
                    draw();
                }
            }, { signal });
            transition("WELCOME");
            resume();
        } catch {
            showError("Không khởi tạo được cảnh 3D. Hãy chọn Thử lại.");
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
    startButton.addEventListener("click", () => {
        if (phase !== "WELCOME" || contextLost) return;
        if (reducedMotion.matches) explore();
        else if (transition("INTRO")) {
            cameraRig.startIntro();
            previousFrameTime = null;
            skipButton.focus({ preventScroll: true });
        }
    }, { signal });
    skipButton.addEventListener("click", () => {
        if (!contextLost) explore();
    }, { signal });
    resetButton.addEventListener("click", () => {
        if (canRender() && phase === "EXPLORE") cameraRig.resetView();
    }, { signal });
    retryButton.addEventListener("click", () => {
        if (contextLost || (phase === "ERROR" && reloadOnRetry)) location.reload();
        else if (phase === "ERROR") mountExperience(canvas, status);
    }, { signal });
    canvas.addEventListener("keydown", (event) => {
        if (phase !== "EXPLORE" || event.altKey || event.ctrlKey || event.metaKey) return;
        if (cameraRig.useKey(event.key)) event.preventDefault();
    }, { signal });
    updateUI();
    initialize();
    return dispose;
}

mountExperience(document.querySelector("#experience-canvas"), document.querySelector("#experience-status"));
