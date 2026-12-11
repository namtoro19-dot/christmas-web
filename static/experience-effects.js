import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const bloomSettings = { threshold: 0.95, strength: 0.19, radius: 0.08 };

export function createEffects(THREE, renderer, scene, camera) {
    const composer = new EffectComposer(renderer);
    const scenePass = new RenderPass(scene, camera);
    let bloomPass, outputPass;

    function resize() {
        // Canvas đã có kích thước theo pixel thật. Composer không nhân DPR lần nữa.
        composer.setSize(renderer.domElement.width, renderer.domElement.height);
    }

    function dispose() {
        scenePass.dispose();
        if (bloomPass) {
            // r187 dùng chung geometry toàn màn hình với copyPass do composer sở hữu.
            bloomPass._fsQuad.dispose = () => {};
            bloomPass.materialHighPassFilter.dispose(); // r187 bỏ qua material này trong dispose().
            bloomPass.dispose();
        }
        if (outputPass) {
            outputPass._fsQuad.dispose = () => {};
            outputPass.dispose();
        }
        composer.dispose();
    }

    try {
        const { threshold, strength, radius } = bloomSettings;
        const resolution = new THREE.Vector2(renderer.domElement.width, renderer.domElement.height);
        bloomPass = new UnrealBloomPass(resolution, strength, radius, threshold);
        outputPass = new OutputPass();
        composer.setPixelRatio(1);
        composer.addPass(scenePass);
        composer.addPass(bloomPass);
        composer.addPass(outputPass);
        resize();
        return { render: () => composer.render(0), resize, dispose };
    } catch (error) {
        dispose();
        throw error;
    }
}
