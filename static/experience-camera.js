const introDuration = 6.5;
const resizeDuration = 0.45;
const targetPosition = [0, 1.55, 0];
const landscapeHome = [-0.32, 2.63, 11.18];
const portraitHome = [6.1, 2.48, 7.65];
const landscapeWelcome = [1.8, 1.92, 13.65];
const portraitWelcome = [3.35, 2.23, 13.15];

// Giữ camera ở vòng cung phía trước. Ngay cả khi lùi hết cỡ, |X| < 8,4 và Z > 6,6.
// Nhà nằm phía sau. Các cây rìa tiền cảnh bắt đầu ngoài |X| = 9.
const orbit = { minYaw: -36, maxYaw: 46, minPolar: 55, maxPolar: 86, maxDistance: 11.6 };

function ease(t) {
    return t * t * (3 - 2 * t);
}

function fitDistance(THREE, target, backward, bounds, tangent, aspect, distance) {
    const right = new THREE.Vector3(0, 1, 0).cross(backward).normalize();
    const up = new THREE.Vector3().crossVectors(backward, right);
    const corner = new THREE.Vector3();
    // Chừa lề quanh hộp bao, xét cả góc nhìn ngang lẫn dọc.
    const vertical = tangent * 0.86;
    const horizontal = vertical * aspect;
    for (const x of [bounds.min.x, bounds.max.x]) {
        for (const y of [bounds.min.y, bounds.max.y]) {
            for (const z of [bounds.min.z, bounds.max.z]) {
                corner.set(x, y, z).sub(target);
                const fit = Math.max(Math.abs(corner.dot(right)) / horizontal, Math.abs(corner.dot(up)) / vertical);
                distance = Math.max(distance, corner.dot(backward) + fit);
            }
        }
    }
    return distance;
}

export function createExperienceCamera(THREE, OrbitControls, camera, canvas, bounds, onChange) {
    const degrees = THREE.MathUtils.degToRad;
    const target = new THREE.Vector3(...targetPosition);
    const welcomeTarget = new THREE.Vector3(0.14, 1.31, 0.45);
    const home = new THREE.Vector3();
    const welcome = new THREE.Vector3();
    const look = new THREE.Vector3();
    const resizeFrom = new THREE.Vector3();
    const resizeLookFrom = new THREE.Vector3();
    const halfWidth = Math.hypot(bounds.max.x, bounds.max.z);
    const height = Math.max(bounds.max.y - target.y, target.y - bounds.min.y);
    const extent = Math.hypot(halfWidth, height);
    let minDistance;
    let elapsed = 0;
    let resizeElapsed = resizeDuration;
    let controls;

    function showWelcome() {
        camera.position.copy(welcome);
        look.copy(welcomeTarget);
        camera.lookAt(look);
    }

    function resetView() {
        if (!controls) return;
        camera.position.copy(home);
        controls.update();
    }

    function resize(aspect, phase) {
        if (phase === "INTRO" && camera.aspect === aspect) return;
        const atHome = camera.position.distanceToSquared(home) < 0.000001;
        const portrait = 1 - THREE.MathUtils.smoothstep(aspect, 0.66, 1.36);
        const reference = new THREE.Vector3(...landscapeHome).lerp(new THREE.Vector3(...portraitHome), portrait);
        const backward = reference.sub(target);
        const preferred = backward.length();
        backward.normalize();

        const standard = Math.min(Math.tan(degrees(18)), Math.tan(degrees(30)) / aspect);
        // Mở góc nhìn nếu màn hình quá hẹp để giữ cây trong khung mà camera vẫn ở vùng an toàn.
        const fit = Math.max(extent, halfWidth / aspect) / 0.99;
        const tangent = Math.max(standard, fit / (orbit.maxDistance - extent - 0.35));
        minDistance = extent + fit / tangent;
        const homeDistance = Math.min(orbit.maxDistance,
            Math.max(minDistance, fitDistance(THREE, target, backward, bounds, tangent, aspect, preferred)));
        home.copy(target).addScaledVector(backward, homeDistance);
        welcome.set(...landscapeWelcome).lerp(new THREE.Vector3(...portraitWelcome), portrait);
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tangent));
        camera.aspect = aspect;
        camera.updateProjectionMatrix();

        if (phase === "INTRO") {
            // Giữ nguyên góc hiện tại tại sự kiện resize, rồi hòa dần vào đường quay mới.
            resizeFrom.copy(camera.position);
            resizeLookFrom.copy(look);
            resizeElapsed = 0;
        } else if (controls) {
            controls.minDistance = minDistance;
            if (atHome) resetView();
            else controls.update();
        } else {
            showWelcome();
        }
    }

    function startIntro() {
        elapsed = 0;
        resizeElapsed = resizeDuration;
    }

    function updateIntro(delta) {
        elapsed = Math.min(elapsed + delta, introDuration);
        const t = ease(elapsed / introDuration);
        camera.position.lerpVectors(welcome, home, t);
        // Một vòng cung nhẹ theo lối vào, cùng điểm đầu và cuối như đường thẳng.
        camera.position.x += 0.55 * Math.sin(Math.PI * t);
        camera.position.y += 0.12 * Math.sin(Math.PI * t);
        look.lerpVectors(welcomeTarget, target, t);

        if (resizeElapsed < resizeDuration) {
            resizeElapsed = Math.min(resizeElapsed + delta, resizeDuration);
            const blend = ease(resizeElapsed / resizeDuration);
            camera.position.lerp(resizeFrom, 1 - blend);
            look.lerp(resizeLookFrom, 1 - blend);
        }
        camera.lookAt(look);
        return elapsed >= introDuration && resizeElapsed >= resizeDuration;
    }

    function enterExplore() {
        controls = new OrbitControls(camera, canvas);
        controls.target.copy(target);
        controls.enablePan = false;
        controls.minDistance = minDistance;
        controls.maxDistance = orbit.maxDistance;
        controls.minAzimuthAngle = degrees(orbit.minYaw);
        controls.maxAzimuthAngle = degrees(orbit.maxYaw);
        controls.minPolarAngle = degrees(orbit.minPolar);
        controls.maxPolarAngle = degrees(orbit.maxPolar);
        resetView();
        controls.addEventListener("change", onChange);
    }

    function setInputEnabled(enabled) {
        if (controls) controls.enabled = enabled;
    }

    function useKey(key) {
        if (!controls?.enabled) return false;
        const angle = degrees(8);
        switch (key) {
            case "ArrowLeft": controls.rotateLeft(angle); break;
            case "ArrowRight": controls.rotateLeft(-angle); break;
            case "ArrowUp": controls.rotateUp(angle); break;
            case "ArrowDown": controls.rotateUp(-angle); break;
            case "+":
            case "=": controls.dollyIn(0.9); break;
            case "-": controls.dollyOut(0.9); break;
            default: return false;
        }
        return true;
    }

    function dispose() {
        if (!controls) return;
        controls.removeEventListener("change", onChange);
        controls.dispose();
        controls = undefined;
    }

    return { resize, startIntro, updateIntro, enterExplore, setInputEnabled, resetView, useKey, dispose };
}
