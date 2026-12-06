export function setupLabCamera(THREE, OrbitControls, { camera, canvas, tree, reducedMotion, render }) {
    const bounds = new THREE.Box3().setFromObject(tree);
    const { center, radius } = bounds.getBoundingSphere(new THREE.Sphere());
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    // Với canvas ngang, khoảng cách này giữ quả cầu bao quanh cây lọt trong góc nhìn dọc.
    const fitDistance = radius / Math.sin(halfFov);
    const minDistance = fitDistance * 1.04;
    const startDirection = new THREE.Vector3(2.8, 0.94, 3.7).normalize();
    camera.position.copy(center).addScaledVector(startDirection, minDistance * 1.16);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(center);
    controls.enablePan = false;
    controls.dampingFactor = 0.08;
    controls.minDistance = minDistance;
    controls.maxDistance = minDistance * 1.7;
    controls.minPolarAngle = Math.PI / 4;
    controls.maxPolarAngle = Math.PI / 2;
    controls.autoRotateSpeed = 0.75;
    controls.update(0);
    controls.saveState();

    const autoButton = document.querySelector("#lab-auto-rotate");
    const autoState = document.querySelector("#lab-auto-state");
    const motionNotice = document.querySelector("#lab-motion-notice");
    const orbitStep = Math.PI / 12;
    const zoomStep = 0.88;
    const moves = {
        left: () => controls.rotateLeft(orbitStep),
        right: () => controls.rotateLeft(-orbitStep),
        up: () => controls.rotateUp(orbitStep),
        down: () => controls.rotateUp(-orbitStep),
        closer: () => controls.dollyIn(zoomStep),
        farther: () => controls.dollyOut(zoomStep),
    };
    const keyMoves = {
        ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
        "+": "closer", "=": "closer", "-": "farther",
    };

    function setAutoRotate(enabled) {
        controls.autoRotate = enabled && !reducedMotion.matches;
        autoButton.setAttribute("aria-pressed", String(controls.autoRotate));
        autoState.textContent = controls.autoRotate ? "Bật" : "Tắt";
    }

    function moveCamera(action) {
        setAutoRotate(false);
        moves[action]();
    }

    function resetView() {
        setAutoRotate(false);
        // Tiêu hết phần xoay còn lại trước khi phục hồi góc mở đầu.
        controls.enableDamping = false;
        controls.update(0);
        controls.reset();
        controls.enableDamping = !reducedMotion.matches;
        render();
    }

    function applyMotionPreference() {
        const reduce = reducedMotion.matches;
        autoButton.disabled = reduce;
        motionNotice.hidden = !reduce;
        controls.enableDamping = !reduce;
        if (reduce) {
            setAutoRotate(false);
            // Xóa đà cũ mà vẫn giữ góc máy đang nhìn khi người dùng bật giảm chuyển động.
            const position = camera.position.clone();
            controls.update(0);
            camera.position.copy(position);
            controls.update(0);
        }
    }

    controls.addEventListener("start", () => setAutoRotate(false));
    controls.addEventListener("change", () => {
        if (reducedMotion.matches) render();
    });
    autoButton.addEventListener("click", () => setAutoRotate(!controls.autoRotate));
    document.querySelector("#lab-reset-view").addEventListener("click", resetView);
    document.querySelectorAll("[data-camera-move]").forEach((button) => {
        button.addEventListener("click", () => moveCamera(button.dataset.cameraMove));
    });
    canvas.addEventListener("keydown", (event) => {
        if (!Object.hasOwn(keyMoves, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        moveCamera(keyMoves[event.key]);
    });

    setAutoRotate(true);
    return { controls, applyMotionPreference };
}
