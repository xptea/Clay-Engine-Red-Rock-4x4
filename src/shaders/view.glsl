uniform vec3 eye;
uniform vec3 eyeRight;
uniform vec3 eyeUp;
uniform vec3 eyeForward;
uniform vec2 lens;
uniform vec2 nudge;
uniform vec2 clip;
uniform vec2 texel;
varying vec2 vUv;
// Depth is reversed: 1 at the near plane, 0 on the sky.
float reach(float d) { return clip.x * clip.y / (clip.x + d * (clip.y - clip.x)); }
vec3 rayAt(vec2 uv) { vec2 f = uv * 2.0 - 1.0 - nudge; return eyeForward + eyeRight * f.x * lens.x + eyeUp * f.y * lens.y; }
vec2 filmAt(vec3 p) { vec3 q = p - eye; float z = dot(q, eyeForward); return (vec2(dot(q, eyeRight), dot(q, eyeUp)) / (z * lens) + nudge) * 0.5 + 0.5; }
