import { Texture, Vector2, WebGLRenderTarget } from "three";

// What the ground shader reads of the tyre tracks; press.ts draws them.
const blank: Texture = new WebGLRenderTarget(4, 4, { depthBuffer: false }).texture;
export const press = { value: blank };
export const pressMiddle = { value: new Vector2(1e6, 1e6) };
