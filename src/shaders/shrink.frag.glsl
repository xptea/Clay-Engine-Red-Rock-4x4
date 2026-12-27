uniform sampler2D source;
uniform vec2 texel;
varying vec2 vUv;
void main() { gl_FragColor = 0.25 * (textureLod(source, vUv + texel, 0.0) + textureLod(source, vUv - texel, 0.0) + textureLod(source, vUv + vec2(texel.x, -texel.y), 0.0) + textureLod(source, vUv - vec2(texel.x, -texel.y), 0.0)); }
