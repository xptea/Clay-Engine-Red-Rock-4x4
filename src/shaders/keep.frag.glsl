uniform sampler2D plateDepth;
varying vec2 vUv;
void main() { gl_FragColor = vec4(textureLod(plateDepth, vUv, 0.0).r, 0.0, 0.0, 1.0); }
