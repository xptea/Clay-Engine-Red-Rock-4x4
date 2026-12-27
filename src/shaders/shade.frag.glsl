uniform sampler2D leaves;
uniform float leafy;
varying vec2 vPart;
void main() {
    if (leafy > 0.5) {
        vec2 g = fwidth(vPart) * vec2(2048.0, 2048.0);
        if (texture2D(leaves, vPart).a * (1.0 + 0.10 * max(0.0, log2(max(g.x, g.y)))) < 0.42) discard;
    }
    gl_FragColor = vec4(1.0);
}
