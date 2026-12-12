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
    const bloomStatus = document.querySelector("#experience-bloom-status");
    const settings = document.querySelector("#experience-settings");
    const settingsButton = document.querySelector("#experience-settings-open");
    const settingsClose = document.querySelector("#experience-settings-close");
    const startButton = document.querySelector("#experience-start");
    const skipButton = document.querySelector("#experience-skip");
    const welcomeSkip = document.querySelector("#experience-welcome-skip");
    const resetButton = document.querySelector("#experience-reset");
    const retryButton = document.querySelector("#experience-retry");
    const inputHelp = document.querySelector("#experience-input");
    const welcome = document.querySelector("#experience-welcome");
    const intro = document.querySelector("#experience-intro");
    const hud = document.querySelector("#experience-hud");
    const messagePanel = document.querySelector("#experience-message");
    const messageTitle = document.querySelector("#experience-message-title");
    const messageText = document.querySelector("#experience-message-text");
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
    let renderCompact;
    let effects;
    let loadingEffects = false;
    let autoBloom = true;
    let manualBloom = false;
    let sampledFrames = 0;
    let fastFrames = 0;
    let bloomUnavailable = false;

    function updateUI() {
        const ready = phase === "WELCOME" || phase === "INTRO" || phase === "EXPLORE";
        const exploring = phase === "EXPLORE" && !contextLost;
        stage.dataset.phase = status.dataset.state = phase.toLowerCase();
        stage.toggleAttribute("data-unavailable", contextLost);
        let message = phase === "ERROR" ? errorMessage : messages[phase];
        if (contextLost) message = "WebGL bị gián đoạn. Đang chờ khôi phục cảnh…";
        const effectMessage = bloomUnavailable ? "Quầng sáng không khả dụng. Mình vẫn có thể khám phá." : "";
        if (bloomStatus.textContent !== effectMessage) bloomStatus.textContent = effectMessage;
        if (ready && !contextLost && bloomUnavailable && !settings.open) message += ` ${effectMessage}`;
        if (status.textContent !== message) status.textContent = message;
        welcome.hidden = phase !== "WELCOME" || contextLost;
        intro.hidden = phase !== "INTRO" || contextLost;
        hud.hidden = settingsButton.hidden = !exploring;
        messagePanel.hidden = ready && !contextLost;
        if (!messagePanel.hidden) {
            messageTitle.textContent = contextLost ? "Cảnh tạm gián đoạn"
                : phase === "ERROR" ? "Chưa mở được ngôi làng" : "Đang mở cửa làng";
            messageText.textContent = message;
        }
        retryButton.hidden = phase !== "ERROR" && !contextLost;
        bloomToggle.disabled = !ready || contextLost;
        canvas.hidden = !ready || contextLost;
        if (!exploring && settings.open) settings.close();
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
        syncCameraInput();
        if (!canvas.hidden && !document.hidden) canvas.focus({ preventScroll: true });
        if (reducedMotion.matches) draw();
    }

    function canRender() {
        return !document.hidden && !pageSuspended && !contextLost;
    }

    function syncCameraInput() {
        cameraRig?.setInputEnabled(phase === "EXPLORE" && !settings.open && canRender());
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
        if (!renderer || !canRender()) return false;
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return false;
        const compact = mobile.matches;
        const dpr = Math.min(window.devicePixelRatio, compact ? 1.25 : 1.5);
        const sizeChanged = width !== renderWidth || height !== renderHeight || dpr !== renderer.getPixelRatio();
        if (!sizeChanged && compact === renderCompact) return false;

        renderCompact = compact;
        if (compact && !manualBloom && bloomToggle.checked) {
            bloomToggle.checked = false;
            releaseEffects();
        }
        snow.setDensity(compact);
        if (sizeChanged) {
            renderer.setDrawingBufferSize(width, height, dpr);
            effects?.resize();
            cameraRig.resize(width / height, phase);
            renderWidth = width;
            renderHeight = height;
        }
        return true;
    }

    function redrawAfterResize() {
        // Khi đang chuyển động, vòng render vẽ ở khung kế tiếp.
        if (resize() && reducedMotion.matches) draw();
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
        syncCameraInput();
        renderer.setAnimationLoop(visible && !reducedMotion.matches ? animate : null);
    }

    function resume() {
        if (!renderer) return;
        resize();
        syncRendering();
        if (reducedMotion.matches) draw();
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
        if (settings.open) settings.close();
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
            if (new URLSearchParams(location.search).get("debug") === "1") {
                console.info("Christmas Magic", { three: THREE.REVISION, maxTextureSize: renderer.capabilities.maxTextureSize });
            }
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
                const hadFocus = document.activeElement === canvas || settings.contains(document.activeElement);
                event.preventDefault();
                contextLost = true;
                syncRendering();
                releaseEffects();
                updateUI();
                if (hadFocus) retryButton.focus({ preventScroll: true });
            }, { signal });
            canvas.addEventListener("webglcontextrestored", () => {
                if (!renderer) return;
                const hadRecoveryFocus = document.activeElement === retryButton;
                contextLost = false;
                renderer.info.autoReset = false;
                renderWidth = 0; // Đồng bộ lại drawing buffer sau khi renderer vừa khôi phục.
                updateUI();
                resume();
                loadEffects();
                if (hadRecoveryFocus) {
                    const nextFocus = phase === "EXPLORE" ? canvas : phase === "INTRO" ? skipButton : startButton;
                    nextFocus.focus({ preventScroll: true });
                }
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
            window.addEventListener("resize", redrawAfterResize, { signal });
            mobile.addEventListener("change", redrawAfterResize, { signal });
            observer = new ResizeObserver(redrawAfterResize);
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
    for (const button of [skipButton, welcomeSkip]) {
        button.addEventListener("click", () => {
            if (!contextLost) explore();
        }, { signal });
    }
    resetButton.addEventListener("click", () => {
        if (canRender() && phase === "EXPLORE" && !settings.open) cameraRig.resetView();
    }, { signal });
    for (const button of stage.querySelectorAll("[data-camera-key]")) {
        button.addEventListener("click", () => {
            if (phase === "EXPLORE") cameraRig.useKey(button.dataset.cameraKey);
        }, { signal });
    }
    settingsButton.addEventListener("click", () => {
        if (phase !== "EXPLORE" || !canRender() || settings.open) return;
        settings.showModal();
        syncCameraInput();
        bloomToggle.focus({ preventScroll: true });
    }, { signal });
    settingsClose.addEventListener("click", () => settings.close(), { signal });
    settings.addEventListener("close", () => {
        syncCameraInput();
        if (phase === "EXPLORE" && !contextLost) settingsButton.focus({ preventScroll: true });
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
