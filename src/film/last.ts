import { FloatType, NearestFilter, Texture, Vector2, Vector3, WebGLRenderTarget } from "three";

// Last frame's depth and camera, so water can mirror what was on screen.
export const keptDepth = new WebGLRenderTarget(16, 16, { type: FloatType, depthBuffer: false });
keptDepth.texture.minFilter = NearestFilter;
keptDepth.texture.magFilter = NearestFilter;
const first: Texture = keptDepth.texture;
export const lastFrame = {
    reflectionReady: { value: 0 }, oldNudge: { value: new Vector2() },
    past: { value: first }, pastClip: { value: new Vector2(0.3, 20000) },
    oldEye: { value: new Vector3() }, oldRight: { value: new Vector3(1, 0, 0) }, oldUp: { value: new Vector3(0, 1, 0) }, oldForward: { value: new Vector3(0, 0, -1) }, oldLens: { value: new Vector2(1, 1) },
};
