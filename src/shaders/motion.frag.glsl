uniform float mark;      // 1, or 0.7 for glass
// How far each point of a moving thing travelled across the picture.
uniform sampler2D plateDepth;
varying vec4 vNow;
varying vec4 vOld;
void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    if (gl_FragCoord.z < texelFetch(plateDepth, at, 0).r * 0.985) discard;
    vec2 a = vNow.xy / vNow.w;
    vec2 b = vOld.xy / vOld.w;
    gl_FragColor = vec4((a - b) * 0.5, 0.0, mark);
}
